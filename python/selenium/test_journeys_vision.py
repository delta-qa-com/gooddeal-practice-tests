"""The four journeys of the GoodDeal store with Delta-QA Vision: a picture of the page at each step, two sizes, one verdict.

Each journey walks the store as a shopper would and asserts what the shopper sees; once the page shows it,
`vision.check` sends the page to Delta-QA. They run only when DELTAQA_API_KEY is set; without it they are skipped.
"""
import os
import re

import delta_qa_vision
import pytest
from delta_qa_vision import CheckSettings, Size, VisionSettings
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

from run import read_run

pytestmark = pytest.mark.skipif(
    not os.environ.get("DELTAQA_API_KEY"),
    reason="Vision tests are off: set DELTAQA_API_KEY=dqa_… to run them "
    "(and DELTAQA_SERVER_URL for a server other than the SaaS).",
)

ACCEPTED_CARD = "4242 4242 4242 4242"
DECLINED_CARD = "4000 0000 0000 0002"


def wait(driver):
    return WebDriverWait(driver, 10)


def visible(driver, element_id):
    return wait(driver).until(EC.visibility_of_element_located((By.ID, element_id)))


def text_of(driver, element_id, text):
    wait(driver).until(EC.text_to_be_present_in_element((By.ID, element_id), text))
    return driver.find_element(By.ID, element_id).text


def click_into_view(driver, element):
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'})", element)
    element.click()


def choose_size_m_twice(driver):
    """Size M, quantity 2: the radio sits on top of its label, so the input itself is clicked."""
    driver.find_element(By.CSS_SELECTOR, 'input[name="size"][value="M"]').click()
    driver.find_element(By.CSS_SELECTOR, '[aria-label="Increase quantity"]').click()
    assert driver.find_element(By.ID, "quantity").get_attribute("value") == "2"


def add_tracksuit_to_cart(driver, url):
    """Puts one Delta Tech Fleece Tracksuit, size M, in the cart, from its product page."""
    driver.get(url("product?id=tech-fleece-tracksuit"))
    text_of(driver, "product-name", "Delta Tech Fleece Tracksuit")
    driver.find_element(By.CSS_SELECTOR, 'input[name="size"][value="M"]').click()
    driver.find_element(By.ID, "add-to-cart").click()
    text_of(driver, "added", "Added 1 × Delta Tech Fleece Tracksuit")


def fill_checkout(driver, card_number):
    """Fills the checkout with a made-up address and the given test card."""
    for field, value in [
        ("email", "shopper@example.com"),
        ("full-name", "Alex Martin"),
        ("address", "12 Rue de la Paix"),
        ("city", "Paris"),
        ("postal-code", "75002"),
        ("card-name", "Alex Martin"),
        ("card-number", card_number),
        ("card-expiry", "12 / 30"),
        ("card-cvc", "123"),
    ]:
        element = driver.find_element(By.ID, field)
        element.clear()
        element.send_keys(value)
    # The country is a list drawn in the page, not a native <select>.
    click_into_view(driver, driver.find_element(By.ID, "country"))
    wait(driver).until(EC.element_to_be_clickable((By.XPATH, '//*[@role="option"][normalize-space()="France"]'))).click()
    assert driver.find_element(By.ID, "country").text == "France"
    click_into_view(driver, driver.find_element(By.ID, "terms"))


def place_order(driver):
    click_into_view(driver, driver.find_element(By.ID, "place-order"))


def open_vision(driver, test_id, name):
    """Opens the Vision test of a journey. The `with` block closes it: a verdict UNRESOLVED, REJECTED or FAILED raises, and fails the test."""
    settings = VisionSettings(
        # Each demo has tests of its own in Delta-QA: the demo is in the id and the name of each test.
        id=f"python-selenium/{test_id}",
        name=f"{name} (python-selenium)",
        app="GoodDeal playground",
        # Each page is taken twice: on a laptop screen and on a phone.
        sizes=[Size(1280, 800), Size(390, 844)],
        **read_run(),
    )
    return delta_qa_vision.open(driver, settings)


