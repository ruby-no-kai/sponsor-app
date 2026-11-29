# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'PublicService translations', type: :request do
  let(:rpc) { connect_method('PublicService', 'GetTranslations') }

  def request_for(locale) = Rk::SponsorApp::GetTranslationsRequest.new(locale:)

  it 'returns the English texts by dotted key, plurals split by form' do
    response = connect_call(rpc, request_for('en'))

    expect(response.org_name).to eq(Rails.application.config.x.org_name)
    expect(response.translations.to_h).to include(
      'layouts.application.login' => 'Log in',
      'root.index.sponsor_conference' => 'Sponsor %{conference}',
      'sponsorships.show.tickets.quantity.one' => '%{count} pass',
      'sponsorships.show.tickets.quantity.other' => '%{count} passes',
      'activerecord.attributes.expense_report/status.draft' => 'Draft',
      'layouts.application.site_name' => '%{org_name} Sponsorships Portal',
      'sponsorships.form.plan_explanation.guests.other' => '%{count} guests',
      'activerecord.attributes.contact.email' => 'Email Address',
      'helpers.label.sponsorship.booth_requested' => 'Request a Booth',
    )
  end

  it 'answers a GET and a binary call alike' do
    expected = connect_call(rpc, request_for('en'))

    expect(connect_call(rpc, request_for('en'), via: :get)).to eq(expected)
    expect(connect_call(rpc, request_for('en'), codec: :proto)).to eq(expected)
  end

  it 'serves only the allowlisted scopes, never staff texts' do
    keys = connect_call(rpc, request_for('en')).translations.keys
    prefixes = SponsorTranslations::SCOPES.map { "#{it}." }

    expect(keys).to all(satisfy { |key| key.start_with?(*prefixes) })
    expect(keys.grep(/\Aadmin\./)).to be_empty
    expect(I18n.t('admin', locale: :en)).to be_a(Hash)
  end

  it 'answers invalid_argument for a locale it does not offer' do
    error = connect_call(rpc, request_for('fr'))

    expect(error).to have_attributes(code: 'invalid_argument')
    expect(violations_of(error)).to eq([['locale', 'STRING_IN']])
  end

  describe 'caching' do
    it 'lets shared caches keep a successful answer, and browsers revalidate it' do
      connect_call(rpc, request_for('en'), via: :get)

      expect(response.headers['Cache-Control']).to eq('max-age=0, public, s-maxage=3600')
      expect(response.headers['Set-Cookie']).to be_blank
    end

    it 'lets shared caches keep the answer to the current revision' do
      connect_call(rpc, Rk::SponsorApp::GetTranslationsRequest.new(locale: 'ja', revision: SponsorTranslations.revision('ja')), via: :get)

      expect(response.headers['Cache-Control']).to eq('max-age=0, public, s-maxage=3600')
    end

    it 'keeps the answer to another revision out of shared caches' do
      result = connect_call(rpc, Rk::SponsorApp::GetTranslationsRequest.new(locale: 'ja', revision: '0123456789abcdef'), via: :get)

      expect(result.translations['layouts.application.login']).to eq('ログイン')
      expect(response.headers['Cache-Control']).to eq('no-store')
    end

    it 'keeps a refused request out of shared caches' do
      connect_call(rpc, request_for('fr'), via: :get)

      expect(response.headers['Cache-Control']).not_to include('public')
    end

    it 'answers in the requested locale whatever the locale cookie says' do
      https! # The locale cookie is Secure.
      cookies[Rails.application.config.x.locale_cookie_name] = 'ja'

      expect(connect_call(rpc, request_for('en')).translations['layouts.application.login']).to eq('Log in')
      expect(response.headers['Set-Cookie']).to be_blank
    end
  end

  context 'with Japanese requested' do
    it 'returns the Japanese texts' do
      response = connect_call(rpc, request_for('ja'))

      expect(response.translations['layouts.application.login']).to eq('ログイン')
      expect(response.translations['layouts.application.site_name']).to eq('%{org_name} スポンサーポータル')
    end

    it 'fills a text Japanese lacks with the English one' do
      expect(I18n.exists?('sponsorships.show.total_number_of_guests', :ja, fallback: false)).to be(false)

      expect(connect_call(rpc, request_for('ja')).translations['sponsorships.show.total_number_of_guests'])
        .to eq('Total')
    end

    it 'has a Japanese text for every English one but those the HAML pages lack' do
      en = SponsorTranslations.for('en').keys
      missing = en.reject { I18n.exists?(it, :ja, fallback: false) }

      expect(missing).to eq(%w[sponsorships.show.total_number_of_guests])
    end
  end
end
