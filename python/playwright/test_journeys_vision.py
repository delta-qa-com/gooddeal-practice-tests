"""The four journeys of the GoodDeal store with Delta-QA Vision: a picture of the page at each step, two sizes, one verdict.

Each journey walks the store as a shopper would and asserts what the shopper sees; once the page shows it,
`vision.check` sends the page to Delta-QA. Elements are found as a shopper or a screen reader finds them: by
role and accessible name, or by label. Only the order and ticket numbers, which have neither, are found by id. They run only when DELTAQA_API_KEY is set; without it they are skipped.
"""
import os
import re

import delta_qa_vision
import pytest
from delta_qa_vision import CheckSettings, Size, VisionSettings
from playwright.sync_api import Page, expect

from run import read_run

pytestmark = pytest.mark.skipif(
    not os.environ.get("DELTAQA_API_KEY"),
    reason="Vision tests are off: set DELTAQA_API_KEY=dqa_… to run them "
    "(and DELTAQA_SERVER_URL for a server other than the SaaS).",
)

ACCEPTED_CARD = "4242 4242 4242 4242"
DECLINED_CARD = "4000 0000 0000 0002"


def choose_size_m(page: Page, quantity: int):
    page.get_by_role("radio", name="M", exact=True).check()
    page.get_by_label("Quantity", exact=True).fill(str(quantity))


def add_tracksuit_to_cart(page: Page):
    """Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page."""
    page.goto("product?id=tech-fleece-tracksuit")
    expect(page.get_by_role("heading", level=1)).to_have_text("Delta Tech Fleece Tracksuit")
    choose_size_m(page, 1)
    page.get_by_role("button", name="Add to Cart").click()
    expect(page.get_by_role("status")).to_contain_text("Added 1 × Delta Tech Fleece Tracksuit")


def fill_checkout(page: Page, card_number: str):
    """Fills the checkout with a made-up address and the given test card."""
    page.get_by_label("Email").fill("shopper@example.com")
    page.get_by_label("Full name").fill("Alex Martin")
    page.get_by_label("Street address", exact=True).fill("12 Rue de la Paix")
    page.get_by_label("City", exact=True).fill("Paris")
    page.get_by_label("ZIP / Postal code", exact=True).fill("75002")
    # The country is a list drawn in the page, not a native <select>.
    page.get_by_role("button", name=re.compile("Country")).click()
    page.get_by_role("option", name="France").click()
    expect(page.get_by_role("button", name=re.compile("Country"))).to_have_text("France")
    page.get_by_label("Name on card").fill("Alex Martin")
    page.get_by_label("Card number").fill(card_number)
    page.get_by_label(re.compile("Expiry date")).fill("12 / 30")
    page.get_by_label(re.compile("Security code")).fill("123")
    page.get_by_label("I accept the terms of sale").check()


def open_vision(page, test_id, name):
    """Opens the Vision test of a journey. The `with` block closes it: a verdict UNRESOLVED, REJECTED or FAILED raises, and fails the test."""
    settings = VisionSettings(
        # Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test.
        id=f"python-playwright/{test_id}",
        name=f"{name} (python-playwright)",
        app="GoodDeal playground",
        # Each page is taken twice: on a laptop screen and on a phone.
        sizes=[Size(1280, 800), Size(390, 844)],
        **read_run(),
    )
    return delta_qa_vision.open(page, settings)


