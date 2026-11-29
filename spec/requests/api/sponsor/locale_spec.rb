# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'SponsorService locale', type: :request do
  let(:set_locale) { connect_method('SponsorService', 'SetLocale') }
  let(:get_viewer) { connect_method('SponsorService', 'GetViewer') }

  def set_locale_request(locale) = Rk::SponsorApp::SetLocaleRequest.new(locale:)

  describe 'SetLocale' do
    before { https! }

    it 'remembers the locale in the cookie for the requests that follow' do
      expect(connect_call(set_locale, set_locale_request('ja'))).to eq(Rk::SponsorApp::SetLocaleResponse.new)
      expect(cookies[Rails.application.config.x.locale_cookie_name]).to eq('ja')

      expect(connect_call(get_viewer, Rk::SponsorApp::GetViewerRequest.new).viewer.locale).to eq('ja')

      connect_call(set_locale, set_locale_request('en'))
      expect(connect_call(get_viewer, Rk::SponsorApp::GetViewerRequest.new).viewer.locale).to eq('en')
    end

    it 'answers invalid_argument for a locale it does not offer, keeping the cookie' do
      connect_call(set_locale, set_locale_request('ja'))

      error = connect_call(set_locale, set_locale_request('fr'))

      expect(error).to have_attributes(code: 'invalid_argument')
      expect(violations_of(error)).to eq([['locale', 'STRING_IN']])
      expect(cookies[Rails.application.config.x.locale_cookie_name]).to eq('ja')
    end

    it 'refuses a GET, as it has side effects' do
      get "#{set_locale.path}?connect=v1&encoding=json&message=#{CGI.escape('{"locale":"ja"}')}"

      expect(response).to have_http_status(:method_not_allowed)
    end
  end
end
