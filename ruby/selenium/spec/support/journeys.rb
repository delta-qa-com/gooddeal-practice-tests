# The four journeys of the GoodDeal store, each a Vision test.
#
# Each journey walks the store as a shopper would and asserts what the shopper sees. At each step worth a
# picture, once the page shows what the assertions expect, it calls `vision.check(name)`: the page goes to
# Delta-QA. `ignore:` lists the zones that change on every run, as CSS selectors.
module Journeys
  ACCEPTED_CARD = "4242 4242 4242 4242"
  DECLINED_CARD = "4000 0000 0000 0002"

  # What Vision names each journey: the method, the id that recognises it across runs, the name shown.
  ALL = [
    [:order_tracksuit, "order-tracksuit", "Order a tracksuit"],
    [:declined_card, "declined-card", "Declined card"],
    [:contact_form, "contact-form", "Contact form"],
    [:sign_in, "sign-in", "Sign in"]
  ].freeze

  attr_reader :driver

  def url(path = "") = BASE_URL + path

  def wait_until(&block) = Selenium::WebDriver::Wait.new(timeout: 10).until(&block)

  # The element, once it is shown.
  def visible(id)
    wait_until do
      element = driver.find_element(id: id)
      element if element.displayed?
    rescue Selenium::WebDriver::Error::NoSuchElementError
      nil
    end
  end

  # The text of the element, once it contains `part`.
  def text_of(id, part)
    wait_until { driver.find_element(id: id).text.then { |text| text if text.include?(part) } }
  end

  def click_into_view(element)
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'})", element)
    element.click
  end

  # Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page.
  def add_tracksuit_to_cart
    driver.navigate.to(url("product?id=tech-fleece-tracksuit"))
    text_of("product-name", "Delta Tech Fleece Tracksuit")
    driver.find_element(css: 'input[name="size"][value="M"]').click
    driver.find_element(id: "add-to-cart").click
    text_of("added", "Added 1 × Delta Tech Fleece Tracksuit")
  end

  # Fills the checkout with a made-up address and the given test card.
  def fill_checkout(card_number)
    {
      "email" => "shopper@example.com", "full-name" => "Alex Martin", "address" => "12 Rue de la Paix",
      "city" => "Paris", "postal-code" => "75002", "card-name" => "Alex Martin", "card-number" => card_number,
      "card-expiry" => "12 / 30", "card-cvc" => "123"
    }.each do |id, value|
      field = driver.find_element(id: id)
      field.clear
      field.send_keys(value)
    end
    # The country is a list drawn in the page, not a native <select>.
    click_into_view(driver.find_element(id: "country"))
    wait_until { driver.find_element(xpath: '//*[@role="option"][normalize-space()="France"]').then { |o| o if o.displayed? } }.click
    expect(driver.find_element(id: "country").text).to eq("France")
    click_into_view(driver.find_element(id: "terms"))
  end

  def place_order = click_into_view(driver.find_element(id: "place-order"))

  # From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card.
  def order_tracksuit(vision)
    driver.navigate.to(url)
    expect(text_of("listing-title", "(14)")).to eq("Streetwear & Tracksuits (14)")
    vision.check("Home")

    driver.find_element(id: "search").send_keys("tracksuit", :enter)
    expect(text_of("search-status", "result")).to eq("2 results for “tracksuit”.")
    vision.check("Search results")

    driver.find_element(partial_link_text: "Delta Tech Fleece Tracksuit").click
    text_of("product-name", "Delta Tech Fleece Tracksuit")
    driver.find_element(id: "add-to-cart").click # no size chosen yet
    expect(visible("size-error").text).to eq("Please select a size.")
    vision.check("Product, size missing")

    # Size M, quantity 2: the radio sits on top of its label, so the input itself is clicked.
    driver.find_element(css: 'input[name="size"][value="M"]').click
    driver.find_element(css: '[aria-label="Increase quantity"]').click
    expect(driver.find_element(id: "quantity").attribute("value")).to eq("2")
    driver.find_element(id: "add-to-cart").click
    expect(visible("added").text).to include("Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.")
    vision.check("Product, added to the cart")

    driver.find_element(link_text: "View your cart").click
    visible("promo").send_keys("DEMO10")
    driver.find_element(css: '#promo-form button[type="submit"]').click
    expect(text_of("promo-message", "DEMO10")).to eq("DEMO10 applied: 10% off your products.")
    expect(driver.find_element(id: "cart-total").text).to eq("$324.00")
    vision.check("Cart with the promo code")

    driver.find_element(link_text: "Proceed to checkout").click
    place_order # nothing filled in
    expect(visible("error-summary").text).to start_with("Please check 11 fields")
    vision.check("Checkout, every error shown")

    fill_checkout(ACCEPTED_CARD)
    expect(driver.find_element(id: "place-order").text).to eq("Place order — $324.00")
    vision.check("Checkout, filled in")

    place_order
    visible("order")
    expect(driver.find_element(id: "order-title").text).to eq("Thank you, Alex!")
    # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
    expect(driver.find_element(id: "order-number").text).to match(/\AGD-\d{5}\z/)
    vision.check("Order confirmed", ignore: ["#order-number"])
  end

  # A declined card keeps the shopper on the checkout.
  def declined_card(vision)
    add_tracksuit_to_cart
    driver.navigate.to(url("checkout"))
    visible("email")
    fill_checkout(DECLINED_CARD)
    place_order
    expect(visible("payment-declined").text).to start_with("Your card was declined. Nothing was charged")
    expect(driver.current_url).to end_with("/checkout")
    vision.check("Card declined")
  end

  # Sends a message from the contact form.
  def contact_form(vision)
    driver.navigate.to(url("contact"))
    visible("contact-form")
    vision.check("Contact form")

    send = driver.find_element(css: '#contact-form button[type="submit"]')
    click_into_view(send) # nothing filled in
    expect(visible("error-summary").text).to start_with("Please check 4 fields")
    vision.check("Contact form, every error shown")

    driver.find_element(id: "contact-name").send_keys("Alex Martin")
    driver.find_element(id: "contact-email").send_keys("shopper@example.com")
    click_into_view(driver.find_element(css: 'input[name="topic"][value="A return"]'))
    driver.find_element(id: "contact-message").send_keys("I would like to return my tracksuit: the size is too small.")
    click_into_view(send)
    visible("contact-sent")
    expect(driver.find_element(id: "sent-name").text).to eq("Alex")
    # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
    expect(driver.find_element(id: "ticket-number").text).to match(/\AGD-T-\d{4}\z/)
    vision.check("Message sent", ignore: ["#ticket-number"])
  end

  # Signs in with the demo account.
  def sign_in(vision)
    driver.navigate.to(url("login"))
    visible("login-form")
    vision.check("Sign-in form")

    submit = driver.find_element(css: '#login-form button[type="submit"]')
    submit.click # nothing filled in
    expect(visible("error-summary").text).to start_with("Please check 2 fields")
    vision.check("Sign-in form, every error shown")

    driver.find_element(id: "login-email").send_keys("demo@gooddeal.test")
    driver.find_element(id: "login-password").send_keys("Demo1234")
    submit.click
    # Signed in, the store goes back to its home page and names the account in its header.
    wait_until { driver.find_element(css: "[data-account-link]").text == "demo@gooddeal.test" }
    expect(text_of("listing-title", "(14)")).to eq("Streetwear & Tracksuits (14)")
    vision.check("Home, signed in")
  end
end
