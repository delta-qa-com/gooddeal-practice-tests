# What every Vision test shares: the guard on the key, the application, the run, the two sizes.
require_relative "run"

module GoodDealVision
  # Without a key the Vision tests are skipped, with this message.
  SKIP = if ENV["DELTAQA_API_KEY"].to_s.strip.empty?
           "Vision tests are off: set DELTAQA_API_KEY=dqa_… to run them " \
             "(and DELTAQA_SERVER_URL for a server other than the SaaS)."
         else
           false
         end

  # Opens the Vision test of one journey on `target` (what the test drives) and runs the block. Each check is sent
  # to Delta-QA as the test goes: nothing closes the Vision test, and the test does not wait for Delta-QA's result.
  # `npx @delta-qa/vision wait --commit <sha>` reads it once every test has run.
  def self.open(target, id, name, &block)
    # Required here: without a key, the SDK need not be installed.
    require "delta_qa/vision"
    # Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test.
    DeltaQa::Vision.open(target, id: "ruby-playwright/#{id}", name: "#{name} (ruby-playwright)", app: "GoodDeal playground",
                                 # Each page is taken twice: on a laptop screen and on a phone.
                                 sizes: [DeltaQa::Vision::Size.new(1280, 800), DeltaQa::Vision::Size.new(390, 844)],
                                 **GoodDealRun.read, &block)
  end
end
