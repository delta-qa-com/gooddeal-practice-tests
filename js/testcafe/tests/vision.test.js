/*
 * The four journeys of the store with Delta-QA Vision: each test opens a Vision test on its page (`t`),
 * plays the journey, and sends the page to Delta-QA at each step with `check`, once the page shows what
 * the assertions expect. `afterEach` closes the Vision test: `close()` waits for Delta-QA's verdict and
 * throws when a difference awaits a judgment, which fails the test.
 *
 * Skipped without DELTAQA_API_KEY.
 */
import { open } from "@delta-qa/vision/testcafe";
import { Selector } from "testcafe";
import { account, cards, changing, contact, product, promoCode, shopper } from "../../shared/data.cjs";
import { baseUrl, skipReason, visionEnabled, visionSettings } from "../../shared/run.cjs";

const firstName = shopper.fullName.split(" ")[0];

function visit(t, path) {
  return t.navigateTo(new URL(path, baseUrl).href);
}

/** Chooses the size and the quantity on the product page, and adds the product to the cart. */
async function addToCart(t, quantity) {
  await t
    .click(Selector("#sizes label").withExactText(product.size))
    .typeText("#quantity", String(quantity), { replace: true })
    .expect(Selector("#quantity").value).eql(String(quantity))
    .click("#add-to-cart")
    .expect(Selector("#added").innerText).contains(`Added ${quantity} × ${product.name}`);
}

/** Fills the checkout with the made-up shopper and the given test card. */
async function fillCheckout(t, cardNumber) {
  await t
    .typeText("#email", shopper.email, { replace: true })
    .typeText("#full-name", shopper.fullName, { replace: true })
    .typeText("#address", shopper.address, { replace: true })
    .typeText("#city", shopper.city, { replace: true })
    .typeText("#postal-code", shopper.postalCode, { replace: true })
    // The country is a list drawn in the page, not a native <select>.
    .click("#country")
    .click(Selector("#country-options li").withExactText(shopper.country))
    .typeText("#card-name", shopper.fullName, { replace: true })
    .typeText("#card-number", cardNumber, { replace: true })
    .typeText("#card-expiry", shopper.cardExpiry, { replace: true })
    .typeText("#card-cvc", shopper.cardCvc, { replace: true })
    .click("#terms")
    .expect(Selector("#country").innerText).eql(shopper.country)
    .expect(Selector("#terms").checked).ok("the terms of sale are accepted");
}

const visionFixture = visionEnabled ? fixture : fixture.skip;

visionFixture(visionEnabled ? "GoodDeal journeys with Vision" : `GoodDeal journeys with Vision — ${skipReason}`).afterEach(async (t) => {
  await t.ctx.vision?.close(); // throws when Delta-QA decides UNRESOLVED, REJECTED or FAILED
});

/** Opens the Vision test of the journey on the page of `t`; the fixture closes it after the test. */
async function openVision(t, journey) {
  t.ctx.vision = await open(t, visionSettings(journey));
  return t.ctx.vision;
}

test("order a tracksuit, from the search to the confirmation", async (t) => {
  const vision = await openVision(t, "order");
  await visit(t, "index.html");
  await t.expect(Selector("#product-grid a").exists).ok();
  await vision.check("Home");

  await t.typeText("#search", product.search).pressKey("enter");
  await t.expect(Selector("#search-status").innerText).contains(`for “${product.search}”`);
  await vision.check("Search results");

  await t
    .click(Selector("#product-grid a").withText(product.name))
    .expect(Selector("#product-name").innerText).eql(product.name)
    .click("#add-to-cart") // no size chosen yet
    .expect(Selector("#size-error").innerText).eql("Please select a size.");
  await vision.check("Product, size missing");

  await addToCart(t, product.quantity);
  await t.expect(Selector("#size-error").visible).notOk();
  await vision.check("Product, added to the cart");

  await t
    .click("#added a")
    .typeText("#promo", promoCode)
    .click("#promo-form button[type=submit]")
    .expect(Selector("#promo-message").innerText).contains(`${promoCode} applied`)
    .expect(Selector("#cart-discount-row").visible).ok();
  await vision.check("Cart with the promo code");

  await t
    .click('#cart-filled a[href="checkout.html"]')
    .click("#place-order") // nothing filled in
    .expect(Selector("#error-count").innerText).eql("11 fields");
  await vision.check("Checkout, every error shown");

  await fillCheckout(t, cards.accepted);
  await t.expect(Selector("#error-summary").visible).notOk();
  await vision.check("Checkout, filled in");

  await t
    .click("#place-order")
    .expect(Selector("#order-title").innerText).eql(`Thank you, ${firstName}!`)
    // The order number changes with every order, on purpose: check its shape, and leave it out of the comparison.
    .expect(Selector(changing.orderNumber).innerText).match(/^GD-\d{5}$/);
  await vision.check("Order confirmed", { ignore: [changing.orderNumber] });
});

test("a declined card keeps the shopper on the checkout", async (t) => {
  const vision = await openVision(t, "declined");
  await visit(t, `product.html?id=${product.id}`);
  await addToCart(t, 1);
  await visit(t, "checkout.html");
  await fillCheckout(t, cards.declined);
  await t
    .click("#place-order")
    .expect(Selector("#payment-declined").innerText).contains("Your card was declined");
  await t.expect(t.eval(() => window.location.href)).contains("checkout");
  await vision.check("Card declined");
});

test("send a message from the contact form", async (t) => {
  const vision = await openVision(t, "contact");
  await visit(t, "contact.html");
  await t.expect(Selector("h1").innerText).eql("Contact us");
  await vision.check("Contact form");

  await t
    .click("#contact-form button[type=submit]") // nothing filled in
    .expect(Selector("#error-count").innerText).eql("4 fields");
  await vision.check("Contact form, every error shown");

  await t
    .typeText("#contact-name", shopper.fullName)
    .typeText("#contact-email", shopper.email)
    .click(`input[name="topic"][value="${contact.topic}"]`)
    .typeText("#contact-message", contact.message)
    .click("#contact-form button[type=submit]")
    .expect(Selector("#contact-sent .message").innerText).contains(`Thank you, ${firstName}`)
    // The ticket number changes with every message, on purpose: check its shape, and leave it out of the comparison.
    .expect(Selector(changing.ticketNumber).innerText).match(/^GD-T-\d+$/);
  await vision.check("Message sent", { ignore: [changing.ticketNumber] });
});

test("sign in with the demo account", async (t) => {
  const vision = await openVision(t, "signIn");
  await visit(t, "login.html");
  await t.expect(Selector("#signed-out h1").innerText).eql("Sign in");
  await vision.check("Sign-in form");

  await t
    .click("#login-form button[type=submit]") // nothing filled in
    .expect(Selector("#error-count").innerText).eql("2 fields");
  await vision.check("Sign-in form, every error shown");

  await t
    .typeText("#login-email", account.email)
    .typeText("#login-password", account.password)
    .click("#login-form button[type=submit]")
    // Signed in, the store goes back to its home page and names the account in its header.
    .expect(Selector("[data-account-link]").innerText).eql(account.email)
    .expect(Selector("#product-grid a").exists).ok();
  await vision.check("Home, signed in");
});
