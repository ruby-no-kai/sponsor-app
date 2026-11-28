# typed: strict
# frozen_string_literal: true

module Api
  module Admin
    class InvoicesController < Api::Admin::ApplicationController
      # InvoiceSponsorshipFilter takes nil, as CUSTOMIZATION_UNSPECIFIED, for every sponsorship.
      CUSTOMIZATION_FILTERS = {
        CUSTOMIZATION_WITH: 'with',
        CUSTOMIZATION_WITHOUT: 'without',
      }.freeze #: Hash[Symbol | Integer, String]

      authorize :conference
      #: () -> Rk::SponsorApp::AdminPreviewInvoicesResponse
      def preview_invoices
        filter = invoice_filter
        invoice_date = requested_invoice_date
        invoice_csv = MoneyForwardInvoiceCsv.new(
          conference:,
          sponsorships: filter.sponsorships.includes(:organization),
          invoice_date:,
          delivery_date: nil,
          starting_invoice_number: connect_request.has_starting_invoice_number? ? connect_request.starting_invoice_number : 1,
        )

        Rk::SponsorApp::AdminPreviewInvoicesResponse.new(
          invoices: invoice_csv.numbered_invoices.map { |invoice, invoice_number| preview(invoice_csv, invoice, invoice_number) },
          excluded_invoices: invoice_csv.excluded_invoices.map { preview(invoice_csv, it, nil) },
          invoice_date: invoice_date.iso8601,
          due_date: invoice_csv.due_date.iso8601,
          locales: filter.locales,
          plans: filter.plans.map { Rk::SponsorApp::AdminPreviewInvoicesResponse::Plan.new(id: it.id, name: it.name) },
        )
      end

      #: (MoneyForwardInvoiceCsv, SponsorshipInvoice, String?) -> Rk::SponsorApp::InvoicePreview
      private def preview(invoice_csv, invoice, invoice_number)
        source = Api::InvoicePreviewResource::Source.new(invoice:, invoice_number:, line_items: invoice_csv.line_items(invoice))
        Api::InvoicePreviewResource.new(source).as_protobuf
      end

      # The HAML page's filter, which takes IDs as strings and no filter as every sponsorship.
      #: () -> InvoiceSponsorshipFilter
      private def invoice_filter
        filter = (connect_request.filter if connect_request.has_filter?) #: Rk::SponsorApp::InvoiceFilter?
        InvoiceSponsorshipFilter.new(
          conference:,
          filters: filter && '1',
          locales: filter&.locales&.to_a,
          plan_ids: filter&.plan_ids&.map(&:to_s),
          customization_filter: (CUSTOMIZATION_FILTERS[filter.customization] if filter),
        )
      end

      # Today in UTC, as the HAML page takes it, when the request names no date.
      #: () -> Date
      private def requested_invoice_date
        return Time.zone.today unless connect_request.has_invoice_date?

        Date.iso8601(connect_request.invoice_date)
      rescue Date::Error
        raise ConnectRpcRails::Error.new(:invalid_argument, "invoice_date #{connect_request.invoice_date} is no date")
      end
    end
  end
end
