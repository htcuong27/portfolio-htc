import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { DataService } from '../../shared/services/data.service';
import { ContactFormComponent } from './components/contact-form/contact-form.component';
import { ContactMapComponent } from './components/contact-map/contact-map.component';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [ContactFormComponent, ContactMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.scss',
})
export class ContactComponent {
  private readonly dataService = inject(DataService);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private emailCopyTimer: ReturnType<typeof setTimeout> | null = null;
  private phoneCopyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly personalInfo = computed(() => this.dataService.getPersonalInfo());
  readonly currentOrg = computed(
    () => this.dataService.getExperience()[0]?.company ?? 'Shinda Technology',
  );

  readonly linkedinLink = computed(() =>
    this.personalInfo().socialLinks.find(
      (link) => link.platform.toLowerCase().includes('linkedin'),
    ),
  );

  readonly emailCopied = signal(false);
  readonly phoneCopied = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.emailCopyTimer !== null) {
        clearTimeout(this.emailCopyTimer);
      }
      if (this.phoneCopyTimer !== null) {
        clearTimeout(this.phoneCopyTimer);
      }
    });
  }

  async copyEmail(): Promise<void> {
    const email = this.personalInfo().email;
    if (!email) {
      return;
    }
    try {
      await this.doc.defaultView?.navigator.clipboard.writeText(email);
      this.emailCopied.set(true);
      if (this.emailCopyTimer !== null) {
        clearTimeout(this.emailCopyTimer);
      }
      this.emailCopyTimer = setTimeout(() => {
        this.emailCopied.set(false);
        this.emailCopyTimer = null;
      }, 2400);
    } catch {
      this.emailCopied.set(false);
    }
  }

  async copyPhone(): Promise<void> {
    const phone = this.personalInfo().phone;
    if (!phone) {
      return;
    }
    try {
      await this.doc.defaultView?.navigator.clipboard.writeText(phone);
      this.phoneCopied.set(true);
      if (this.phoneCopyTimer !== null) {
        clearTimeout(this.phoneCopyTimer);
      }
      this.phoneCopyTimer = setTimeout(() => {
        this.phoneCopied.set(false);
        this.phoneCopyTimer = null;
      }, 2400);
    } catch {
      this.phoneCopied.set(false);
    }
  }
}
