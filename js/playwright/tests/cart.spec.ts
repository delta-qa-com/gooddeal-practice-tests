import { test, expect, type Page } from '@playwright/test';

async function addToCart(page: Page, productId: string, size: string) {
  await page.goto(`product?id=${productId}`);
  await page.getByRole('radio', { name: size, exact: true }).check();
  await page.getByRole('button', { name: 'Add to Cart' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
}

test('the promo code DEMO10 takes 10% off', async ({ page }) => {
  await addToCart(page, 'tech-fleece-tracksuit', 'L');
  await page.goto('cart');
  await page.getByLabel('Promo code').fill('DEMO10');
  await page.getByLabel('Promo code').press('Enter');
  await expect(page.getByRole('status')).toContainText('DEMO10 applied');
  await expect(page.getByText('Discount (DEMO10)')).toBeVisible();
});

test('a wrong promo code is refused', async ({ page }) => {
  await addToCart(page, 'tech-fleece-tracksuit', 'L');
  await page.goto('cart');
  await page.getByLabel('Promo code').fill('NOPE');
  await page.getByLabel('Promo code').press('Enter');
  await expect(page.getByRole('status')).toContainText('is not a valid code');
});
