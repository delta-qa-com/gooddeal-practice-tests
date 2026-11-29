require "ferrum"
require_relative "support/journeys"
require_relative "support/vision"

# The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store.
BASE_URL = ENV.fetch("PLAYGROUND_URL", "https://delta-qa.com/playground/").sub(%r{/?\z}, "/")

RSpec.configure do |config|
  config.include Journeys

  # A fresh Chrome per test: the cart lives in the browser tab, so each test starts with an empty one.
  config.around do |example|
    # timeout: each reading of the Vision SDK in the page is bounded by it, longer than Ferrum's 5 seconds.
    @browser = Ferrum::Browser.new(window_size: [1280, 800], timeout: 30, headless: ENV["HEADED"] != "1",
                                   browser_options: { "force-device-scale-factor" => "1" }) # Vision takes pages at density 1
    example.run
  ensure
    @browser&.quit
  end
end
