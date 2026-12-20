import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ContactItemType = 'link' | 'time' | 'address' | 'text';

@Component({
  selector: 'app-contact-item',
  templateUrl: './contact-item.component.html',
  styleUrl: './contact-item.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ContactItemComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly href = input<string>();
  readonly type = input<ContactItemType>('link');
  readonly mono = input(false);
}
