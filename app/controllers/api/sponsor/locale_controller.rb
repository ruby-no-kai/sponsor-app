# typed: strict
# frozen_string_literal: true

module Api
  module Sponsor
    class LocaleController < Api::Sponsor::ApplicationController
      # The SPA's page loads never reach Rails, and an RPC carries no `hl`, so this stands in for
      # `?hl=` there.
      authorize :public
      #: () -> Rk::SponsorApp::SetLocaleResponse
      def set_locale
        locale = connect_request.locale #: String
        write_locale_cookie(locale.to_sym)
        I18n.locale = locale

        Rk::SponsorApp::SetLocaleResponse.new
      end
    end
  end
end
