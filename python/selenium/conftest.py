import os

import pytest
from selenium import webdriver

# The store; PLAYGROUND_URL points the tests at another copy. Ends with a slash, so that "cart" stays in the store.
BASE_URL = os.environ.get("PLAYGROUND_URL", "https://delta-qa.com/playground/").rstrip("/") + "/"


@pytest.fixture
def driver():
    options = webdriver.ChromeOptions()
    if os.environ.get("HEADED") != "1":
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1280,800")
    # Vision takes pages at a device pixel ratio of 1, even on a high-density screen.
    options.add_argument("--force-device-scale-factor=1")
    browser = webdriver.Chrome(options=options)  # Selenium Manager finds the driver
    yield browser
    browser.quit()


@pytest.fixture
def url():
    return lambda path="": BASE_URL + path
