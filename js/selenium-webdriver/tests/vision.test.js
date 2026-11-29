/**
 * The four journeys of the store with Delta-QA Vision: each test opens a Vision test on its WebDriver,
 * plays the journey, and sends the page to Delta-QA at each step with `check`, once the page shows what
 * the assertions expect. `afterEach` closes the Vision test: `close()` waits for Delta-QA's verdict and
 * throws when a difference awaits a judgment, which fails the test.
 *
 * Skipped without DELTAQA_API_KEY.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { open } from "@delta-qa/vision/selenium-webdriver";
import { By, Key, error as webdriverError } from "selenium-webdriver";
import { account, cards, changing, contact, product, promoCode, shopper } from "../../shared/data.cjs";
import { baseUrl, skipReason, visionEnabled, visionSettings } from "../../shared/run.cjs";
import { startChrome } from "./chrome.js";

/** How long a step waits for the page to show what it expects. */
const TIMEOUT_MS = 10_000;

const firstName = shopper.fullName.split(" ")[0];

async function visit(driver, path) {
  await driver.get(new URL(path, baseUrl).href);
}

/** The visible text of the element, `null` while it is missing, hidden, or replaced by a new page. */
async function shownText(driver, selector) {
  try {
    const element = await driver.findElement(By.css(selector));
    return (await element.isDisplayed()) ? (await element.getText()).trim() : null;
  } catch (error) {
    if (error instanceof webdriverError.NoSuchElementError || error instanceof webdriverError.StaleElementReferenceError) return null;
    throw error;
  }
}

/** Waits until the element is visible and its text matches, then asserts it: a failure says what the page shows. */
async function expectText(driver, selector, expected) {
  const pattern = expected instanceof RegExp ? expected : new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  let shown = null;
  try {
    await driver.wait(async () => {
      shown = await shownText(driver, selector);
      return shown !== null && pattern.test(shown);
    }, TIMEOUT_MS);
  } catch (error) {
    if (!(error instanceof webdriverError.TimeoutError)) throw error;
  }
  assert.match(String(shown), pattern, `${selector} shows "${shown}"`);
}

async function expectVisible(driver, selector) {
  await driver.wait(async () => (await shownText(driver, selector)) !== null, TIMEOUT_MS, `${selector} should be visible`);
}

async function expectHidden(driver, selector) {
  await driver.wait(async () => (await shownText(driver, selector)) === null, TIMEOUT_MS, `${selector} should be hidden`);
}

async function click(driver, selector) {
  await driver.findElement(By.css(selector)).click();
}

async function fill(driver, selector, ...keys) {
  const field = await driver.findElement(By.css(selector));
  await field.clear();
  await field.sendKeys(...keys);
}

/** Chooses the size and the quantity on the product page, and adds the product to the cart. */
async function addToCart(driver, quantity) {
  await expectVisible(driver, "#sizes label");
  await driver.findElement(By.xpath(`//*[@id="sizes"]//label[normalize-space()="${product.size}"]`)).click();
  // The quantity field puts back 1 when it is emptied: the shopper uses its + button instead.
  for (let count = 1; count < quantity; count++) {
    await click(driver, 'button[aria-label="Increase quantity"]');
  }
  assert.equal(await driver.findElement(By.css("#quantity")).getAttribute("value"), String(quantity));
  await click(driver, "#add-to-cart");
  await expectText(driver, "#added", `Added ${quantity} × ${product.name}`);
}

/** Fills the checkout with the made-up shopper and the given test card. */
async function fillCheckout(driver, cardNumber) {
  await fill(driver, "#email", shopper.email);
  await fill(driver, "#full-name", shopper.fullName);
  await fill(driver, "#address", shopper.address);
  await fill(driver, "#city", shopper.city);
  await fill(driver, "#postal-code", shopper.postalCode);
  // The country is a list drawn in the page, not a native <select>.
  await click(driver, "#country");
  await driver.findElement(By.xpath(`//*[@id="country-options"]/li[normalize-space()="${shopper.country}"]`)).click();
  await fill(driver, "#card-name", shopper.fullName);
  await fill(driver, "#card-number", cardNumber);
  await fill(driver, "#card-expiry", shopper.cardExpiry);
  await fill(driver, "#card-cvc", shopper.cardCvc);
  await click(driver, "#terms");
  await expectText(driver, "#country", shopper.country);
  assert.equal(await driver.findElement(By.css("#terms")).isSelected(), true, "the terms of sale are accepted");
}

