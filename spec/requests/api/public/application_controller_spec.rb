# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Api::Public::ApplicationController do
  it 'refuses to read the session or cookies, which shared answers must not depend on' do
    controller = described_class.new

    expect { controller.send(:session) }.to raise_error(VisitorIndependent::StateRead)
    expect { controller.send(:cookies) }.to raise_error(VisitorIndependent::StateRead)
  end
end
