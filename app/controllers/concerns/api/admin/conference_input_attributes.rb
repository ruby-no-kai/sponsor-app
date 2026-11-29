# typed: strict
# frozen_string_literal: true

module Api
  module Admin
    # The attributes that a conference's, a plan's and a form description's Inputs assign, for the
    # RPCs saving them one at a time and from a ConferenceTemplate alike.
    module ConferenceInputAttributes
      include Kernel

      #: (Rk::SponsorApp::ConferenceInput) -> Hash[Symbol, untyped]
      private def conference_input_attributes(input)
        {
          **InputAttributes.slice(
            input,
            :name, :slug, :contact_email_address, :application_opens_at, :application_closes_at, :amendment_closes_at,
            :event_submission_starts_at, :ticket_distribution_starts_at, :pass_retraction_disables_at, :no_plan_allowed,
            :booth_capacity, :additional_attendees_registration_open, :hidden, :allow_restricted_access, :github_repo,
            :github_repo_images_path, :tito_slug,
          ),
          tito_booth_paid_flat_discount_amount: BigDecimal(input.tito_booth_paid_flat_discount_amount),
        }
      end

      #: (Rk::SponsorApp::PlanInput) -> Hash[Symbol, untyped]
      private def plan_input_attributes(input)
        InputAttributes.slice(
          input,
          :name, :rank, :summary, :price_text, :price, :price_booth, :capacity, :number_of_guests, :booth_size,
          :words_limit, :auto_acceptance, :talkable, :closes_at,
        )
      end

      #: (Rk::SponsorApp::FormDescriptionInput) -> Hash[Symbol, untyped]
      private def form_description_input_attributes(input)
        {
          **InputAttributes.slice(
            input,
            :locale, :head, :plan_help, :booth_help, :policy_help, :ticket_help, :sponsor_event_help, :event_policy,
          ),
          fallback_options: internal_fallback_options(input.fallback_options),
        }
      end

      # Copied field by field, as the column's message is storage and free to differ from the API's.
      #: (Google::Protobuf::RepeatedField[Rk::SponsorApp::FallbackOption]) -> Rk::SponsorApp::Internal::FallbackOptions
      private def internal_fallback_options(options)
        Rk::SponsorApp::Internal::FallbackOptions.new(
          options: options.map do |option|
            Rk::SponsorApp::Internal::FallbackOption.new(
              value: option.value,
              name: option.name,
              conditions: option.conditions.map do |condition|
                Rk::SponsorApp::Internal::FallbackOption::Condition.new(
                  plans: condition.plans.to_a,
                  booth_request: condition.has_booth_request? ? condition.booth_request : nil,
                )
              end,
              priority_human: option.priority_human.to_a,
            )
          end,
        )
      end
    end
  end
end
