# The four journeys of the GoodDeal store, each a Vision test.
#
# Each journey walks the store as a shopper would and asserts what the shopper sees. At each step worth a
# picture, once the page shows what the assertions expect, it calls `vision.check(name)`: the page goes to
# Delta-QA. `ignore:` lists the zones that change on every run, as selectors.
#
# Elements are found as a shopper or a screen reader finds them: by role and accessible name, or by label.
# Only the order and ticket numbers, which have neither, are found by id.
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

  attr_reader :page

  def heading = page.get_by_role("heading", level: 1)

  def choose_size_m(quantity)
    page.get_by_role("radio", name: "M", exact: true).check
    page.get_by_label("Quantity", exact: true).fill(quantity.to_s)
  end

  # Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page.
  def add_tracksuit_to_cart
    page.goto("product?id=tech-fleece-tracksuit")
    expect(heading).to have_text("Delta Tech Fleece Tracksuit")
    choose_size_m(1)
    page.get_by_role("button", name: "Add to Cart").click
    expect(page.get_by_role("status")).to contain_text("Added 1 × Delta Tech Fleece Tracksuit")
  end

  # Fills the checkout with a made-up address and the given test card.
  def fill_checkout(card_number)
    page.get_by_label("Email").fill("shopper@example.com")
    page.get_by_label("Full name").fill("Alex Martin")
    page.get_by_label("Street address", exact: true).fill("12 Rue de la Paix")
    page.get_by_label("City", exact: true).fill("Paris")
    page.get_by_label("ZIP / Postal code", exact: true).fill("75002")
    # The country is a list drawn in the page, not a native <select>.
    page.get_by_role("button", name: /Country/).click
    page.get_by_role("option", name: "France").click
    expect(page.get_by_role("button", name: /Country/)).to have_text("France")
    page.get_by_label("Name on card").fill("Alex Martin")
    page.get_by_label("Card number").fill(card_number)
    page.get_by_label(/Expiry date/).fill("12 / 30")
    page.get_by_label(/Security code/).fill("123")
    page.get_by_label("I accept the terms of sale").check
  end

  def place_order = page.get_by_role("button", name: /Place order/).click

  # From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card.
  def order_tracksuit(vision)
    page.goto("")
    expect(heading).to have_text("Streetwear & Tracksuits (14)")
    vision.check("Home")

    search = page.get_by_role("searchbox", name: "Search products")
    search.fill("tracksuit")
    search.press("Enter")
    expect(page.get_by_role("status")).to have_text("2 results for “tracksuit”.")
    vision.check("Search results")

    page.get_by_role("link", name: /Delta Tech Fleece Tracksuit/).click
    expect(heading).to have_text("Delta Tech Fleece Tracksuit")
    page.get_by_role("button", name: "Add to Cart").click # no size chosen yet
    expect(page.get_by_text("Please select a size.")).to be_visible
    vision.check("Product, size missing")

    choose_size_m(2)
    page.get_by_role("button", name: "Add to Cart").click
    expect(page.get_by_role("status")).to contain_text("Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.")
    vision.check("Product, added to the cart")

    page.get_by_role("link", name: "View your cart").click
    page.get_by_label("Promo code").fill("DEMO10")
    page.get_by_role("button", name: "Apply").click
    expect(page.get_by_role("status")).to have_text("DEMO10 applied: 10% off your products.")
    expect(page.get_by_text("$324.00", exact: true)).to be_visible # the total, 10% off
    vision.check("Cart with the promo code")

    page.get_by_role("link", name: "Proceed to checkout").click
    place_order # nothing filled in
    expect(page.get_by_role("alert")).to contain_text("Please check 11 fields")
    vision.check("Checkout, every error shown")

    fill_checkout(ACCEPTED_CARD)
    expect(page.get_by_role("button", name: /Place order/)).to have_text("Place order — $324.00")
    vision.check("Checkout, filled in")

    place_order
    expect(heading).to have_text("Thank you, Alex!")
    # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
    expect(page.locator("#order-number")).to have_text(/^GD-\d{5}$/)
    vision.check("Order confirmed", ignore: ["#order-number"])
  end

  # A declined card keeps the shopper on the checkout.
  def declined_card(vision)
    add_tracksuit_to_cart
    page.goto("checkout")
    fill_checkout(DECLINED_CARD)
    place_order
    expect(page.get_by_role("alert")).to contain_text("Your card was declined. Nothing was charged")
    expect(page).to have_url(%r{/checkout$})
    vision.check("Card declined")
  end

  # Sends a message from the contact form.
  def contact_form(vision)
    page.goto("contact")
    expect(heading).to have_text("Contact us")
    vision.check("Contact form")

    page.get_by_role("button", name: "Send message").click # nothing filled in
    expect(page.get_by_role("alert")).to contain_text("Please check 4 fields")
    vision.check("Contact form, every error shown")

    page.get_by_label("Your name").fill("Alex Martin")
    page.get_by_label("Email").fill("shopper@example.com")
    page.get_by_label("A return").check
    page.get_by_label("Message", exact: true).fill("I would like to return my tracksuit: the size is too small.")
    page.get_by_role("button", name: "Send message").click
    expect(page.get_by_role("status")).to contain_text("Thank you, Alex")
    # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
    expect(page.locator("#ticket-number")).to have_text(/^GD-T-\d{4}$/)
    vision.check("Message sent", ignore: ["#ticket-number"])
  end

  # Signs in with the demo account.
  def sign_in(vision)
    page.goto("login")
    expect(heading).to have_text("Sign in")
    vision.check("Sign-in form")

    page.get_by_role("button", name: "Sign in").click # nothing filled in
    expect(page.get_by_role("alert")).to contain_text("Please check 2 fields")
    vision.check("Sign-in form, every error shown")

    page.get_by_label("Email").fill("demo@gooddeal.test")
    page.get_by_label("Password", exact: true).fill("Demo1234")
    page.get_by_role("button", name: "Sign in").click
    # Signed in, the store goes back to its home page and names the account in its header.
    expect(page.get_by_role("link", name: "Account, signed in as demo@gooddeal.test")).to be_visible
    expect(heading).to have_text("Streetwear & Tracksuits (14)")
    vision.check("Home, signed in")
  end
end
