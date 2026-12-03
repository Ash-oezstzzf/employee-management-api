import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { EmployeeStore } from '../../core/employees/employee.store';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';

/** The three totals shown on the directory and the report. */
@Component({
  selector: 'app-summary-cards',
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="summary-grid" [attr.aria-label]="i18n.t(label())">
      <article class="summary">
        <h2 class="summary-label">{{ i18n.t('summary.employees') }} <span class="summary-glyph" aria-hidden="true">◉</span></h2>
        <strong>{{ store.employees().length }}</strong><small>{{ i18n.t(employeesNote()) }}</small>
      </article>
      <article class="summary">
        <h2 class="summary-label">{{ i18n.t('summary.departments') }} <span class="summary-glyph green" aria-hidden="true">▦</span></h2>
        <strong>{{ store.departments().length }}</strong><small>{{ i18n.t('summary.departmentsNote') }}</small>
      </article>
      <article class="summary">
        <h2 class="summary-label">{{ i18n.t('summary.salary') }} <span class="summary-glyph orange" aria-hidden="true">↗</span></h2>
        @if (store.averageSalary() !== null) {
          <strong>{{ store.averageSalary() | number: '1.0-0' : i18n.locale() }}</strong><small>{{ i18n.t('summary.salaryNote') }}</small>
        } @else {
          <strong>–</strong><small>{{ i18n.t('summary.salaryNoneNote') }}</small>
        }
      </article>
    </section>`
})
export class SummaryCardsComponent {
  protected readonly store = inject(EmployeeStore);
  protected readonly i18n = inject(I18nService);
  readonly label = input<TranslationKey>('directory.totals');
  readonly employeesNote = input<TranslationKey>('summary.employeesNote');
}
