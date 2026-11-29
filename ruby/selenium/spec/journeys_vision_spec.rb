# The four journeys of the store with Delta-QA Vision: a picture of the page at each step, two sizes, one verdict.
# They run only when DELTAQA_API_KEY is set; without it they are skipped.
RSpec.describe "GoodDeal with Selenium and Delta-QA Vision", skip: GoodDealVision::SKIP do
  Journeys::ALL.each do |journey, id, name|
    it name do
      GoodDealVision.open(driver, id, name) { |vision| send(journey, vision) }
    end
  end
end
