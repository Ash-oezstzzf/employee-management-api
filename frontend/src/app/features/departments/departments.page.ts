import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { EmployeeStore } from '../../core/employees/employee.store';
import { I18nService } from '../../core/i18n/i18n.service';
import { UiStateService } from '../../core/ui/ui-state.service';

@Component({
  selector: 'app-departments-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-intro">
      <div>
        <p class="eyebrow">{{ i18n.t('common.eyebrow') }}</p>
        <h1>{{ i18n.t('departments.title') }}</h1>
        <p class="intro-copy">{{ i18n.t('departments.intro') }}</p>
      </div>
      <button class="button primary" type="button" (click)="ui.openCreate()"><span aria-hidden="true">＋</span> {{ i18n.t('common.addEmployee') }}</button>
    </section>
    @if (store.departmentSummaries().length) {
      <ul class="department-grid">
        @for (item of store.departmentSummaries(); track item.name) {
          <li>
            <button class="department-card" type="button" (click)="open(item.name)">
              <span class="department-mark" aria-hidden="true">{{ item.name.slice(0, 1) }}</span>
              <span class="department-card-name">{{ item.name }}</span>
              <span class="department-card-meta">{{ i18n.plural('departments.count', item.count) }}</span>
              <span class="department-bar" aria-hidden="true"><i [style.width.%]="item.count / store.largestDepartment() * 100"></i></span>
              <span class="department-open">{{ i18n.t('departments.open') }} <span aria-hidden="true">→</span></span>
            </button>
          </li>
        }
      </ul>
    } @else {
      <div class="empty">
        <h2>{{ i18n.t('departments.empty') }}</h2>
        <p>{{ i18n.t('departments.emptyText') }}</p>
      </div>
    }`
})
export class DepartmentsPage {
  protected readonly store = inject(EmployeeStore);
  protected readonly ui = inject(UiStateService);
  protected readonly i18n = inject(I18nService);
  private readonly router = inject(Router);

  protected open(name: string): void {
    this.store.filterByDepartment(name);
    void this.router.navigateByUrl('/directory');
  }
}
