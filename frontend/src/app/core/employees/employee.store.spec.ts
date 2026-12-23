import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DirectorySummary, Employee, EmployeePage } from './employee.model';
import { EmployeeStore } from './employee.store';

const ada: Employee = { id: 'a', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.test', department: 'Eng', jobTitle: 'Dev', salary: 100, salaryHidden: false, canEdit: true };
const bob: Employee = { ...ada, id: 'b', firstName: 'Bob', lastName: 'Example', email: 'bob@example.test', salary: null, salaryHidden: true, canEdit: false };
const cy: Employee = { ...ada, id: 'c', firstName: 'Cy', lastName: 'Young', email: 'cy@example.test' };

const summary: DirectorySummary = { totalEmployees: 30, departments: [{ name: 'Eng', count: 20 }, { name: 'Ops', count: 10 }], averageSalary: 100 };

function pageOf(items: Employee[], page = 0, totalItems = 30, size = 25): EmployeePage {
  return { items, page, size, totalItems, totalPages: Math.ceil(totalItems / size) };
}

/** Waits until the store's pending awaits have run, so the next request has been sent. */
const settle = () => new Promise(resolve => setTimeout(resolve));

describe('EmployeeStore', () => {
  let store: EmployeeStore;
  let http: HttpTestingController;

  const pageRequest = (): TestRequest => http.expectOne(request => request.url === '/api/employees/page');
  const summaryRequest = (): TestRequest => http.expectOne('/api/employees/summary');

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(EmployeeStore);
    http = TestBed.inject(HttpTestingController);
    const loading = store.load();
    summaryRequest().flush(summary);
    pageRequest().flush(pageOf([bob, ada]));
    await loading;
  });

  afterEach(() => http.verify());

  it('shows one page in the server order and takes the totals from the summary', () => {
    expect(store.state()).toBe('ready');
    expect(store.items().map(e => e.firstName)).toEqual(['Bob', 'Ada']);
    expect(store.totalEmployees()).toBe(30);
    expect(store.departments()).toEqual(['Eng', 'Ops']);
    expect(store.largestDepartment()).toBe(20);
    expect(store.averageSalary()).toBe(100);
    expect(store.range()).toEqual({ from: 1, to: 2, total: 30 });
  });

  it('asks the server for the search, department, sort and page, and starts again at page 1 on a new search', async () => {
    store.goTo(1);
    const second = pageRequest();
    expect(second.request.params.get('page')).toBe('1');
    second.flush(pageOf([cy], 1));
    await settle();
    expect(store.range()).toEqual({ from: 26, to: 26, total: 30 });

    store.setDepartment('Eng');
    store.sortBy('department');
    store.sortBy('department');
    store.setQuery('  dev ');
    // Only the newest request counts; earlier ones are answered but ignored.
    const requests = http.match(request => request.url === '/api/employees/page');
    expect(requests).toHaveLength(4);
    const params = requests[3].request.params;
    expect(params.get('q')).toBe('dev');
    expect(params.get('department')).toBe('Eng');
    expect(params.get('sort')).toBe('department');
    expect(params.get('direction')).toBe('desc');
    expect(params.get('page')).toBe('0');
    expect(params.get('size')).toBe('25');
    requests[3].flush(pageOf([ada], 0, 1));
    requests[0].flush(pageOf([bob, cy], 0, 2));
    await settle();
    expect(store.items()).toEqual([ada]);
    expect(store.totalItems()).toBe(1);
  });

  it('leaves out empty filters instead of sending them', () => {
    store.setQuery('x');
    pageRequest().flush(pageOf([]));
    store.clearFilters();
    const request = pageRequest();
    expect(request.request.params.has('q')).toBe(false);
    expect(request.request.params.has('department')).toBe(false);
    request.flush(pageOf([bob, ada]));
  });

  it('moves back to the last page when the page it was on no longer exists', async () => {
    store.goTo(3);
    pageRequest().flush(pageOf([], 3));
    await settle();
    const back = pageRequest();
    expect(back.request.params.get('page')).toBe('1');
    back.flush(pageOf([cy], 1));
    await settle();
    expect(store.page()).toBe(1);
    expect(store.items()).toEqual([cy]);
  });

  it('shows a record added in this visit first, even if it sorts onto another page', async () => {
    const creating = store.create({ firstName: 'Cy', lastName: 'Young', email: 'cy@example.test', department: 'Eng', jobTitle: 'Dev', salary: 1 });
    http.expectOne(request => request.method === 'POST').flush(cy);
    await settle();
    summaryRequest().flush({ ...summary, totalEmployees: 31 });
    pageRequest().flush(pageOf([bob, ada], 0, 31));
    expect(await creating).toEqual({ ok: true, employee: cy });
    expect(store.items().map(e => e.id)).toEqual(['c', 'b', 'a']);
    expect(store.totalEmployees()).toBe(31);

    store.goTo(1);
    pageRequest().flush(pageOf([], 1, 31));
    await settle();
    expect(store.items()).toEqual([]);
  });

  it('reports a refused delete and keeps the record', async () => {
    const removing = store.remove(bob);
    http.expectOne('/api/employees/b').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(await removing).toBe('directory.err.forbidden');
    expect(store.items()).toContain(bob);
  });

  it('treats a record someone else already deleted as gone and reloads the page and totals', async () => {
    const removing = store.remove(ada);
    http.expectOne('/api/employees/a').flush({}, { status: 404, statusText: 'Not Found' });
    await settle();
    expect(store.items()).not.toContain(ada);
    summaryRequest().flush({ ...summary, totalEmployees: 29 });
    pageRequest().flush(pageOf([bob], 0, 29));
    expect(await removing).toBeNull();
    expect(store.totalEmployees()).toBe(29);
  });

  it('fetches the whole directory for the CSV export, not just this page', async () => {
    store.setQuery('ada');
    pageRequest().flush(pageOf([ada], 0, 1));
    const exporting = store.everyone();
    const request = http.expectOne(request => request.url === '/api/employees');
    expect(request.request.params.keys()).toEqual([]);
    request.flush([ada, bob, cy]);
    expect(await exporting).toHaveLength(3);
  });

  it('marks the directory as unavailable when loading fails, and forgets everything on reset', async () => {
    const loading = store.load();
    summaryRequest().flush(summary);
    pageRequest().flush({}, { status: 500, statusText: 'Server Error' });
    await loading;
    expect(store.state()).toBe('error');
    store.reset();
    expect(store.items()).toEqual([]);
    expect(store.totalEmployees()).toBe(0);
    expect(store.averageSalary()).toBeNull();
    expect(store.state()).toBe('idle');
  });
});