def test_order_a_tracksuit(driver, url):
    """From the search to the confirmation: size M × 2, the promo code DEMO10, the accepted card."""
    with open_vision(driver, "order-tracksuit", "Order a tracksuit") as vision:
        driver.get(url())
        assert text_of(driver, "listing-title", "(14)") == "Streetwear & Tracksuits (14)"
        vision.check("Home")

        search = driver.find_element(By.ID, "search")
        search.send_keys("tracksuit\n")
        assert text_of(driver, "search-status", "result") == "2 results for “tracksuit”."
        vision.check("Search results")

        driver.find_element(By.PARTIAL_LINK_TEXT, "Delta Tech Fleece Tracksuit").click()
        text_of(driver, "product-name", "Delta Tech Fleece Tracksuit")
        driver.find_element(By.ID, "add-to-cart").click()  # no size chosen yet
        assert visible(driver, "size-error").text == "Please select a size."
        vision.check("Product, size missing")

        choose_size_m_twice(driver)
        driver.find_element(By.ID, "add-to-cart").click()
        assert "Added 2 × Delta Tech Fleece Tracksuit (Black, M) to your cart." in visible(driver, "added").text
        vision.check("Product, added to the cart")

        driver.find_element(By.LINK_TEXT, "View your cart").click()
        visible(driver, "promo").send_keys("DEMO10")
        driver.find_element(By.CSS_SELECTOR, '#promo-form button[type="submit"]').click()
        assert text_of(driver, "promo-message", "DEMO10") == "DEMO10 applied: 10% off your products."
        assert driver.find_element(By.ID, "cart-total").text == "$324.00"
        vision.check("Cart with the promo code")

        driver.find_element(By.LINK_TEXT, "Proceed to checkout").click()
        place_order(driver)  # nothing filled in
        assert visible(driver, "error-summary").text.startswith("Please check 11 fields")
        vision.check("Checkout, every error shown")

        fill_checkout(driver, ACCEPTED_CARD)
        assert driver.find_element(By.ID, "place-order").text == "Place order — $324.00"
        vision.check("Checkout, filled in")

        place_order(driver)
        visible(driver, "order")
        assert driver.find_element(By.ID, "order-title").text == "Thank you, Alex!"
        # The order number changes with every order, on purpose: its shape is checked, and Vision leaves it out.
        assert re.fullmatch(r"GD-\d{5}", driver.find_element(By.ID, "order-number").text)
        vision.check("Order confirmed", CheckSettings(ignore=["#order-number"]))


def test_a_declined_card_keeps_the_shopper_on_the_checkout(driver, url):
    """A declined card keeps the shopper on the checkout."""
    with open_vision(driver, "declined-card", "Declined card") as vision:
        add_tracksuit_to_cart(driver, url)
        driver.get(url("checkout"))
        visible(driver, "email")
        fill_checkout(driver, DECLINED_CARD)
        place_order(driver)
        assert visible(driver, "payment-declined").text.startswith("Your card was declined. Nothing was charged")
        assert driver.current_url.split("?")[0].endswith("/checkout")
        vision.check("Card declined")


def test_send_a_message_from_the_contact_form(driver, url):
    """Sends a message from the contact form."""
    with open_vision(driver, "contact-form", "Contact form") as vision:
        driver.get(url("contact"))
        visible(driver, "contact-form")
        vision.check("Contact form")

        send = driver.find_element(By.CSS_SELECTOR, '#contact-form button[type="submit"]')
        click_into_view(driver, send)  # nothing filled in
        assert visible(driver, "error-summary").text.startswith("Please check 4 fields")
        vision.check("Contact form, every error shown")

        driver.find_element(By.ID, "contact-name").send_keys("Alex Martin")
        driver.find_element(By.ID, "contact-email").send_keys("shopper@example.com")
        click_into_view(driver, driver.find_element(By.CSS_SELECTOR, 'input[name="topic"][value="A return"]'))
        driver.find_element(By.ID, "contact-message").send_keys("I would like to return my tracksuit: the size is too small.")
        click_into_view(driver, send)
        visible(driver, "contact-sent")
        assert driver.find_element(By.ID, "sent-name").text == "Alex"
        # The ticket number changes with every message, on purpose: its shape is checked, and Vision leaves it out.
        assert re.fullmatch(r"GD-T-\d{4}", driver.find_element(By.ID, "ticket-number").text)
        vision.check("Message sent", CheckSettings(ignore=["#ticket-number"]))


def test_sign_in_with_the_demo_account(driver, url):
    """Signs in with the demo account."""
    with open_vision(driver, "sign-in", "Sign in") as vision:
        driver.get(url("login"))
        visible(driver, "login-form")
        vision.check("Sign-in form")

        submit = driver.find_element(By.CSS_SELECTOR, '#login-form button[type="submit"]')
        submit.click()  # nothing filled in
        assert visible(driver, "error-summary").text.startswith("Please check 2 fields")
        vision.check("Sign-in form, every error shown")

        driver.find_element(By.ID, "login-email").send_keys("demo@gooddeal.test")
        driver.find_element(By.ID, "login-password").send_keys("Demo1234")
        submit.click()
        # Signed in, the store goes back to its home page and names the account in its header.
        account = (By.CSS_SELECTOR, "[data-account-link]")
        wait(driver).until(EC.text_to_be_present_in_element(account, "demo@gooddeal.test"))
        assert text_of(driver, "listing-title", "(14)") == "Streetwear & Tracksuits (14)"
        vision.check("Home, signed in")
