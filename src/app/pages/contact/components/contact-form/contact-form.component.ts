import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  NgZone,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { DataService } from '../../../../shared/services/data.service';
import { ThemeService } from '../../../../shared/services/theme.service';
import { DispatchPreviewComponent } from '../dispatch-preview/dispatch-preview.component';

type ValidatedField = 'fullName' | 'email' | 'message';
export type SendStatus = 'idle' | 'sent' | 'fallback' | 'error';

interface Web3FormsResponse {
  success: boolean;
  message?: string;
}

interface HCaptchaRenderOptions {
  sitekey: string;
  theme?: 'light' | 'dark';
  callback?: (token: string) => void;
  'expired-callback'?: () => void;
  'error-callback'?: () => void;
}

interface HCaptchaApi {
  render(container: HTMLElement, options: HCaptchaRenderOptions): string | number;
  reset(widgetId?: string | number): void;
  remove(widgetId?: string | number): void;
}

type WindowWithHCaptcha = Window & {
  hcaptcha?: HCaptchaApi;
};

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_HCAPTCHA_SITEKEY = '50b2fe65-b00b-4b9e-ad62-3ba471098be2';
const HCAPTCHA_SCRIPT_ID = 'web3forms-hcaptcha-script';
const HCAPTCHA_SCRIPT_SRC =
  'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off';

export interface DispatchedPayload {
  readonly subject: string;
  readonly formattedBrief: string;
  readonly mailtoUrl: string;
}

const FIELD_DOM_IDS: Record<ValidatedField, string> = {
  fullName: 'contact-full-name',
  email: 'contact-email',
  message: 'contact-message',
};

const FIELD_LABELS: Record<ValidatedField, string> = {
  fullName: 'Full Name',
  email: 'Email Address',
  message: 'Project / Role Brief',
};

