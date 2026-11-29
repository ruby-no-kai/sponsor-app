# typed: strict
# frozen_string_literal: true

module Api
  module Admin
    class FormDescriptionsController < Api::Admin::ApplicationController
      include Api::Admin::ConferenceInputAttributes

      authorize :conference
      #: () -> Rk::SponsorApp::AdminGetFormDescriptionResponse
      def get_form_description
        locale = connect_request.locale #: String

        Rk::SponsorApp::AdminGetFormDescriptionResponse.new(
          form_description: form_description_message(find_form_description(locale)),
        )
      end

      authorize :conference
      #: () -> Rk::SponsorApp::AdminCreateFormDescriptionResponse
      def create_form_description
        input = connect_request.input #: Rk::SponsorApp::FormDescriptionInput
        form_description = conference.form_descriptions.build
        save_input!(form_description, input)

        Rk::SponsorApp::AdminCreateFormDescriptionResponse.new(
          form_description: form_description_message(form_description),
        )
      end

      authorize :conference
      #: () -> Rk::SponsorApp::AdminUpdateFormDescriptionResponse
      def update_form_description
        locale = connect_request.locale #: String
        input = connect_request.input #: Rk::SponsorApp::FormDescriptionInput
        form_description = find_form_description(locale)
        save_input!(form_description, input)

        Rk::SponsorApp::AdminUpdateFormDescriptionResponse.new(
          form_description: form_description_message(form_description),
        )
      end

      #: (String) -> FormDescription
      private def find_form_description(locale)
        conference.form_descriptions.find_by(locale:) || raise(Errors::NotFound.new(
          detail: "The conference #{conference.slug.inspect} has no form description in #{locale.inspect}.",
        ))
      end

      # A validation failure raises ActiveRecord::RecordInvalid, which is answered as
      # Errors::InvalidRecord on the input's fields.
      #: (FormDescription, Rk::SponsorApp::FormDescriptionInput) -> void
      private def save_input!(form_description, input)
        form_description.assign_attributes(form_description_input_attributes(input))
        form_description.save!
      rescue ActiveRecord::RecordNotUnique
        raise Errors::Conflict.new(
          detail: "The conference #{conference.slug.inspect} already has a form description in #{input.locale.inspect}.",
        )
      end

      #: (FormDescription) -> Rk::SponsorApp::FormDescription
      private def form_description_message(form_description)
        Api::FormDescriptionResource.new(form_description).as_protobuf
      end
    end
  end
end
