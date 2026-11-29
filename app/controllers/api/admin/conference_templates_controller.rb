# typed: strict
# frozen_string_literal: true

module Api
  module Admin
    class ConferenceTemplatesController < Api::Admin::ApplicationController
      include Api::Admin::ConferenceInputAttributes

      authorize :conference
      #: () -> Rk::SponsorApp::AdminGetConferenceTemplateResponse
      def get_conference_template
        Rk::SponsorApp::AdminGetConferenceTemplateResponse.new(
          template: Api::ConferenceTemplateResource.new(conference).as_protobuf,
        )
      end

      # As CreateConference, restricted staff may not create a conference.
      authorize :unrestricted_staff
      #: () -> Rk::SponsorApp::AdminCreateConferenceFromTemplateResponse
      def create_conference_from_template
        template = connect_request.input #: Rk::SponsorApp::ConferenceTemplate
        conference_input = Must.expect(template.conference) #: Rk::SponsorApp::ConferenceInput
        conference = Conference.new(conference_input_attributes(conference_input))

        begin
          ActiveRecord::Base.transaction do
            save_part!(conference, 'conference', Rk::SponsorApp::ConferenceInput)
            # The form descriptions' fallback options name plans, so the plans go first.
            template.plans.each_with_index do |input, index|
              save_part!(conference.plans.build(plan_input_attributes(input)), "plans[#{index}]", Rk::SponsorApp::PlanInput)
            end
            template.form_descriptions.each_with_index do |input, index|
              save_part!(
                conference.form_descriptions.build(form_description_input_attributes(input)),
                "form_descriptions[#{index}]",
                Rk::SponsorApp::FormDescriptionInput,
              )
            end
          end
        rescue ActiveRecord::RecordNotUnique
          # Only a concurrent save gets past the slug's uniqueness validation.
          raise Errors::Conflict.new(detail: "Another conference has the slug #{conference_input.slug.inspect}.")
        end

        application_form_url = new_user_conference_sponsorship_url(conference, **{invite_code: conference.invite_code}.compact)
        Rk::SponsorApp::AdminCreateConferenceFromTemplateResponse.new(
          conference: Api::AdminConferenceResource.new(conference, params: {application_form_url:}).as_protobuf,
        )
      end

      # Saves one record of the template, answering its validation errors on the template's field
      # that holds it, such as "input.plans[2]".
      #: (ActiveRecord::Base, String, singleton(Google::Protobuf::AbstractMessage)) -> void
      private def save_part!(record, path, input_class)
        record.save!
      rescue ActiveRecord::RecordInvalid
        json_names = ConnectRpcRails::Codec::Json == connect_codec
        field_path = json_names ? path.sub(/\A[a-z_]+/) { it.camelize(:lower) } : path
        raise Errors::InvalidRecord.new(record:, input_class:, field_prefix: "input.#{field_path}", json_names:)
      end
    end
  end
end
