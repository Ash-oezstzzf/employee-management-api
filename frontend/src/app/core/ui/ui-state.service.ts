import { Injectable, signal } from '@angular/core';
import { Employee } from '../employees/employee.model';

export type DirectoryLayout = 'table' | 'grid';

/** UI state shared across pages: open dialogs, the directory layout and the short status message. */
@Injectable({ providedIn: 'root' })
export class UiStateService {
  /** Undefined: form closed; null: adding a new employee; an employee: editing that record. */
  readonly form = signal<Employee | null | undefined>(undefined);
  readonly helpOpen = signal(false);
  /** Cards on phone-sized screens, where the table's five columns do not fit; the user can switch either way. */
  readonly layout = signal<DirectoryLayout>(
    typeof matchMedia === 'function' && matchMedia('(max-width: 680px)').matches ? 'grid' : 'table'
  );
  readonly notice = signal('');
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  openCreate(): void {
    this.form.set(null);
  }

  openEdit(employee: Employee): void {
    this.form.set(employee);
  }

  closeForm(): void {
    this.form.set(undefined);
  }

  /** Shows a polite status message for a few seconds. */
  showNotice(message: string): void {
    clearTimeout(this.noticeTimer);
    this.notice.set(message);
    this.noticeTimer = setTimeout(() => this.notice.set(''), 3000);
  }

  closeAll(): void {
    this.closeForm();
    this.helpOpen.set(false);
    this.notice.set('');
  }
}
