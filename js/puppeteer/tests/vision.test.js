/**
 * The four journeys of the store with Delta-QA Vision: each test opens a Vision test on its page,
 * plays the journey, and sends the page to Delta-QA at each step with `check`, once the page shows what
 * the assertions expect. `afterEach` closes the Vision test: `close()` waits for Delta-QA's verdict and
 * throws when a difference awaits a judgment, which fails the test.
 *
 * Skipped without DELTAQA_API_KEY.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, test } from "node:test";
import { open } from "@delta-qa/vision/puppeteer";
import { account, cards, changing, contact, product, promoCode, shopper } from "../../shared/data.cjs";
import { baseUrl, skipReason, visionEnabled, visionSettings } from "../../shared/run.cjs";
import { launchChrome, newPage } from "./chrome.js";

/** How long a step waits for the page to show what it expects. */
const TIMEOUT_MS = 10_000;

const firstName = shopper.fullName.split(" ")[0];

async function visit(page, path) {
  await page.goto(new URL(path, baseUrl).href);
}

/** Clicks a link and waits for the page it opens. */
async function follow(page, selector) {
  await Promise.all([page.waitForNavigation(), page.locator(selector).click()]);
}

/** Waits until the element is visible and its text matches, then asserts it: a failure says what the page shows. */
async function expectText(page, selector, expected) {
  const pattern = expected instanceof RegExp ? expected : new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  try {
    await page.waitForFunction(
      (css, source, flags) => {
        const element = document.querySelector(css);
        return element !== null && element.checkVisibility() && new RegExp(source, flags).test(element.textContent.trim());
      },
      { timeout: TIMEOUT_MS },
      selector,
      pattern.source,
      pattern.flags,
    );
  } catch (error) {
    if (error.name !== "TimeoutError") throw error;
  }
  const shown = await page.$eval(selector, (element) => (element.checkVisibility() ? element.textContent.trim() : "(hidden)"));
  assert.match(shown, pattern, `${selector} shows "${shown}"`);
}

async function expectVisible(page, selector) {
  await page.waitForSelector(selector, { visible: true, timeout: TIMEOUT_MS });
}

async function expectHidden(page, selector) {
  await page.waitForSelector(selector, { hidden: true, timeout: TIMEOUT_MS });
}

async function fill(page, selector, value) {
  await page.locator(selector).fill(value);
}

/** Chooses the size and the quantity on the product page, and adds the product to the cart. */
async function addToCart(page, quantity) {
  await page.locator(`#sizes label:has(input[value="${product.size}"])`).click();
  await fill(page, "#quantity", String(quantity));
  await page.locator("#add-to-cart").click();
  await expectText(page, "#added", `Added ${quantity} × ${product.name}`);
}

/** Fills the checkout with the made-up shopper and the given test card. */
async function fillCheckout(page, cardNumber) {
  await fill(page, "#email", shopper.email);
  await fill(page, "#full-name", shopper.fullName);
  await fill(page, "#address", shopper.address);
  await fill(page, "#city", shopper.city);
  await fill(page, "#postal-code", shopper.postalCode);
  // The country is a list drawn in the page, not a native <select>.
  await page.locator("#country").click();
  await page.locator(`#country-options ::-p-text(${shopper.country})`).click();
  await fill(page, "#card-name", shopper.fullName);
  await fill(page, "#card-number", cardNumber);
  await fill(page, "#card-expiry", shopper.cardExpiry);
  await fill(page, "#card-cvc", shopper.cardCvc);
  await page.locator("#terms").click();
  await expectText(page, "#country", shopper.country);
  assert.equal(await page.$eval("#terms", (box) => box.checked), true, "the terms of sale are accepted");
}

