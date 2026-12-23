import { randomUUID } from 'node:crypto';
import { APIRequestContext, Cookie, Page, expect, test as base } from '@playwright/test';

export interface Account {
  email: string;
  password: string;
  /** The HttpOnly session cookie issued at registration, for API-level checks. */
  session: Cookie;
}

export const SESSION_COOKIE = '__Host-peopledesk-session';

/**
 * Registers through the API the way the app does: fetch the CSRF cookie first, then echo it in the
 * X-XSRF-TOKEN header. Returns the session cookie the server set.
 */
export async function registerViaApi(api: APIRequestContext, email: string, password: string): Promise<Cookie> {
  await api.get('/api/auth/session');
  const xsrf = (await api.storageState()).cookies.find(cookie => cookie.name === 'XSRF-TOKEN');
  expect(xsrf, 'the server hands out a CSRF cookie').toBeDefined();
  const response = await api.post('/api/auth/register', {
    data: { email, password },
    headers: { 'X-XSRF-TOKEN': xsrf!.value }
  });
  expect(response.status(), await response.text()).toBe(201);
  const session = (await api.storageState()).cookies.find(cookie => cookie.name === SESSION_COOKIE);
  expect(session, 'the server sets the session cookie').toBeDefined();
  return session!;
}

/** A fresh user with their own browser session, e.g. a colleague in a permissions test. */
export async function newAccount(api: APIRequestContext): Promise<Account> {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
  const password = `e2e-${randomUUID()}`;
  return { email, password, session: await registerViaApi(api, email, password) };
}

/**
 * account: one real user per worker, registered through the API (keeps tests fast and well under
 * the sign-in rate limit).
 * signedIn: a page whose browser already holds that user's session cookie, in English.
 */
export const test = base.extend<{ signedIn: Page }, { account: Account }>({
  account: [
    async ({ playwright }, use, workerInfo) => {
      const api = await playwright.request.newContext({ baseURL: workerInfo.project.use.baseURL });
      await use(await newAccount(api));
      await api.dispose();
    },
    { scope: 'worker' }
  ],

  signedIn: async ({ page, account }, use) => {
    await page.context().addCookies([account.session]);
    await page.addInitScript(() => {
      if (!localStorage.getItem('peopledesk-lang')) localStorage.setItem('peopledesk-lang', 'en');
    });
    await use(page);
  }
});

export { expect };

/** A surname no other test (or earlier run) uses, so tests stay independent on a shared database. */
export function uniqueName(label: string): string {
  return `${label}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;
}

/** Opens the directory and waits for the employees to load. */
export async function openDirectory(page: Page): Promise<void> {
  await page.goto('/directory');
  await expect(page.getByRole('heading', { level: 1, name: 'Employee directory' })).toBeVisible();
  await expect(page.locator('.directory-panel')).toHaveAttribute('aria-busy', 'false');
}

/** The table shows one page at a time, so a test looks a record up by search before checking it. */
export async function findInDirectory(page: Page, text: string): Promise<void> {
  await page.getByRole('searchbox').fill(text);
  await expect(page.getByRole('rowheader', { name: new RegExp(text) }).first()).toBeVisible();
}

export interface NewEmployee {
  firstName?: string;
  lastName: string;
  department?: string;
  jobTitle?: string;
  salary?: string;
}

/** Adds an employee through the UI and waits until the record is listed. Returns the email used. */
export async function addEmployee(page: Page, person: NewEmployee): Promise<string> {
  const email = `${person.lastName.toLowerCase()}@example.test`;
  await page.getByRole('button', { name: 'Add employee' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add employee' });
  await dialog.getByLabel('First name').fill(person.firstName ?? 'Erika');
  await dialog.getByLabel('Last name').fill(person.lastName);
  await dialog.getByLabel('Work email').fill(email);
  await dialog.getByLabel('Department').fill(person.department ?? 'Quality');
  await dialog.getByLabel('Job title').fill(person.jobTitle ?? 'Test Engineer');
  if (person.salary) await dialog.getByLabel(/Salary/).fill(person.salary);
  await dialog.getByRole('button', { name: 'Create employee' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('rowheader', { name: new RegExp(person.lastName) })).toBeVisible();
  return email;
}