describe("GoodDeal journeys with Vision", { skip: visionEnabled ? false : skipReason }, () => {
  let driver;
  let vision;

  beforeEach(async () => {
    driver = await startChrome();
  });
  afterEach(async () => {
    try {
      await vision?.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
    } finally {
      vision = undefined;
      await driver?.quit();
    }
  });

  test("order a tracksuit, from the search to the confirmation", async () => {
    vision = await open(driver, visionSettings("order"));
    await visit(driver, "index.html");
    await expectVisible(driver, "#product-grid a");
    await vision.check("Home");

    await fill(driver, "#search", product.search, Key.ENTER);
    await expectText(driver, "#search-status", `for “${product.search}”`);
    await vision.check("Search results");

    await driver.findElement(By.xpath(`//*[@id="product-grid"]//a[contains(., "${product.name}")]`)).click();
    await expectText(driver, "#product-name", product.name);
    await click(driver, "#add-to-cart"); // no size chosen yet
    await expectText(driver, "#size-error", "Please select a size.");
    await vision.check("Product, size missing");

    await addToCart(driver, product.quantity);
    await expectHidden(driver, "#size-error");
    await vision.check("Product, added to the cart");

    await click(driver, "#added a");
    await fill(driver, "#promo", promoCode);
    await click(driver, "#promo-form button[type=submit]");
    await expectText(driver, "#promo-message", `${promoCode} applied`);
    await expectVisible(driver, "#cart-discount-row");
    await vision.check("Cart with the promo code");

    await click(driver, '#cart-filled a[href="checkout.html"]');
    await click(driver, "#place-order"); // nothing filled in
    await expectText(driver, "#error-count", "11 fields");
    await vision.check("Checkout, every error shown");

    await fillCheckout(driver, cards.accepted);
    await expectHidden(driver, "#error-summary");
    await vision.check("Checkout, filled in");

    await click(driver, "#place-order");
    await expectText(driver, "#order-title", `Thank you, ${firstName}!`);
    // The order number changes with every order, on purpose: check its shape, and leave it out of the comparison.
    await expectText(driver, changing.orderNumber, /^GD-\d{5}$/);
    await vision.check("Order confirmed", { ignore: [changing.orderNumber] });
  });

  test("a declined card keeps the shopper on the checkout", async () => {
    vision = await open(driver, visionSettings("declined"));
    await visit(driver, `product.html?id=${product.id}`);
    await addToCart(driver, 1);
    await visit(driver, "checkout.html");
    await fillCheckout(driver, cards.declined);
    await click(driver, "#place-order");
    await expectText(driver, "#payment-declined", "Your card was declined");
    assert.match(await driver.getCurrentUrl(), /checkout/);
    await vision.check("Card declined");
  });

  test("send a message from the contact form", async () => {
    vision = await open(driver, visionSettings("contact"));
    await visit(driver, "contact.html");
    await expectText(driver, "h1", "Contact us");
    await vision.check("Contact form");

    await click(driver, "#contact-form button[type=submit]"); // nothing filled in
    await expectText(driver, "#error-count", "4 fields");
    await vision.check("Contact form, every error shown");

    await fill(driver, "#contact-name", shopper.fullName);
    await fill(driver, "#contact-email", shopper.email);
    await click(driver, `input[name="topic"][value="${contact.topic}"]`);
    await fill(driver, "#contact-message", contact.message);
    await click(driver, "#contact-form button[type=submit]");
    await expectText(driver, "#contact-sent .message", `Thank you, ${firstName}`);
    // The ticket number changes with every message, on purpose: check its shape, and leave it out of the comparison.
    await expectText(driver, changing.ticketNumber, /^GD-T-\d+$/);
    await vision.check("Message sent", { ignore: [changing.ticketNumber] });
  });

  test("sign in with the demo account", async () => {
    vision = await open(driver, visionSettings("signIn"));
    await visit(driver, "login.html");
    await expectText(driver, "#signed-out h1", "Sign in");
    await vision.check("Sign-in form");

    await click(driver, "#login-form button[type=submit]"); // nothing filled in
    await expectText(driver, "#error-count", "2 fields");
    await vision.check("Sign-in form, every error shown");

    await fill(driver, "#login-email", account.email);
    await fill(driver, "#login-password", account.password);
    await click(driver, "#login-form button[type=submit]");
    // Signed in, the store goes back to its home page and names the account in its header.
    await expectText(driver, "[data-account-link]", account.email);
    await expectVisible(driver, "#product-grid a");
    await vision.check("Home, signed in");
  });
});
