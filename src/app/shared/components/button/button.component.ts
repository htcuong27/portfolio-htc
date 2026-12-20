import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'button[pf-button], a[pf-button]',
  template: `
    <span class="btn__more-info">
      <ng-content />
    </span>
  `,
  styleUrl: './button.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonComponent {}
