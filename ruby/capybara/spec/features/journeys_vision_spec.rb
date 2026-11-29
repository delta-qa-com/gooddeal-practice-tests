# The four journeys of the store with Delta-QA Vision: a picture of the page at each step, two sizes, one verdict.
# They run only when DELTAQA_API_KEY is set; without it they are skipped.
RSpec.describe "GoodDeal with Capybara and Delta-QA Vision", type: :feature, skip: GoodDealVision::SKIP do
  Journeys::ALL.each do |journey, id, name|
    it name do
      # `page` is the Capybara session: the SDK drives the browser under it.
      GoodDealVision.open(page, id, name) { |vision| send(journey, vision) }
    end
  end
end
