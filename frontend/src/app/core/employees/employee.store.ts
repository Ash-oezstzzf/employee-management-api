import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TranslationKey } from '../i18n/en';
import { EmployeeApi } from './employee-api.service';
import { Employee, EmployeeInput, byName } from './employee.model';

export type LoadState = 'idle' | 'loading' | 'ready' | 'error';
export type SaveResult = { ok: true; employee: Employee } | { ok: false; message: TranslationKey };

export interface DepartmentSummary {
  name: string;
  count: number;
}

/**
 * The directory's state as signals. Components read the computed views (filtered list, departments, totals)
 * and call the methods; they never talk to HTTP directly. The directory is small, so the whole list is loaded
 * once and searched in the browser (instant, no request races); the API's ?q= and ?department= filters are there
 * for larger directories and other clients.
 */
@Injectable({ providedIn: 'root' })
export class EmployeeStore {
  private readonly api = inject(EmployeeApi);

  private readonly _employees = signal<Employee[]>([]);
  private readonly _state = signal<LoadState>('idle');

  readonly employees = this._employees.asReadonly();
  readonly state = this._state.asReadonly();
  readonly query = signal('');
  readonly department = signal('');

  readonly departments = computed(() =>
    [...new Set(this._employees().map(employee => employee.department))].sort((a, b) => a.localeCompare(b)));

  readonly filtered = computed(() => {
    const query = this.query().trim().toLowerCase();
    const department = this.department().toLowerCase();
    return this._employees().filter(employee =>
      (!department || employee.department.toLowerCase() === department) &&
      (!query || [`${employee.firstName} ${employee.lastName}`, employee.email, employee.jobTitle]
        .some(text => text.toLowerCase().includes(query))));
  });

  readonly departmentSummaries = computed<DepartmentSummary[]>(() =>
    this.departments().map(name => ({ name, count: this._employees().filter(e => e.department === name).length })));

  readonly largestDepartment = computed(() => Math.max(1, ...this.departmentSummaries().map(item => item.count)));

  /** Salaries the server shared with this user; hidden ones are not part of any total. */
  private readonly visibleSalaries = computed(() =>
    this._employees().map(e => e.salary).filter((salary): salary is number => salary !== null));

  readonly averageSalary = computed(() => {
    const salaries = this.visibleSalaries();
    return salaries.length ? salaries.reduce((sum, value) => sum + value, 0) / salaries.length : null;
  });

  async load(): Promise<void> {
    this._state.set('loading');
    try {
      const employees = await firstValueFrom(this.api.list());
      this._employees.set([...employees].sort(byName));
      this._state.set('ready');
    } catch {
      this._state.set('error');
    }
  }

  async create(input: EmployeeInput): Promise<SaveResult> {
    try {
      const employee = await firstValueFrom(this.api.create(input));
      this._employees.update(list => [...list, employee].sort(byName));
      return { ok: true, employee };
    } catch (error) {
      return { ok: false, message: saveError(error) };
    }
  }

  async update(id: string, input: EmployeeInput): Promise<SaveResult> {
    try {
      const employee = await firstValueFrom(this.api.update(id, input));
      this._employees.update(list => list.map(e => (e.id === id ? employee : e)).sort(byName));
      return { ok: true, employee };
    } catch (error) {
      return { ok: false, message: saveError(error) };
    }
  }

  /** Returns null on success, or the message to show. */
  async remove(employee: Employee): Promise<TranslationKey | null> {
    try {
      await firstValueFrom(this.api.delete(employee.id));
      this._employees.update(list => list.filter(e => e.id !== employee.id));
      return null;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this._employees.update(list => list.filter(e => e.id !== employee.id));
        return null;
      }
      return error instanceof HttpErrorResponse && error.status === 403 ? 'directory.err.forbidden' : 'directory.err.delete';
    }
  }

  filterByDepartment(name: string): void {
    this.query.set('');
    this.department.set(name);
  }

  /** Forgets everything, e.g. on sign-out, so the next user never sees the previous user's data. */
  reset(): void {
    this._employees.set([]);
    this._state.set('idle');
    this.query.set('');
    this.department.set('');
  }
}

function saveError(error: unknown): TranslationKey {
  const status = error instanceof HttpErrorResponse ? error.status : 0;
  switch (status) {
    case 409: return 'form.err.conflict';
    case 403: return 'directory.err.forbidden';
    case 400: return 'form.err.invalid';
    default: return 'form.err.save';
  }
}
