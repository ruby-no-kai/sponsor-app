# typed: strict
# frozen_string_literal: true

module Api
  # Load the sponsorships with their plan, contacts, organization and expense report, or each one
  # queries them itself.
  class InvoicePreviewResource < Api::ApplicationResource
    # A sponsorship's invoice with what MoneyForwardInvoiceCsv writes for it. invoice_number is nil
    # for an invoice the export leaves out.
    Source = Data.define(:invoice, :invoice_number, :line_items)

    with_protobuf Rk::SponsorApp::InvoicePreview do
      attribute(:sponsorship) { |source| Api::SponsorshipSummaryResource.new(source.invoice.sponsorship).as_protobuf }
      attribute(:invoice_number, if: proc { |source| source.invoice_number }, &:invoice_number)
      attribute(:customer_name) { |source| Api::InvoicePreviewResource.billing_contact(source).organization }
      attribute(:customer_department, if: proc { |source| Api::InvoicePreviewResource.billing_contact(source).unit.present? }) do |source|
        Api::InvoicePreviewResource.billing_contact(source).unit
      end
      attribute(:customer_contact_name) { |source| Api::InvoicePreviewResource.billing_contact(source).name }
      attribute(:plan_name) { |source| Must.expect(source.invoice.sponsorship.plan).name }
      attribute(:items) do |source|
        source.line_items.map { |name, amount| Rk::SponsorApp::InvoicePreview::Item.new(name:, amount:) }
      end
      attribute(:subtotal) { |source| source.invoice.subtotal }
      attribute(:tax) { |source| source.invoice.tax }
      attribute(:total) { |source| source.invoice.total }
    end

    #: (Source) -> Contact
    def self.billing_contact(source)
      Must.expect(source.invoice.sponsorship.billing_contact)
    end
  end
end
