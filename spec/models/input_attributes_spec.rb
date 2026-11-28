# frozen_string_literal: true

require 'rails_helper'

RSpec.describe InputAttributes do
  describe '.slice' do
    it 'reads scalars as they are, and an unset field with presence as nil' do
      input = Rk::SponsorApp::PlanInput.new(name: 'Ruby', price_text: '', auto_acceptance: false, capacity: 0)

      expect(described_class.slice(input, :name, :price_text, :auto_acceptance, :capacity, :summary, :booth_size)).to eq(
        name: 'Ruby', price_text: '', auto_acceptance: false, capacity: 0, summary: nil, booth_size: nil,
      )
    end

    it 'reads a set field with presence, even when it is the default' do
      input = Rk::SponsorApp::PlanInput.new(summary: '', booth_size: 0)

      expect(described_class.slice(input, :summary, :booth_size)).to eq(summary: '', booth_size: 0)
    end

    it 'reads a Timestamp as a Time' do
      input = Rk::SponsorApp::PlanInput.new(closes_at: Google::Protobuf::Timestamp.new(seconds: 2_000_000_000))

      expect(described_class.slice(input, :closes_at)).to eq(closes_at: Time.zone.at(2_000_000_000))
      expect(described_class.slice(Rk::SponsorApp::PlanInput.new, :closes_at)).to eq(closes_at: nil)
    end

    it 'reads a repeated scalar as an Array' do
      input = Rk::SponsorApp::BoothAssignmentInput.new(assigned_sponsorship_ids: [3, 1])

      expect(described_class.slice(input, :assigned_sponsorship_ids)).to eq(assigned_sponsorship_ids: [3, 1])
    end

    it 'refuses fields whose attribute needs a mapping of its own' do
      expect { described_class.slice(Rk::SponsorApp::AdminSponsorEventInput.new, :status) }
        .to raise_error(ArgumentError, /status is a rubykaigi\.sponsor_app\.SponsorEventStatus/)
      expect { described_class.slice(Rk::SponsorApp::AdminSponsorshipInput.new, :contact) }
        .to raise_error(ArgumentError, /contact/)
      expect { described_class.slice(Rk::SponsorApp::FormDescriptionInput.new, :fallback_options) }
        .to raise_error(ArgumentError, /fallback_options/)
    end

    it 'refuses a name the message lacks' do
      expect { described_class.slice(Rk::SponsorApp::PlanInput.new, :nmae) }
        .to raise_error(ArgumentError, 'rubykaigi.sponsor_app.PlanInput has no field nmae')
    end
  end
end
