require "capybara/rspec"
require "selenium-webdriver"
require_relative "support/journeys"
require_relative "support/vision"

# The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store.
Capybara.app_host = ENV.fetch("PLAYGROUND_URL", "https://delta-qa.com/playground/").sub(%r{/?\z}, "/")
Capybara.run_server = false
Capybara.default_max_wait_time = 10
# Buttons named by their aria-label, such as "Increase quantity", are found by that name.
Capybara.enable_aria_label = true

Capybara.register_driver :gooddeal_chrome do |app|
  args = ["--window-size=1280,800", "--force-device-scale-factor=1"] # Vision takes pages at density 1
  args << "--headless=new" unless ENV["HEADED"] == "1"
  Capybara::Selenium::Driver.new(app, browser: :chrome, options: Selenium::WebDriver::Chrome::Options.new(args: args))
end
Capybara.default_driver = :gooddeal_chrome

RSpec.configure do |config|
  config.include Journeys, type: :feature
  # A fresh Chrome per test, so that each one starts signed out with an empty cart (it lives in the browser tab).
  # Quitting also spares Capybara's reset, whose storage clearing recent Chrome versions refuse.
  config.after(type: :feature) { Capybara.current_session.driver.quit }
end
