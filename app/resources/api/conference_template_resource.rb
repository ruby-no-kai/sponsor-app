# typed: strict
# frozen_string_literal: true

module Api
  class ConferenceTemplateResource < Api::ApplicationResource
    with_protobuf Rk::SponsorApp::ConferenceTemplate do
      one :conference, source: proc { self }, resource: Api::ConferenceTemplateConferenceResource
      many :plans, proc { |plans| plans.order(rank: :asc, id: :asc) }, resource: Api::ConferenceTemplatePlanResource
      many :form_descriptions, proc { |descriptions| descriptions.order(:locale) },
        resource: Api::ConferenceTemplateFormDescriptionResource
    end
  end
end
