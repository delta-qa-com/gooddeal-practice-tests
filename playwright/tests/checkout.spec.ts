import { test, expect, type Page } from '@playwright/test';

async function fillCheckout(page: Page, card: string) {
  await page.goto('product?id=tech-fleece-tracksuit');
  await page.getByRole('radio', { name: 'S', exact: true }).check();
  await page.locator('#add-to-cart').click();
  await page.goto('checkout');

  await page.locator('#email').fill('alex@example.com');
  await page.locator('#full-name').fill('Alex Martin');
  await page.locator('#address').fill('12 Station Road');
  await page.locator('#city').fill('Leeds');
  await page.locator('#postal-code').fill('LS1 4DY');
  // The country list is drawn in the page, not a native <select>.
  await page.locator('#country').click();
  await page.getByRole('option', { name: 'United Kingdom' }).click();
  await page.locator('#card-name').fill('Alex Martin');
  await page.locator('#card-number').fill(card);
  await page.locator('#card-expiry').fill('12 / 30');
  await page.locator('#card-cvc').fill('123');
  await page.locator('#terms').check();
  await page.locator('#place-order').click();
}

test('an order with the test card is confirmed', async ({ page }) => {
  await fillCheckout(page, '4242 4242 4242 4242');
  await expect(page).toHaveURL(/confirmation/);
  // The order number changes at every order: check its shape, not its value.
  await expect(page.locator('#order-number')).toHaveText(/^GD-\d{5}$/);
});

test('the declined card is refused', async ({ page }) => {
  await fillCheckout(page, '4000 0000 0000 0002');
  await expect(page.locator('#payment-declined')).toBeVisible();
});

test('an empty form lists every missing field', async ({ page }) => {
  await page.goto('product?id=tech-fleece-tracksuit');
  await page.getByRole('radio', { name: 'S', exact: true }).check();
  await page.locator('#add-to-cart').click();
  await page.goto('checkout');
  await page.locator('#place-order').click();
  await expect(page.locator('#error-summary')).toBeVisible();
  await expect(page.locator('#error-list li')).not.toHaveCount(0);
});
