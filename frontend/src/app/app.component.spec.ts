import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

const TOKEN_KEY = 'employee-token';

function setup() {
  TestBed.configureTestingModule({
    imports: [AppComponent],
    providers: [provideHttpClient(), provideHttpClientTesting()]
  });
  const http = TestBed.inject(HttpTestingController);
  const component = TestBed.createComponent(AppComponent).componentInstance;
  return { http, component };
}

describe('AppComponent (signed in)', () => {
  let http: HttpTestingController;
  let component: AppComponent;

  beforeEach(() => {
    sessionStorage.setItem(TOKEN_KEY, 'test-token');
    ({ http, component } = setup());
    component.ngOnInit();
    const request = http.expectOne('/api/employees');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush([
      { id: '6f1c2a9e-0b7d-4e55-9a3f-1d2c3b4a5e61', firstName: 'Sample', lastName: 'Employee', email: 'sample.employee@example.test', department: 'Engineering', jobTitle: 'Java Developer', salary: 80000 },
      { id: '0c8d7e6f-5a4b-4c3d-8e2f-1a0b9c8d7e6f', firstName: 'Demo', lastName: 'Teammate', email: 'demo.teammate@example.test', department: 'Operations', jobTitle: 'Coordinator', salary: 62000 }
    ]);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('summarizes synthetic directory records', () => {
    expect(component.employees.length).toBe(2);
    expect(component.departmentCount).toBe(2);
    expect(component.averageSalary).toBe(71000);
  });

  it('sends search and department filters to the API', () => {
    component.query = 'sample';
    component.department = 'Engineering';
    component.load();
    const request = http.expectOne(req => req.url === '/api/employees' && req.params.get('q') === 'sample' && req.params.get('department') === 'Engineering');
    request.flush([]);
    expect(component.filteredEmployees.length).toBe(0);
  });
});

describe('AppComponent (signed out)', () => {
  afterEach(() => sessionStorage.clear());

  it('does not call the API before sign-in', () => {
    sessionStorage.removeItem(TOKEN_KEY);
    const { http, component } = setup();
    component.ngOnInit();
    expect(component.isAuthenticated).toBe(false);
    http.expectNone('/api/employees');
    http.verify();
  });
});
