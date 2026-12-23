import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toCsv } from '../../core/employees/csv';
import { EmployeeStore } from '../../core/employees/employee.store';
import { I18nService } from '../../core/i18n/i18n.service';
import { UiStateService } from '../../core/ui/ui-state.service';
import { SummaryCardsComponent } from '../directory/summary-cards.component';

@Component({
  selector: 'app-reports-page',
  imports: [SummaryCardsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="page-intro">
      <div>
        <p class="eyebrow">{{ i18n.t('common.eyebrow') }}</p>
        <h1>{{ i18n.t('reports.title') }}</h1>
        <p class="intro-copy">{{ i18n.t('reports.intro') }}</p>
      </div>
      <button class="button primary" type="button" (click)="download()" [disabled]="preparing()" [attr.aria-describedby]="'csv-note'">
        <span aria-hidden="true">↓</span> {{ i18n.t('reports.download') }}
      </button>
    </section>
    @if (failed()) {
      <p class="error" role="alert">{{ i18n.t('reports.err') }}</p>
    }
    <app-summary-cards [label]="'reports.totals'" [employeesNote]="'reports.recordsNote'" />
    <section class="directory-panel report-panel" aria-labelledby="report-heading">
      <div class="panel-head">
        <div><p class="eyebrow">{{ i18n.t('reports.teamSize') }}</p><h2 id="report-heading">{{ i18n.t('reports.byDepartment') }}</h2></div>
      </div>
      @for (item of store.departmentSummaries(); track item.name) {
        <div class="report-row">
          <span [title]="item.name">{{ item.name }}</span>
          <div class="report-track" aria-hidden="true"><i [style.width.%]="item.count / store.largestDepartment() * 100"></i></div>
          <b>{{ item.count }}</b>
        </div>
      } @empty {
        <p class="empty">{{ i18n.t('reports.empty') }}</p>
      }
      <p class="report-note" id="csv-note">{{ i18n.t('reports.csvNote') }}</p>
    </section>`
})
export class ReportsPage {
  protected readonly store = inject(EmployeeStore);
  protected readonly i18n = inject(I18nService);
  private readonly ui = inject(UiStateService);

  protected readonly preparing = signal(false);
  protected readonly failed = signal(false);

  /** Fetches every record (not just the page the directory shows) and saves them as a CSV file. */
  protected async download(): Promise<void> {
    if (this.preparing()) return;
    this.preparing.set(true);
    this.failed.set(false);
    let employees;
    try {
      employees = await this.store.everyone();
    } catch {
      this.failed.set(true);
      return;
    } finally {
      this.preparing.set(false);
    }
    const t = (key: Parameters<I18nService['t']>[0]) => this.i18n.t(key);
    const rows = [
      [t('csv.firstName'), t('csv.lastName'), t('csv.email'), t('csv.department'), t('csv.jobTitle'), t('csv.salary')],
      ...employees.map(e => [e.firstName, e.lastName, e.email, e.department, e.jobTitle, e.salary === null ? '' : String(e.salary)])
    ];
    // A byte-order mark lets spreadsheet programs open the umlauts in names correctly.
    const url = URL.createObjectURL(new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'people-report.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    this.ui.showNotice(this.i18n.t('notice.report'));
  }
}
