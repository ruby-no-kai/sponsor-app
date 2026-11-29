# typed: strict
# frozen_string_literal: true

module Api
  # The settings a ConferenceTemplate carries, without the dates, Ti.to event and GitHub paths of
  # the edition it comes from.
  class ConferenceTemplateConferenceResource < Api::ApplicationResource
    with_protobuf Rk::SponsorApp::ConferenceInput do
      %i[
        application_opens_at application_closes_at amendment_closes_at event_submission_starts_at
        ticket_distribution_starts_at pass_retraction_disables_at github_repo github_repo_images_path tito_slug
      ].each { attribute(it, if: proc { false }) { nil } }

      attributes :name, :slug, :no_plan_allowed, :booth_capacity, :additional_attendees_registration_open, :hidden
      attribute(:contact_email_address) { |conference| conference.contact_email_address.to_s }
      attribute(:allow_restricted_access) { |conference| !!conference.allow_restricted_access }
      attribute(:tito_booth_paid_flat_discount_amount) do |conference|
        conference.tito_booth_paid_flat_discount_amount.to_s('F')
      end
    end
  end
end
