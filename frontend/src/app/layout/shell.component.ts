import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { EmployeeStore } from '../core/employees/employee.store';
import { TranslationKey } from '../core/i18n/en';
import { I18nService } from '../core/i18n/i18n.service';
import { UiStateService } from '../core/ui/ui-state.service';
import { EmployeeFormDialog } from '../features/employee-form/employee-form.dialog';
import { HelpDialog } from '../features/help/help.dialog';
import { LanguagePicker } from '../core/i18n/language-picker';
import { ThemeToggle } from '../core/theme/theme-toggle';

const SECTIONS: Record<string, TranslationKey> = {
  '/directory': 'nav.directory',
  '/departments': 'nav.departments',
  '/reports': 'nav.reports',
  '/account': 'nav.account'
};

/** Signed-in layout: sidebar navigation, top bar, the routed page and the shared dialogs. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, EmployeeFormDialog, HelpDialog, LanguagePicker, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html'
})
export class ShellComponent {
  protected readonly store = inject(EmployeeStore);
  protected readonly ui = inject(UiStateService);
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(filter(event => event instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url });

  protected readonly section = computed(() => SECTIONS[this.url().split(/[?#]/)[0]] ?? 'nav.directory');
  protected readonly userInitials = computed(() => (this.auth.session()?.email ?? '?').slice(0, 2).toUpperCase());
  protected readonly userEmail = computed(() => this.auth.session()?.email ?? '');

  constructor() {
    void this.store.load();
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
    this.store.reset();
    this.ui.closeAll();
    void this.router.navigateByUrl('/login');
  }
}
