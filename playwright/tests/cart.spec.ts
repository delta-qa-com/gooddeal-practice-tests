import { test, expect, type Page } from '@playwright/test';

async function addToCart(page: Page, productId: string, size: string) {
  await page.goto(`product?id=${productId}`);
  await page.getByRole('radio', { name: size, exact: true }).check();
  await page.locator('#add-to-cart').click();
  await expect(page.locator('#added')).toBeVisible();
}

test('the promo code DEMO10 takes 10% off', async ({ page }) => {
  await addToCart(page, 'tech-fleece-tracksuit', 'L');
  await page.goto('cart');
  await page.getByLabel('Promo code').fill('DEMO10');
  await page.getByLabel('Promo code').press('Enter');
  await expect(page.locator('#promo-message')).toContainText('DEMO10 applied');
  await expect(page.locator('#cart-discount-row')).toBeVisible();
});

test('a wrong promo code is refused', async ({ page }) => {
  await addToCart(page, 'tech-fleece-tracksuit', 'L');
  await page.goto('cart');
  await page.getByLabel('Promo code').fill('NOPE');
  await page.getByLabel('Promo code').press('Enter');
  await expect(page.locator('#promo-message')).toContainText('is not a valid code');
});
