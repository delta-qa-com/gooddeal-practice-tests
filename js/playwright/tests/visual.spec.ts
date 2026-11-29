import { test, expect } from '@playwright/test';

// Every GoodDeal page is identical on every visit: a screenshot comparison stays green until
// the page really changes. Run once with --update-snapshots to take the baselines.
test('the shop looks the same as its baseline', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveScreenshot('shop.png', { fullPage: true });
});

test('the order confirmation, with its order number ignored', async ({ page }) => {
  await page.goto('product?id=tech-fleece-tracksuit');
  await page.getByRole('radio', { name: 'M', exact: true }).check();
  await page.locator('#add-to-cart').click();
  await page.goto('checkout');
  await page.locator('#email').fill('alex@example.com');
  await page.locator('#full-name').fill('Alex Martin');
  await page.locator('#address').fill('12 Station Road');
  await page.locator('#city').fill('Leeds');
  await page.locator('#postal-code').fill('LS1 4DY');
  await page.locator('#country').click();
  await page.getByRole('option', { name: 'United Kingdom' }).click();
  await page.locator('#card-name').fill('Alex Martin');
  await page.locator('#card-number').fill('4242 4242 4242 4242');
  await page.locator('#card-expiry').fill('12 / 30');
  await page.locator('#card-cvc').fill('123');
  await page.locator('#terms').check();
  await page.locator('#place-order').click();
  // The order number is the one value that changes on purpose: mask it.
  await expect(page).toHaveScreenshot('confirmation.png', { fullPage: true, mask: [page.locator('#order-number')] });
});
