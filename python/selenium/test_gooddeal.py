"""GoodDeal demo store: practice tests with Selenium. Nothing in the store is real."""
import re

from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


def wait(driver):
    return WebDriverWait(driver, 10)


def choose_size(driver, size):
    # The size radio sits on top of its label: click the input itself.
    driver.find_element(By.CSS_SELECTOR, f'input[name="size"][value="{size}"]').click()


def add_tracksuit(driver, url, size="M"):
    driver.get(url("product?id=tech-fleece-tracksuit"))
    wait(driver).until(EC.element_to_be_clickable((By.ID, "add-to-cart")))
    choose_size(driver, size)
    driver.find_element(By.ID, "add-to-cart").click()
    wait(driver).until(EC.visibility_of_element_located((By.ID, "added")))


def test_size_is_required(driver, url):
    driver.get(url("product?id=tech-fleece-tracksuit"))
    wait(driver).until(EC.element_to_be_clickable((By.ID, "add-to-cart"))).click()
    assert wait(driver).until(EC.visibility_of_element_located((By.ID, "size-error")))


def test_promo_code(driver, url):
    add_tracksuit(driver, url)
    driver.get(url("cart"))
    field = wait(driver).until(EC.visibility_of_element_located((By.ID, "promo")))
    field.send_keys("DEMO10\n")
    message = wait(driver).until(EC.visibility_of_element_located((By.ID, "promo-message")))
    assert "DEMO10 applied" in message.text


def test_demo_account_signs_in(driver, url):
    driver.get(url("login"))
    wait(driver).until(EC.visibility_of_element_located((By.ID, "login-email"))).send_keys("demo@gooddeal.test")
    driver.find_element(By.ID, "login-password").send_keys("Demo1234")
    driver.find_element(By.CSS_SELECTOR, '#login-form button[type="submit"]').click()
    link = (By.CSS_SELECTOR, "[data-account-link]")
    wait(driver).until(EC.text_to_be_present_in_element(link, "demo@gooddeal.test"))


def test_order_with_test_card(driver, url):
    add_tracksuit(driver, url, "S")
    driver.get(url("checkout"))
    wait(driver).until(EC.visibility_of_element_located((By.ID, "email"))).send_keys("alex@example.com")
    for field, value in [
        ("full-name", "Alex Martin"),
        ("address", "12 Station Road"),
        ("city", "Leeds"),
        ("postal-code", "LS1 4DY"),
        ("card-name", "Alex Martin"),
        ("card-number", "4242 4242 4242 4242"),
        ("card-expiry", "12 / 30"),
        ("card-cvc", "123"),
    ]:
        driver.find_element(By.ID, field).send_keys(value)
    # The country list is drawn in the page, not a native <select>.
    driver.find_element(By.ID, "country").click()
    wait(driver).until(
        EC.element_to_be_clickable((By.XPATH, '//*[@role="option"][normalize-space()="United Kingdom"]'))
    ).click()
    terms = driver.find_element(By.ID, "terms")
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'})", terms)
    terms.click()
    driver.find_element(By.ID, "place-order").click()
    number = wait(driver).until(EC.visibility_of_element_located((By.ID, "order-number")))
    # The order number changes at every order: check its shape, not its value.
    assert re.fullmatch(r"GD-\d{5}", number.text)
