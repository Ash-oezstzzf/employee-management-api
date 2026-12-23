import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TranslationKey } from '../i18n/en';
import { EmployeeApi, PageQuery } from './employee-api.service';
import { DepartmentSummary, DirectorySummary, Employee, EmployeeInput, SortColumn, SortDirection } from './employee.model';

export type { DepartmentSummary, SortColumn, SortDirection } from './employee.model';
export type LoadState = 'idle' | 'loading' | 'ready' | 'error';
export type SaveResult = { ok: true; employee: Employee } | { ok: false; message: TranslationKey };

export const PAGE_SIZES = [25, 50, 100] as const;

/**
 * The directory's state as signals. The table is loaded one page at a time: search, the department filter, sorting
 * and paging all happen on the server, so the browser never holds more than one page. The totals (summary cards,
 * departments, report) come from a separate summary call. Components read the signals and call the methods; they
 * never talk to HTTP directly.
 */
@Injectable({ providedIn: 'root' })
export class EmployeeStore {
  private readonly api = inject(EmployeeApi);

  private readonly _items = signal<Employee[]>([]);
  private readonly _pinned = signal<Employee[]>([]);
  private readonly _summary = signal<DirectorySummary | null>(null);
  private readonly _state = signal<LoadState>('idle');
  private readonly _pageLoading = signal(false);
  private readonly _totalItems = signal(0);
  private readonly _totalPages = signal(0);
  /** Only the newest page request may change the table, so a slow early answer never overwrites a later one. */
  private request = 0;

  readonly state = this._state.asReadonly();
  readonly pageLoading = this._pageLoading.asReadonly();
  readonly totalItems = this._totalItems.asReadonly();
  readonly totalPages = this._totalPages.asReadonly();
  readonly query = signal('');
  readonly department = signal('');
  readonly sort = signal<SortColumn>('name');
  readonly direction = signal<SortDirection>('asc');
  readonly page = signal(0);
  readonly pageSize = signal<number>(PAGE_SIZES[0]);

  /** This page, with records added in this visit shown first so the person sees what they just added. */
  readonly items = computed(() => {
    const pinned = this._pinned();
    const ids = new Set(pinned.map(employee => employee.id));
    return [...pinned, ...this._items().filter(employee => !ids.has(employee.id))];
  });

  /** Position of this page in the whole result, for "1–25 of 131". */
  readonly range = computed(() => {
    const total = this._totalItems();
    const shown = this._items().length;
    const from = total && shown ? this.page() * this.pageSize() + 1 : 0;
    return { from, to: from ? from + shown - 1 : 0, total };
  });

  readonly totalEmployees = computed(() => this._summary()?.totalEmployees ?? 0);
  readonly departmentSummaries = computed<DepartmentSummary[]>(() => this._summary()?.departments ?? []);
  readonly departments = computed(() => this.departmentSummaries().map(item => item.name));
  readonly largestDepartment = computed(() => Math.max(1, ...this.departmentSummaries().map(item => item.count)));
  /** Average of the salaries the server shared with this user; hidden ones are not part of it. */
  readonly averageSalary = computed(() => this._summary()?.averageSalary ?? null);

  /** Loads the totals and the current page; the directory shows an error if either fails. */
  async load(): Promise<void> {
    this._state.set('loading');
    this._pinned.set([]);
    const [summary, page] = await Promise.all([this.refreshSummary(), this.refreshPage()]);
    this._state.set(summary && page ? 'ready' : 'error');
  }

  setQuery(query: string): void {
    if (query === this.query()) return;
    this.query.set(query);
    this.goTo(0);
  }

  setDepartment(department: string): void {
    this.department.set(department);
    this.goTo(0);
  }

  /** The same column again flips the direction; a new column starts ascending. */
  sortBy(column: SortColumn): void {
    this.setSort(column, this.sort() === column && this.direction() === 'asc' ? 'desc' : 'asc');
  }

