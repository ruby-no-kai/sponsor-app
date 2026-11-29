# frozen_string_literal: true

require 'rails_helper'

RSpec.describe SponsorTranslations do
  describe '.revision' do
    it 'differs by locale' do
      expect(described_class.revision('en')).not_to eq(described_class.revision('ja'))
    end

    it 'follows the texts while code reloads' do
      allow(Rails.application.config).to receive(:enable_reloading).and_return(true)
      before = described_class.revision('en')

      I18n.backend.store_translations(:en, sessions: {new: {title: 'Sign in'}})

      expect(described_class.revision('en')).not_to eq(before)
    ensure
      I18n.reload!
    end

    it 'follows the organization name' do
      allow(Rails.application.config).to receive(:enable_reloading).and_return(true)
      before = described_class.revision('en')

      allow(Rails.application.config.x).to receive(:org_name).and_return('Another Org')

      expect(described_class.revision('en')).not_to eq(before)
    end
  end
end
