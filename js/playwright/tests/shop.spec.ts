import { test, expect } from '@playwright/test';

test('search narrows the product grid', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('searchbox', { name: 'Search products' });
  await search.fill('hoodie');
  await search.press('Enter');
  // The status says how many products match; the grid shows exactly those, fewer than the 14 of the shop.
  const status = page.getByRole('status');
  await expect(status).toHaveText(/^\d+ results? for “hoodie”\.$/);
  const found = Number((await status.textContent())!.match(/\d+/)![0]);
  expect(found).toBeLessThan(14);
  // The product grid is the section named by the listing title; each product is an item of its list.
  const products = page.getByRole('region', { name: /Streetwear & Tracksuits/ }).getByRole('listitem');
  await expect(products).toHaveCount(found);
  await expect(products.first()).toContainText(/hoodie/i);
});

test('a size is required before adding to the cart', async ({ page }) => {
  await page.goto('product?id=tech-fleece-tracksuit');
  const addToCart = page.getByRole('button', { name: 'Add to Cart' });
  await addToCart.click();
  await expect(page.getByText('Please select a size.')).toBeVisible();

  await page.getByRole('radio', { name: 'M', exact: true }).check();
  await addToCart.click();
  await expect(page.getByRole('status')).toContainText('Delta Tech Fleece Tracksuit');
});
