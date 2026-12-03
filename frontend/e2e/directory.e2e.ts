import { addEmployee, expect, newAccount, openDirectory, test, uniqueName } from './fixtures';

test.describe('Working with the directory', () => {
  test('adds, edits and deletes an employee', async ({ signedIn: page }) => {
    const lastName = uniqueName('Lifecycle');
    await openDirectory(page);
    await addEmployee(page, { lastName, salary: '64000' });
    await expect(page.getByRole('status')).toHaveText('Employee added to the directory.');
    const row = page.getByRole('row', { name: new RegExp(lastName) });
    await expect(row).toContainText('64,000');

    await row.getByRole('button', { name: `Edit Erika ${lastName}` }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit employee' });
    await dialog.getByLabel('Job title').fill('Lead Test Engineer');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Lead Test Engineer');

    await row.getByRole('button', { name: `Delete Erika ${lastName}` }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Delete this employee?' });
    await expect(confirm.getByRole('button', { name: 'Keep record' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByRole('rowheader', { name: new RegExp(lastName) })).toHaveCount(0);
  });

  test('keeps the directory after a refresh on a deep link', async ({ signedIn: page }) => {
    const lastName = uniqueName('Persisted');
    await openDirectory(page);
    await addEmployee(page, { lastName });
    await page.reload();
    await expect(page.getByRole('rowheader', { name: new RegExp(lastName) })).toBeVisible();
  });

  test('finds employees by search, department and the departments page', async ({ signedIn: page }) => {
    const lastName = uniqueName('Findable');
    const department = uniqueName('Dept');
    await openDirectory(page);
    await addEmployee(page, { lastName, department, jobTitle: 'Cartographer' });

    await page.getByRole('searchbox').fill('cartographer');
    await expect(page.getByRole('rowheader', { name: new RegExp(lastName) })).toBeVisible();
    await page.getByRole('searchbox').fill('');

    await page.getByRole('link', { name: 'Departments' }).click();
    await page.getByRole('button', { name: new RegExp(department) }).click();
    await expect(page).toHaveURL(/\/directory$/);
    await expect(page.getByRole('combobox', { name: 'Department' })).toHaveValue(department);
    await expect(page.locator('tbody tr')).toHaveCount(1);
  });

  test('shows a colleague the record but not its salary, and refuses their changes', async ({ signedIn: page, playwright, baseURL }) => {
    const lastName = uniqueName('Private');
    await openDirectory(page);
    await addEmployee(page, { lastName, salary: '91000' });

    const api = await playwright.request.newContext({ baseURL });
    const colleague = await newAccount(api);
    const listed = await (await api.get('/api/employees')).json() as { lastName: string; id: string; salary: number | null; salaryHidden: boolean; canEdit: boolean }[];
    const record = listed.find(employee => employee.lastName === lastName)!;
    expect(record).toMatchObject({ salary: null, salaryHidden: true, canEdit: false });

    const xsrf = (await api.storageState()).cookies.find(cookie => cookie.name === 'XSRF-TOKEN')!.value;
    const refused = await api.delete(`/api/employees/${record.id}`, { headers: { 'X-XSRF-TOKEN': xsrf } });
    expect(refused.status()).toBe(403);
    await api.dispose();

    const colleagueContext = await page.context().browser()!.newContext({ baseURL });
    await colleagueContext.addCookies([colleague.session]);
    const view = await colleagueContext.newPage();
    await view.addInitScript(() => localStorage.setItem('peopledesk-lang', 'en'));
    await view.goto('/directory');
    const row = view.getByRole('row', { name: new RegExp(lastName) });
    await expect(row).toContainText('Hidden');
    await expect(row).not.toContainText('91,000');
    await expect(row.getByRole('button')).toHaveCount(0);
    await colleagueContext.close();
  });

  test('downloads a CSV report', async ({ signedIn: page }) => {
    await openDirectory(page);
    await page.getByRole('link', { name: 'Reports' }).click();
    await expect(page.getByRole('heading', { name: 'People report' })).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV' }).click()
    ]);
    expect(download.suggestedFilename()).toBe('people-report.csv');
  });
});
