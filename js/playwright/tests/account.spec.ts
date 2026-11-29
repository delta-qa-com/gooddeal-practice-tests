import { test, expect } from '@playwright/test';

test('the demo account signs in', async ({ page }) => {
  await page.goto('login');
  await page.locator('#login-email').fill('demo@gooddeal.test');
  await page.locator('#login-password').fill('Demo1234');
  await page.locator('#login-form button[type="submit"]').click();
  // Signed in, the store goes back to the shop and shows the account in its header.
  await expect(page).not.toHaveURL(/login/);
  await expect(page.locator('[data-account-link]')).toContainText('demo@gooddeal.test');
});

test('a wrong password is refused', async ({ page }) => {
  await page.goto('login');
  await page.locator('#login-email').fill('demo@gooddeal.test');
  await page.locator('#login-password').fill('Wrong1234');
  await page.locator('#login-form button[type="submit"]').click();
  await expect(page.locator('#error-summary')).toBeVisible();
});
