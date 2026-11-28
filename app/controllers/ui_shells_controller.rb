# typed: strict
# frozen_string_literal: true

# Serves the built SPA's index.html. Its assets live in public/_ui/ under hashed names, which the
# static file server caches for a year, so the page naming them must be revalidated on every load.
class UiShellsController < ApplicationController
  # Where the Dockerfile puts the ui/ build's index.html, out of public/.
  SHELL_PATH = Rails.root.join('ui/dist/index.html') #: Pathname

  #: () -> void
  def show
    raise ActionController::RoutingError, 'the SPA is not built' unless SHELL_PATH.file?

    response.headers['Cache-Control'] = 'no-cache'
    send_file SHELL_PATH, type: 'text/html; charset=utf-8', disposition: 'inline'
  end
end
