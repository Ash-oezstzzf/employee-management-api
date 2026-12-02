import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { Employee, EmployeeInput } from './employee.model';
import { EmployeeService } from './employee.service';

type DirectorySection = 'directory' | 'departments' | 'reports';
type DirectoryLayout = 'table' | 'grid';
const emptyForm = (): EmployeeInput => ({ firstName: '', lastName: '', email: '', department: '', jobTitle: '', salary: null });

@Component({
  selector: 'app-root', standalone: true, imports: [CommonModule, FormsModule],
  template: `
    <div class="app-shell">
      <section class="auth-screen" *ngIf="!isAuthenticated"><form class="auth-card" #authForm="ngForm" (ngSubmit)="submitAuth()"><p class="eyebrow">PEOPLEDESK</p><h1>{{ authRegister ? 'Create your account' : 'Welcome back' }}</h1><label>Email<input name="authEmail" type="email" [(ngModel)]="authEmail" required maxlength="254" autocomplete="email"></label><label>Password<input name="authPassword" type="password" [(ngModel)]="authPassword" required minlength="12" maxlength="72" [attr.autocomplete]="authRegister ? 'new-password' : 'current-password'"></label><small class="auth-hint" *ngIf="authRegister" style="display:block;margin-top:-6px;color:#6b7280;font-size:12px">Use 12 to 72 characters.</small><p class="error" role="alert" *ngIf="authError">{{ authError }}</p><button class="button primary" type="submit" [disabled]="authBusy || authForm.invalid">{{ authBusy ? 'Please wait…' : (authRegister ? 'Register' : 'Sign in') }}</button><button class="auth-switch" type="button" (click)="authRegister = !authRegister; authError = ''">{{ authRegister ? 'Already registered? Sign in' : 'Create an account' }}</button></form></section>
      <aside class="sidebar">
        <a class="brand" href="#top" aria-label="PeopleDesk home"><span class="brand-icon">p</span><span>people<span class="brand-light">desk</span></span></a>
        <p class="side-label">WORKSPACE</p>
        <nav aria-label="People workspace">
          <button class="side-link" [class.selected]="activeSection === 'directory'" type="button" (click)="openSection('directory')"><span aria-hidden="true">▦</span> Directory</button>
          <button class="side-link" [class.selected]="activeSection === 'departments'" type="button" (click)="openSection('departments')"><span aria-hidden="true">◫</span> Departments</button>
          <button class="side-link" [class.selected]="activeSection === 'reports'" type="button" (click)="openSection('reports')"><span aria-hidden="true">▤</span> Reports</button>
        </nav>
        <div class="side-foot"><div class="avatar">PD</div><div><b>People operations</b><small>Sample workspace</small></div></div>
      </aside>

      <main id="top">
        <header class="topbar"><div class="breadcrumbs">Workspace <span>/</span> People <span>/</span> <b>{{ sectionTitle }}</b></div><div class="top-actions"><span class="today">People operations</span><button class="help" type="button" aria-label="Help" (click)="helpOpen = true">?</button><button class="help" type="button" (click)="logout()">Sign out</button><div class="profile" aria-label="People operations profile">PD</div></div></header>
        <ng-container [ngSwitch]="activeSection">
          <section *ngSwitchCase="'directory'">
            <section class="page-intro"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>Employee directory</h1><p class="intro-copy">A clear view of the people and teams behind the work.</p></div><button class="button primary" type="button" (click)="openCreate()"><span aria-hidden="true">＋</span> Add employee</button></section>
            <section class="summary-grid" aria-label="Employee totals"><article class="summary"><div class="summary-label">Employees <span class="summary-glyph">◉</span></div><strong>{{ employees.length }}</strong><small>In this workspace</small></article><article class="summary"><div class="summary-label">Departments <span class="summary-glyph green">▦</span></div><strong>{{ departmentCount }}</strong><small>Teams represented</small></article><article class="summary"><div class="summary-label">Average salary <span class="summary-glyph orange">↗</span></div><strong>{{ averageSalary | number:'1.0-0' }}</strong><small>Across listed employees</small></article></section>
            <section class="directory-panel">
              <div class="panel-head"><div><p class="eyebrow">YOUR PEOPLE</p><h2>All employees <span class="count">{{ filteredEmployees.length }}</span></h2></div><div class="view-toggle" aria-label="Directory layout"><button class="view-button" [class.chosen]="layout === 'table'" aria-label="Table view" [attr.aria-pressed]="layout === 'table'" type="button" (click)="layout = 'table'">☷</button><button class="view-button" [class.chosen]="layout === 'grid'" aria-label="Grid view" [attr.aria-pressed]="layout === 'grid'" type="button" (click)="layout = 'grid'">▦</button></div></div>
              <div class="toolbar"><label class="search"><span aria-hidden="true">⌕</span><input aria-label="Search employees" placeholder="Search by name, email or role" [(ngModel)]="query" (ngModelChange)="load()"></label><label class="department-filter"><span class="filter-label">Department</span><select aria-label="Filter by department" [(ngModel)]="department" (ngModelChange)="load()"><option value="">All departments</option><option *ngFor="let item of departments" [value]="item">{{ item }}</option></select></label><button class="filter-button" type="button" (click)="load()"><span aria-hidden="true">⏷</span> Refresh</button></div>
              <p class="error" role="alert" *ngIf="error">{{ error }}</p>
              <div class="table-wrap" *ngIf="layout === 'table' && filteredEmployees.length"><table><thead><tr><th>EMPLOYEE</th><th>DEPARTMENT</th><th>JOB TITLE</th><th>EMAIL</th><th class="align-right">SALARY</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody><tr *ngFor="let employee of filteredEmployees"><td><div class="person"><span class="person-avatar" [ngClass]="'color-' + (employee.id.charCodeAt(0) % 5)">{{ initials(employee) }}</span><span><b>{{ employee.firstName }} {{ employee.lastName }}</b><small>Employee #{{ employee.id }}</small></span></div></td><td><span class="department-chip">{{ employee.department }}</span></td><td class="role-cell">{{ employee.jobTitle }}</td><td><a class="email" [href]="'mailto:' + employee.email">{{ employee.email }}</a></td><td class="align-right salary">{{ employee.salary === null ? '—' : (employee.salary | number:'1.0-0') }}</td><td class="row-actions"><button type="button" class="icon-action" (click)="openEdit(employee)" [attr.aria-label]="'Edit ' + employee.firstName + ' ' + employee.lastName">✎</button><button type="button" class="icon-action delete-action" (click)="requestDelete(employee)" [attr.aria-label]="'Delete ' + employee.firstName + ' ' + employee.lastName">×</button></td></tr></tbody></table></div>
              <div class="employee-grid" *ngIf="layout === 'grid' && filteredEmployees.length"><article class="employee-card" *ngFor="let employee of filteredEmployees"><div class="employee-card-head"><span class="person-avatar" [ngClass]="'color-' + (employee.id.charCodeAt(0) % 5)">{{ initials(employee) }}</span><div><b>{{ employee.firstName }} {{ employee.lastName }}</b><small>{{ employee.jobTitle }}</small></div></div><span class="department-chip">{{ employee.department }}</span><a class="email" [href]="'mailto:' + employee.email">{{ employee.email }}</a><div class="employee-card-foot"><span>Salary <b>{{ employee.salary === null ? '—' : (employee.salary | number:'1.0-0') }}</b></span><div><button type="button" class="icon-action" (click)="openEdit(employee)" [attr.aria-label]="'Edit ' + employee.firstName + ' ' + employee.lastName">✎</button><button type="button" class="icon-action delete-action" (click)="requestDelete(employee)" [attr.aria-label]="'Delete ' + employee.firstName + ' ' + employee.lastName">×</button></div></div></article></div>
              <div class="empty" *ngIf="!filteredEmployees.length"><span aria-hidden="true">⌕</span><h3>{{ error ? 'Directory unavailable' : 'No employees found' }}</h3><p>{{ error ? 'Check the API connection and refresh.' : 'Try another search or add a new employee record.' }}</p><button class="button secondary" type="button" (click)="error ? load() : openCreate()">{{ error ? 'Retry' : 'Add employee' }}</button></div>
              <div class="panel-foot"><span>Showing {{ filteredEmployees.length }} employee{{ filteredEmployees.length === 1 ? '' : 's' }}</span><span>Sample data only</span></div>
            </section>
          </section>

          <section *ngSwitchCase="'departments'" class="secondary-page"><section class="page-intro"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>Departments</h1><p class="intro-copy">Explore the teams represented in this workspace.</p></div><button class="button primary" type="button" (click)="openCreate()"><span aria-hidden="true">＋</span> Add employee</button></section><div class="department-grid"><button class="department-card" type="button" *ngFor="let item of departmentSummaries" (click)="selectDepartment(item.name)"><span class="department-mark">{{ item.name.slice(0, 1) }}</span><span class="department-card-name">{{ item.name }}</span><span class="department-card-meta">{{ item.count }} employee{{ item.count === 1 ? '' : 's' }}</span><span class="department-bar"><i [style.width.%]="item.count / maxDepartmentCount * 100"></i></span><span class="department-open">Open directory →</span></button><div class="empty" *ngIf="!departmentSummaries.length"><h3>No departments yet</h3><p>Add an employee to see their department here.</p></div></div></section>

          <section *ngSwitchCase="'reports'" class="secondary-page"><section class="page-intro"><div><p class="eyebrow">PEOPLE OPERATIONS</p><h1>People report</h1><p class="intro-copy">A quick snapshot of the employee records in this workspace.</p></div><button class="button primary" type="button" (click)="downloadReport()"><span aria-hidden="true">↓</span> Download CSV</button></section><section class="summary-grid" aria-label="People report totals"><article class="summary"><div class="summary-label">Employees</div><strong>{{ employees.length }}</strong><small>Current directory records</small></article><article class="summary"><div class="summary-label">Departments</div><strong>{{ departmentCount }}</strong><small>Teams represented</small></article><article class="summary"><div class="summary-label">Average salary</div><strong>{{ averageSalary | number:'1.0-0' }}</strong><small>Across listed employees</small></article></section><section class="directory-panel report-panel"><div class="panel-head"><div><p class="eyebrow">TEAM SIZE</p><h2>Employees by department</h2></div></div><div class="report-row" *ngFor="let item of departmentSummaries"><span>{{ item.name }}</span><div class="report-track"><i [style.width.%]="item.count / maxDepartmentCount * 100"></i></div><b>{{ item.count }}</b></div><p class="empty" *ngIf="!departmentSummaries.length">No employee data to report yet.</p></section></section>
        </ng-container>
        <footer><span>PeopleDesk <i>·</i> Employee directory</span><span>Powered by the Employee Management API</span></footer>
      </main>

      <div class="modal-backdrop" *ngIf="formOpen" (click)="closeForm()" (keydown.escape)="closeForm()" tabindex="-1"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="form-title" (click)="$event.stopPropagation()"><div class="modal-head"><div><p class="eyebrow">EMPLOYEE RECORD</p><h2 id="form-title">{{ editing ? 'Edit employee' : 'Add employee' }}</h2></div><button type="button" class="close-button" aria-label="Close" (click)="closeForm()">×</button></div><form (ngSubmit)="save()"><div class="form-grid"><label>First name<input name="firstName" [(ngModel)]="draft.firstName" required maxlength="80" autocomplete="given-name"></label><label>Last name<input name="lastName" [(ngModel)]="draft.lastName" required maxlength="80" autocomplete="family-name"></label><label class="span-two">Work email<input name="email" [(ngModel)]="draft.email" type="email" required maxlength="160" autocomplete="email" placeholder="name@example.test"></label><label>Department<input name="department" [(ngModel)]="draft.department" required maxlength="100" placeholder="Engineering"></label><label>Job title<input name="jobTitle" [(ngModel)]="draft.jobTitle" required maxlength="100" placeholder="Software Developer"></label><label class="span-two">Salary<input name="salary" [(ngModel)]="draft.salary" type="number" min="0" step="0.01" placeholder="Optional"></label></div><p class="form-error" role="alert" *ngIf="formError">{{ formError }}</p><div class="modal-actions"><button type="button" class="button secondary" (click)="closeForm()">Cancel</button><button type="submit" class="button primary" [disabled]="saving">{{ saving ? 'Saving…' : (editing ? 'Save changes' : 'Create employee') }}</button></div></form></section></div>
      <div class="modal-backdrop help-backdrop" *ngIf="helpOpen" (click)="helpOpen = false"><section class="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title" (click)="$event.stopPropagation()"><div class="modal-head"><div><p class="eyebrow">PEOPLEDESK GUIDE</p><h2 id="help-title">Working with the directory</h2></div><button type="button" class="close-button" aria-label="Close help" (click)="helpOpen = false">×</button></div><ul><li>Search by employee name, email, or job title.</li><li>Use the department filter or Departments page to narrow the list.</li><li>Switch between table and card layouts with the view controls.</li><li>Use Reports to review totals and download a CSV copy.</li></ul><button type="button" class="button primary" (click)="helpOpen = false">Got it</button></section></div>
      <div class="toast" role="status" aria-live="polite" *ngIf="notice">{{ notice }}</div>
      <div class="confirm-bar" role="alertdialog" aria-label="Confirm employee deletion" *ngIf="pendingDelete"><span>Delete {{ pendingDelete.firstName }} {{ pendingDelete.lastName }}?</span><button type="button" class="confirm-delete" (click)="deleteEmployee()">Delete</button><button type="button" class="cancel-delete" (click)="pendingDelete = null">Cancel</button></div>
    </div>`
})
export class AppComponent implements OnInit {
  private readonly api = inject(EmployeeService);
  /** Zoneless: HTTP callbacks must mark this view for re-rendering. */
  private readonly changes = inject(ChangeDetectorRef);
  employees: Employee[] = [];
  query = '';
  department = '';
  activeSection: DirectorySection = 'directory';
  layout: DirectoryLayout = 'table';
  formOpen = false;
  helpOpen = false;
  saving = false;
  editing: Employee | null = null;
  pendingDelete: Employee | null = null;
  draft = emptyForm();
  error = '';
  formError = '';
  notice = '';