@Component({
  selector: 'app-contact-form',
  standalone: true,
  imports: [ReactiveFormsModule, DispatchPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact-form.component.html',
  styleUrl: './contact-form.component.scss',
})
export class ContactFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly http = inject(HttpClient);
  private readonly dataService = inject(DataService);
  private readonly themeService = inject(ThemeService);
  private readonly ngZone = inject(NgZone);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private copyTimer: ReturnType<typeof setTimeout> | null = null;
  private announceTimer: ReturnType<typeof setTimeout> | null = null;
  private hcaptchaWidgetId: string | number | null = null;

  readonly hcaptchaHost = viewChild<ElementRef<HTMLElement>>('hcaptchaHost');

  readonly scopes = [
    'Full-Time Engineering Role',
    'Frontend / Angular Architecture',
    'Full-Stack Product Build',
    'General Inquiry',
  ] as const;

  readonly contactForm = this.fb.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    topic: ['Full-Time Engineering Role'],
    message: ['', [Validators.required, Validators.minLength(10)]],
    botcheck: [false],
  });

  readonly formValues = toSignal(this.contactForm.valueChanges, {
    initialValue: this.contactForm.getRawValue(),
  });

  readonly formStatus = toSignal(this.contactForm.statusChanges, {
    initialValue: this.contactForm.status,
  });

  readonly personalInfo = computed(() => this.dataService.getPersonalInfo());
  readonly recipientName = computed(
    () => this.personalInfo().name || 'Cuong Tan Huynh',
  );
  readonly recipientEmail = computed(
    () => this.personalInfo().email || 'ht.cuong2501@gmail.com',
  );
  readonly web3formsAccessKey = computed(
    () => (this.personalInfo().web3formsAccessKey ?? '').trim(),
  );

  readonly messageLength = computed(
    () => (this.formValues().message ?? '').length,
  );
  readonly isFormValid = computed(() => this.formStatus() === 'VALID');

  readonly submitAttempted = signal(false);
  readonly isSubmitting = signal(false);
  readonly sendStatus = signal<SendStatus>('idle');
  readonly sendErrorMessage = signal('');
  readonly captchaToken = signal('');
  readonly captchaError = signal(false);
  readonly captchaLoadError = signal(false);
  readonly dispatchedPayload = signal<DispatchedPayload | null>(null);
  readonly briefCopied = signal(false);
  readonly liveAnnouncement = signal('');

  constructor() {
    effect(() => {
      const host = this.hcaptchaHost()?.nativeElement;
      const accessKey = this.web3formsAccessKey();
      const theme = this.themeService.theme();

      if (!host || !accessKey) {
        return;
      }

      void this.mountHCaptcha(host, theme);
    });

    this.destroyRef.onDestroy(() => {
      if (this.copyTimer !== null) {
        clearTimeout(this.copyTimer);
      }
      if (this.announceTimer !== null) {
        clearTimeout(this.announceTimer);
      }
      this.removeHCaptchaWidget();
    });
  }

  isFieldInvalid(fieldName: ValidatedField): boolean {
    const control = this.contactForm.controls[fieldName];
    return (
      control.invalid &&
      (this.submitAttempted() || (control.touched && control.dirty))
    );
  }

  onFieldBlur(fieldName: ValidatedField): void {
    const control = this.contactForm.controls[fieldName];
    if (control.invalid && control.dirty) {
      const msg = this.getErrorMessage(fieldName);
      if (msg) {
        this.scheduleAnnouncement(`${FIELD_LABELS[fieldName]}: ${msg}`);
      }
    }
  }

  getErrorMessage(fieldName: ValidatedField): string {
    const control = this.contactForm.controls[fieldName];
    if (control.hasError('required')) {
      if (fieldName === 'fullName') {
        return 'Enter your full name so I know who is reaching out.';
      }
      if (fieldName === 'email') {
        return 'Enter an email address in the format you@organization.com.';
      }
      return 'Provide a brief overview of the role, project, or inquiry.';
    }
    if (control.hasError('email')) {
      return 'Enter a valid email address in the format you@organization.com.';
    }
    if (control.hasError('minlength')) {
      const min = control.errors?.['minlength']?.requiredLength ?? 2;
      return `${FIELD_LABELS[fieldName]} must be at least ${min} characters.`;
    }
    return '';
  }

  messageAriaDescribedBy(): string {
    return this.isFieldInvalid('message')
      ? 'contact-message-counter contact-message-error'
      : 'contact-message-counter';
  }

  onSubmit(): void {
    this.submitAttempted.set(true);
    this.contactForm.markAllAsTouched();

    if (this.contactForm.invalid) {
      this.focusFirstInvalidField();
      return;
    }

    const raw = this.contactForm.getRawValue();
    if (raw.botcheck) {
      this.resetComposer();
      return;
    }

    const cleanName = raw.fullName.trim();
    const cleanEmail = raw.email.trim();
    const cleanTopic = raw.topic.trim() || 'General Inquiry';
    const cleanMessage = raw.message.trim();

    const subject = `[${cleanTopic}] — Inquiry from ${cleanName}`;
    const bodyLines = [
      `Hello ${this.recipientName()},`,
      '',
      cleanMessage,
      '',
      '---',
      `Sender: ${cleanName}`,
      `Reply Email: ${cleanEmail}`,
      `Collaboration Scope: ${cleanTopic}`,
    ];
    const mailBody = bodyLines.join('\n');
    const formattedBrief = [
      `TO: ${this.recipientName()} <${this.recipientEmail()}>`,
      `FROM: ${cleanName} <${cleanEmail}>`,
      `SCOPE: ${cleanTopic}`,
      `SUBJECT: ${subject}`,
      '',
      cleanMessage,
    ].join('\n');

    const mailtoUrl = `mailto:${this.recipientEmail()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailBody)}`;
    const payload: DispatchedPayload = {
      subject,
      formattedBrief,
      mailtoUrl,
    };

    this.briefCopied.set(false);
    this.sendErrorMessage.set('');

    const accessKey = this.web3formsAccessKey();
    if (!accessKey) {
      this.dispatchedPayload.set(payload);
      this.sendStatus.set('fallback');
      this.scheduleAnnouncement(
        'Message formatted. Use the email client button or copy the brief to send.',
      );
      return;
    }

    const hcaptchaResponse = this.captchaToken();
    if (!hcaptchaResponse) {
      this.captchaError.set(true);
      this.scheduleAnnouncement(
        'Please complete the hCaptcha verification before sending.',
      );
      return;
    }

    if (this.isSubmitting()) {
      return;
    }

    this.captchaError.set(false);
    this.isSubmitting.set(true);
    this.http
      .post<Web3FormsResponse>(WEB3FORMS_ENDPOINT, {
        access_key: accessKey,
        name: cleanName,
        email: cleanEmail,
        replyto: cleanEmail,
        subject,
        from_name: `${cleanName} (Portfolio Contact)`,
        topic: cleanTopic,
        message: cleanMessage,
        'h-captcha-response': hcaptchaResponse,
        botcheck: false,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isSubmitting.set(false);
          this.resetHCaptchaWidget();
        }),
      )
      .subscribe({
        next: (response) => {
          this.dispatchedPayload.set(payload);
          if (response?.success) {
            this.sendStatus.set('sent');
            this.scheduleAnnouncement(
              `Message delivered directly to ${this.recipientEmail()}.`,
            );
          } else {
            this.sendStatus.set('error');
            this.sendErrorMessage.set(
              response?.message ||
                'Direct email service returned an unexpected response.',
            );
            this.scheduleAnnouncement(
              'Direct email delivery failed. Fallback mailto and copy options are ready.',
            );
          }
        },
        error: () => {
          this.dispatchedPayload.set(payload);
          this.sendStatus.set('error');
          this.sendErrorMessage.set(
            'Could not reach the email delivery service. You can still send via your email client or copy the brief below.',
          );
          this.scheduleAnnouncement(
            'Direct email delivery failed. Fallback mailto and copy options are ready.',
          );
        },
      });
  }

  async copyFormattedBrief(): Promise<void> {
    const payload = this.dispatchedPayload();
    if (!payload) {
      return;
    }
    try {
      await this.doc.defaultView?.navigator.clipboard.writeText(
        payload.formattedBrief,
      );
      this.briefCopied.set(true);
      if (this.copyTimer !== null) {
        clearTimeout(this.copyTimer);
      }
      this.copyTimer = setTimeout(() => {
        this.briefCopied.set(false);
        this.copyTimer = null;
      }, 2600);
    } catch {
      this.briefCopied.set(false);
    }
  }

  resetComposer(): void {
    this.contactForm.reset({
      fullName: '',
      email: '',
      topic: 'Full-Time Engineering Role',
      message: '',
      botcheck: false,
    });
    this.submitAttempted.set(false);
    this.isSubmitting.set(false);
    this.sendStatus.set('idle');
    this.sendErrorMessage.set('');
    this.captchaError.set(false);
    this.dispatchedPayload.set(null);
    this.briefCopied.set(false);
    this.liveAnnouncement.set('');
    this.resetHCaptchaWidget();
  }

  private async mountHCaptcha(
    host: HTMLElement,
    theme: 'light' | 'dark',
  ): Promise<void> {
    try {
      const api = await this.loadHCaptchaApi();
      this.captchaLoadError.set(false);
      this.removeHCaptchaWidget();
      host.replaceChildren();
      this.captchaToken.set('');

      this.hcaptchaWidgetId = api.render(host, {
        sitekey: WEB3FORMS_HCAPTCHA_SITEKEY,
        theme,
        callback: (token: string) => {
          this.ngZone.run(() => {
            this.captchaToken.set(token);
            this.captchaError.set(false);
          });
        },
        'expired-callback': () => {
          this.ngZone.run(() => {
            this.captchaToken.set('');
          });
        },
        'error-callback': () => {
          this.ngZone.run(() => {
            this.captchaToken.set('');
            this.captchaLoadError.set(true);
          });
        },
      });
    } catch {
      this.captchaLoadError.set(true);
    }
  }

  private loadHCaptchaApi(): Promise<HCaptchaApi> {
    const win = this.doc.defaultView as WindowWithHCaptcha | null;
    if (!win) {
      return Promise.reject(new Error('Window unavailable'));
    }
    if (win.hcaptcha) {
      return Promise.resolve(win.hcaptcha);
    }

    return new Promise<HCaptchaApi>((resolve, reject) => {
      const existing = this.doc.getElementById(
        HCAPTCHA_SCRIPT_ID,
      ) as HTMLScriptElement | null;

      const onLoad = () => {
        if (win.hcaptcha) {
          resolve(win.hcaptcha);
        } else {
          reject(new Error('hCaptcha API unavailable after script load'));
        }
      };
      const onError = () => reject(new Error('Failed to load hCaptcha script'));

      if (existing) {
        existing.addEventListener('load', onLoad, { once: true });
        existing.addEventListener('error', onError, { once: true });
        return;
      }

      const script = this.doc.createElement('script');
      script.id = HCAPTCHA_SCRIPT_ID;
      script.src = HCAPTCHA_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      this.doc.head.appendChild(script);
    });
  }

  private resetHCaptchaWidget(): void {
    this.captchaToken.set('');
    const win = this.doc.defaultView as WindowWithHCaptcha | null;
    if (win?.hcaptcha && this.hcaptchaWidgetId !== null) {
      try {
        win.hcaptcha.reset(this.hcaptchaWidgetId);
      } catch {
        // Ignore reset errors if widget was already unmounted
      }
    }
  }

  private removeHCaptchaWidget(): void {
    const win = this.doc.defaultView as WindowWithHCaptcha | null;
    if (win?.hcaptcha && this.hcaptchaWidgetId !== null) {
      try {
        win.hcaptcha.remove(this.hcaptchaWidgetId);
      } catch {
        // Ignore remove errors if widget was already unmounted
      }
    }
    this.hcaptchaWidgetId = null;
  }

  private focusFirstInvalidField(): void {
    const order: ValidatedField[] = ['fullName', 'email', 'message'];
    for (const field of order) {
      if (this.contactForm.controls[field].invalid) {
        const el = this.doc.getElementById(FIELD_DOM_IDS[field]);
        el?.focus();
        return;
      }
    }
  }

  private scheduleAnnouncement(text: string): void {
    if (this.announceTimer !== null) {
      clearTimeout(this.announceTimer);
    }
    this.liveAnnouncement.set('');
    this.announceTimer = setTimeout(() => {
      this.liveAnnouncement.set(text);
      this.announceTimer = null;
    }, 350);
  }
}
