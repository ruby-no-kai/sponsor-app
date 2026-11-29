# typed: strict
# frozen_string_literal: true

module Api
  module Sponsor
    class ViewerController < Api::Sponsor::ApplicationController
      include BackToPath

      authorize :public
      #: () -> Rk::SponsorApp::GetViewerResponse
      def get_viewer
        signed_in = session_sponsorship_ids.any?
        viewer = SponsorViewer.new(
          email: (session[:email] if signed_in),
          staff: !current_staff_maybe.nil?,
          sponsorships: Sponsorship.includes(:conference).where(id: session_sponsorship_ids).not_withdrawn.order(id: :desc).to_a,
          locale: I18n.locale.to_s,
        )

        Rk::SponsorApp::GetViewerResponse.new(viewer: Api::SponsorViewerResource.new(viewer).as_protobuf)
      end

      authorize :public
      #: () -> Rk::SponsorApp::SendSignInLinkResponse
      def send_sign_in_link
        request_message = connect_request #: Rk::SponsorApp::SendSignInLinkRequest
        contact = Contact.find_by(kind: :primary, email: request_message.email)
        raise Errors::NotFound.new(detail: I18n.t('sessions.create.no_email_found')) unless contact

        back_to = safe_back_to(request_message.back_to)
        session[:back_to] = back_to if back_to

        token = SessionToken.create!(email: contact.email)
        SessionTokenMailer.with(token:).notify.deliver_now
        Rk::SponsorApp::SendSignInLinkResponse.new
      end

      # A staff session in the same cookie stays, as AdminService.SignOut keeps this one. The email
      # and the logos uploaded before applying belong to the contact, so they go too.
      authorize :public
      #: () -> Rk::SponsorApp::SignOutResponse
      def sign_out
        [:sponsorship_ids, :sponsorship_id, :session_token_id, :email, :asset_file_ids].each { session.delete(it) }
        Rk::SponsorApp::SignOutResponse.new
      end
    end
  end
end
