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

  attr_reader :browser

  def url(path = "") = BASE_URL + path

  # The text of the element, once it is shown and contains `part`.
  def text_of(id, part = "")
    browser.element(id: id).wait_until { |element| element.present? && element.text.include?(part) }.text
  end

  # Size M: the radio is drawn by its label, which takes the click.
  def choose_size_m = browser.div(id: "sizes").label(visible_text: "M").click

  # Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page.
  def add_tracksuit_to_cart
    browser.goto(url("product?id=tech-fleece-tracksuit"))
    text_of("product-name", "Delta Tech Fleece Tracksuit")
    choose_size_m
    browser.button(id: "add-to-cart").click
    text_of("added", "Added 1 × Delta Tech Fleece Tracksuit")
  end

  # Fills the checkout with a made-up address and the given test card.
  def fill_checkout(card_number)
    {
      "email" => "shopper@example.com", "full-name" => "Alex Martin", "address" => "12 Rue de la Paix",
      "city" => "Paris", "postal-code" => "75002", "card-name" => "Alex Martin", "card-number" => card_number,
      "card-expiry" => "12 / 30", "card-cvc" => "123"
    }.each { |id, value| browser.text_field(id: id).set(value) }
    # The country is a list drawn in the page, not a native <select>.
    browser.button(id: "country").click
    browser.element(role: "option", visible_text: "France").click
    expect(browser.button(id: "country").text).to eq("France")
    browser.checkbox(id: "terms").set
  end

  def place_order = browser.button(id: "place-order").click

  # From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card.
  def order_tracksuit(vision)
    browser.goto(url)
    expect(text_of("listing-title", "(14)")).to eq("Streetwear & Tracksuits (14)")
    vision.check("Home")

    browser.text_field(id: "search").set("tracksuit")
    browser.send_keys(:enter)
    expect(text_of("search-status", "result")).to eq("2 results for “tracksuit”.")
    vision.check("Search results")

    browser.link(text: /Delta Tech Fleece Tracksuit/).click
    text_of("product-name", "Delta Tech Fleece Tracksuit")
    browser.button(id: "add-to-cart").click # no size chosen yet
    expect(text_of("size-error")).to eq("Please select a size.")
    vision.check("Product, size missing")

    choose_size_m
    browser.button(aria_label: "Increase quantity").click
    expect(browser.text_field(id: "quantity").value).to eq("2")
    browser.button(id: "add-to-cart").click
    expect(text_of("added")).to include("Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.")
    vision.check("Product, added to the cart")

    browser.link(text: "View your cart").click
    browser.text_field(id: "promo").set("DEMO10")
    browser.button(text: "Apply").click
    expect(text_of("promo-message", "DEMO10")).to eq("DEMO10 applied: 10% off your products.")
    expect(browser.element(id: "cart-total").text).to eq("$324.00")
    vision.check("Cart with the promo code")

    browser.link(text: "Proceed to checkout").click
    place_order # nothing filled in
    expect(text_of("error-summary")).to start_with("Please check 11 fields")
    vision.check("Checkout, every error shown")

    fill_checkout(ACCEPTED_CARD)
    expect(browser.button(id: "place-order").text).to eq("Place order — $324.00")
    vision.check("Checkout, filled in")

    place_order
    expect(text_of("order-title")).to eq("Thank you, Alex!")
    # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
    expect(browser.element(id: "order-number").text).to match(/\AGD-\d{5}\z/)
    vision.check("Order confirmed", ignore: ["#order-number"])
  end

  # A declined card keeps the shopper on the checkout.
  def declined_card(vision)
    add_tracksuit_to_cart
    browser.goto(url("checkout"))
    fill_checkout(DECLINED_CARD)
    place_order
    expect(text_of("payment-declined")).to start_with("Your card was declined. Nothing was charged")
    expect(browser.url).to end_with("/checkout")
    vision.check("Card declined")
  end

  # Sends a message from the contact form.
  def contact_form(vision)
    browser.goto(url("contact"))
    expect(browser.h1.text).to eq("Contact us")
    vision.check("Contact form")

    send = browser.button(text: "Send message")
    send.click # nothing filled in
    expect(text_of("error-summary")).to start_with("Please check 4 fields")
    vision.check("Contact form, every error shown")

    browser.text_field(id: "contact-name").set("Alex Martin")
    browser.text_field(id: "contact-email").set("shopper@example.com")
    browser.label(visible_text: "A return").click
    browser.textarea(id: "contact-message").set("I would like to return my tracksuit: the size is too small.")
    send.click
    expect(text_of("contact-sent")).to include("Thank you, Alex")
    # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
    expect(browser.element(id: "ticket-number").text).to match(/\AGD-T-\d{4}\z/)
    vision.check("Message sent", ignore: ["#ticket-number"])
  end

  # Signs in with the demo account.
  def sign_in(vision)
    browser.goto(url("login"))
    expect(browser.h1(visible_text: "Sign in")).to be_present
    vision.check("Sign-in form")

    submit = browser.button(text: "Sign in")
    submit.click # nothing filled in
    expect(text_of("error-summary")).to start_with("Please check 2 fields")
    vision.check("Sign-in form, every error shown")

    browser.text_field(id: "login-email").set("demo@gooddeal.test")
    browser.text_field(id: "login-password").set("Demo1234")
    submit.click
    # Signed in, the store goes back to its home page and names the account in its header.
    browser.link(aria_label: "Account, signed in as demo@gooddeal.test").wait_until(&:present?)
    expect(text_of("listing-title", "(14)")).to eq("Streetwear & Tracksuits (14)")
    vision.check("Home, signed in")
  end
end
