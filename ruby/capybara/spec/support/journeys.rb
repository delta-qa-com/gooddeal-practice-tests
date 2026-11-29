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

  # Size M: the radio is drawn by its label, which takes the click.
  def choose_size_m = find("#sizes label", exact_text: "M").click

  # Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page.
  def add_tracksuit_to_cart
    visit "product?id=tech-fleece-tracksuit"
    expect(page).to have_css("h1", exact_text: "Delta Tech Fleece Tracksuit")
    choose_size_m
    click_button "Add to Cart"
    expect(page).to have_css("#added", text: "Added 1 × Delta Tech Fleece Tracksuit")
  end

  # Fills the checkout with a made-up address and the given test card.
  def fill_checkout(card_number)
    fill_in "Email", with: "shopper@example.com"
    fill_in "Full name", with: "Alex Martin"
    fill_in "Street address", with: "12 Rue de la Paix"
    fill_in "City", with: "Paris"
    fill_in "ZIP / Postal code", with: "75002"
    # The country is a list drawn in the page, not a native <select>.
    find("#country").click
    find('[role="option"]', exact_text: "France").click
    expect(page).to have_css("#country", exact_text: "France")
    fill_in "Name on card", with: "Alex Martin"
    fill_in "Card number", with: card_number
    fill_in "card-expiry", with: "12 / 30"
    fill_in "card-cvc", with: "123"
    check "I accept the terms of sale", allow_label_click: true
  end

  # From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card.
  def order_tracksuit(vision)
    visit ""
    expect(page).to have_css("h1", exact_text: "Streetwear & Tracksuits (14)")
    vision.check("Home")

    find("#search").send_keys("tracksuit", :enter)
    expect(page).to have_css("#search-status", exact_text: "2 results for “tracksuit”.")
    vision.check("Search results")

    click_link "Delta Tech Fleece Tracksuit"
    expect(page).to have_css("h1", exact_text: "Delta Tech Fleece Tracksuit")
    click_button "Add to Cart" # no size chosen yet
    expect(page).to have_css("#size-error", exact_text: "Please select a size.")
    vision.check("Product, size missing")

    choose_size_m
    click_button "Increase quantity"
    expect(page).to have_field("Quantity", with: "2")
    click_button "Add to Cart"
    expect(page).to have_css("#added", text: "Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.")
    vision.check("Product, added to the cart")

    click_link "View your cart"
    fill_in "Promo code", with: "DEMO10"
    click_button "Apply"
    expect(page).to have_css("#promo-message", exact_text: "DEMO10 applied: 10% off your products.")
    expect(page).to have_css("#cart-total", exact_text: "$324.00")
    vision.check("Cart with the promo code")

    click_link "Proceed to checkout"
    click_button "Place order" # nothing filled in
    expect(page).to have_css("#error-summary", text: "Please check 11 fields")
    vision.check("Checkout, every error shown")

    fill_checkout(ACCEPTED_CARD)
    expect(page).to have_button("Place order — $324.00")
    vision.check("Checkout, filled in")

    click_button "Place order"
    expect(page).to have_css("#order-title", exact_text: "Thank you, Alex!")
    # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
    expect(page).to have_css("#order-number", text: /\AGD-\d{5}\z/)
    vision.check("Order confirmed", ignore: ["#order-number"])
  end

  # A declined card keeps the shopper on the checkout.
  def declined_card(vision)
    add_tracksuit_to_cart
    visit "checkout"
    fill_checkout(DECLINED_CARD)
    click_button "Place order"
    expect(page).to have_css("#payment-declined", text: "Your card was declined. Nothing was charged")
    expect(page).to have_current_path(%r{/checkout\z}, url: true)
    vision.check("Card declined")
  end

  # Sends a message from the contact form.
  def contact_form(vision)
    visit "contact"
    expect(page).to have_css("h1", exact_text: "Contact us")
    vision.check("Contact form")

    click_button "Send message" # nothing filled in
    expect(page).to have_css("#error-summary", text: "Please check 4 fields")
    vision.check("Contact form, every error shown")

    fill_in "Your name", with: "Alex Martin"
    fill_in "Email", with: "shopper@example.com"
    choose "A return", allow_label_click: true
    fill_in "Message", with: "I would like to return my tracksuit: the size is too small."
    click_button "Send message"
    expect(page).to have_css("#contact-sent", text: "Thank you, Alex")
    # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
    expect(page).to have_css("#ticket-number", text: /\AGD-T-\d{4}\z/)
    vision.check("Message sent", ignore: ["#ticket-number"])
  end

  # Signs in with the demo account.
  def sign_in(vision)
    visit "login"
    expect(page).to have_css("h1", exact_text: "Sign in")
    vision.check("Sign-in form")

    click_button "Sign in" # nothing filled in
    expect(page).to have_css("#error-summary", text: "Please check 2 fields")
    vision.check("Sign-in form, every error shown")

    fill_in "Email", with: "demo@gooddeal.test"
    fill_in "Password", with: "Demo1234"
    click_button "Sign in"
    # Signed in, the store goes back to its home page and names the account in its header.
    expect(page).to have_link("Account, signed in as demo@gooddeal.test")
    expect(page).to have_css("h1", exact_text: "Streetwear & Tracksuits (14)")
    vision.check("Home, signed in")
  end
end
