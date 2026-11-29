require "playwright"
require "playwright/test"
require_relative "support/journeys"
require_relative "support/vision"

# The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store.
BASE_URL = ENV.fetch("PLAYGROUND_URL", "https://delta-qa.com/playground/").sub(%r{/?\z}, "/")

# playwright-ruby-client drives the Node.js Playwright driver of the same version: PLAYWRIGHT_CLI names it,
# else npx fetches it. The browser is the Google Chrome of the machine: nothing to download.
PLAYWRIGHT_CLI = ENV.fetch("PLAYWRIGHT_CLI", "npx --yes playwright@1.65.0")

RSpec.configure do |config|
  config.include Playwright::Test::Matchers
  config.include Journeys

  # A fresh browser per test: the cart lives in the browser tab, so each test starts with an empty one.
  config.around do |example|
    Playwright.create(playwright_cli_executable_path: PLAYWRIGHT_CLI) do |playwright|
      playwright.chromium.launch(channel: "chrome", headless: ENV["HEADED"] != "1") do |browser|
        # A laptop screen at density 1: Vision takes pages at a device pixel ratio of 1.
        context = browser.new_context(baseURL: BASE_URL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: "en-US")
        @page = context.new_page
        example.run
      end
    end
  end
end
