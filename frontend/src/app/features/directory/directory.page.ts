import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Employee, avatarColor, fullName, initials } from '../../core/employees/employee.model';
import { EmployeeStore, PAGE_SIZES, SortColumn, SortDirection } from '../../core/employees/employee.store';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { UiStateService } from '../../core/ui/ui-state.service';
import { DialogFocusDirective } from '../../shared/dialog-focus.directive';
import { SummaryCardsComponent } from './summary-cards.component';

@Component({
  selector: 'app-directory-page',
  imports: [DecimalPipe, DialogFocusDirective, SummaryCardsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './directory.page.html'
})
export class DirectoryPage {
  protected readonly store = inject(EmployeeStore);
  protected readonly ui = inject(UiStateService);
  protected readonly i18n = inject(I18nService);

  protected readonly pendingDelete = signal<Employee | null>(null);
  protected readonly deleting = signal(false);
  protected readonly actionError = signal<TranslationKey | null>(null);

  protected readonly fullName = fullName;
  protected readonly initials = initials;
  protected readonly avatarColor = avatarColor;
  protected readonly pageSizes = PAGE_SIZES;
  protected readonly sortColumns: SortColumn[] = ['name', 'department', 'jobTitle', 'email'];
  protected readonly directions: SortDirection[] = ['asc', 'desc'];
  protected readonly columnLabels: Record<SortColumn, TranslationKey> = {
    name: 'directory.col.employee', department: 'directory.col.department',
    jobTitle: 'directory.col.jobTitle', email: 'directory.col.email'
  };

  /** Search waits for a short pause in typing, so one word is one request rather than one per letter. */
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  /** Short, readable reference instead of the full UUID. */
  protected shortId(employee: Employee): string {
    return employee.id.slice(0, 8);
  }

  protected search(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.store.setQuery(value), 250);
  }

  protected filter(event: Event): void {
    this.store.setDepartment((event.target as HTMLSelectElement).value);
  }

  protected clearFilters(): void {
    clearTimeout(this.searchTimer);
    this.store.clearFilters();
  }

  protected chooseSort(event: Event): void {
    const [column, direction] = (event.target as HTMLSelectElement).value.split(':') as [SortColumn, SortDirection];
    this.store.setSort(column, direction);
  }

  protected choosePageSize(event: Event): void {
    this.store.setPageSize(Number((event.target as HTMLSelectElement).value));
  }

  /** The aria-sort value of a column header: only the sorted column has one. */
  protected ariaSort(column: SortColumn): string | null {
    if (this.store.sort() !== column) return null;
    return this.store.direction() === 'asc' ? 'ascending' : 'descending';
  }

  protected sortLabel(column: SortColumn, direction: SortDirection): string {
    return this.i18n.t(`directory.sort.${direction}`, { column: this.i18n.t(`directory.sort.${column}`) });
  }

  protected async confirmDelete(): Promise<void> {
    const employee = this.pendingDelete();
    if (!employee || this.deleting()) return;
    this.deleting.set(true);
    const error = await this.store.remove(employee);
    this.deleting.set(false);
    this.pendingDelete.set(null);
    this.actionError.set(error);
    if (!error) this.ui.showNotice(this.i18n.t('notice.deleted', { name: fullName(employee) }));
  }
}
