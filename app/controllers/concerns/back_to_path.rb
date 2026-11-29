# typed: strict
# frozen_string_literal: true

module BackToPath
  # A path on this site to return to after signing in, or nil when the value could lead off-site,
  # as a leading "//" or "///" does in a browser.
  #: (untyped) -> String?
  private def safe_back_to(value)
    return unless value.is_a?(String) && value.start_with?('/') && !value.start_with?('//')

    uri = Addressable::URI.parse(value)
    value if uri && uri.host.nil? && uri.scheme.nil?
  rescue Addressable::URI::InvalidURIError
    nil
  end
end
