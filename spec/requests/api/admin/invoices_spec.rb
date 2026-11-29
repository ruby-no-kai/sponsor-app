# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'AdminService invoices', type: :request do
  include ActiveSupport::Testing::TimeHelpers

  let(:staff) { FactoryBot.create(:staff) }
  let(:restricted_staff) { FactoryBot.create(:staff, restricted_repos: ['ruby-no-kai/rubykaigi-admitted']) }
  let(:conference) { FactoryBot.create(:conference, name: 'RubyKaigi YYYY') }
  let!(:ruby_plan) { FactoryBot.create(:plan, conference:, name: 'Ruby', rank: 1, price: 300_000, price_booth: 100_000) }
  let!(:gold_plan) { FactoryBot.create(:plan, conference:, name: 'Gold', rank: 2, price: 200_000) }
  let!(:standard_ja) do
    FactoryBot.create(:sponsorship, conference:, plan: ruby_plan, name: 'Ja', locale: 'ja', booth_assigned: true,
      accepted_at: Time.current)
  end
  let!(:custom_en) do
    FactoryBot.create(:sponsorship, conference:, plan: ruby_plan, name: 'Custom', locale: 'en', customization: true,
      customization_name: 'Custom Ruby', accepted_at: Time.current)
  end
  let!(:standard_en) { FactoryBot.create(:sponsorship, conference:, plan: gold_plan, name: 'En', locale: 'en', accepted_at: Time.current) }
  let(:rpc) { connect_method('AdminService', 'PreviewInvoices') }

  def request_for(slug = conference.slug, **)
    Rk::SponsorApp::AdminPreviewInvoicesRequest.new(conference_slug: slug, **)
  end

  context 'with a staff session' do
    before { sign_in_staff(staff) }

    it 'previews every active sponsorship numbered by plan, with the filter choices' do
      FactoryBot.create(:sponsorship, conference:, plan: gold_plan, accepted_at: nil)
      standard_ja.contact.update!(organization: 'Ja KK', unit: 'Finance', name: 'Hanako')

      response = connect_call(rpc, request_for(invoice_date: '2026-08-16', starting_invoice_number: 41))

      expect(response.invoices.map { [it.sponsorship.id, it.invoice_number] }).to eq([
        [standard_ja.id, '20260816-041'],
        [custom_en.id, '20260816-042'],
        [standard_en.id, '20260816-043'],
      ])
      expect(response.invoices.first).to have_attributes(
        customer_name: 'Ja KK',
        customer_department: 'Finance',
        customer_contact_name: 'Hanako',
        plan_name: 'Ruby',
        subtotal: 400_000,
        tax: 40_000,
        total: 440_000,
      )
      expect(response.invoices.first.items.map { [it.name, it.amount] }).to eq([
        ['RubyKaigi YYYY 協賛費用 (Ruby)', 300_000],
        ['RubyKaigi YYYY 協賛費用 (ブース出展)', 100_000],
      ])
      expect(response.invoices.last).to have_attributes(has_customer_department?: false)
      expect(response).to have_attributes(
        excluded_invoices: [],
        invoice_date: '2026-08-16',
        due_date: '2026-09-30',
        locales: ['en', 'ja'],
      )
      expect(response.plans.map { [it.id, it.name] }).to eq([[ruby_plan.id, 'Ruby'], [gold_plan.id, 'Gold']])
    end

    it 'issues the invoices today from number 1 when the request names neither' do
      response = travel_to(Time.utc(2026, 8, 16, 12)) { connect_call(rpc, request_for) }

      expect(response.invoice_date).to eq('2026-08-16')
      expect(response.invoices.first.invoice_number).to eq('20260816-001')
    end

    it 'keeps the sponsorships the filter names' do
      filter = Rk::SponsorApp::InvoiceFilter.new(locales: ['en'], plan_ids: [ruby_plan.id], customization: :CUSTOMIZATION_WITH)

      expect(connect_call(rpc, request_for(filter:)).invoices.map { it.sponsorship.id }).to eq([custom_en.id])
    end

    it 'keeps none for an empty filter' do
      response = connect_call(rpc, request_for(filter: Rk::SponsorApp::InvoiceFilter.new))

      expect(response.invoices).to be_empty
    end

    it 'leaves out an invoice whose approved expenses exceed the fee, unnumbered, with the expenses as a negative item' do
      FactoryBot.create(:expense_report, sponsorship: custom_en, status: 'approved', total_amount: '500000')

      response = connect_call(rpc, request_for(invoice_date: '2026-08-16'))

      expect(response.invoices.map(&:invoice_number)).to eq(['20260816-001', '20260816-002'])
      expect(response.excluded_invoices.sole).to have_attributes(has_invoice_number?: false, subtotal: -200_000)
      expect(response.excluded_invoices.sole.items.last).to have_attributes(name: 'カスタムスポンサー費用分', amount: -500_000)
    end

    it 'answers invalid_argument for a date that does not exist' do
      expect(connect_call(rpc, request_for(invoice_date: '2026-02-30'))).to have_attributes(status: 400, code: 'invalid_argument')
    end

    it 'answers GET, in JSON and binary, alike' do
      expected = connect_call(rpc, request_for(invoice_date: '2026-08-16'))

      expect(connect_call(rpc, request_for(invoice_date: '2026-08-16'), via: :get)).to eq(expected)
      expect(connect_call(rpc, request_for(invoice_date: '2026-08-16'), via: :get, codec: :proto)).to eq(expected)
    end

    it 'reads as many queries however many sponsorships there are' do
      baseline = query_count { connect_call(rpc, request_for) }
      3.times { FactoryBot.create(:sponsorship, conference:, plan: gold_plan, accepted_at: Time.current) }

      expect(query_count { connect_call(rpc, request_for) }).to eq(baseline)
    end

    it 'answers not_found for an unknown conference' do
      expect(connect_call(rpc, request_for('nothing'))).to have_attributes(status: 404, code: 'not_found')
    end
  end

  it 'answers unauthenticated without a staff session' do
    expect(connect_call(rpc, request_for)).to have_attributes(status: 401, code: 'unauthenticated')
  end

  it 'answers permission_denied to restricted staff for a conference they may not manage' do
    sign_in_staff(restricted_staff)

    expect(connect_call(rpc, request_for)).to have_attributes(status: 403, code: 'permission_denied')
  end
end
