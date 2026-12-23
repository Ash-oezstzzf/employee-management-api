import AxeBuilder from '@axe-core/playwright';
import { Page } from '@playwright/test';
import { expect, openDirectory, test } from './fixtures';

/** WCAG 2.1 level A and AA rules, the level EU accessibility law (EN 301 549) refers to. */
async function expectNoViolations(page: Page, context: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const summary = results.violations.map(v => `${v.id} (${v.impact}): ${v.help} — ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`);
  expect(summary, `${context} has accessibility violations`).toEqual([]);
}

test.describe('Accessibility (axe, WCAG 2.1 AA)', () => {
  test('sign-in page, in both languages', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('peopledesk-lang', 'en'));
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expectNoViolations(page, 'sign-in page');
    await page.getByRole('combobox', { name: 'Language' }).selectOption('de');
    await expectNoViolations(page, 'German sign-in page');
  });

  test('directory, as table and as cards', async ({ signedIn: page }) => {
    await openDirectory(page);
    await expectNoViolations(page, 'directory table');
    await page.getByRole('button', { name: 'Card view' }).click();
    await expectNoViolations(page, 'directory cards');
  });

  test('employee form with validation errors', async ({ signedIn: page }) => {
    await openDirectory(page);
    await page.getByRole('button', { name: 'Add employee' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Create employee' }).click();
    await expect(page.getByText('This field is required.').first()).toBeVisible();
    await expectNoViolations(page, 'employee form');
  });

  test('departments, reports and help', async ({ signedIn: page }) => {
    await page.goto('/departments');
    await expect(page.getByRole('heading', { level: 1, name: 'Departments' })).toBeVisible();
    await expectNoViolations(page, 'departments page');
    await page.getByRole('link', { name: 'Reports' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'People report' })).toBeVisible();
    await expectNoViolations(page, 'reports page');
    await page.getByRole('button', { name: 'Help' }).click();
    await expect(page.getByRole('dialog', { name: 'Working with the directory' })).toBeVisible();
    await expectNoViolations(page, 'help dialog');
  });

  test('account page', async ({ signedIn: page }) => {
    await page.goto('/account');
    await expect(page.getByRole('heading', { level: 1, name: 'Account security' })).toBeVisible();
    await expectNoViolations(page, 'account page');
  });

  test('every screen in the dark theme, including the no-match state', async ({ signedIn }) => {
    await signedIn.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await signedIn.emulateMedia({ colorScheme: 'dark' });
    await openDirectory(signedIn);
    await expect(signedIn.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expectNoViolations(signedIn, 'dark directory');
    await signedIn.getByRole('searchbox').fill('no-such-person-anywhere');
    await expect(signedIn.getByRole('heading', { name: 'No one matches' })).toBeVisible();
    await expectNoViolations(signedIn, 'dark no-match state');
    await signedIn.getByRole('button', { name: 'Clear filters' }).click();
    await expect(signedIn.getByRole('searchbox')).toHaveValue('');
    for (const [path, heading] of [['/departments', 'Departments'], ['/reports', 'People report'], ['/account', 'Account security']]) {
      await signedIn.goto(path);
      await expect(signedIn.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      await expectNoViolations(signedIn, `dark ${path}`);
    }
  });

  test('sign-in page in the dark theme', async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem('peopledesk-lang', 'en'); localStorage.setItem('theme', 'dark'); });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/login');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expectNoViolations(page, 'dark sign-in page');
  });
});
