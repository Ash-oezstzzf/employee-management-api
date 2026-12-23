import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DirectorySummary, Employee, EmployeeInput, EmployeePage, SortColumn, SortDirection } from './employee.model';

export interface PageQuery {
  q: string;
  department: string;
  sort: SortColumn;
  direction: SortDirection;
  page: number;
  size: number;
}

/** Thin HTTP layer for /api/employees. The session cookie and CSRF header are handled by the browser and Angular. */
@Injectable({ providedIn: 'root' })
export class EmployeeApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/employees';

  /** Every matching record (used for the CSV export). Empty filters are left out. */
  list(q = '', department = ''): Observable<Employee[]> {
    return this.http.get<Employee[]>(this.baseUrl, { params: withValues({ q, department }) });
  }

  page(query: PageQuery): Observable<EmployeePage> {
    return this.http.get<EmployeePage>(`${this.baseUrl}/page`, { params: withValues({ ...query }) });
  }

  summary(): Observable<DirectorySummary> {
    return this.http.get<DirectorySummary>(`${this.baseUrl}/summary`);
  }

  create(input: EmployeeInput): Observable<Employee> {
    return this.http.post<Employee>(this.baseUrl, input);
  }

  update(id: string, input: EmployeeInput): Observable<Employee> {
    return this.http.put<Employee>(`${this.baseUrl}/${encodeURIComponent(id)}`, input);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }
}

function withValues(values: Record<string, string | number>): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== '') params = params.set(key, value);
  }
  return params;
}
