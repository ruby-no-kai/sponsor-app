# frozen_string_literal: true

require 'rails_helper'

RSpec.describe Api::Public::ApplicationController do
  it 'refuses to read the session or cookies, which shared answers must not depend on' do
    controller = described_class.new

    expect { controller.send(:session) }.to raise_error(described_class::VisitorStateRead)
    expect { controller.send(:cookies) }.to raise_error(described_class::VisitorStateRead)
  end
end
