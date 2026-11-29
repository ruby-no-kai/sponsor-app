# typed: strict
# frozen_string_literal: true

module Api
  module Admin
    class PlansController < Api::Admin::ApplicationController
      authorize :conference
      #: () -> Rk::SponsorApp::AdminListPlansResponse
      def list_plans
        plans = conference.plans.with_active_sponsorship_count.order(rank: :asc, id: :asc)

        Rk::SponsorApp::AdminListPlansResponse.new(plans: plans.map { admin_plan_message(it) })
      end

      authorize :conference
      #: () -> Rk::SponsorApp::AdminGetPlanResponse
      def get_plan
        Rk::SponsorApp::AdminGetPlanResponse.new(plan: admin_plan_message(find_plan))
      end

      authorize :conference
      #: () -> Rk::SponsorApp::AdminCreatePlanResponse
      def create_plan
        plan = conference.plans.build
        save_input!(plan)

        Rk::SponsorApp::AdminCreatePlanResponse.new(plan: admin_plan_message(plan))
      end

      authorize :conference
      #: () -> Rk::SponsorApp::AdminUpdatePlanResponse
      def update_plan
        plan = find_plan
        save_input!(plan)

        Rk::SponsorApp::AdminUpdatePlanResponse.new(plan: admin_plan_message(plan))
      end

      #: () -> Plan
      private def find_plan
        plan_id = connect_request.plan_id #: Integer
        conference.plans.with_active_sponsorship_count.find_by(id: plan_id) || raise(Errors::NotFound.new(
          detail: "The conference #{conference.slug.inspect} has no plan #{plan_id}.",
        ))
      end

      # A validation failure raises ActiveRecord::RecordInvalid, which is answered as
      # Errors::InvalidRecord on the input's fields.
      #: (Plan) -> void
      private def save_input!(plan)
        input = connect_request.input #: Rk::SponsorApp::PlanInput
        plan.update!(InputAttributes.slice(
          input,
          :name, :rank, :summary, :price_text, :price, :price_booth, :capacity, :number_of_guests, :booth_size,
          :words_limit, :auto_acceptance, :talkable, :closes_at,
        ))
      end

      #: (Plan) -> Rk::SponsorApp::AdminPlan
      private def admin_plan_message(plan)
        Api::AdminPlanResource.new(plan).as_protobuf
      end
    end
  end
end
