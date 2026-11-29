# typed: strict
# frozen_string_literal: true

module Api
  module Public
    # Base of the controllers serving PublicService, whose answers a shared cache keeps.
    #
    # An answer depends on the request message alone (VisitorIndependent).
    #
    # Policies:
    # - `:public` serves anyone.
    class ApplicationController < Api::ApplicationController
      include VisitorIndependent

      connect_service 'rubykaigi.sponsor_app.PublicService'

      # How long a shared cache keeps a successful answer. Browsers revalidate every time.
      SHARED_MAX_AGE = 1.hour #: ActiveSupport::Duration

      skip_before_action :select_locale
      skip_before_action :populate_sentry_scope
      after_action :allow_shared_cache

      #: () -> Array[Symbol]
      def self.rpc_policy_names = [:public]

      #: () -> void
      private def allow_shared_cache
        # An action calls no_store to keep its answer out.
        return unless response.successful? && !response.cache_control[:no_store]

        expires_in 0, public: true, 's-maxage': SHARED_MAX_AGE.to_i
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
