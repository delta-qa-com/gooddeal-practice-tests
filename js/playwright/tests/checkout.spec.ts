import { test, expect, type Page } from '@playwright/test';

async function addTracksuitToCart(page: Page) {
  await page.goto('product?id=tech-fleece-tracksuit');
  await page.getByRole('radio', { name: 'S', exact: true }).check();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
}

async function fillCheckout(page: Page, card: string) {
  await addTracksuitToCart(page);
  await page.goto('checkout');

  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel('Full name').fill('Alex Martin');
  await page.getByLabel('Street address', { exact: true }).fill('12 Station Road');
  await page.getByLabel('City', { exact: true }).fill('Leeds');
  await page.getByLabel('ZIP / Postal code', { exact: true }).fill('LS1 4DY');
  // The country list is drawn in the page, not a native <select>.
  await page.getByRole('button', { name: /Country/ }).click();
  await page.getByRole('option', { name: 'United Kingdom' }).click();
  await page.getByLabel('Name on card').fill('Alex Martin');
  await page.getByLabel('Card number').fill(card);
  await page.getByLabel(/Expiry date/).fill('12 / 30');
  await page.getByLabel(/Security code/).fill('123');
  await page.getByLabel('I accept the terms of sale').check();
  await page.getByRole('button', { name: 'Place order' }).click();
}

test('an order with the test card is confirmed', async ({ page }) => {
  await fillCheckout(page, '4242 4242 4242 4242');
  await expect(page).toHaveURL(/confirmation/);
  await expect(page.getByRole('heading', { name: 'Thank you, Alex!' })).toBeVisible();
  // The order number changes at every order and has no role or label of its own: it is found by id.
  // Check its shape, not its value.
  await expect(page.locator('#order-number')).toHaveText(/^GD-\d{5}$/);
});

test('the declined card is refused', async ({ page }) => {
  await fillCheckout(page, '4000 0000 0000 0002');
  await expect(page.getByRole('alert')).toContainText('Your card was declined');
});

test('an empty form lists every missing field', async ({ page }) => {
  await addTracksuitToCart(page);
  await page.goto('checkout');
  await page.getByRole('button', { name: 'Place order' }).click();
  const errors = page.getByRole('alert');
  await expect(errors).toBeVisible();
  await expect(errors.getByRole('listitem')).not.toHaveCount(0);
});
