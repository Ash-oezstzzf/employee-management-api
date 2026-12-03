import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Employee, EmployeeInput } from '../../core/employees/employee.model';
import { EmployeeStore } from '../../core/employees/employee.store';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { UiStateService } from '../../core/ui/ui-state.service';
import { DialogFocusDirective } from '../../shared/dialog-focus.directive';

/** Same limits as the API (EmployeeRequest), so the form explains problems before anything is sent. */
export const LIMITS = { name: 80, email: 160, text: 100 } as const;

/** Empty, or an amount of 0 or more with at most two decimals. */
export function salaryValidator(control: AbstractControl<number | null>): ValidationErrors | null {
  const value = control.value;
  if (value === null || (value as unknown) === '') return null;
  const ok = Number.isFinite(value) && value >= 0 && value < 1e12 && Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
  return ok ? null : { salary: true };
}

type TextField = 'firstName' | 'lastName' | 'email' | 'department' | 'jobTitle';
type Field = TextField | 'salary';

@Component({
  selector: 'app-employee-form-dialog',
  imports: [ReactiveFormsModule, DialogFocusDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './employee-form.dialog.html'
})
export class EmployeeFormDialog implements OnInit {
  private readonly store = inject(EmployeeStore);
  private readonly ui = inject(UiStateService);
  protected readonly i18n = inject(I18nService);

  /** The record to edit, or null to add a new one. */
  readonly employee = input<Employee | null>(null);
  readonly closed = output<void>();

  protected readonly limits = LIMITS;
  protected readonly saving = signal(false);
  protected readonly serverError = signal<TranslationKey | null>(null);

  protected readonly form = new FormGroup({
    firstName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(LIMITS.name)] }),
    lastName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(LIMITS.name)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email, Validators.maxLength(LIMITS.email)] }),
    department: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(LIMITS.text)] }),
    jobTitle: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(LIMITS.text)] }),
    salary: new FormControl<number | null>(null, { validators: [salaryValidator] })
  });

  ngOnInit(): void {
    const employee = this.employee();
    if (employee) {
      const { firstName, lastName, email, department, jobTitle, salary } = employee;
      this.form.setValue({ firstName, lastName, email, department, jobTitle, salary });
    }
  }

  /** Message for a field once the user has touched it, or null. */
  protected fieldError(name: Field): string | null {
    const control = this.form.controls[name];
    if (!control.touched || control.valid) return null;
    if (control.hasError('required') || control.hasError('blank')) return this.i18n.t('form.err.required');
    if (control.hasError('email')) return this.i18n.t('form.err.email');
    if (control.hasError('maxlength')) return this.i18n.t('form.err.maxLength', { max: control.getError('maxlength').requiredLength });
    return this.i18n.t('form.err.salary');
  }

  protected async save(): Promise<void> {
    this.markBlankFields();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.saving()) return;
    this.saving.set(true);
    this.serverError.set(null);
    const value = this.form.getRawValue();
    const input: EmployeeInput = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      email: value.email.trim(),
      department: value.department.trim(),
      jobTitle: value.jobTitle.trim(),
      salary: value.salary
    };
    const editing = this.employee();
    const result = editing ? await this.store.update(editing.id, input) : await this.store.create(input);
    this.saving.set(false);
    if (result.ok) {
      this.ui.showNotice(this.i18n.t(editing ? 'notice.updated' : 'notice.created'));
      this.closed.emit();
    } else {
      this.serverError.set(result.message);
    }
  }

  /** Text made only of spaces counts as empty, as on the server. */
  private markBlankFields(): void {
    for (const name of ['firstName', 'lastName', 'email', 'department', 'jobTitle'] as const) {
      const control = this.form.controls[name];
      if (control.value !== '' && control.value.trim() === '') control.setErrors({ blank: true });
    }
  }
}
