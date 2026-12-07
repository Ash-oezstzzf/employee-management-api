import { randomUUID } from 'node:crypto';
import { APIRequestContext, Page } from '@playwright/test';
import { expect, registerViaApi, test } from './fixtures';

/**
 * Account security on the Account page. Each test registers its own account, because changing the
 * password or signing out everywhere ends the sessions that other tests share. The API context keeps the
 * session from registration, standing in for a second device.
 */
test.describe('Account security', () => {
  let otherDevice: APIRequestContext;
  let password: string;

  test.beforeEach(async ({ page, playwright, baseURL }) => {
    await page.addInitScript(() => localStorage.setItem('peopledesk-lang', 'en'));
    otherDevice = await playwright.request.newContext({ baseURL });
    password = `e2e-${randomUUID()}`;
    const session = await registerViaApi(otherDevice, `e2e-account-${randomUUID()}@example.test`, password);
    await page.context().addCookies([session]);
  });

  test.afterEach(async () => {
    await otherDevice.dispose();
  });

  async function openAccount(page: Page) {
    await page.goto('/directory');
    await page.getByRole('link', { name: 'Account' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Account security' })).toBeVisible();
    return page.locator('main');
  }

  test('changes the password and signs out every other device', async ({ page }) => {
    const panel = await openAccount(page);
    const next = `e2e-new-${randomUUID()}`;
    await panel.getByLabel('Current password').fill('not-the-password');
    await panel.getByLabel('New password', { exact: true }).fill(next);
    await panel.getByLabel('Confirm new password').fill(next);
    await panel.getByRole('button', { name: 'Change password' }).click();
    await expect(panel.getByRole('alert')).toHaveText('Your current password isn’t right.');

    await panel.getByLabel('Current password').fill(password);
    await panel.getByLabel('New password', { exact: true }).fill(next);
    await panel.getByLabel('Confirm new password').fill(next);
    await panel.getByRole('button', { name: 'Change password' }).click();
    await expect(panel.getByRole('status')).toHaveText(/Password changed/);

    expect((await otherDevice.get('/api/employees')).status()).toBe(401);
    await page.goto('/departments');
    await expect(page).toHaveURL(/\/departments$/);
  });

  test('signs out everywhere', async ({ page }) => {
    const panel = await openAccount(page);
    await panel.getByRole('button', { name: 'Sign out everywhere' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await otherDevice.get('/api/employees')).status()).toBe(401);
  });
});