  setSort(column: SortColumn, direction: SortDirection): void {
    this.sort.set(column);
    this.direction.set(direction);
    this.goTo(0);
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.goTo(0);
  }

  goTo(page: number): void {
    this._pinned.set([]);
    this.page.set(Math.max(0, page));
    void this.refreshPage();
  }

  filterByDepartment(name: string): void {
    this.query.set('');
    this.setDepartment(name);
  }

  clearFilters(): void {
    this.query.set('');
    this.setDepartment('');
  }

  /** Every record in the directory, for the report's CSV export (not just the page the table shows). */
  everyone(): Promise<Employee[]> {
    return firstValueFrom(this.api.list());
  }

  async create(input: EmployeeInput): Promise<SaveResult> {
    try {
      const employee = await firstValueFrom(this.api.create(input));
      this._pinned.update(list => [employee, ...list]);
      await this.afterChange();
      return { ok: true, employee };
    } catch (error) {
      return { ok: false, message: saveError(error) };
    }
  }

  async update(id: string, input: EmployeeInput): Promise<SaveResult> {
    try {
      const employee = await firstValueFrom(this.api.update(id, input));
      this.replace(id, () => employee);
      await this.afterChange();
      return { ok: true, employee };
    } catch (error) {
      return { ok: false, message: saveError(error) };
    }
  }

  /** Returns null on success, or the message to show. */
  async remove(employee: Employee): Promise<TranslationKey | null> {
    try {
      await firstValueFrom(this.api.delete(employee.id));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse && error.status === 404)) {
        return error instanceof HttpErrorResponse && error.status === 403 ? 'directory.err.forbidden' : 'directory.err.delete';
      }
    }
    this.replace(employee.id, () => null);
    await this.afterChange();
    return null;
  }

  /** Forgets everything, e.g. on sign-out, so the next user never sees the previous user's data. */
  reset(): void {
    this.request++;
    this._items.set([]);
    this._pinned.set([]);
    this._summary.set(null);
    this._totalItems.set(0);
    this._totalPages.set(0);
    this._state.set('idle');
    this._pageLoading.set(false);
    this.query.set('');
    this.department.set('');
    this.sort.set('name');
    this.direction.set('asc');
    this.page.set(0);
    this.pageSize.set(PAGE_SIZES[0]);
  }

  private async afterChange(): Promise<void> {
    await Promise.all([this.refreshSummary(), this.refreshPage()]);
  }

  /** Swaps (or with null, drops) one record wherever it is shown. */
  private replace(id: string, next: () => Employee | null): void {
    const swap = (list: Employee[]) => list.flatMap(e => (e.id === id ? [next()].filter((x): x is Employee => x !== null) : [e]));
    this._items.update(swap);
    this._pinned.update(swap);
  }

  private async refreshSummary(): Promise<boolean> {
    try {
      this._summary.set(await firstValueFrom(this.api.summary()));
      return true;
    } catch {
      return false;
    }
  }

  private async refreshPage(): Promise<boolean> {
    const request = ++this.request;
    const query: PageQuery = {
      q: this.query().trim(), department: this.department(), sort: this.sort(), direction: this.direction(),
      page: this.page(), size: this.pageSize()
    };
    this._pageLoading.set(true);
    try {
      const result = await firstValueFrom(this.api.page(query));
      if (request !== this.request) return true;
      // A page past the end (e.g. after deleting the last record on it) moves back to the last page that exists.
      if (result.page > 0 && result.page >= result.totalPages && result.totalPages > 0) {
        this.page.set(result.totalPages - 1);
        return this.refreshPage();
      }
      this._items.set(result.items);
      this._totalItems.set(result.totalItems);
      this._totalPages.set(result.totalPages);
      this.page.set(result.page);
      return true;
    } catch {
      if (request === this.request) this._state.set('error');
      return false;
    } finally {
      if (request === this.request) this._pageLoading.set(false);
    }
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
