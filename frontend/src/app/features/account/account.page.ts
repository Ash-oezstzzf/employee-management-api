import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { EmployeeStore } from '../../core/employees/employee.store';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { UiStateService } from '../../core/ui/ui-state.service';
import { PASSWORD_MAX, PASSWORD_MIN } from '../auth/login.page';

/**
 * The signed-in person's account: change the password (which signs out every other device) and sign out
 * everywhere. Demo accounts have no known password, so they only get the second.
 */
@Component({
  selector: 'app-account-page',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .account-panel { max-width: 560px; padding-bottom: 19px; }
    input { width: 100%; height: 38px; border: 1px solid #dfe6df; border-radius: 5px; padding: 0 9px; font: 14px inherit; color: #513846; background: #fff; }
    input:focus { outline: 2px solid #ffb9b3; outline-offset: 1px; }
    :host-context([data-theme='dark']) input { border-color: #523a47; background: #271920; color: #ecdcd9; }
    form { display: grid; gap: 6px; }
    label { margin-top: 6px; font-size: 13px; font-weight: 600; color: #5e4553; }
    .field-error, .auth-hint { margin: 0; font-size: 13px; }
    .auth-hint { color: #786563; }
    .error { margin: 6px 0 0; padding: 9px 11px; border-radius: 6px; background: #fdf0ec; color: #a63d2f; font-size: 14px; }
    .status { margin: 6px 0 0; color: #2f6f4f; font-size: 14px; }
    .status:empty { display: none; }
    form .button { justify-self: start; margin-top: 8px; }
    .copy { margin: 0 0 6px; color: #786563; font-size: 14px; }
    .everywhere { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 18px; padding-top: 16px; border-top: 1px solid #e4e9e4; }
    .everywhere b, .everywhere small { display: block; }
    .everywhere small { margin-top: 4px; color: #786563; font-size: 13px; }
    .everywhere .button { flex: none; }
    :host-context([data-theme='dark']) label { color: #d8c4c1; }
    :host-context([data-theme='dark']) :is(.auth-hint, .copy, .everywhere small) { color: #bfaaa8; }
    :host-context([data-theme='dark']) .error { background: #3a2026; color: #f0b3a8; }
    :host-context([data-theme='dark']) .status { color: #92d4b0; }
    :host-context([data-theme='dark']) .everywhere { border-top-color: #3f2e37; }
    @media (max-width: 620px) { .everywhere { flex-direction: column; align-items: flex-start; } }
  `,
  template: `
    <section class="page-intro">
      <div>
        <p class="eyebrow">{{ i18n.t('common.eyebrow') }}</p>
        <h1>{{ i18n.t('account.heading') }}</h1>
        <p class="intro-copy">{{ i18n.t('account.signedInAs', { email: email() }) }}</p>
      </div>
    </section>
    <section class="directory-panel account-panel" aria-labelledby="password-heading">
      <div class="panel-head"><h2 id="password-heading">{{ i18n.t('account.change') }}</h2></div>
      @if (demo()) {
        <p class="copy">{{ i18n.t('account.demoNote') }}</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="change()" novalidate>
          <label for="account-current">{{ i18n.t('account.current') }}</label>
          <input
            id="account-current"
            type="password"
            formControlName="currentPassword"
            autocomplete="current-password"
            [attr.maxlength]="lengthParams.max"
            [attr.aria-invalid]="form.controls.currentPassword.touched && form.controls.currentPassword.invalid ? 'true' : null" />
          <label for="account-new">{{ i18n.t('login.newPassword') }}</label>
          <input
            id="account-new"
            type="password"
            formControlName="newPassword"
            autocomplete="new-password"
            [attr.maxlength]="lengthParams.max"
            [attr.aria-invalid]="newPasswordError() ? 'true' : null"
            [attr.aria-describedby]="newPasswordError() ? 'account-new-error' : 'account-new-hint'" />
          @if (newPasswordError()) {
            <small class="field-error" id="account-new-error">{{ i18n.t('login.err.passwordLength', lengthParams) }}</small>
          } @else {
            <small class="auth-hint" id="account-new-hint">{{ i18n.t('login.passwordHint', lengthParams) }}</small>
          }
          <label for="account-confirm">{{ i18n.t('login.confirmNewPassword') }}</label>
          <input
            id="account-confirm"
            type="password"
            formControlName="confirmPassword"
            autocomplete="new-password"
            [attr.maxlength]="lengthParams.max"
            [attr.aria-invalid]="mismatch() ? 'true' : null"
            [attr.aria-describedby]="mismatch() ? 'account-confirm-error' : null" />
          @if (mismatch()) {
            <small class="field-error" id="account-confirm-error">{{ i18n.t('login.err.mismatch') }}</small>
          }
          @if (error(); as key) {
            <p class="error" role="alert">{{ i18n.t(key) }}</p>
          }
          <p class="status" role="status">{{ changed() ? i18n.t('account.changed') : '' }}</p>
          <button class="button primary" type="submit" [disabled]="busy()">
            {{ i18n.t(busy() ? 'login.wait' : 'account.change') }}
          </button>
        </form>
      }
      <div class="everywhere">
        <span><b>{{ i18n.t('account.everywhere') }}</b><small>{{ i18n.t('account.everywhereHint') }}</small></span>
        <button class="button secondary" type="button" (click)="signOutEverywhere()" [disabled]="busy()">
          {{ i18n.t('account.everywhere') }}
        </button>
      </div>
    </section>
  `
})
export class AccountPage {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly store = inject(EmployeeStore);
  private readonly ui = inject(UiStateService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly lengthParams = { min: PASSWORD_MIN, max: PASSWORD_MAX };
  protected readonly email = computed(() => this.auth.session()?.email ?? '');
  protected readonly demo = computed(() => this.email().endsWith('@demo.invalid'));
  protected readonly busy = signal(false);
  protected readonly error = signal<TranslationKey | null>(null);
  protected readonly changed = signal(false);

  protected readonly form = this.fb.group({
    currentPassword: ['', [Validators.required, Validators.maxLength(PASSWORD_MAX)]],
    newPassword: ['', [Validators.required, Validators.minLength(PASSWORD_MIN), Validators.maxLength(PASSWORD_MAX)]],
    confirmPassword: ['', Validators.required]
  });

  protected newPasswordError(): boolean {
    const control = this.form.controls.newPassword;
    return control.touched && control.invalid;
  }

  protected mismatch(): boolean {
    const { newPassword, confirmPassword } = this.form.controls;
    return confirmPassword.touched && confirmPassword.value !== newPassword.value;
  }

  async change(): Promise<void> {
    this.changed.set(false);
    this.error.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.mismatch() || this.busy()) return;
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.busy.set(true);
    const result = await this.auth.changePassword(currentPassword, newPassword);
    this.busy.set(false);
    if (result.ok) {
      this.form.reset();
      this.changed.set(true);
    } else {
      this.error.set(result.message);
    }
  }

  async signOutEverywhere(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const ok = await this.auth.signOutEverywhere();
    this.busy.set(false);
    if (!ok) {
      this.error.set('auth.err.offline');
      return;
    }
    this.store.reset();
    this.ui.closeAll();
    void this.router.navigateByUrl('/login');
  }
}
