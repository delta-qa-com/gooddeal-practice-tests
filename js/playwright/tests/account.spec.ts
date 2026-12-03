import { test, expect, type Page } from '@playwright/test';

async function signIn(page: Page, password: string) {
  await page.goto('login');
  await page.getByLabel('Email').fill('demo@gooddeal.test');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('the demo account signs in', async ({ page }) => {
  await signIn(page, 'Demo1234');
  // Signed in, the store goes back to the shop and names the account in its header.
  await expect(page).not.toHaveURL(/login/);
  await expect(page.getByRole('link', { name: 'Account, signed in as demo@gooddeal.test' })).toBeVisible();
});

test('a wrong password is refused', async ({ page }) => {
  await signIn(page, 'Wrong1234');
  await expect(page.getByRole('alert')).toBeVisible();
});
