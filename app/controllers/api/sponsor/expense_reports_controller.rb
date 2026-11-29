# typed: strict
# frozen_string_literal: true

module Api
  module Sponsor
    class ExpenseReportsController < Api::Sponsor::ApplicationController
      include Api::Sponsor::ExpenseReportLookup

      authorize :sponsorship
      #: () -> Rk::SponsorApp::GetExpenseReportResponse
      def get_expense_report
        report = expense_report_of(custom_sponsorship)

        Rk::SponsorApp::GetExpenseReportResponse.new(report: expense_report_message(report))
      end

      authorize :sponsorship
      #: () -> Rk::SponsorApp::CalculateExpenseReportResponse
      def calculate_expense_report
        Rk::SponsorApp::CalculateExpenseReportResponse.new(
          calculation: ExpenseReportCalculationResource.new(custom_sponsorship).as_protobuf,
        )
      end

      authorize :sponsorship
      #: () -> Rk::SponsorApp::CreateExpenseReportResponse
      def create_expense_report
        sponsorship = custom_sponsorship
        report = sponsorship.expense_report
        unless report
          begin
            report = ExpenseReport.create!(sponsorship:)
          rescue ActiveRecord::RecordNotUnique, ActiveRecord::RecordInvalid => e
            # A concurrent call started it first, caught by the unique index or, once that call has
            # committed, by the uniqueness validation.
            raise if e.is_a?(ActiveRecord::RecordInvalid) && !e.record.errors.of_kind?(:sponsorship_id, :taken)

            report = expense_report_of(sponsorship.reload)
          end
        end

        Rk::SponsorApp::CreateExpenseReportResponse.new(report: expense_report_message(report))
      end
    end
  end
end