  isAuthenticated = !!sessionStorage.getItem('employee-token'); authRegister = false; authBusy = false; authEmail = ''; authPassword = ''; authError = '';
  ngOnInit(): void { if (this.isAuthenticated) this.load(); }
  submitAuth(): void { this.authBusy=true; this.authError=''; this.api.authenticate(this.authEmail.trim(),this.authPassword,this.authRegister).pipe(finalize(() => this.changes.markForCheck())).subscribe({next:r=>{sessionStorage.setItem('employee-token',r.token);this.isAuthenticated=true;this.authPassword='';this.authBusy=false;this.load();},error:e=>{this.authError=e.status===429?'Too many attempts. Wait a minute and retry.':e.status===409?'An account already uses that email. Try signing in.':e.status===400?'Enter a valid email and a password of 12 to 72 characters.':'Could not authenticate. Check your email and password.';this.authBusy=false;}}); }
  logout(): void { sessionStorage.removeItem('employee-token');this.isAuthenticated=false;this.employees=[]; }
  get filteredEmployees(): Employee[] { return this.employees; }
  avatarColor(employee: Employee): number { return employee.id.charCodeAt(0)%5; }
  get departments(): string[] { return [...new Set(this.employees.map(e => e.department))].sort(); }
  get departmentSummaries(): { name: string; count: number; averageSalary: number }[] {
    return this.departments.map(name => {
      const members = this.employees.filter(employee => employee.department === name);
      const salaries = members.map(employee => employee.salary).filter((salary): salary is number => salary !== null);
      return { name, count: members.length, averageSalary: salaries.length ? salaries.reduce((sum, value) => sum + value, 0) / salaries.length : 0 };
    });
  }
  get maxDepartmentCount(): number { return Math.max(1, ...this.departmentSummaries.map(item => item.count)); }
  get departmentCount(): number { return new Set(this.employees.map(e => e.department)).size; }
  get averageSalary(): number { const values = this.employees.map(e => e.salary).filter((value): value is number => value !== null); return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0; }
  get sectionTitle(): string { return this.activeSection === 'directory' ? 'Directory' : this.activeSection === 'departments' ? 'Departments' : 'Reports'; }

