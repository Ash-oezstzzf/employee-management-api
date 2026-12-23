import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppComponent } from './app.component';
import { appConfig } from './app.config';
import { Employee } from './core/employees/employee.model';

/**
 * End-to-end style tests: the real application (router, lazy routes, guards, interceptor, zoneless
 * change detection) bootstrapped exactly like main.ts, with only the HTTP backend faked.
 */
const employees: Employee[] = [
  { id: 'a-1', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.test', department: 'Engineering', jobTitle: 'Engineer', salary: 90000, salaryHidden: false, canEdit: true },
  { id: 'b-2', firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.test', department: 'Research', jobTitle: 'Scientist', salary: null, salaryHidden: true, canEdit: false }
];

/** What the fake server holds; tests change it to add or delete records. */
let directory: Employee[] = [];

let appRef: ApplicationRef;
let http: HttpTestingController;

const session = { email: 'tester@example.test', role: 'USER', expiresAt: '2030-01-01T00:00:00Z' };

/** Boots the app; the route guards ask the server for the session first, answered here. */
async function start(path: string, signedIn: boolean): Promise<void> {
  history.replaceState({}, '', path);
  document.body.appendChild(document.createElement('app-root'));
  appRef = await bootstrapApplication(AppComponent, { providers: [...appConfig.providers, provideHttpClientTesting()] });
  http = appRef.injector.get(HttpTestingController);
  // Not stable() here: the app cannot become stable while the session check is still unanswered.
  for (let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve));
  const check = http.expectOne('/api/auth/session');
  if (signedIn) check.flush(session);
  else check.flush(null, { status: 204, statusText: 'No Content' });
  await stable();
}

/** Starts signed in and answers the directory requests. */
async function startSignedIn(path = '/directory'): Promise<void> {
  await start(path, true);
  answerDirectory();
  await stable();
}

/**
 * Answers every open summary and page request the way the server does: search, department filter, name order and
 * paging over `directory`, and an average of the salaries the user may see. Returns the requests it answered.
 */
function answerDirectory(): TestRequest[] {
  const answered: TestRequest[] = [];
  for (const request of http.match('/api/employees/summary')) {
    const counts = new Map<string, number>();
    directory.forEach(e => counts.set(e.department, (counts.get(e.department) ?? 0) + 1));
    const salaries = directory.map(e => e.salary).filter((salary): salary is number => salary !== null);
    request.flush({
      totalEmployees: directory.length,
      departments: [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([name, count]) => ({ name, count })),
      averageSalary: salaries.length ? salaries.reduce((sum, value) => sum + value, 0) / salaries.length : null
    });
    answered.push(request);
  }
  for (const request of http.match(r => r.url === '/api/employees/page')) {
    const params = request.request.params;
    const query = (params.get('q') ?? '').toLowerCase();
    const department = (params.get('department') ?? '').toLowerCase();
    const size = Number(params.get('size'));
    const pageNumber = Number(params.get('page'));
    const matches = directory
      .filter(e => (!department || e.department.toLowerCase() === department)
        && (!query || [`${e.firstName} ${e.lastName}`, e.email, e.jobTitle].some(t => t.toLowerCase().includes(query))))
      .sort((a, b) => a.lastName.localeCompare(b.lastName));
    if (params.get('direction') === 'desc') matches.reverse();
    request.flush({
      items: matches.slice(pageNumber * size, pageNumber * size + size), page: pageNumber, size,
      totalItems: matches.length, totalPages: Math.ceil(matches.length / size)
    });
    answered.push(request);
  }
  return answered;
}

/** Longer than the search box's pause before it asks the server. */
const afterTyping = () => new Promise(resolve => setTimeout(resolve, 300));

/** Waits for lazy routes, deferred blocks, pending promises and the next render. */
async function stable(): Promise<void> {
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setTimeout(resolve));
    await appRef.whenStable();
  }
}

