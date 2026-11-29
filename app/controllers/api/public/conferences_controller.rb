# typed: strict
# frozen_string_literal: true

module Api
  module Public
    class ConferencesController < Api::Public::ApplicationController
      authorize :public
      #: () -> Rk::SponsorApp::ListOpenConferencesResponse
      def list_open_conferences
        conferences = Conference.application_open.publicly_visible.order(id: :asc)

        Rk::SponsorApp::ListOpenConferencesResponse.new(
          conferences: conferences.map { Api::ConferenceResource.new(it).as_protobuf },
        )
      end
    end
  end
end
