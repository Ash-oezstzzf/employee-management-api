import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  let http: HttpTestingController;
  let component: AppComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    component = TestBed.createComponent(AppComponent).componentInstance;
    component.ngOnInit();
    http.expectOne('/api/employees').flush([
      { id: 1, firstName: 'Sample', lastName: 'Employee', email: 'sample.employee@example.test', department: 'Engineering', jobTitle: 'Java Developer', salary: 80000 },
      { id: 2, firstName: 'Demo', lastName: 'Teammate', email: 'demo.teammate@example.test', department: 'Operations', jobTitle: 'Coordinator', salary: 62000 }
    ]);
  });

  afterEach(() => http.verify());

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
