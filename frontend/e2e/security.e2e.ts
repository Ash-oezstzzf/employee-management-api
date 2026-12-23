import { SESSION_COOKIE, addEmployee, expect, findInDirectory, openDirectory, test, uniqueName } from './fixtures';

const withSession = (value: string) => ({ headers: { Cookie: `${SESSION_COOKIE}=${value}` } });

test.describe('Security', () => {
  test('pages are served with the hardening headers', async ({ request }) => {
    const response = await request.get('/login');
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy']).toContain('camera=()');
  });

  test('the API and internal endpoints are closed to anonymous callers', async ({ request }) => {
    expect((await request.get('/api/employees')).status()).toBe(401);
    expect((await request.get('/api/admin/accounts')).status()).toBe(401);
    expect((await request.get('/actuator')).status()).toBe(404);
    expect((await request.get('/actuator/env')).status()).toBe(404);
    expect((await request.get('/docs')).status()).toBe(404);
    expect((await request.get('/v3/api-docs')).status()).toBe(404);
    expect((await request.get('/error')).status()).toBe(404);
    expect((await request.get('/actuator/health')).status()).toBe(200);
  });

  test('a normal user cannot reach admin endpoints', async ({ request, account }) => {
    const response = await request.get('/api/admin/accounts', withSession(account.session.value));
    expect(response.status()).toBe(403);
  });

  test('a forged token is rejected', async ({ request, account }) => {
    const [head, , signature] = account.session.value.split('.');
    const forged = `${head}.${Buffer.from('{"sub":"admin@example.test","role":"ADMIN"}').toString('base64url')}.${signature ?? ''}`;
    expect((await request.get('/api/employees', withSession(forged))).status()).toBe(401);
  });

  test('the strict CSP (no unsafe-inline) is never violated by the app itself', async ({ signedIn: page }) => {
    const violations: string[] = [];
    page.on('console', message => {
      if (message.type() === 'error' && /Content.Security.Policy/i.test(message.text())) violations.push(message.text());
    });
    const response = await page.goto('/directory');
    expect(response?.headers()['content-security-policy']).not.toContain('unsafe-inline');
    await openDirectory(page);
    await page.getByRole('button', { name: 'Add employee' }).first().click();
    await expect(page.getByRole('dialog', { name: 'Add employee' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Departments' }).click();
    await expect(page).toHaveURL(/\/departments$/);
    await page.getByRole('link', { name: 'Reports' }).click();
    await expect(page).toHaveURL(/\/reports$/);
    expect(violations).toEqual([]);
  });

  test('employee text is shown as text, never run as HTML (stored XSS)', async ({ signedIn: page }) => {
    const payload = '<img src=x onerror="window.__xss=1">';
    const lastName = uniqueName('Xss');
    await openDirectory(page);
    await addEmployee(page, { firstName: payload, lastName });
    await page.reload();
    await findInDirectory(page, lastName);
    await expect(page.getByRole('rowheader', { name: new RegExp(lastName) })).toContainText(payload);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await expect(page.locator('tbody img')).toHaveCount(0);
  });

  test('the session lives in an HttpOnly cookie that page scripts cannot read', async ({ signedIn: page, account }) => {
    await openDirectory(page);
    const visibleToScripts = await page.evaluate(() => ({
      cookies: document.cookie,
      storage: JSON.stringify(localStorage) + JSON.stringify(sessionStorage)
    }));
    expect(visibleToScripts.cookies).not.toContain(SESSION_COOKIE);
    expect(visibleToScripts.storage).not.toContain(account.session.value);
    const session = (await page.context().cookies()).find(cookie => cookie.name === SESSION_COOKIE);
    expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict' });
  });

  test('changes without the CSRF token are refused, even with a valid session', async ({ request, account }) => {
    const response = await request.post('/api/employees', {
      ...withSession(account.session.value),
      data: { firstName: 'Forged', lastName: 'Request', email: `forged-${Date.now()}@example.test`, department: 'X', jobTitle: 'Y' }
    });
    expect(response.status()).toBe(403);
  });
});
