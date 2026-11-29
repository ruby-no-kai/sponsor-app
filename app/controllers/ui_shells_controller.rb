# typed: strict
# frozen_string_literal: true

# Serves the built SPA's index.html. Its assets live in public/_ui/ under hashed names, which the
# static file server caches for a year, so the page naming them is revalidated on every load.
# Every visitor gets the same page, which CloudFront keeps for a minute.
class UiShellsController < ActionController::Base # rubocop:disable Rails/ApplicationController -- it sets the locale cookie and reads the session
  include VisitorIndependent

  # Where the Dockerfile puts the ui/ build's index.html, out of public/.
  SHELL_PATH = Rails.root.join('ui/dist/index.html') #: Pathname

  # How long CloudFront serves the page before revalidating it, which bounds how long a deploy
  # takes to reach every visitor.
  SHARED_MAX_AGE = 1.minute #: ActiveSupport::Duration

  #: () -> void
  def show
    raise ActionController::RoutingError, 'the SPA is not built' unless SHELL_PATH.file?

    shell = File.binread(SHELL_PATH)
    # A browser revalidates on every load and CloudFront keeps it for SHARED_MAX_AGE. no-cache would stop both.
    expires_in 0, public: true, 's-maxage': SHARED_MAX_AGE.to_i
    return unless stale?(strong_etag: Digest::SHA256.hexdigest(shell))

    render body: shell, content_type: 'text/html; charset=utf-8'
  end
end
