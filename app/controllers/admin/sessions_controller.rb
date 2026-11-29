# typed: strict
# frozen_string_literal: true

module Admin
  class SessionsController < ::ApplicationController
    include BackToPath

    layout 'admin'

    # The SPA's sign-in page posts here without a CSRF token, so the browser's own word that the
    # form is this site's stands in for one.
    skip_forgery_protection only: :backdoor

    #: () -> void
    def new
    end

    #: () -> void
    def github
      session.delete(:back_to)
      back_to = safe_back_to(params[:back_to])
      session[:back_to] = back_to if back_to
      redirect_to '/auth/github'
    end

    #: () -> void
    def backdoor
      unless Rails.env.development?
        return render(status: :not_found, plain: 'Not Found')
      end
      return head(:forbidden) unless same_origin_request?

      staff = Staff.create_with(
        name: params[:login],
        avatar_url: 'https://pbs.twimg.com/profile_images/2446689015/fjxbuni2hmaqz6xkh3n2_400x400.png',
        uid: "backdoor-#{params[:login]}",
      ).find_or_create_by!(
        login: params[:login],
      )
      session[:staff_id] = staff.id
      redirect_to(safe_back_to(params[:back_to]) || '/')
    end

    #: () -> void
    def create
      auth = request.env['omniauth.auth']
      case auth[:provider]
      when 'github'
        token = auth.fetch('credentials').fetch('token')
        all_privileges = staff_member?(token)
        restricted_privileges = nil
        unless all_privileges
          restricted_privileges = github_find_accessible_repos(token, Conference.where(allow_restricted_access: true).map(&:github_repo).compact.map(&:name).uniq)
          if restricted_privileges.empty?
            return render(status: :forbidden, plain: "Forbidden (You have to be in any of these repo: #{Rails.application.config.x.github.repo}")
          end
        end

        staff = Staff.find_or_initialize_by(
          uid: auth.fetch('uid'),
        )
        staff.update!(
          name: auth.fetch('info').fetch('name') || auth.fetch('info').fetch('nickname'),
          avatar_url: auth.fetch('info').fetch('image'),
          login: auth.fetch('info').fetch('nickname'),
          restricted_repos: restricted_privileges,
        )
      else
        return render(status: :not_found, plain: "Unsupported provider: #{auth[:provider]}")
      end

      session[:staff_id] = staff.id
      redirect_to(session.delete(:back_to) || '/')
    end

    #: () -> void
    def destroy
      session.delete(:staff_id)
      redirect_to '/'
    end

    #: () -> bool
    private def same_origin_request?
      fetch_site = request.headers['Sec-Fetch-Site']
      origin = request.headers['Origin']
      (fetch_site.nil? || ConnectForgeryProtection::ALLOWED_FETCH_SITES.include?(fetch_site)) &&
        (origin.nil? || origin == request.base_url)
    end

    #: (String) -> bool
    private def staff_member?(access_token)
      octo = Octokit::Client.new(
        access_token: access_token,
      )

      github_repo_writable?(octo, Rails.application.config.x.github.repo)
    end

    #: (String, Array[String]) -> Array[String]
    private def github_find_accessible_repos(access_token, repos)
      octo = Octokit::Client.new(
        access_token: access_token,
      )

      repos.select do |repo|
        github_repo_writable?(octo, repo)
      end
    end

    # Readable alone is not enough, as any GitHub user can read a public repo.
    #: (Octokit::Client, String) -> bool
    private def github_repo_writable?(octo, repo)
      permissions = octo.repository(repo)[:permissions]
      return false unless permissions

      !!(permissions[:push] || permissions[:maintain] || permissions[:admin])
    rescue Octokit::InvalidRepository, Octokit::NotFound
      false
    end
  end
end
