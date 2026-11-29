# typed: strict
# frozen_string_literal: true

module Api
  module Public
    class TranslationsController < Api::Public::ApplicationController
      authorize :public
      #: () -> Rk::SponsorApp::GetTranslationsResponse
      def get_translations
        request_message = connect_request #: Rk::SponsorApp::GetTranslationsRequest
        locale = request_message.locale
        # An instance yet to be deployed, or one being replaced, would fill another revision's entry.
        if request_message.has_revision? && request_message.revision != SponsorTranslations.revision(locale)
          no_store
        end
        org_name = Rails.application.config.x.org_name #: String

        Rk::SponsorApp::GetTranslationsResponse.new(
          translations: SponsorTranslations.for(locale),
          org_name:,
        )
      end
    end
  end
end
