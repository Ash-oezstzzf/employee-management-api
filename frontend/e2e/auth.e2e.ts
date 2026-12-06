import { randomUUID } from 'node:crypto';
import { SESSION_COOKIE, expect, test } from './fixtures';

test.describe('Signing in', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('peopledesk-lang', 'en'));
  });

  test('sends signed-out visitors from a deep link to the sign-in page', async ({ page }) => {
    await page.goto('/reports');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  test('validates the form in the browser before contacting the server', async ({ page }) => {
    const authCalls: string[] = [];
    page.on('request', request => {
      if (request.method() === 'POST' && request.url().includes('/api/auth/')) authCalls.push(request.url());
    });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Enter your email address.')).toBeVisible();
    await expect(page.getByText('Enter your password.')).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveAttribute('aria-invalid', 'true');

    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByLabel('Password', { exact: true }).fill('short');
    await page.getByLabel('Password', { exact: true }).blur();
    await expect(page.getByText('Use 12 to 72 characters.')).toBeVisible();
    expect(authCalls).toEqual([]);
  });

  test('registers a new account and opens the directory', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.getByLabel('Email').fill(`e2e-new-${Date.now()}@example.test`);
    const password = `e2e-${randomUUID()}`;
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm password').fill(password);
    await page.getByRole('button', { name: 'Register', exact: true }).click();
    await expect(page).toHaveURL(/\/directory$/);
    await expect(page.getByRole('heading', { name: 'Employee directory' })).toBeVisible();
  });

  test('gives the same answer for a wrong password and an unknown email', async ({ page, account }) => {
    await page.goto('/login');
    for (const email of [account.email, `nobody-${Date.now()}@example.test`]) {
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Password', { exact: true }).fill('definitely-wrong-password');
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
    }
    await expect(page).toHaveURL(/\/login$/);
  });

  test('signs in, signs out and blocks the directory again', async ({ page, account }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/directory$/);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await page.context().cookies()).map(cookie => cookie.name)).not.toContain(SESSION_COOKIE);
    await page.goto('/directory');
    await expect(page).toHaveURL(/\/login$/);
  });
});
