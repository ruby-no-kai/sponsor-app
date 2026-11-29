# typed: strict
# frozen_string_literal: true

module Api
  # A plan as a ConferenceTemplate carries it, without its closing time.
  class ConferenceTemplatePlanResource < Api::ApplicationResource
    with_protobuf Rk::SponsorApp::PlanInput do
      attribute(:closes_at, if: proc { false }) { nil }
      attributes :name, :rank, :capacity, :number_of_guests, :auto_acceptance
      attributes :summary, if: proc { |plan| plan.summary.present? }
      attributes :booth_size, if: proc { |plan| plan.booth_size }
      attributes :words_limit, if: proc { |plan| plan.words_limit }
      attribute(:price_text) { |plan| plan.price_text.to_s }
      attribute(:price) { |plan| plan.price.to_s }
      attribute(:price_booth) { |plan| plan.price_booth.to_s }
      attribute(:talkable, &:talkable?)
    end
  end
end
