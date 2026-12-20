import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ExperienceItem } from '../../models/portfolio.model';
import { DataService } from '../../services/data.service';
import { ResumePdfGeneratorService } from '../../services/resume-pdf-generator.service';
import { copyTextToClipboard, downloadPersonalVCard } from '../command-palette/vcard.util';
import {
  ContactItemComponent,
  ContactItemType,
} from './components/contact-item/contact-item.component';
import { SidebarHeaderComponent } from './components/sidebar-header/sidebar-header.component';
import { SocialLinksComponent } from './components/social-links/social-links.component';

interface ContactEntry {
  label: string;
  value: string;
  href?: string;
  type: ContactItemType;
  mono?: boolean;
}

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  imports: [SidebarHeaderComponent, ContactItemComponent, SocialLinksComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarComponent implements OnInit {
  private readonly dataService = inject(DataService);
  private readonly pdfGenerator = inject(ResumePdfGeneratorService);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isGeneratingPdf = this.pdfGenerator.isGenerating;

  protected readonly personalInfo = computed(() => this.dataService.getPersonalInfo());
  protected readonly currentExperience = computed<ExperienceItem | null>(
    () => this.dataService.getExperience()[0] ?? null,
  );
  protected readonly languagesSummary = computed(() =>
    this.dataService
      .getLanguages()
      .map((lang) => `${lang.name} (${lang.level})`)
      .join(' · '),
  );

  protected readonly isDesktop = signal(false);
  protected readonly isOpen = signal(false);
  protected readonly emailCopied = signal(false);

  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly contacts = computed<ContactEntry[]>(() => {
    const info = this.personalInfo();
    const langs = this.languagesSummary();

    const rows: ContactEntry[] = [
      {
        label: 'Email',
        value: info.email,
        href: `mailto:${info.email}`,
        type: 'link',
        mono: true,
      },
      {
        label: 'Phone',
        value: info.phone,
        href: `tel:${info.phone}`,
        type: 'link',
        mono: true,
      },
      {
        label: 'Location',
        value: info.location,
        type: 'address',
      },
    ];

    if (info.birthday) {
      rows.push({
        label: 'Birthday',
        value: info.birthday,
        type: 'time',
      });
    }

    if (langs) {
      rows.push({
        label: 'Languages',
        value: langs,
        type: 'text',
      });
    }

    return rows;
  });

  ngOnInit(): void {
    const railBreakpoint = '(min-width: 1080px)';

    this.breakpointObserver
      .observe(railBreakpoint)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((state) => {
        this.isDesktop.set(state.matches);
        this.isOpen.set(state.matches);
      });

    this.destroyRef.onDestroy(() => {
      if (this.copyResetTimer) {
        clearTimeout(this.copyResetTimer);
      }
    });
  }

  protected toggleSidebar(): void {
    this.isOpen.update((prev) => !prev);
  }

  protected async onCopyEmail(): Promise<void> {
    const email = this.personalInfo().email;
    const copied = await copyTextToClipboard(email);
    if (!copied) {
      return;
    }

    this.emailCopied.set(true);
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
    }
    this.copyResetTimer = setTimeout(() => {
      this.emailCopied.set(false);
    }, 2200);
  }

  protected onDownloadVCard(): void {
    downloadPersonalVCard(this.personalInfo(), this.currentExperience()?.company);
  }

  protected async onDownloadResumePdf(): Promise<void> {
    await this.pdfGenerator.downloadCurrentResume();
  }
}
