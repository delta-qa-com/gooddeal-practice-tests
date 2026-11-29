import os

import pytest
from selenium import webdriver

BASE_URL = os.environ.get("GOODDEAL_URL", "https://delta-qa.com/playground/")


@pytest.fixture
def driver():
    options = webdriver.ChromeOptions()
    if os.environ.get("HEADED") != "1":
        options.add_argument("--headless=new")
    options.add_argument("--window-size=1280,900")
    browser = webdriver.Chrome(options=options)  # Selenium Manager finds the driver
    yield browser
    browser.quit()


@pytest.fixture
def url():
    return lambda path="": BASE_URL + path
