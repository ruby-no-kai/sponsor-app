# typed: strict
# frozen_string_literal: true

# The locale texts PublicService.GetTranslations serves to the sponsor area, flattened to dotted
# keys such as "layouts.application.login". Only the scopes listed here leave the server, which
# keeps staff and mailer texts out.
module SponsorTranslations
  SCOPES = [
    # Shell
    'layouts.application',
    'root.index',
    'sessions.new',
    'sessions.create',
    'conferences.index',
    'sponsorships.show',
    'activerecord.attributes.expense_report/status',

    # Applications
    'sponsorships.new',
    'sponsorships.edit',
    'sponsorships.form',
    'sponsorships.closed',
    'sponsorships.create',
    'activerecord.attributes.sponsorship',
    'activerecord.attributes.sponsorship/note',
    'activerecord.attributes.sponsorship/customization_request',
    'activerecord.attributes.sponsorship/billing_request',
    'activerecord.attributes.contact',
    'helpers.label.sponsorship',

    # Exhibitions and events
    'exhibitions',
    'sponsor_events',
    'views.sponsor_events',
    'activerecord.attributes.exhibition',
    'activerecord.attributes.sponsor_event',

    # Broadcasts and passes
    'broadcasts',
    'pass_redemptions',
    'pass_retractions',

    # Expense reports
    'expense_reports.show',
  ].freeze #: Array[String]

  @revisions = {} #: Hash[String, String]

  # Every scope's texts in the locale, each missing one given in English as I18n's fallback would.
  #: (String) -> Hash[String, String]
  def self.for(locale)
    translations = {} #: Hash[String, String]
    SCOPES.each do |scope|
      english = Must.be_a(I18n.t(scope, locale: :en, raise: true), Hash)
      localized = Must.be_a(I18n.t(scope, locale:, raise: true), Hash)
      flatten(scope, english.deep_merge(localized), translations)
    end
    translations
  end

  # Digest of what PublicService.GetTranslations answers for the locale. Requests name it, so a shared
  # cache keeps the texts of each revision apart. Computed once per process unless code reloads.
  #: (String) -> String
  def self.revision(locale)
    return digest(locale) if Rails.application.config.enable_reloading

    @revisions[locale] ||= digest(locale)
  end

  #: (String) -> String
  private_class_method def self.digest(locale)
    Digest::SHA256.hexdigest(JSON.generate([Rails.application.config.x.org_name, self.for(locale)])).first(16)
  end

  #: (String, untyped, Hash[String, String]) -> void
  private_class_method def self.flatten(key, value, translations)
    case value
    when Hash
      value.each { |name, child| flatten("#{key}.#{name}", child, translations) }
    when String
      translations[key] = value
    else
      raise ArgumentError, "#{key} holds a #{value.class}, and translations are strings only"
    end
  end
end
