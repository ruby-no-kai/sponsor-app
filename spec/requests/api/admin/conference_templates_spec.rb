# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'AdminService conference templates', type: :request do
  let(:staff) { FactoryBot.create(:staff) }
  let(:restricted_staff) { FactoryBot.create(:staff, restricted_repos: ['ruby-no-kai/rubykaigi-admitted']) }

  let(:source) do
    FactoryBot.create(
      :conference,
      name: 'RubyKaigi 2026',
      slug: 'rubykaigi2026',
      contact_email_address: 'sponsorships@rubykaigi.example.invalid',
      application_opens_at: Time.utc(2026, 1, 15),
      application_closes_at: Time.utc(2026, 3, 1),
      no_plan_allowed: false,
      booth_capacity: 30,
      additional_attendees_registration_open: true,
      hidden: true,
      allow_restricted_access: true,
      github_repo: 'ruby-no-kai/rubykaigi-admitted@master:data/year_2026/sponsors.yml',
      github_repo_images_path: 'images',
      tito_slug: 'rubykaigi/2026',
      tito_booth_paid_flat_discount_amount: BigDecimal('15000.5'),
    )
  end

  def fallback_options(*plans)
    Rk::SponsorApp::Internal::FallbackOptions.new(options: [
      Rk::SponsorApp::Internal::FallbackOption.new(
        value: 'lower',
        name: 'A lower plan',
        conditions: [Rk::SponsorApp::Internal::FallbackOption::Condition.new(plans:)],
        priority_human: ['Gold'],
      ),
    ])
  end

  def template_of(conference)
    connect_call(
      connect_method('AdminService', 'GetConferenceTemplate'),
      Rk::SponsorApp::AdminGetConferenceTemplateRequest.new(conference_slug: conference.slug),
    ).template
  end

  describe 'GetConferenceTemplate' do
    let(:rpc) { connect_method('AdminService', 'GetConferenceTemplate') }
    let(:request_message) { Rk::SponsorApp::AdminGetConferenceTemplateRequest.new(conference_slug: source.slug) }

    before do
      FactoryBot.create(:plan, conference: source, name: 'Gold', rank: 2, closes_at: Time.utc(2026, 2, 1), booth_size: nil)
      FactoryBot.create(
        :plan,
        conference: source, name: 'Ruby', rank: 1, summary: 'Ruby sponsor', price_text: '3,000,000 JPY', price: 3_000_000,
        price_booth: 500_000.5, capacity: 4, number_of_guests: 6, booth_size: 2, words_limit: 200, auto_acceptance: false,
        talkable: true,
      )
      FactoryBot.create(:form_description, conference: source, locale: 'ja', fallback_options: fallback_options('Ruby'))
      FactoryBot.create(:form_description, conference: source, locale: 'en', sponsor_event_help: 'Host an event')
    end

    context 'with a staff session' do
      before { sign_in_staff(staff) }

      it 'carries the settings without the dates, Ti.to event and GitHub paths' do
        conference = connect_call(rpc, request_message).template.conference

        expect(conference).to have_attributes(
          name: 'RubyKaigi 2026',
          slug: 'rubykaigi2026',
          contact_email_address: 'sponsorships@rubykaigi.example.invalid',
          no_plan_allowed: false,
          booth_capacity: 30,
          additional_attendees_registration_open: true,
          hidden: true,
          allow_restricted_access: true,
          tito_booth_paid_flat_discount_amount: '15000.5',
        )
        %i[
          application_opens_at application_closes_at amendment_closes_at event_submission_starts_at
          ticket_distribution_starts_at pass_retraction_disables_at github_repo github_repo_images_path tito_slug
        ].each { expect(conference.public_send(:"has_#{it}?")).to be(false), it.to_s }
      end

      it 'carries the plans by rank, without their closing time' do
        plans = connect_call(rpc, request_message).template.plans

        expect(plans.map(&:name)).to eq(%w[Ruby Gold])
        expect(plans.first).to have_attributes(
          rank: 1, summary: 'Ruby sponsor', price_text: '3,000,000 JPY', price: '3000000.0', price_booth: '500000.5',
          capacity: 4, number_of_guests: 6, booth_size: 2, words_limit: 200, auto_acceptance: false, talkable: true,
        )
        expect(plans.map(&:has_closes_at?)).to eq([false, false])
        expect(plans.last.has_booth_size?).to be(false)
      end

      it 'carries the form descriptions by locale, with their fallback options' do
        descriptions = connect_call(rpc, request_message).template.form_descriptions

        expect(descriptions.map(&:locale)).to eq(%w[en ja])
        expect(descriptions.first).to have_attributes(sponsor_event_help: 'Host an event', head: "- Head en #{source.id}")
        expect(descriptions.last.fallback_options.sole).to have_attributes(
          value: 'lower', name: 'A lower plan', priority_human: ['Gold'],
        )
        expect(descriptions.last.fallback_options.sole.conditions.sole.plans).to eq(['Ruby'])
      end

      it 'answers a GET with the same template' do
        expect(connect_call(rpc, request_message, via: :get)).to eq(connect_call(rpc, request_message))
      end
    end

    it 'answers permission_denied to restricted staff for a conference they are not admitted to' do
      source.update!(github_repo: 'ruby-no-kai/rubykaigi-other@master:data/sponsors.yml')
      sign_in_staff(restricted_staff)

      expect(connect_call(rpc, request_message)).to have_attributes(status: 403, code: 'permission_denied')
    end

    it 'answers unauthenticated without a staff session' do
      expect(connect_call(rpc, request_message)).to have_attributes(status: 401, code: 'unauthenticated')
    end
  end

  describe 'CreateConferenceFromTemplate' do
    let(:rpc) { connect_method('AdminService', 'CreateConferenceFromTemplate') }

    def template(conference: {}, plans: nil, form_descriptions: nil)
      Rk::SponsorApp::ConferenceTemplate.new(
        conference: Rk::SponsorApp::ConferenceInput.new(
          name: 'RubyKaigi 2027',
          slug: 'rubykaigi2027',
          contact_email_address: 'sponsorships@rubykaigi.example.invalid',
          booth_capacity: 30,
          tito_booth_paid_flat_discount_amount: '15000',
          **conference,
        ),
        plans: plans || [
          Rk::SponsorApp::PlanInput.new(
            name: 'Ruby', rank: 1, price_text: '3,000,000 JPY', price: '3000000', price_booth: '0', capacity: 4, words_limit: 200,
            number_of_guests: 6,
          ),
        ],
        form_descriptions: form_descriptions || [
          Rk::SponsorApp::FormDescriptionInput.new(
            locale: 'en',
            head: '**Welcome**',
            fallback_options: [
              Rk::SponsorApp::FallbackOption.new(
                value: 'lower',
                name: 'A lower plan',
                conditions: [Rk::SponsorApp::FallbackOption::Condition.new(plans: ['Ruby'])],
              ),
            ],
          ),
        ],
      )
    end

    def request_with(input) = Rk::SponsorApp::AdminCreateConferenceFromTemplateRequest.new(input:)

    context 'with a staff session' do
      before { sign_in_staff(staff) }

      it 'creates the conference with its plans and form descriptions' do
        response_message = connect_call(rpc, request_with(template))

        conference = Conference.find_by!(slug: 'rubykaigi2027')
        expect(response_message.conference.conference).to have_attributes(slug: 'rubykaigi2027', name: 'RubyKaigi 2027')
        expect(conference).to have_attributes(booth_capacity: 30, tito_booth_paid_flat_discount_amount: BigDecimal('15000'))
        expect(conference.reception_key).to be_present
        expect(conference.plans.sole).to have_attributes(name: 'Ruby', capacity: 4, price: BigDecimal('3000000'))
        form_description = conference.form_descriptions.sole
        expect(form_description).to have_attributes(locale: 'en', head_html: "<p><strong>Welcome</strong></p>\n")
        expect(form_description.fallback_options.options.sole.conditions.sole.plans.to_a).to eq(['Ruby'])
      end

      it 'creates a conference configured as the one its template came from' do
        FactoryBot.create(:plan, conference: source, name: 'Ruby', rank: 1)
        FactoryBot.create(:plan, conference: source, name: 'Gold', rank: 2, booth_size: nil)
        FactoryBot.create(:form_description, conference: source, locale: 'ja', fallback_options: fallback_options('Ruby', 'Gold'))
        exported = template_of(source)
        exported.conference.name = 'RubyKaigi 2027'
        exported.conference.slug = 'rubykaigi2027'

        connect_call(rpc, request_with(exported))

        expect(template_of(Conference.find_by!(slug: 'rubykaigi2027'))).to eq(exported)
      end

      it 'answers invalid_argument naming the field of the plan breaking a rule' do
        error = connect_call(rpc, request_with(template(plans: [
          template.plans.first,
          Rk::SponsorApp::PlanInput.new(name: 'Gold', rank: 2, price_text: 'na', price: '0', price_booth: '0', capacity: 4, number_of_guests: 1, words_limit: 1),
          Rk::SponsorApp::PlanInput.new(name: 'Silver', rank: 3, price_text: 'na', price: '0', price_booth: '0', capacity: 4, number_of_guests: 1, booth_size: 1),
        ])))

        expect(error).to have_attributes(status: 400, code: 'invalid_argument')
        expect(bad_request_of(error).field_violations.map(&:field)).to eq(['input.plans[2].wordsLimit'])
      end

      it 'creates nothing when a fallback option names a plan the template lacks, naming its field as a binary request spells it' do
        input = template
        input.form_descriptions.first.fallback_options.first.conditions.first.plans.replace(['Platinum'])

        error = connect_call(rpc, request_with(input), codec: :proto)

        expect(problem_type_of(error)).to eq('invalid-record')
        expect(bad_request_of(error).field_violations.map(&:field))
          .to eq(['input.form_descriptions[0].fallback_options'])
        expect(Plan.where(name: 'Ruby')).to be_empty
        expect(Conference.exists?(slug: 'rubykaigi2027')).to be(false)
      end

      it 'answers the invalid-record problem on the slug when another conference has it' do
        error = connect_call(rpc, request_with(template(conference: {slug: source.slug})))

        expect(problem_type_of(error)).to eq('invalid-record')
        expect(bad_request_of(error).field_violations.map(&:field)).to eq(['input.conference.slug'])
      end

      it 'answers invalid_argument for two form descriptions in one locale' do
        error = connect_call(rpc, request_with(template(form_descriptions: [
          Rk::SponsorApp::FormDescriptionInput.new(locale: 'en'),
          Rk::SponsorApp::FormDescriptionInput.new(locale: 'en'),
        ])))

        expect(error).to have_attributes(status: 400, code: 'invalid_argument')
        expect(bad_request_of(error).field_violations.map(&:field)).to eq(['input.formDescriptions'])
      end

      it 'answers invalid_argument for a template without conference settings' do
        error = connect_call(rpc, request_with(Rk::SponsorApp::ConferenceTemplate.new))

        expect(bad_request_of(error).field_violations.map(&:field)).to eq(['input.conference'])
      end
    end

    it 'answers permission_denied to restricted staff' do
      sign_in_staff(restricted_staff)

      expect(connect_call(rpc, request_with(template))).to have_attributes(status: 403, code: 'permission_denied')
      expect(Conference.exists?(slug: 'rubykaigi2027')).to be(false)
    end
  end
end
