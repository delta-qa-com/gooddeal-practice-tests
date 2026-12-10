/**
 * The four journeys of the store with Delta-QA Vision: each test opens a Vision test, plays the
 * journey, and sends the page to Delta-QA at each step with `check`, once the page shows what the
 * assertions expect.
 *
 * Each check is sent to Delta-QA as the test goes: nothing closes the Vision test, and the test does not
 * wait for Delta-QA's result. `npx @delta-qa/vision wait --commit <sha>` reads it once every test has run.
 *
 * Elements are found as a shopper or a screen reader finds them: by role and accessible name, or by
 * label. Only the order and ticket numbers, which have neither, are found by id.
 *
 * Skipped without DELTAQA_API_KEY.
 */
import { expect, type Page } from '@playwright/test';
import { test } from '@delta-qa/vision/fixture';
import { account, cards, changing, contact, product, promoCode, shopper } from '../../shared/data.cjs';
import { skipReason, visionEnabled, visionSettings } from '../../shared/run.cjs';

/** Puts the tracksuit, size M, in the cart from its product page. */
async function addTracksuitToCart(page: Page, quantity = 1) {
  await page.goto(`product.html?id=${product.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
  await page.getByRole('radio', { name: product.size, exact: true }).check();
  await page.getByLabel('Quantity', { exact: true }).fill(String(quantity));
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByRole('status')).toContainText(`Added ${quantity} × ${product.name}`);
}

/** Fills the checkout with the made-up shopper and the given test card. */
async function fillCheckout(page: Page, cardNumber: string) {
  await page.getByLabel('Email').fill(shopper.email);
  await page.getByLabel('Full name').fill(shopper.fullName);
  await page.getByLabel('Street address', { exact: true }).fill(shopper.address);
  await page.getByLabel('City', { exact: true }).fill(shopper.city);
  await page.getByLabel('ZIP / Postal code', { exact: true }).fill(shopper.postalCode);
  // The country is a list drawn in the page, not a native <select>.
  await page.getByRole('button', { name: /Country/ }).click();
  await page.getByRole('option', { name: shopper.country }).click();
  await page.getByLabel('Name on card').fill(shopper.fullName);
  await page.getByLabel('Card number').fill(cardNumber);
  await page.getByLabel(/Expiry date/).fill(shopper.cardExpiry);
  await page.getByLabel(/Security code/).fill(shopper.cardCvc);
  await page.getByLabel('I accept the terms of sale').check();
  await expect(page.getByRole('button', { name: /Country/ })).toContainText(shopper.country);
}

test.describe('Vision', { tag: '@vision' }, () => {
  test.skip(!visionEnabled, skipReason);

  test('order a tracksuit, from the search to the confirmation', async ({ page, vision }) => {
    const order = await vision.open(page, visionSettings('order'));
    await page.goto('index.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Streetwear & Tracksuits (14)');
    await order.check('Home');

    const search = page.getByRole('searchbox', { name: 'Search products' });
    await search.fill(product.search);
    await search.press('Enter');
    await expect(page.getByRole('status')).toContainText(`for “${product.search}”`);
    await order.check('Search results');

    await page.getByRole('link', { name: new RegExp(product.name) }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(product.name);
    await page.getByRole('button', { name: 'Add to Cart' }).click(); // no size chosen yet
    await expect(page.getByText('Please select a size.')).toBeVisible();
    await order.check('Product, size missing');

    await page.getByRole('radio', { name: product.size, exact: true }).check();
    await page.getByLabel('Quantity', { exact: true }).fill(String(product.quantity));
    await page.getByRole('button', { name: 'Add to Cart' }).click();
    await expect(page.getByRole('status')).toContainText(`Added ${product.quantity} × ${product.name}`);
    await expect(page.getByText('Please select a size.')).toBeHidden();
    await order.check('Product, added to the cart');

    await page.getByRole('link', { name: 'View your cart' }).click();
    await page.getByLabel('Promo code').fill(promoCode);
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByRole('status')).toContainText(`${promoCode} applied`);
    await expect(page.getByText(`Discount (${promoCode})`)).toBeVisible();
    await order.check('Cart with the promo code');

    await page.getByRole('link', { name: 'Proceed to checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click(); // nothing filled in
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Please check 11 fields');
    await order.check('Checkout, every error shown');

    await fillCheckout(page, cards.accepted);
    await expect(page.getByRole('alert')).toBeHidden();
    await order.check('Checkout, filled in');

    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Thank you, ${shopper.fullName.split(' ')[0]}!`);
    // The order number changes with every order, on purpose: check its shape, and leave it out of the comparison.
    await expect(page.locator(changing.orderNumber)).toHaveText(/^GD-\d{5}$/);
    await order.check('Order confirmed', { ignore: [page.locator(changing.orderNumber)] });
  });

  test('a declined card keeps the shopper on the checkout', async ({ page, vision }) => {
    const declined = await vision.open(page, visionSettings('declined'));
    await addTracksuitToCart(page);
    await page.goto('checkout.html');
    await fillCheckout(page, cards.declined);
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('alert')).toContainText('Your card was declined');
    await expect(page).toHaveURL(/checkout/);
    await declined.check('Card declined');
  });

  test('send a message from the contact form', async ({ page, vision }) => {
    const sent = await vision.open(page, visionSettings('contact'));
    await page.goto('contact.html');
    await expect(page.getByRole('heading', { name: 'Contact us' })).toBeVisible();
    await sent.check('Contact form');

    await page.getByRole('button', { name: 'Send message' }).click(); // nothing filled in
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Please check 4 fields');
    await sent.check('Contact form, every error shown');

    await page.getByLabel('Your name').fill(shopper.fullName);
    await page.getByLabel('Email').fill(shopper.email);
    await page.getByLabel(contact.topic).check();
    await page.getByLabel('Message', { exact: true }).fill(contact.message);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('status')).toContainText(`Thank you, ${shopper.fullName.split(' ')[0]}`);
    // The ticket number changes with every message, on purpose: check its shape, and leave it out of the comparison.
    await expect(page.locator(changing.ticketNumber)).toHaveText(/^GD-T-\d+$/);
    await sent.check('Message sent', { ignore: [page.locator(changing.ticketNumber)] });
  });

  test('sign in with the demo account', async ({ page, vision }) => {
    const signedIn = await vision.open(page, visionSettings('signIn'));
    await page.goto('login.html');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await signedIn.check('Sign-in form');

    await page.getByRole('button', { name: 'Sign in' }).click(); // nothing filled in
    await expect(page.getByRole('alert').getByRole('heading')).toHaveText('Please check 2 fields');
    await signedIn.check('Sign-in form, every error shown');

    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    // Signed in, the store goes back to its home page and names the account in its header.
    await expect(page.getByRole('link', { name: `Account, signed in as ${account.email}` })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Streetwear & Tracksuits (14)');
    await signedIn.check('Home, signed in');
  });
});
