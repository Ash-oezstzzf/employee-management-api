import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { DialogFocusDirective } from '../../shared/dialog-focus.directive';

@Component({
  selector: 'app-help-dialog',
  imports: [DialogFocusDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-backdrop" (click)="closed.emit()">
      <section class="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title"
               appDialogFocus (escape)="closed.emit()" (click)="$event.stopPropagation()">
        <div class="modal-head">
          <div><p class="eyebrow">{{ i18n.t('help.eyebrow') }}</p><h2 id="help-title">{{ i18n.t('help.title') }}</h2></div>
          <button type="button" class="close-button" [attr.aria-label]="i18n.t('common.close')" (click)="closed.emit()">×</button>
        </div>
        <ul>
          <li>{{ i18n.t('help.search') }}</li>
          <li>{{ i18n.t('help.filter') }}</li>
          <li>{{ i18n.t('help.layout') }}</li>
          <li>{{ i18n.t('help.reports') }}</li>
          <li>{{ i18n.t('help.privacy') }}</li>
        </ul>
        <button type="button" class="button primary" autofocus (click)="closed.emit()">{{ i18n.t('help.ok') }}</button>
      </section>
    </div>`
})
export class HelpDialog {
  protected readonly i18n = inject(I18nService);
  readonly closed = output<void>();
}
