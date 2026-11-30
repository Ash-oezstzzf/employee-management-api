import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Employee, EmployeeInput } from './employee.model';
import { EmployeeService } from './employee.service';

const emptyForm = (): EmployeeInput => ({ firstName: '', lastName: '', email: '', department: '', jobTitle: '', salary: null });

@Component({
  selector: 'app-root', standalone: true, imports: [CommonModule, FormsModule],
  template: `
    <div class="app-shell">
      <aside class="sidebar">
        <a class="brand" href="#top" aria-label="PeopleDesk home"><span class="brand-icon">p</span><span>people<span class="brand-light">desk</span></span></a>
        <p class="side-label">WORKSPACE</p>
        <a class="side-link selected" href="#directory"><span aria-hidden="true">▦</span> Directory</a>
        <a class="side-link" href="#departments"><span aria-hidden="true">◫</span> Departments</a>
        <a class="side-link" href="#reports"><span aria-hidden="true">▤</span> Reports</a>
        <div class="side-foot"><div class="avatar">PD</div><div><b>People operations</b><small>Sample workspace</small></div><span class="more">···</span></div>
      </aside>

      <main id="top">
        <header class="topbar"><div class="breadcrumbs">Workspace <span>/</span> People <span>/</span> <b>Directory</b></div><div class="top-actions"><span class="today">People operations</span><button class="help" type="button" aria-label="Help">?</button><div class="profile">PD</div></div></header>
        <section class="page-intro" id="directory"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>Employee directory</h1><p class="intro-copy">A clear view of the people and teams behind the work.</p></div><button class="button primary" type="button" (click)="openCreate()"><span aria-hidden="true">＋</span> Add employee</button></section>

        <section class="summary-grid" aria-label="Employee totals"><article class="summary"><div class="summary-label">Employees <span class="summary-glyph">◉</span></div><strong>{{ employees.length }}</strong><small>In this workspace</small></article><article class="summary"><div class="summary-label">Departments <span class="summary-glyph green">▦</span></div><strong>{{ departmentCount }}</strong><small>Teams represented</small></article><article class="summary"><div class="summary-label">Average salary <span class="summary-glyph orange">↗</span></div><strong>{{ averageSalary | number:'1.0-0' }}</strong><small>Across listed employees</small></article></section>

        <section class="directory-panel">
          <div class="panel-head"><div><p class="eyebrow">YOUR PEOPLE</p><h2>All employees <span class="count">{{ filteredEmployees.length }}</span></h2></div><div class="view-toggle" aria-label="Current view"><button class="view-button chosen" aria-label="Table view" type="button">☷</button><button class="view-button" aria-label="Grid view" type="button" disabled>▦</button></div></div>
          <div class="toolbar"><label class="search"><span aria-hidden="true">⌕</span><input aria-label="Search employees" placeholder="Search by name, email or role" [(ngModel)]="query" (ngModelChange)="load()"></label><label class="department-filter"><span class="filter-label">Department</span><select aria-label="Filter by department" [(ngModel)]="department" (ngModelChange)="load()"><option value="">All departments</option><option *ngFor="let item of departments" [value]="item">{{ item }}</option></select></label><button class="filter-button" type="button" (click)="load()"><span aria-hidden="true">⏷</span> Refresh</button></div>
          <p class="error" role="alert" *ngIf="error">{{ error }}</p>
          <div class="table-wrap" *ngIf="filteredEmployees.length; else emptyState"><table><thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>JOB TITLE</th><th>EMAIL</th><th class="align-right">SALARY</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody><tr *ngFor="let employee of filteredEmployees"><td><div class="person"><span class="person-avatar" [class]="'person-avatar color-' + employee.id % 5">{{ initials(employee) }}</span><span><b>{{ employee.firstName }} {{ employee.lastName }}</b><small>Employee #{{ employee.id }}</small></span></div></td><td><span class="department-chip">{{ employee.department }}</span></td><td class="role-cell">{{ employee.jobTitle }}</td><td><a class="email" [href]="'mailto:' + employee.email">{{ employee.email }}</a></td><td class="align-right salary">{{ employee.salary === null ? '—' : (employee.salary | number:'1.0-0') }}</td><td class="row-actions"><button type="button" class="icon-action" (click)="openEdit(employee)" [attr.aria-label]="'Edit ' + employee.firstName + ' ' + employee.lastName">✎</button><button type="button" class="icon-action delete-action" (click)="requestDelete(employee)" [attr.aria-label]="'Delete ' + employee.firstName + ' ' + employee.lastName">×</button></td></tr></tbody></table></div>
          <ng-template #emptyState><div class="empty"><span>⌕</span><h3>No employees found</h3><p>Try another search or add a new employee record.</p><button class="button secondary" type="button" (click)="openCreate()">Add employee</button></div></ng-template>
          <div class="panel-foot"><span>Showing {{ filteredEmployees.length }} employee{{ filteredEmployees.length === 1 ? '' : 's' }}</span><span>Sample data only</span></div>
        </section>
        <footer><span>PeopleDesk <i>·</i> Employee directory</span><span>Powered by the Employee Management API</span></footer>
      </main>

      <div class="modal-backdrop" *ngIf="formOpen" (click)="closeForm()" (keydown.escape)="closeForm()">
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" (click)="$event.stopPropagation()">
          <div class="modal-head"><div><p class="eyebrow">EMPLOYEE RECORD</p><h2 id="form-title">{{ editing ? 'Edit employee' : 'Add employee' }}</h2></div><button type="button" class="close-button" aria-label="Close" (click)="closeForm()">×</button></div>
          <form (ngSubmit)="save()"><div class="form-grid"><label>First name<input name="firstName" [(ngModel)]="draft.firstName" required maxlength="80" autocomplete="given-name"></label><label>Last name<input name="lastName" [(ngModel)]="draft.lastName" required maxlength="80" autocomplete="family-name"></label><label class="span-two">Work email<input name="email" [(ngModel)]="draft.email" type="email" required maxlength="160" autocomplete="email" placeholder="name@example.test"></label><label>Department<input name="department" [(ngModel)]="draft.department" required maxlength="100" placeholder="Engineering"></label><label>Job title<input name="jobTitle" [(ngModel)]="draft.jobTitle" required maxlength="100" placeholder="Software Developer"></label><label class="span-two">Salary<input name="salary" [(ngModel)]="draft.salary" type="number" min="0" step="0.01" placeholder="Optional"></label></div><p class="form-error" role="alert" *ngIf="formError">{{ formError }}</p><div class="modal-actions"><button type="button" class="button secondary" (click)="closeForm()">Cancel</button><button type="submit" class="button primary" [disabled]="saving">{{ saving ? 'Saving…' : (editing ? 'Save changes' : 'Create employee') }}</button></div></form>
        </section>
      </div>

      <div class="toast" role="status" aria-live="polite" *ngIf="notice">{{ notice }}</div>
      <div class="confirm-bar" role="alertdialog" aria-label="Confirm employee deletion" *ngIf="pendingDelete"><span>Delete {{ pendingDelete.firstName }} {{ pendingDelete.lastName }}?</span><button type="button" class="confirm-delete" (click)="deleteEmployee()">Delete</button><button type="button" class="cancel-delete" (click)="pendingDelete = null">Cancel</button></div>
    </div>`
})
export class AppComponent implements OnInit {
  private readonly api = inject(EmployeeService);
  employees: Employee[] = [];
  query = '';
  department = '';
  formOpen = false;
  saving = false;
  editing: Employee | null = null;
  pendingDelete: Employee | null = null;
  draft = emptyForm();
  error = '';
  formError = '';
  notice = '';

