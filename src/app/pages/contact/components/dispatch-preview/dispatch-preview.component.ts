import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';

@Component({
  selector: 'app-dispatch-preview',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dispatch-preview.component.html',
  styleUrl: './dispatch-preview.component.scss',
})
export class DispatchPreviewComponent {
  readonly recipientName = input<string>('Cuong Tan Huynh');
  readonly recipientEmail = input<string>('ht.cuong2501@gmail.com');
  readonly senderName = input<string>('');
  readonly senderEmail = input<string>('');
  readonly topic = input<string>('Full-Time Engineering Role');
  readonly message = input<string>('');
  readonly isReady = input<boolean>(false);
  readonly isDispatched = input<boolean>(false);

  readonly computedSubject = computed(() => {
    const scope = this.topic().trim() || 'General Inquiry';
    const sender = this.senderName().trim() || 'Prospective Collaborator';
    return `[${scope}] — Inquiry from ${sender}`;
  });

  readonly statusLabel = computed(() => {
    if (this.isDispatched()) {
      return 'Prepared';
    }
    return this.isReady() ? 'Valid Draft' : 'Composing';
  });

  readonly wordCount = computed(() => {
    const text = this.message().trim();
    return text ? text.split(/\s+/).length : 0;
  });
}
