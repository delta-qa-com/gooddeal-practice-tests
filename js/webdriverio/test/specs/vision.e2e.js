/**
 * The four journeys of the store with Delta-QA Vision: each test opens a Vision test on the browser,
 * plays the journey, sends the page to Delta-QA at each step with `check`, once the page shows what the
 * assertions expect, and closes the Vision test at its end: `close()` waits for Delta-QA's verdict and
 * throws when a difference awaits a judgment, which fails the test.
 *
 * Skipped without DELTAQA_API_KEY.
 */
import { open } from "@delta-qa/vision/webdriverio";
import { $, $$, browser, expect } from "@wdio/globals";
import { account, cards, changing, contact, product, promoCode, shopper } from "../../../shared/data.cjs";
import { skipReason, visionEnabled, visionSettings } from "../../../shared/run.cjs";

const firstName = shopper.fullName.split(" ")[0];

/** Chooses the size and the quantity on the product page, and adds the product to the cart. */
async function addToCart(quantity) {
  await $("#sizes").$(`label=${product.size}`).click();
  // The quantity field puts back 1 when it is emptied: the shopper uses its + button instead.
  for (let count = 1; count < quantity; count++) {
    await $('button[aria-label="Increase quantity"]').click();
  }
  await expect($("#quantity")).toHaveValue(String(quantity));
  await $("#add-to-cart").click();
  await expect($("#added")).toHaveText(expect.stringContaining(`Added ${quantity} × ${product.name}`));
}

/** Fills the checkout with the made-up shopper and the given test card. */
async function fillCheckout(cardNumber) {
  await $("#email").setValue(shopper.email);
  await $("#full-name").setValue(shopper.fullName);
  await $("#address").setValue(shopper.address);
  await $("#city").setValue(shopper.city);
  await $("#postal-code").setValue(shopper.postalCode);
  // The country is a list drawn in the page, not a native <select>.
  await $("#country").click();
  await $("#country-options").$(`li=${shopper.country}`).click();
  await $("#card-name").setValue(shopper.fullName);
  await $("#card-number").setValue(cardNumber);
  await $("#card-expiry").setValue(shopper.cardExpiry);
  await $("#card-cvc").setValue(shopper.cardCvc);
  await $("#terms").click();
  await expect($("#country")).toHaveText(shopper.country);
  await expect($("#terms")).toBeSelected();
}

const suite = visionEnabled ? describe : describe.skip;

suite(visionEnabled ? "GoodDeal journeys with Vision" : `GoodDeal journeys with Vision — ${skipReason}`, () => {
  let vision;

  afterEach(async () => {
    // A journey that failed before its end left its Vision test open: it is closed here.
    const left = vision !== undefined && !vision.closed ? vision : undefined;
    vision = undefined;
    try {
      await left?.close();
    } finally {
      // A new browser session for each test, so that no test sees the cart or the account of another one.
      await browser.reloadSession();
    }
  });

  it("order a tracksuit, from the search to the confirmation", async () => {
    vision = await open(browser, visionSettings("order"));
    await browser.url("index.html");
    await expect($$("#product-grid a")).toBeElementsArrayOfSize({ gte: 1 });
    await vision.check("Home");

    await $("#search").setValue(product.search);
    await browser.keys("Enter");
    await expect($("#search-status")).toHaveText(expect.stringContaining(`for “${product.search}”`));
    await vision.check("Search results");

    await $("#product-grid").$(`a*=${product.name}`).click();
    await expect($("#product-name")).toHaveText(product.name);
    await $("#add-to-cart").click(); // no size chosen yet
    await expect($("#size-error")).toHaveText("Please select a size.");
    await vision.check("Product, size missing");

    await addToCart(product.quantity);
    await expect($("#size-error")).not.toBeDisplayed();
    await vision.check("Product, added to the cart");

    await $("#added a").click();
    await $("#promo").setValue(promoCode);
    await $("#promo-form button[type=submit]").click();
    await expect($("#promo-message")).toHaveText(expect.stringContaining(`${promoCode} applied`));
    await expect($("#cart-discount-row")).toBeDisplayed();
    await vision.check("Cart with the promo code");

    await $('#cart-filled a[href="checkout.html"]').click();
    await $("#place-order").click(); // nothing filled in
    await expect($("#error-count")).toHaveText("11 fields");
    await vision.check("Checkout, every error shown");

    await fillCheckout(cards.accepted);
    await expect($("#error-summary")).not.toBeDisplayed();
    await vision.check("Checkout, filled in");

    await $("#place-order").click();
    await expect($("#order-title")).toHaveText(`Thank you, ${firstName}!`);
    // The order number changes with every order, on purpose: check its shape, and leave it out of the comparison.
    await expect($(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await vision.check("Order confirmed", { ignore: [changing.orderNumber] });
    await vision.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
  });

  it("a declined card keeps the shopper on the checkout", async () => {
    vision = await open(browser, visionSettings("declined"));
    await browser.url(`product.html?id=${product.id}`);
    await addToCart(1);
    await browser.url("checkout.html");
    await fillCheckout(cards.declined);
    await $("#place-order").click();
    await expect($("#payment-declined")).toHaveText(expect.stringContaining("Your card was declined"));
    await expect(browser).toHaveUrl(expect.stringContaining("checkout"));
    await vision.check("Card declined");
    await vision.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
  });

  it("send a message from the contact form", async () => {
    vision = await open(browser, visionSettings("contact"));
    await browser.url("contact.html");
    await expect($("h1")).toHaveText("Contact us");
    await vision.check("Contact form");

    await $("#contact-form button[type=submit]").click(); // nothing filled in
    await expect($("#error-count")).toHaveText("4 fields");
    await vision.check("Contact form, every error shown");

    await $("#contact-name").setValue(shopper.fullName);
    await $("#contact-email").setValue(shopper.email);
    await $(`input[name="topic"][value="${contact.topic}"]`).click();
    await $("#contact-message").setValue(contact.message);
    await $("#contact-form button[type=submit]").click();
    await expect($("#contact-sent .message")).toHaveText(expect.stringContaining(`Thank you, ${firstName}`));
    // The ticket number changes with every message, on purpose: check its shape, and leave it out of the comparison.
    await expect($(changing.ticketNumber)).toHaveText(/^GD-T-\d+$/);
    await vision.check("Message sent", { ignore: [changing.ticketNumber] });
    await vision.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
  });

  it("sign in with the demo account", async () => {
    vision = await open(browser, visionSettings("signIn"));
    await browser.url("login.html");
    await expect($("#signed-out h1")).toHaveText("Sign in");
    await vision.check("Sign-in form");

    await $("#login-form button[type=submit]").click(); // nothing filled in
    await expect($("#error-count")).toHaveText("2 fields");
    await vision.check("Sign-in form, every error shown");

    await $("#login-email").setValue(account.email);
    await $("#login-password").setValue(account.password);
    await $("#login-form button[type=submit]").click();
    // Signed in, the store goes back to its home page and names the account in its header.
    await expect(browser).not.toHaveUrl(expect.stringContaining("login"));
    await expect($("[data-account-link]")).toHaveText(account.email);
    await expect($$("#product-grid a")).toBeElementsArrayOfSize({ gte: 1 });
    await vision.check("Home, signed in");
    await vision.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
  });
});