  ngOnInit(): void { this.load(); }
  get filteredEmployees(): Employee[] { return this.employees; }
  get departments(): string[] { return [...new Set(this.employees.map(e => e.department))].sort(); }
  get departmentCount(): number { return new Set(this.employees.map(e => e.department)).size; }
  get averageSalary(): number { const values = this.employees.map(e => e.salary).filter((value): value is number => value !== null); return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0; }

  load(): void {
    this.api.list(this.query, this.department).subscribe({ next: data => { this.employees = data; this.error = ''; }, error: () => this.error = 'Could not load employees. Start the API and try again.' });
  }
  openCreate(): void { this.editing = null; this.draft = emptyForm(); this.formError = ''; this.formOpen = true; }
  openEdit(employee: Employee): void {
    this.editing = employee;
    this.draft = { firstName: employee.firstName, lastName: employee.lastName, email: employee.email, department: employee.department, jobTitle: employee.jobTitle, salary: employee.salary };
    this.formError = ''; this.formOpen = true;
  }
  closeForm(): void { this.formOpen = false; this.formError = ''; }
  save(): void {
    const input: EmployeeInput = { ...this.draft, firstName: this.draft.firstName.trim(), lastName: this.draft.lastName.trim(), email: this.draft.email.trim(), department: this.draft.department.trim(), jobTitle: this.draft.jobTitle.trim() };
    this.saving = true; this.formError = '';
    const request = this.editing ? this.api.update(this.editing.id, input) : this.api.create(input);
    request.subscribe({ next: () => { this.saving = false; this.closeForm(); this.load(); this.showNotice(this.editing ? 'Employee record updated.' : 'Employee added to the directory.'); }, error: err => { this.saving = false; this.formError = err.status === 409 ? 'That email address is already in use.' : 'Could not save this employee. Check the fields and retry.'; } });
  }
  requestDelete(employee: Employee): void { this.pendingDelete = employee; }
  deleteEmployee(): void {
    if (!this.pendingDelete) return;
    const employee = this.pendingDelete;
    this.api.delete(employee.id).subscribe({ next: () => { this.pendingDelete = null; this.load(); this.showNotice(`${employee.firstName} ${employee.lastName} was removed.`); }, error: () => { this.pendingDelete = null; this.error = 'Could not delete this employee. Please retry.'; } });
  }
  initials(employee: Employee): string { return `${employee.firstName[0] ?? ''}${employee.lastName[0] ?? ''}`.toUpperCase(); }
  private showNotice(message: string): void { this.notice = message; window.setTimeout(() => this.notice = '', 2800); }
}