describe("GoodDeal journeys with Vision", { skip: visionEnabled ? false : skipReason }, () => {
  let browser;
  let context;
  let page;
  let vision;

  before(async () => {
    browser = await launchChrome();
  });
  after(() => browser?.close());

  beforeEach(async () => {
    ({ context, page } = await newPage(browser));
  });
  afterEach(async () => {
    try {
      await vision?.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
    } finally {
      vision = undefined;
      await context?.close();
    }
  });

  test("order a tracksuit, from the search to the confirmation", async () => {
    vision = await open(page, visionSettings("order"));
    await visit(page, "index.html");
    await expectVisible(page, "#product-grid a");
    await vision.check("Home");

    await fill(page, "#search", product.search);
    await page.keyboard.press("Enter");
    await expectText(page, "#search-status", `for “${product.search}”`);
    await vision.check("Search results");

    await follow(page, `#product-grid ::-p-text(${product.name})`);
    await expectText(page, "#product-name", product.name);
    await page.locator("#add-to-cart").click(); // no size chosen yet
    await expectText(page, "#size-error", "Please select a size.");
    await vision.check("Product, size missing");

    await addToCart(page, product.quantity);
    await expectHidden(page, "#size-error");
    await vision.check("Product, added to the cart");

    await follow(page, "#added a");
    await fill(page, "#promo", promoCode);
    await page.locator("#promo-form button[type=submit]").click();
    await expectText(page, "#promo-message", `${promoCode} applied`);
    await expectVisible(page, "#cart-discount-row");
    await vision.check("Cart with the promo code");

    await follow(page, '#cart-filled a[href="checkout.html"]');
    await page.locator("#place-order").click(); // nothing filled in
    await expectText(page, "#error-count", "11 fields");
    await vision.check("Checkout, every error shown");

    await fillCheckout(page, cards.accepted);
    await expectHidden(page, "#error-summary");
    await vision.check("Checkout, filled in");

    await page.locator("#place-order").click();
    await expectText(page, "#order-title", `Thank you, ${firstName}!`);
    // The order number changes with every order, on purpose: check its shape, and leave it out of the comparison.
    await expectText(page, changing.orderNumber, /^GD-\d{5}$/);
    await vision.check("Order confirmed", { ignore: [changing.orderNumber] });
  });

  test("a declined card keeps the shopper on the checkout", async () => {
    vision = await open(page, visionSettings("declined"));
    await visit(page, `product.html?id=${product.id}`);
    await addToCart(page, 1);
    await visit(page, "checkout.html");
    await fillCheckout(page, cards.declined);
    await page.locator("#place-order").click();
    await expectText(page, "#payment-declined", "Your card was declined");
    assert.match(page.url(), /checkout/);
    await vision.check("Card declined");
  });

  test("send a message from the contact form", async () => {
    vision = await open(page, visionSettings("contact"));
    await visit(page, "contact.html");
    await expectText(page, "h1", "Contact us");
    await vision.check("Contact form");

    await page.locator("#contact-form button[type=submit]").click(); // nothing filled in
    await expectText(page, "#error-count", "4 fields");
    await vision.check("Contact form, every error shown");

    await fill(page, "#contact-name", shopper.fullName);
    await fill(page, "#contact-email", shopper.email);
    await page.locator(`input[name="topic"][value="${contact.topic}"]`).click();
    await fill(page, "#contact-message", contact.message);
    await page.locator("#contact-form button[type=submit]").click();
    await expectText(page, "#contact-sent .message", `Thank you, ${firstName}`);
    // The ticket number changes with every message, on purpose: check its shape, and leave it out of the comparison.
    await expectText(page, changing.ticketNumber, /^GD-T-\d+$/);
    await vision.check("Message sent", { ignore: [changing.ticketNumber] });
  });

  test("sign in with the demo account", async () => {
    vision = await open(page, visionSettings("signIn"));
    await visit(page, "login.html");
    await expectText(page, "#signed-out h1", "Sign in");
    await vision.check("Sign-in form");

    await page.locator("#login-form button[type=submit]").click(); // nothing filled in
    await expectText(page, "#error-count", "2 fields");
    await vision.check("Sign-in form, every error shown");

    await fill(page, "#login-email", account.email);
    await fill(page, "#login-password", account.password);
    await follow(page, "#login-form button[type=submit]");
    // Signed in, the store goes back to its home page and names the account in its header.
    await expectText(page, "[data-account-link]", account.email);
    await expectVisible(page, "#product-grid a");
    await vision.check("Home, signed in");
  });
});
