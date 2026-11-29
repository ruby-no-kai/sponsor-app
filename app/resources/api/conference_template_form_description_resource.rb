# typed: strict
# frozen_string_literal: true

module Api
  class ConferenceTemplateFormDescriptionResource < Api::ApplicationResource
    with_protobuf Rk::SponsorApp::FormDescriptionInput do
      attributes :locale

      FormDescription::MARKDOWN_FIELDS.each do |field|
        attribute(field) { |form_description| form_description[field].to_s }
      end

      attribute(:fallback_options) do |form_description|
        form_description.fallback_options.options.map { Api::FallbackOptionResource.new(it).as_protobuf }
      end
    end
  end
end
