require "selenium-webdriver"
require_relative "support/journeys"
require_relative "support/vision"

# The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store.
BASE_URL = ENV.fetch("PLAYGROUND_URL", "https://delta-qa.com/playground/").sub(%r{/?\z}, "/")

RSpec.configure do |config|
  config.include Journeys

  # A fresh Chrome per test: the cart lives in the browser tab, so each test starts with an empty one.
  config.around do |example|
    args = ["--window-size=1280,800", "--force-device-scale-factor=1"] # Vision takes pages at density 1
    args << "--headless=new" unless ENV["HEADED"] == "1"
    @driver = Selenium::WebDriver.for(:chrome, options: Selenium::WebDriver::Chrome::Options.new(args: args))
    example.run
  ensure
    @driver&.quit
  end
end
