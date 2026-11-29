# The four journeys of the GoodDeal store, each a Vision test.
#
# Each journey walks the store as a shopper would and asserts what the shopper sees. At each step worth a
# picture, once the page shows what the assertions expect, it calls `vision.check(name)`: the page goes to
# Delta-QA. `ignore:` lists the zones that change on every run, as CSS selectors.
module Journeys
  ACCEPTED_CARD = "4242 4242 4242 4242"
  DECLINED_CARD = "4000 0000 0000 0002"
  WAIT_SECONDS = 10

  # What Vision names each journey: the method, the id that recognises it across runs, the name shown.
  ALL = [
    [:order_tracksuit, "order-tracksuit", "Order a tracksuit"],
    [:declined_card, "declined-card", "Declined card"],
    [:contact_form, "contact-form", "Contact form"],
    [:sign_in, "sign-in", "Sign in"]
  ].freeze

  attr_reader :browser

  def url(path = "") = BASE_URL + path

  # Ferrum does not wait for an element: this polls until the block gives a value, or fails naming what it waited for.
  def wait_for(what)
    deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + WAIT_SECONDS
    loop do
      begin
        value = yield
        return value if value
      rescue Ferrum::NodeNotFoundError, Ferrum::NoExecutionContextError
        # The page is changing under the test (a navigation): ask again.
      end
      raise "Waited #{WAIT_SECONDS} s for #{what}" if Process.clock_gettime(Process::CLOCK_MONOTONIC) > deadline

      sleep 0.1
    end
  end

  # The node, once it is shown. A CSS selector, or an XPath when it starts with a slash.
  def shown(selector)
    wait_for(selector) do
      node = selector.start_with?("/") ? browser.at_xpath(selector) : browser.at_css(selector)
      node if node&.evaluate("this.checkVisibility()")
    end
  end

  # The text of the node, once it is shown and contains `part`.
  def text_of(selector, part = "")
    wait_for("#{selector} to show “#{part}”") do
      text = shown(selector).inner_text.strip
      text if text.include?(part)
    end
  end

  def click(selector) = shown(selector).scroll.click

  def type_in(selector, text) = shown(selector).focus.type(text)

  def button(text) = "//button[starts-with(normalize-space(), #{text.inspect})]"

  def link(text) = "//a[contains(normalize-space(), #{text.inspect})]"

  # Size M: the radio is drawn by its label, which takes the click.
  def choose_size_m = click('//*[@id="sizes"]//label[normalize-space()="M"]')

  # Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page.
  def add_tracksuit_to_cart
    browser.go_to(url("product?id=tech-fleece-tracksuit"))
    text_of("#product-name", "Delta Tech Fleece Tracksuit")
    choose_size_m
    click("#add-to-cart")
    text_of("#added", "Added 1 × Delta Tech Fleece Tracksuit")
  end

  # Fills the checkout with a made-up address and the given test card.
  def fill_checkout(card_number)
    {
      "#email" => "shopper@example.com", "#full-name" => "Alex Martin", "#address" => "12 Rue de la Paix",
      "#city" => "Paris", "#postal-code" => "75002", "#card-name" => "Alex Martin", "#card-number" => card_number,
      "#card-expiry" => "12 / 30", "#card-cvc" => "123"
    }.each { |selector, value| type_in(selector, value) }
    # The country is a list drawn in the page, not a native <select>.
    click("#country")
    click('//*[@role="option"][normalize-space()="France"]')
    expect(text_of("#country")).to eq("France")
    click("#terms")
  end

  # From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card.
  def order_tracksuit(vision)
    browser.go_to(url)
    expect(text_of("#listing-title", "(14)")).to eq("Streetwear & Tracksuits (14)")
    vision.check("Home")

    shown("#search").focus.type("tracksuit", :Enter)
    expect(text_of("#search-status", "result")).to eq("2 results for “tracksuit”.")
    vision.check("Search results")

    click(link("Delta Tech Fleece Tracksuit"))
    text_of("#product-name", "Delta Tech Fleece Tracksuit")
    click("#add-to-cart") # no size chosen yet
    expect(text_of("#size-error")).to eq("Please select a size.")
    vision.check("Product, size missing")

    choose_size_m
    click('[aria-label="Increase quantity"]')
    expect(shown("#quantity").value).to eq("2")
    click("#add-to-cart")
    expect(text_of("#added")).to include("Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.")
    vision.check("Product, added to the cart")

    click(link("View your cart"))
    type_in("#promo", "DEMO10")
    click(button("Apply"))
    expect(text_of("#promo-message", "DEMO10")).to eq("DEMO10 applied: 10% off your products.")
    expect(text_of("#cart-total")).to eq("$324.00")
    vision.check("Cart with the promo code")

    click(link("Proceed to checkout"))
    click("#place-order") # nothing filled in
    expect(text_of("#error-summary")).to start_with("Please check 11 fields")
    vision.check("Checkout, every error shown")

    fill_checkout(ACCEPTED_CARD)
    expect(text_of("#place-order")).to eq("Place order — $324.00")
    vision.check("Checkout, filled in")

    click("#place-order")
    expect(text_of("#order-title", "Thank you")).to eq("Thank you, Alex!")
    # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
    expect(text_of("#order-number")).to match(/\AGD-\d{5}\z/)
    vision.check("Order confirmed", ignore: ["#order-number"])
  end

  # A declined card keeps the shopper on the checkout.
  def declined_card(vision)
    add_tracksuit_to_cart
    browser.go_to(url("checkout"))
    fill_checkout(DECLINED_CARD)
    click("#place-order")
    expect(text_of("#payment-declined")).to start_with("Your card was declined. Nothing was charged")
    expect(browser.current_url).to end_with("/checkout")
    vision.check("Card declined")
  end

  # Sends a message from the contact form.
  def contact_form(vision)
    browser.go_to(url("contact"))
    expect(text_of("h1")).to eq("Contact us")
    vision.check("Contact form")

    click(button("Send message")) # nothing filled in
    expect(text_of("#error-summary")).to start_with("Please check 4 fields")
    vision.check("Contact form, every error shown")

    type_in("#contact-name", "Alex Martin")
    type_in("#contact-email", "shopper@example.com")
    click('//label[normalize-space()="A return"]')
    type_in("#contact-message", "I would like to return my tracksuit: the size is too small.")
    click(button("Send message"))
    expect(text_of("#contact-sent")).to include("Thank you, Alex")
    # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
    expect(text_of("#ticket-number")).to match(/\AGD-T-\d{4}\z/)
    vision.check("Message sent", ignore: ["#ticket-number"])
  end

  # Signs in with the demo account.
  def sign_in(vision)
    browser.go_to(url("login"))
    expect(text_of("#signed-out h1")).to eq("Sign in")
    vision.check("Sign-in form")

    click(button("Sign in")) # nothing filled in
    expect(text_of("#error-summary")).to start_with("Please check 2 fields")
    vision.check("Sign-in form, every error shown")

    type_in("#login-email", "demo@gooddeal.test")
    type_in("#login-password", "Demo1234")
    click(button("Sign in"))
    # Signed in, the store goes back to its home page and names the account in its header.
    shown('[aria-label="Account, signed in as demo@gooddeal.test"]')
    expect(text_of("#listing-title", "(14)")).to eq("Streetwear & Tracksuits (14)")
    vision.check("Home, signed in")
  end
end
