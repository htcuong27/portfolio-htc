import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-timeline-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline-header.component.html',
  styleUrl: './timeline-header.component.scss',
})
export class TimelineHeaderComponent {
  readonly title = input.required<string>();
  readonly accent = input<string>('');
  readonly meta = input<string>('');
  readonly headingId = input<string>('');
}