const page = () => document.querySelector('app-root') as HTMLElement;
const $ = <T extends Element = HTMLElement>(selector: string) => page().querySelector<T>(selector);
const $$ = (selector: string) => Array.from(page().querySelectorAll<HTMLElement>(selector));
const text = () => page().textContent ?? '';
const chooseLanguage = (code: string) => {
  const picker = $<HTMLSelectElement>('.topbar .lang-toggle')!;
  picker.value = code;
  picker.dispatchEvent(new Event('change'));
};
const button = (label: string) => $$('button').find(b => b.textContent?.trim() === label || b.getAttribute('aria-label') === label) as HTMLButtonElement;

function type(selector: string, value: string): void {
  const input = $<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
}

describe('PeopleDesk app', () => {
  beforeEach(() => {
    localStorage.setItem('peopledesk-lang', 'en');
    directory = [...employees];
  });

  afterEach(() => {
    // The sign-in page asks once which options the server has on; tests that do not care answer "none".
    http.match('/api/auth/human-check').forEach(request => request.flush({ siteKey: null, emailCodes: false }));
    http.verify();
    appRef.destroy();
    document.querySelector('app-root')?.remove();
  });

  it('sends signed-out visitors to the sign-in page', async () => {
    await start('/directory', false);
    expect(location.pathname).toBe('/login');
    expect($('h1')?.textContent).toContain('Welcome back');
  });

  it('validates the form before calling the API, then shows the server error', async () => {
    await start('/login', false);
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    expect(text()).toContain('Enter your email address.');
    http.expectNone('/api/auth/login');

    type('#email', 'nobody@example.test');
    type('#password', 'wrong-password-123');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    http.expectOne('/api/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });
    await stable();
    expect($('.error')?.textContent).toContain('Email or password is incorrect.');
  });

  it('resets a forgotten password with the emailed code', async () => {
    await start('/login', false);
    http.expectOne('/api/auth/human-check').flush({ siteKey: null, emailCodes: true });
    await stable();
    $<HTMLButtonElement>('.auth-link')!.click();
    await stable();
    expect($('h1')?.textContent).toContain('Reset your password');
    expect(document.activeElement).toBe($('h1'));

    type('#email', 'ada@example.test');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    const forgot = http.expectOne('/api/auth/password/forgot');
    expect(forgot.request.body).toEqual({ email: 'ada@example.test' });
    forgot.flush(null, { status: 202, statusText: 'Accepted' });
    await stable();
    expect($('h1')?.textContent).toContain('Choose a new password');
    expect(text()).toContain('ada@example.test');
    expect($<HTMLButtonElement>('.auth-link.resend')!.disabled).toBe(true);

    type('#code', '12345');
    type('#new-password', 'a-brand-new-passphrase');
    type('#confirm-new-password', 'a-brand-new-passphrase');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    expect(text()).toContain('Enter the 6 digits from the email.');
    http.expectNone('/api/auth/password/reset');

    type('#code', '123456');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    const reset = http.expectOne('/api/auth/password/reset');
    expect(reset.request.body).toEqual({ email: 'ada@example.test', code: '123456', password: 'a-brand-new-passphrase' });
    reset.flush(session);
    await stable();
    answerDirectory();
    await stable();
    expect(location.pathname).toBe('/directory');
  });

  it('will not sign up until both passwords match', async () => {
    await start('/login', false);
    $<HTMLButtonElement>('.auth-switch')!.click();
    http.expectOne('/api/auth/human-check').flush({ siteKey: null, emailCodes: false });
    await stable();
    type('#email', 'new.user@example.test');
    type('#password', 'long-enough-password');
    type('#confirm-password', 'long-enough-passw0rd');
    await stable();
    expect($('#confirm-password-error')?.textContent).toContain('The passwords don’t match.');
    expect($('#confirm-password')!.getAttribute('aria-invalid')).toBe('true');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    http.expectNone('/api/auth/register');

    type('#confirm-password', 'long-enough-password');
    await stable();
    expect($('#confirm-password-error')).toBeNull();
  });

  it('asks for the emailed code after sign-up when the server wants it confirmed', async () => {
    await start('/login', false);
    http.expectOne('/api/auth/human-check').flush({ siteKey: null, emailCodes: true });
    await stable();
    $<HTMLButtonElement>('.auth-switch')!.click();
    await stable();
    type('#email', 'new.user@example.test');
    type('#password', 'long-enough-password');
    type('#confirm-password', 'long-enough-password');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    http.expectOne('/api/auth/register').flush({ email: 'new.user@example.test', verificationRequired: true }, { status: 202, statusText: 'Accepted' });
    await stable();
    expect($('h1')?.textContent).toContain('Check your email');
    expect(location.pathname).toBe('/login');

    type('#code', '654321');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    http.expectOne('/api/auth/verify-email').flush({ reason: 'CODE_WRONG' }, { status: 400, statusText: 'Bad Request' });
    await stable();
    expect($('.error')?.textContent).toContain('That code isn’t right.');
  });

  it('registers with the honeypot field, then opens the directory', async () => {
    await start('/login', false);
    $<HTMLButtonElement>('.auth-switch')!.click();
    http.expectOne('/api/auth/human-check').flush({ siteKey: null });
    await stable();
    expect($('app-human-check')).toBeNull();
    type('#email', 'new.user@example.test');
    type('#password', 'long-enough-password');
    type('#confirm-password', 'long-enough-password');
    $<HTMLButtonElement>('button[type=submit]')!.click();
    await stable();
    const register = http.expectOne('/api/auth/register');
    expect(register.request.body).toEqual({ email: 'new.user@example.test', password: 'long-enough-password', website: '' });
    register.flush(session, { status: 201, statusText: 'Created' });
    await stable();

    const answered = answerDirectory();
    expect(answered).toHaveLength(2);
    expect(answered.some(request => request.request.headers.has('Authorization'))).toBe(false);
    await stable();
    expect(location.pathname).toBe('/directory');
    expect(text()).toContain('Ada Lovelace');
  });

  it('requires the Turnstile human check on sign-up when the server has it switched on', async () => {
    let solve: (token: string) => void = () => undefined;
    const reset = vi.fn();
    window.turnstile = {
      render: (_container, options) => {
        solve = options.callback;
        return 'widget-1';
      },
      reset,
      remove: vi.fn()
    };
    try {
      await start('/login', false);
      $<HTMLButtonElement>('.auth-switch')!.click();
      http.expectOne('/api/auth/human-check').flush({ siteKey: 'site-key' });
      await stable();
      expect(text()).toContain('Sign-up is protected by Cloudflare Turnstile.');
      type('#email', 'new.user@example.test');
      type('#password', 'long-enough-password');
      type('#confirm-password', 'long-enough-password');

      $<HTMLButtonElement>('button[type=submit]')!.click();
      await stable();
      http.expectNone('/api/auth/register');
      expect($('.error')?.textContent).toContain('confirm below that you are human');

      solve('token-from-cloudflare');
      $<HTMLButtonElement>('button[type=submit]')!.click();
      await stable();
      const register = http.expectOne('/api/auth/register');
      expect(register.request.body.captchaToken).toBe('token-from-cloudflare');
      register.flush({ error: 'Please complete the human check and try again.' }, { status: 422, statusText: 'Unprocessable Content' });
      await stable();
      expect(reset).toHaveBeenCalledWith('widget-1');
      expect($('.error')?.textContent).toContain('confirm below that you are human');
    } finally {
      delete window.turnstile;
    }
  });

  it('shows hidden salaries as hidden and offers editing only on own records', async () => {
    await startSignedIn();
    expect(button('Edit Ada Lovelace')).toBeTruthy();
    expect(button('Edit Grace Hopper')).toBeUndefined();
    expect(button('Delete Grace Hopper')).toBeUndefined();
    const graceRow = $$('tbody tr').find(row => row.textContent?.includes('Grace'))!;
    expect(graceRow.textContent).toContain('Hidden');
    expect(graceRow.textContent).not.toContain('null');
    // The average only uses the salaries this user may see.
    expect($$('.summary')[2].textContent).toContain('90,000');
  });

  it('searches and filters by department on the server, one request per pause in typing', async () => {
    await startSignedIn();
    type('.search input', 's');
    type('.search input', 'sci');
    type('.search input', 'scien');
    await afterTyping();
    const [search] = answerDirectory();
    expect(search.request.params.get('q')).toBe('scien');
    await stable();
    expect($$('tbody tr').length).toBe(1);
    expect(text()).toContain('Grace Hopper');
    type('.search input', '');
    await afterTyping();
    answerDirectory();
    const select = $<HTMLSelectElement>('.department-filter select')!;
    select.value = 'Engineering';
    select.dispatchEvent(new Event('change'));
    const [filter] = answerDirectory();
    expect(filter.request.params.get('department')).toBe('Engineering');
    expect(filter.request.params.has('q')).toBe(false);
    await stable();
    expect($$('tbody tr').map(row => row.textContent)).toEqual([expect.stringContaining('Ada')]);
  });

  it('pages through a large directory and sorts by a column header', async () => {
    directory = Array.from({ length: 30 }, (_, i) => ({
      ...employees[0], id: `p-${i}`, lastName: `Person${String(i).padStart(2, '0')}`, email: `p${i}@example.test`
    }));
    await startSignedIn();
    expect($$('tbody tr').length).toBe(25);
    expect(text()).toContain('Page 1 of 2');
    expect(text()).toContain('1–25 of 30');
    expect(button('‹ Previous page').disabled).toBe(true);

    button('Next page ›').click();
    const [next] = answerDirectory();
    expect(next.request.params.get('page')).toBe('1');
    await stable();
    expect($$('tbody th b').map(cell => cell.textContent?.trim())).toEqual(
      ['Person25', 'Person26', 'Person27', 'Person28', 'Person29'].map(last => `Ada ${last}`));
    expect(text()).toContain('26–30 of 30');
    expect(button('Next page ›').disabled).toBe(true);

    const nameHeader = $$('thead th')[0];
    expect(nameHeader.getAttribute('aria-sort')).toBe('ascending');
    nameHeader.querySelector('button')!.click();
    const [sorted] = answerDirectory();
    expect(sorted.request.params.get('direction')).toBe('desc');
    expect(sorted.request.params.get('page')).toBe('0');
    await stable();
    expect(nameHeader.getAttribute('aria-sort')).toBe('descending');
    expect($('tbody th b')?.textContent?.trim()).toBe('Ada Person29');
  });

  it('adds an employee through the typed form and shows it first', async () => {
    await startSignedIn();
    button('＋ Add employee').click();
    await stable();
    const dialog = $('[role=dialog]')!;
    expect(dialog.textContent).toContain('Add employee');
    expect(document.activeElement?.id).toBe('firstName');

    $<HTMLButtonElement>('[role=dialog] button[type=submit]')!.click();
    await stable();
    expect(dialog.textContent).toContain('This field is required.');
    http.expectNone('/api/employees');

    type('#firstName', 'Alan');
    type('#lastName', 'Turing');
    type('#email', 'alan@example.test');
    type('#department', 'Research');
    type('#jobTitle', 'Mathematician');
    type('#salary', '1.234');
    $<HTMLButtonElement>('[role=dialog] button[type=submit]')!.click();
    await stable();
    expect(dialog.textContent).toContain('at most 2 decimals');
    type('#salary', '75000');
    $<HTMLButtonElement>('[role=dialog] button[type=submit]')!.click();
    await stable();

    const create = http.expectOne(request => request.method === 'POST' && request.url === '/api/employees');
    expect(create.request.body).toEqual({ firstName: 'Alan', lastName: 'Turing', email: 'alan@example.test', department: 'Research', jobTitle: 'Mathematician', salary: 75000 });
    const created = { ...create.request.body, id: 'c-3', salaryHidden: false, canEdit: true };
    create.flush(created, { status: 201, statusText: 'Created' });
    directory.push(created);
    await stable();
    expect(answerDirectory()).toHaveLength(2);
    await stable();
    expect($('[role=dialog]')).toBeNull();
    // Shown first even though it sorts last, so the person sees the record they just added.
    expect($$('tbody th b').map(cell => cell.textContent?.trim())).toEqual(['Alan Turing', 'Grace Hopper', 'Ada Lovelace']);
    expect($$('.summary')[0].textContent).toContain('3');
    expect($('.toast')?.textContent).toContain('Employee added to the directory.');
  });

  it('explains a duplicate email from the server inside the form', async () => {
    await startSignedIn();
    button('Edit Ada Lovelace').click();
    await stable();
    expect($<HTMLInputElement>('#email')!.value).toBe('ada@example.test');
    type('#email', 'grace@example.test');
    $<HTMLButtonElement>('[role=dialog] button[type=submit]')!.click();
    await stable();
    http.expectOne('/api/employees/a-1').flush({ error: 'exists' }, { status: 409, statusText: 'Conflict' });
    await stable();
    expect($('.form-error')?.textContent).toContain('That email address is already in use.');
  });

  it('asks for confirmation before deleting, and Escape cancels', async () => {
    await startSignedIn();
    button('Delete Ada Lovelace').click();
    await stable();
    const dialog = $('[role=alertdialog]')!;
    expect(dialog.textContent).toContain('Ada Lovelace');
    expect(document.activeElement?.textContent).toContain('Keep record');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await stable();
    expect($('[role=alertdialog]')).toBeNull();
    http.expectNone('/api/employees/a-1');

    button('Delete Ada Lovelace').click();
    await stable();
    $<HTMLButtonElement>('.button.danger')!.click();
    await stable();
    http.expectOne('/api/employees/a-1').flush(null, { status: 204, statusText: 'No Content' });
    directory = directory.filter(e => e.id !== 'a-1');
    await stable();
    answerDirectory();
    await stable();
    expect($('tbody')?.textContent).not.toContain('Ada Lovelace');
    expect($('.toast')?.textContent).toContain('Ada Lovelace was removed.');
  });

  it('opens a department from the departments page as a directory filter', async () => {
    await startSignedIn('/departments');
    expect(document.title).toBe('Departments | PeopleDesk');
    $$('.department-card').find(card => card.textContent?.includes('Research'))!.click();
    answerDirectory();
    await stable();
    expect(location.pathname).toBe('/directory');
    expect($<HTMLSelectElement>('.department-filter select')!.value).toBe('Research');
    expect($$('tbody tr').length).toBe(1);
  });

  it('switches the whole interface to German and back', async () => {
    await startSignedIn();
    chooseLanguage('de');
    await stable();
    expect(document.documentElement.lang).toBe('de');
    expect(text()).toContain('Mitarbeiterverzeichnis');
    expect(text()).toContain('Verborgen');
    expect($$('.summary')[2].textContent).toContain('90.000');
    expect(document.title).toBe('Verzeichnis | PeopleDesk');
    chooseLanguage('en');
    await stable();
    expect(text()).toContain('Employee directory');
  });

  it('offers French, Italian, Spanish and Hindi with their own plural rules', async () => {
    await startSignedIn();
    const picker = $<HTMLSelectElement>('.topbar .lang-toggle')!;
    expect([...picker.options].map(option => option.value)).toEqual(['en', 'de', 'fr', 'it', 'es', 'hi']);
    expect(picker.closest('label')!.querySelector('.sr-only')!.textContent).toBe('Language');

    chooseLanguage('fr');
    await stable();
    expect(document.documentElement.lang).toBe('fr');
    expect(text()).toContain('Annuaire du personnel');
    expect(document.title).toBe('Annuaire | PeopleDesk');

    chooseLanguage('it');
    await stable();
    expect(text()).toContain('Rubrica del personale');

    chooseLanguage('es');
    await stable();
    expect(text()).toContain('Directorio de personal');

    chooseLanguage('hi');
    await stable();
    expect(document.documentElement.lang).toBe('hi');
    expect(text()).toContain('कर्मचारी निर्देशिका');
    expect($<HTMLSelectElement>('.topbar .lang-toggle')!.value).toBe('hi');
  });

  it('signs out through the server and forgets the directory', async () => {
    await startSignedIn();
    button('Sign out').click();
    const logout = http.expectOne('/api/auth/logout');
    expect(logout.request.method).toBe('POST');
    logout.flush(null, { status: 204, statusText: 'No Content' });
    await stable();
    expect(location.pathname).toBe('/login');
    expect(text()).not.toContain('Ada Lovelace');
  });

  it('signs the user out and explains why when the session expires', async () => {
    await start('/directory', true);
    http.match(request => request.url.startsWith('/api/employees')).forEach(request =>
      request.flush({}, { status: 401, statusText: 'Unauthorized' }));
    await stable();
    expect(location.pathname).toBe('/login');
    expect($('.notice')?.textContent).toContain('Your session expired');
  });
});
