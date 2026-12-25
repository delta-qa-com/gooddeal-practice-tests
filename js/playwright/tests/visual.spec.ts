import { test, expect } from '@playwright/test';

// GoodDeal changes a few pixels no one can see at every visit, as a real browser does from one run
// to the next: a pixel-by-pixel screenshot comparison would fail on them. `?stable=1` keeps the
// pixels still for the rest of the tab, so these screenshots stay green until the page really
// changes. Run once with --update-snapshots to take the baselines.
test('the shop looks the same as its baseline', async ({ page }) => {
  await page.goto('./?stable=1');
  await expect(page).toHaveScreenshot('shop.png', { fullPage: true });
});

test('the order confirmation, with its order number ignored', async ({ page }) => {
  await page.goto('product?id=fleece-tracksuit&stable=1');
  await page.getByRole('radio', { name: 'M', exact: true }).check();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
  await page.goto('checkout');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel('Full name').fill('Alex Martin');
  await page.getByLabel('Street address', { exact: true }).fill('12 Station Road');
  await page.getByLabel('City', { exact: true }).fill('Leeds');
  await page.getByLabel('ZIP / Postal code', { exact: true }).fill('LS1 4DY');
  await page.getByRole('button', { name: /Country/ }).click();
  await page.getByRole('option', { name: 'United Kingdom' }).click();
  await page.getByLabel('Name on card').fill('Alex Martin');
  await page.getByLabel('Card number').fill('4242 4242 4242 4242');
  await page.getByLabel(/Expiry date/).fill('12 / 30');
  await page.getByLabel(/Security code/).fill('123');
  await page.getByLabel('I accept the terms of sale').check();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, Alex!' })).toBeVisible();
  // The order number is the one value that changes on purpose, and it has no role or label: mask it by id.
  await expect(page).toHaveScreenshot('confirmation.png', { fullPage: true, mask: [page.locator('#order-number')] });
});
