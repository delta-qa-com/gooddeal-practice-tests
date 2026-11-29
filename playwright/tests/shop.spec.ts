import { test, expect } from '@playwright/test';

test('search narrows the product grid', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('searchbox', { name: 'Search products' }).fill('hoodie');
  await page.getByRole('searchbox', { name: 'Search products' }).press('Enter');
  await expect(page.locator('#product-grid a').first()).toBeVisible();
  for (const name of await page.locator('#product-grid h2, #product-grid h3').allTextContents()) {
    expect(name.toLowerCase()).toContain('hoodie');
  }
});

test('a size is required before adding to the cart', async ({ page }) => {
  await page.goto('product?id=tech-fleece-tracksuit');
  await page.locator('#add-to-cart').click();
  await expect(page.locator('#size-error')).toBeVisible();

  await page.getByRole('radio', { name: 'M', exact: true }).check();
  await page.locator('#add-to-cart').click();
  await expect(page.locator('#added')).toContainText('Delta Tech Fleece Tracksuit');
});
