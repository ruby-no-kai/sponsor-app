# frozen_string_literal: true

require 'rails_helper'

RSpec.describe 'UI shell', type: :request do
  let(:dir) { Pathname(Dir.mktmpdir) }

  before do
    shell = dir.join('index.html')
    shell.write('<!doctype html><div id="root"></div>')
    stub_const('UiShellsController::SHELL_PATH', shell)
  end

  after { FileUtils.remove_entry(dir) }

  it 'serves the built index.html, which browsers revalidate on every load and CloudFront keeps a minute' do
    get '/_ui/shell'

    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq('text/html')
    expect(response.headers['Cache-Control']).to eq('max-age=0, public, s-maxage=60')
    expect(response.headers['ETag']).to be_present
    expect(response.body).to eq('<!doctype html><div id="root"></div>')
  end

  it 'answers a revalidation of the same build not modified' do
    get '/_ui/shell'
    etag = response.headers['ETag']

    get '/_ui/shell', headers: {'If-None-Match' => etag}

    expect(response).to have_http_status(:not_modified)
    expect(response.body).to be_empty
  end

  it 'answers a viewer CloudFront places in Japan alike, setting no cookie' do
    get '/_ui/shell', headers: {'CloudFront-Viewer-Country' => 'JP'}

    expect(response).to have_http_status(:ok)
    expect(response.headers['Set-Cookie']).to be_blank
  end

  context 'with forgery protection on, as in production' do
    around do |example|
      ActionController::Base.allow_forgery_protection = true
      example.run
    ensure
      ActionController::Base.allow_forgery_protection = false
    end

    it 'serves the shell without reading the session' do
      get '/_ui/shell'

      expect(response).to have_http_status(:ok)
    end
  end

  it 'answers not found while the SPA is not built' do
    stub_const('UiShellsController::SHELL_PATH', Pathname('/nonexistent.invalid/index.html'))

    get '/_ui/shell'

    expect(response).to have_http_status(:not_found)
  end
end