  load(): void { this.api.list(this.query, this.department).pipe(finalize(() => this.changes.markForCheck())).subscribe({ next: data => { this.employees = data; this.error = ''; }, error: e => { if(e.status===401){this.logout();this.authError='Your session expired. Sign in again.';}else this.error = 'Could not load employees. Start the API and try again.'; } }); }
  openSection(section: DirectorySection): void { this.activeSection = section; this.query = ''; this.department = ''; this.load(); }
  selectDepartment(name: string): void { this.department = name; this.query = ''; this.activeSection = 'directory'; this.load(); }
  openCreate(): void { this.editing = null; this.draft = emptyForm(); this.formError = ''; this.formOpen = true; }
  openEdit(employee: Employee): void { this.editing = employee; this.draft = { firstName: employee.firstName, lastName: employee.lastName, email: employee.email, department: employee.department, jobTitle: employee.jobTitle, salary: employee.salary }; this.formError = ''; this.formOpen = true; }
  closeForm(): void { this.formOpen = false; this.formError = ''; }
  save(): void {
    const editing = this.editing;
    const input: EmployeeInput = { ...this.draft, firstName: this.draft.firstName.trim(), lastName: this.draft.lastName.trim(), email: this.draft.email.trim(), department: this.draft.department.trim(), jobTitle: this.draft.jobTitle.trim() };
    this.saving = true; this.formError = '';
    const request = editing ? this.api.update(editing.id, input) : this.api.create(input);
    request.pipe(finalize(() => this.changes.markForCheck())).subscribe({ next: () => { this.saving = false; this.closeForm(); this.load(); this.showNotice(editing ? 'Employee record updated.' : 'Employee added to the directory.'); }, error: err => { this.saving = false; this.formError = err.status === 409 ? 'That email address is already in use.' : 'Could not save this employee. Check the fields and retry.'; } });
  }
  requestDelete(employee: Employee): void { this.pendingDelete = employee; }
  deleteEmployee(): void {
    if (!this.pendingDelete) return;
    const employee = this.pendingDelete;
    this.api.delete(employee.id).pipe(finalize(() => this.changes.markForCheck())).subscribe({ next: () => { this.pendingDelete = null; this.load(); this.showNotice(`${employee.firstName} ${employee.lastName} was removed.`); }, error: () => { this.pendingDelete = null; this.error = 'Could not delete this employee. Please retry.'; } });
  }
  downloadReport(): void {
    const rows = [['First name', 'Last name', 'Email', 'Department', 'Job title', 'Salary'], ...this.employees.map(employee => [employee.firstName, employee.lastName, employee.email, employee.department, employee.jobTitle, employee.salary === null ? '' : String(employee.salary)])];
    const csv = rows.map(row => row.map(value => this.csvCell(value)).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'people-report.csv'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 0);
    this.showNotice('People report downloaded.');
  }
  initials(employee: Employee): string { return `${employee.firstName[0] ?? ''}${employee.lastName[0] ?? ''}`.toUpperCase(); }
  private csvCell(value: string): string { const safe=/^[=+@\-\t\r]/.test(value)?`'${value}`:value;return `"${safe.replace(/"/g,'""')}"`; }
  private showNotice(message: string): void { this.notice = message; window.setTimeout(() => { this.notice = ''; this.changes.markForCheck(); }, 2800); }
}
