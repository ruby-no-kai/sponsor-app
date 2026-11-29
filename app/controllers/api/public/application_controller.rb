# typed: strict
# frozen_string_literal: true

module Api
  module Public
    # Base of the controllers serving PublicService, whose answers a shared cache keeps.
    #
    # An answer depends on the request message alone. Reading the session or cookies raises, and
    # the session cookie is never written, so no visitor's answer can carry another's state.
    #
    # Policies:
    # - `:public` serves anyone.
    class ApplicationController < Api::ApplicationController
      connect_service 'rubykaigi.sponsor_app.PublicService'

      # How long a shared cache keeps a successful answer. Browsers revalidate every time.
      SHARED_MAX_AGE = 1.hour #: ActiveSupport::Duration

      # Raised when an action reads per-visitor state.
      class VisitorStateRead < StandardError; end

      skip_before_action :select_locale
      skip_before_action :populate_sentry_scope
      before_action :skip_session
      after_action :allow_shared_cache

      #: () -> Array[Symbol]
      def self.rpc_policy_names = [:public]

      #: () -> untyped
      private def session = raise(VisitorStateRead, "#{self.class.name} must not read the session")

      #: () -> untyped
      private def cookies = raise(VisitorStateRead, "#{self.class.name} must not read cookies")

      #: () -> void
      private def skip_session
        request.session_options[:skip] = true
      end

      #: () -> void
      private def allow_shared_cache
        expires_in 0, public: true, 's-maxage': SHARED_MAX_AGE.to_i if response.successful?
      end

      #: (Symbol?) -> void
      private def require_session!(policy)
        raise ArgumentError, "unknown policy #{policy.inspect}" unless policy.nil? || policy == :public
      end

      #: (Symbol?) -> void
      private def enforce_policy!(policy)
        raise ArgumentError, "unknown policy #{policy.inspect}" unless policy.nil? || policy == :public
      end
    end
  end
end
