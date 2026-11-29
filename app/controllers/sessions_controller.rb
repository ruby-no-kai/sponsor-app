# typed: strict
# frozen_string_literal: true

class SessionsController < ApplicationController
  #: () -> void
  def new
  end

  #: () -> void
  def create
    contact = Contact.find_by(kind: :primary, email: params[:email])

    unless contact
      flash.now[:alert] = t('.no_email_found')
      return render :new, status: :unauthorized
    end

    set_back_to

    token = SessionToken.create!(email: contact.email)
    SessionTokenMailer.with(token: token).notify.deliver_now
    redirect_to new_user_session_path, notice: t('.email_sent')
  end

  #: () -> void
  def claim
    session_token = SessionToken.find_by!(handle: params[:handle])
    if session_token.expired?
      flash[:alert] = t('.expired')
      return render :new, status: :forbidden
    end

    session[:email] = session_token.email
    session[:session_token_id] = session_token.id
    session[:sponsorship_ids] = session_token.sponsorship_ids

    staff_id = session_token.staff&.id
    session[:staff_id] = staff_id if staff_id

    set_back_to

    sponsorship = session_token.sponsorships.reject(&:withdrawn?).last
    if sponsorship
      redirect_to session.delete(:back_to) || user_conference_sponsorship_path(sponsorship.conference)
    else
      redirect_to session.delete(:back_to) || '/'
    end
  end

  #: () -> void
  def destroy
    [:sponsorship_ids, :sponsorship_id, :session_token_id, :email, :asset_file_ids].each { session.delete(it) }
    redirect_to '/'
  end

  #: () -> void
  private def set_back_to
    if params[:back_to]
      uri = Addressable::URI.parse(params[:back_to])
      if uri && uri.host.nil? && uri.scheme.nil? && uri.path.start_with?('/')
        session[:back_to] = params[:back_to]
      end
    end
  end
end
