# typed: strict
# frozen_string_literal: true

module Api
  module Public
    class TranslationsController < Api::Public::ApplicationController
      authorize :public
      #: () -> Rk::SponsorApp::GetTranslationsResponse
      def get_translations
        locale = connect_request.locale #: String
        org_name = Rails.application.config.x.org_name #: String

        Rk::SponsorApp::GetTranslationsResponse.new(
          translations: SponsorTranslations.for(locale),
          org_name:,
        )
      end
    end
  end
end