def test_order_a_tracksuit(page):
    """From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card."""
    with open_vision(page, "order-tracksuit", "Order a tracksuit") as vision:
        page.goto("")
        expect(page.get_by_role("heading", level=1)).to_have_text("Streetwear & Tracksuits (14)")
        vision.check("Home")

        search = page.get_by_role("searchbox", name="Search products")
        search.fill("tracksuit")
        search.press("Enter")
        expect(page.get_by_role("status")).to_have_text("2 results for “tracksuit”.")
        vision.check("Search results")

        page.get_by_role("link", name=re.compile("Delta Tech Fleece Tracksuit")).click()
        expect(page.get_by_role("heading", level=1)).to_have_text("Delta Tech Fleece Tracksuit")
        page.get_by_role("button", name="Add to Cart").click()  # no size chosen yet
        expect(page.get_by_text("Please select a size.")).to_be_visible()
        vision.check("Product, size missing")

        choose_size_m(page, 2)
        page.get_by_role("button", name="Add to Cart").click()
        expect(page.get_by_role("status")).to_contain_text("Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart.")
        vision.check("Product, added to the cart")

        page.get_by_role("link", name="View your cart").click()
        page.get_by_label("Promo code").fill("DEMO10")
        page.get_by_role("button", name="Apply").click()
        expect(page.get_by_role("status")).to_have_text("DEMO10 applied: 10% off your products.")
        expect(page.get_by_text("$324.00", exact=True)).to_be_visible()  # the total, 10% off
        vision.check("Cart with the promo code")

        page.get_by_role("link", name="Proceed to checkout").click()
        page.get_by_role("button", name=re.compile("Place order")).click()  # nothing filled in
        expect(page.get_by_role("alert")).to_contain_text("Please check 11 fields")
        vision.check("Checkout, every error shown")

        fill_checkout(page, ACCEPTED_CARD)
        expect(page.get_by_role("button", name=re.compile("Place order"))).to_have_text("Place order — $324.00")
        vision.check("Checkout, filled in")

        page.get_by_role("button", name=re.compile("Place order")).click()
        expect(page.get_by_role("heading", level=1)).to_have_text("Thank you, Alex!")
        # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
        expect(page.locator("#order-number")).to_have_text(re.compile(r"^GD-\d{5}$"))
        vision.check("Order confirmed", CheckSettings(ignore=["#order-number"]))


def test_a_declined_card_keeps_the_shopper_on_the_checkout(page):
    """A declined card keeps the shopper on the checkout."""
    with open_vision(page, "declined-card", "Declined card") as vision:
        add_tracksuit_to_cart(page)
        page.goto("checkout")
        fill_checkout(page, DECLINED_CARD)
        page.get_by_role("button", name=re.compile("Place order")).click()
        expect(page.get_by_role("alert")).to_contain_text("Your card was declined. Nothing was charged")
        expect(page).to_have_url(re.compile(r"/checkout$"))
        vision.check("Card declined")


def test_send_a_message_from_the_contact_form(page):
    """Sends a message from the contact form."""
    with open_vision(page, "contact-form", "Contact form") as vision:
        page.goto("contact")
        expect(page.get_by_role("heading", level=1)).to_have_text("Contact us")
        vision.check("Contact form")

        page.get_by_role("button", name="Send message").click()  # nothing filled in
        expect(page.get_by_role("alert")).to_contain_text("Please check 4 fields")
        vision.check("Contact form, every error shown")

        page.get_by_label("Your name").fill("Alex Martin")
        page.get_by_label("Email").fill("shopper@example.com")
        page.get_by_label("A return").check()
        page.get_by_label("Message", exact=True).fill("I would like to return my tracksuit: the size is too small.")
        page.get_by_role("button", name="Send message").click()
        expect(page.get_by_role("status")).to_contain_text("Thank you, Alex")
        # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
        expect(page.locator("#ticket-number")).to_have_text(re.compile(r"^GD-T-\d{4}$"))
        vision.check("Message sent", CheckSettings(ignore=["#ticket-number"]))


def test_sign_in_with_the_demo_account(page):
    """Signs in with the demo account."""
    with open_vision(page, "sign-in", "Sign in") as vision:
        page.goto("login")
        expect(page.get_by_role("heading", level=1)).to_have_text("Sign in")
        vision.check("Sign-in form")

        page.get_by_role("button", name="Sign in").click()  # nothing filled in
        expect(page.get_by_role("alert")).to_contain_text("Please check 2 fields")
        vision.check("Sign-in form, every error shown")

        page.get_by_label("Email").fill("demo@gooddeal.test")
        page.get_by_label("Password", exact=True).fill("Demo1234")
        page.get_by_role("button", name="Sign in").click()
        # Signed in, the store goes back to its home page and names the account in its header.
        expect(page.get_by_role("link", name="Account, signed in as demo@gooddeal.test")).to_be_visible()
        expect(page.get_by_role("heading", level=1)).to_have_text("Streetwear & Tracksuits (14)")
        vision.check("Home, signed in")
