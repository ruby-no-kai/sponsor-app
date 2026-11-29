# typed: strict
# frozen_string_literal: true

require 'active_support/concern'

# Keeps a controller's answers free of per-visitor state, so a shared cache may serve them to
# anyone. Reading the session or cookies raises, and the session cookie is never written.
#
# @requires_ancestor: ActionController::Metal
module VisitorIndependent
  extend ActiveSupport::Concern

  # Raised when an action reads per-visitor state.
  class StateRead < StandardError; end

  included do
    before_action :skip_session
  end

  #: () -> untyped
  private def session = raise(StateRead, "#{self.class.name} must not read the session")

  #: () -> untyped
  private def cookies = raise(StateRead, "#{self.class.name} must not read cookies")

  #: () -> void
  private def skip_session
    request.session_options[:skip] = true
  end
end
