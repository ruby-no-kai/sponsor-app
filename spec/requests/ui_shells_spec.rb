# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'UI shell', type: :request do
  it 'serves the built index.html for revalidation on every load' do
    Dir.mktmpdir do |dir|
      shell = Pathname(dir).join('index.html')
      shell.write('<!doctype html><div id="root"></div>')
      stub_const('UiShellsController::SHELL_PATH', shell)

      get '/_ui/shell'

      expect(response).to have_http_status(:ok)
      expect(response.media_type).to eq('text/html')
      expect(response.headers['Cache-Control']).to eq('no-cache')
      expect(response.body).to eq('<!doctype html><div id="root"></div>')
    end
  end

  it 'answers not found while the SPA is not built' do
    stub_const('UiShellsController::SHELL_PATH', Pathname('/nonexistent.invalid/index.html'))

    get '/_ui/shell'

    expect(response).to have_http_status(:not_found)
  end
end
