import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Employee } from './employee.model';
import { EmployeeStore } from './employee.store';

const ada: Employee = { id: 'a', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.test', department: 'Eng', jobTitle: 'Dev', salary: 100, salaryHidden: false, canEdit: true };
const bob: Employee = { ...ada, id: 'b', firstName: 'Bob', lastName: 'Example', email: 'bob@example.test', salary: null, salaryHidden: true, canEdit: false };

describe('EmployeeStore', () => {
  let store: EmployeeStore;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(EmployeeStore);
    http = TestBed.inject(HttpTestingController);
    const loading = store.load();
    http.expectOne('/api/employees').flush([ada, bob]);
    await loading;
  });

  it('sorts by last name and averages only the salaries the user may see', () => {
    expect(store.employees().map(e => e.firstName)).toEqual(['Bob', 'Ada']);
    expect(store.averageSalary()).toBe(100);
  });

  it('reports a refused delete and keeps the record', async () => {
    const removing = store.remove(bob);
    http.expectOne('/api/employees/b').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(await removing).toBe('directory.err.forbidden');
    expect(store.employees()).toContain(bob);
  });

  it('treats a record someone else already deleted as gone', async () => {
    const removing = store.remove(ada);
    http.expectOne('/api/employees/a').flush({}, { status: 404, statusText: 'Not Found' });
    expect(await removing).toBeNull();
    expect(store.employees()).not.toContain(ada);
  });

  it('marks the directory as unavailable when loading fails, and forgets everything on reset', async () => {
    const loading = store.load();
    http.expectOne('/api/employees').flush({}, { status: 500, statusText: 'Server Error' });
    await loading;
    expect(store.state()).toBe('error');
    store.reset();
    expect(store.employees()).toEqual([]);
    expect(store.state()).toBe('idle');
  });
});
