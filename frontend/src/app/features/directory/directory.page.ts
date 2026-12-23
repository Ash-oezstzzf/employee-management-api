import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Employee, avatarColor, fullName, initials } from '../../core/employees/employee.model';
import { EmployeeStore } from '../../core/employees/employee.store';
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

  /** Short, readable reference instead of the full UUID. */
  protected shortId(employee: Employee): string {
    return employee.id.slice(0, 8);
  }

  protected search(event: Event): void {
    this.store.query.set((event.target as HTMLInputElement).value);
  }

  protected filter(event: Event): void {
    this.store.department.set((event.target as HTMLSelectElement).value);
  }

  protected clearFilters(): void {
    this.store.query.set('');
    this.store.department.set('');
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
