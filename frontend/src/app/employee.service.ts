import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Employee, EmployeeInput } from './employee.model';

@Injectable({ providedIn: 'root' })
export class EmployeeService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/employees';
  private headers(): HttpHeaders { const token = sessionStorage.getItem('employee-token'); return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders(); }

  list(q = '', department = ''): Observable<Employee[]> {
    let params = new HttpParams();
    if (q.trim()) params = params.set('q', q.trim());
    if (department) params = params.set('department', department);
    return this.http.get<Employee[]>(this.baseUrl, { params, headers: this.headers() });
  }
  create(employee: EmployeeInput): Observable<Employee> { return this.http.post<Employee>(this.baseUrl, employee, { headers: this.headers() }); }
  update(id: string, employee: EmployeeInput): Observable<Employee> {
    return this.http.put<Employee>(`${this.baseUrl}/${encodeURIComponent(id)}`, employee, { headers: this.headers() });
  }
  delete(id: string): Observable<void> { return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`, { headers: this.headers() }); }
  authenticate(email: string, password: string, register: boolean) { return this.http.post<{token:string}>(`/api/auth/${register ? 'register' : 'login'}`, { email, password }); }
}
