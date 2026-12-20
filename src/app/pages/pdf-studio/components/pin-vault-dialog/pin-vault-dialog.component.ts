import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { verifyStudioPin } from '../../pdf-studio.utils';

export type PinVaultState = 'idle' | 'verifying' | 'error' | 'success';

@Component({
  selector: 'app-pin-vault-dialog',
  standalone: true,
  templateUrl: './pin-vault-dialog.component.html',
  styleUrl: './pin-vault-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PinVaultDialogComponent {
  readonly saving = input(false);
  readonly externalError = input('');
  readonly targetLabel = input('public/data.json');

  readonly verified = output<string>();

  private readonly dialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly inputRef =
    viewChild<ElementRef<HTMLInputElement>>('pinInputEl');

  protected readonly slots = [0, 1, 2, 3] as const;
  protected readonly keypadDigits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

  protected readonly pin = signal('');
  protected readonly vaultState = signal<PinVaultState>('idle');
  protected readonly localError = signal('');

  protected readonly activeIndex = computed(() =>
    Math.min(this.pin().length, 3),
  );
  protected readonly displayError = computed(
    () => this.localError() || this.externalError(),
  );
  protected readonly effectiveState = computed<PinVaultState>(() => {
    if (!this.saving() && this.displayError()) {
      return 'error';
    }
    return this.vaultState();
  });

  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  open(): void {
    this.clearTimers();
    this.pin.set('');
    this.localError.set('');
    this.vaultState.set('idle');

    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    this.focusInput();
  }

  close(): void {
    this.clearTimers();
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.pin.set('');
    this.localError.set('');
    this.vaultState.set('idle');
  }

  protected focusInput(): void {
    queueMicrotask(() => {
      this.inputRef()?.nativeElement.focus();
    });
  }

  protected onRawInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const digits = inputEl.value.replace(/\D/g, '').slice(0, 4);
    inputEl.value = digits;
    this.updatePin(digits);
  }

  protected onPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? '';
    const digits = text.replace(/\D/g, '').slice(0, 4);
    if (!digits) {
      return;
    }
    event.preventDefault();
    this.updatePin(digits);
  }

  protected pressDigit(digit: string): void {
    if (this.saving() || this.vaultState() === 'verifying' || this.vaultState() === 'success') {
      return;
    }
    if (this.pin().length >= 4) {
      return;
    }
    this.updatePin(`${this.pin()}${digit}`);
    this.focusInput();
  }

  protected pressBackspace(): void {
    if (this.saving() || this.vaultState() === 'verifying') {
      return;
    }
    if (this.pin().length > 0) {
      this.pin.update((current) => current.slice(0, -1));
      this.localError.set('');
      this.vaultState.set('idle');
    }
    this.focusInput();
  }

  protected pressClear(): void {
    if (this.saving() || this.vaultState() === 'verifying') {
      return;
    }
    this.pin.set('');
    this.localError.set('');
    this.vaultState.set('idle');
    this.focusInput();
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void this.submitPin();
  }

  private updatePin(digits: string): void {
    this.localError.set('');
    this.vaultState.set('idle');
    this.pin.set(digits);

    if (digits.length === 4) {
      this.clearTimers();
      this.retryTimer = setTimeout(() => {
        void this.submitPin();
      }, 140);
    }
  }

  private async submitPin(): Promise<void> {
    if (this.saving() || this.vaultState() === 'verifying') {
      return;
    }

    const currentPin = this.pin();
    if (currentPin.length < 4) {
      this.triggerError('Enter all 4 PIN digits.');
      return;
    }

    this.vaultState.set('verifying');
    const isValid = await verifyStudioPin(currentPin);
    if (!isValid) {
      this.triggerError('Incorrect PIN. Please try again.');
      return;
    }

    this.vaultState.set('success');
    this.clearTimers();
    this.retryTimer = setTimeout(() => {
      this.verified.emit(currentPin);
    }, 340);
  }

  private triggerError(message: string): void {
    this.vaultState.set('error');
    this.localError.set(message);
    this.clearTimers();
    this.retryTimer = setTimeout(() => {
      this.pin.set('');
      if (this.vaultState() === 'error') {
        this.vaultState.set('idle');
      }
      this.focusInput();
    }, 460);
  }

  private clearTimers(): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }
}
