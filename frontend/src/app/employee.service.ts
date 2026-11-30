import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Employee, EmployeeInput } from './employee.model';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/employees';

  list(q = '', department = ''): Observable<Employee[]> {
    let params = new HttpParams();
    if (q.trim()) params = params.set('q', q.trim());
    if (department) params = params.set('department', department);
    return this.http.get<Employee[]>(this.baseUrl, { params });
  }
  create(employee: EmployeeInput): Observable<Employee> { return this.http.post<Employee>(this.baseUrl, employee); }
  update(id: number, employee: EmployeeInput): Observable<Employee> {
    return this.http.put<Employee>(`${this.baseUrl}/${id}`, employee);
  }
  delete(id: number): Observable<void> { return this.http.delete<void>(`${this.baseUrl}/${id}`); }
}
