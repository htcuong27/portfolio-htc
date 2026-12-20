import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ResumePdfGeneratorService } from '../../services/resume-pdf-generator.service';
import { ThemeService } from '../../services/theme.service';
import { copyTextToClipboard, downloadPersonalVCard } from './vcard.util';

export type CommandGroupKey = 'Navigation' | 'Projects' | 'Core Stack' | 'Quick Actions';

export interface CommandEntry {
  id: string;
  group: CommandGroupKey;
  title: string;
  subtitle: string;
  badge: string;
  keywords: string;
  icon: 'compass' | 'layers' | 'cpu' | 'spark';
  run: () => void | Promise<void>;
}

export interface CommandGroupView {
  label: CommandGroupKey;
  entries: { entry: CommandEntry; flatIndex: number }[];
}

const GROUP_ORDER: readonly CommandGroupKey[] = [
  'Navigation',
  'Projects',
  'Core Stack',
  'Quick Actions',
];

@Component({
  selector: 'app-command-palette',
  templateUrl: './command-palette.component.html',
  styleUrl: './command-palette.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandPaletteComponent {
  private readonly router = inject(Router);
  private readonly dataService = inject(DataService);
  private readonly pdfGenerator = inject(ResumePdfGeneratorService);
  private readonly themeService = inject(ThemeService);

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly isOpen = signal(false);
  protected readonly query = signal('');
  protected readonly activeIndex = signal(0);
  protected readonly statusMessage = signal('');

  private pressedOutside = false;

  protected readonly allEntries = computed<CommandEntry[]>(() => {
    const info = this.dataService.getPersonalInfo();
    const experiences = this.dataService.getExperience();
    const coreSkills = this.dataService.getSkills().core;
    const isDark = this.themeService.isDark();
    const currentCompany = experiences[0]?.company ?? '';
    const projectTotal = experiences.reduce((acc, exp) => acc + exp.projects.length, 0);
    const linkedInUrl = info.socialLinks.find((item) =>
      item.platform.toLowerCase().includes('linkedin'),
    )?.url;

    const navEntries: CommandEntry[] = [
      {
        id: 'nav-about',
        group: 'Navigation',
        title: 'Overview',
        subtitle: 'Editorial monograph, featured systems & architectural disciplines',
        badge: '/about',
        keywords: 'home about overview bio summary services studio',
        icon: 'compass',
        run: () => {
          void this.router.navigate(['/about']);
          this.close();
        },
      },
      {
        id: 'nav-resume',
        group: 'Navigation',
        title: 'Archive & Resume',
        subtitle: `Chronology, ${projectTotal} shipped systems, stack matrix & education`,
        badge: '/resume',
        keywords: 'resume cv archive projects experience education skills career',
        icon: 'compass',
        run: () => {
          void this.router.navigate(['/resume']);
          this.close();
        },
      },
      {
        id: 'nav-contact',
        group: 'Navigation',
        title: 'Contact',
        subtitle: 'Direct contact channels, Ho Chi Minh City map & message composer',
        badge: '/contact',
        keywords: 'contact dispatch email phone message hire location hcmc',
        icon: 'compass',
        run: () => {
          void this.router.navigate(['/contact']);
          this.close();
        },
      },
    ];

    const projectEntries: CommandEntry[] = experiences.flatMap((exp) =>
      exp.projects.map((project) => ({
        id: `proj-${exp.company}-${project.title}`,
        group: 'Projects' as const,
        title: project.title,
        subtitle: project.domain
          ? `${exp.company} · ${project.domain} · ${project.techs.slice(0, 3).join(', ')}`
          : `${exp.company} · ${project.techs.slice(0, 4).join(', ')}`,
        badge: exp.period,
        keywords: [
          project.title,
          project.domain ?? '',
          project.summary ?? '',
          exp.company,
          exp.position,
          ...project.techs,
          ...project.responsibilities,
        ].join(' '),
        icon: 'layers' as const,
        run: () => {
          void this.router.navigate(['/resume'], {
            queryParams: { project: project.title },
          });
          this.close();
        },
      })),
    );

    const skillEntries: CommandEntry[] = coreSkills
      .filter((skill) => {
        const lower = skill.trim().toLowerCase();
        const aliases =
          lower === 'asp.net'
            ? ['asp.net', '.net']
            : lower === 'sql' || lower === 'sql server'
              ? ['sql', 'sql server']
              : [lower];
        return experiences.some((exp) =>
          exp.projects.some((proj) =>
            proj.techs.some((t) => aliases.includes(t.trim().toLowerCase())),
          ),
        );
      })
      .map((skill) => ({
        id: `skill-${skill}`,
        group: 'Core Stack' as const,
        title: skill,
        subtitle: `Filter engineering archive by ${skill}`,
        badge: 'Tech Filter',
        keywords: `${skill} stack technology filter resume`,
        icon: 'cpu' as const,
        run: () => {
          void this.router.navigate(['/resume'], {
            queryParams: { tech: skill },
          });
          this.close();
        },
      }));

    const actionEntries: CommandEntry[] = [
      {
        id: 'act-theme',
        group: 'Quick Actions',
        title: 'Toggle Light / Dark Theme',
        subtitle: isDark
          ? 'Switch to Swiss Archival Vellum (Light)'
          : 'Switch to Obsidian Foundry (Dark)',
        badge: isDark ? 'Light' : 'Dark',
        keywords: 'theme dark light mode appearance toggle color',
        icon: 'spark',
        run: () => {
          this.themeService.toggleTheme();
          this.close();
        },
      },
      {
        id: 'act-copy-email',
        group: 'Quick Actions',
        title: 'Copy Email Address',
        subtitle: info.email || 'Copy direct studio email to clipboard',
        badge: 'Clipboard',
        keywords: `copy email clipboard ${info.email}`,
        icon: 'spark',
        run: async () => {
          const ok = await copyTextToClipboard(info.email);
          this.statusMessage.set(ok ? `Copied ${info.email}` : 'Clipboard unavailable');
          setTimeout(() => this.close(), 420);
        },
      },
      {
        id: 'act-resume-pdf',
        group: 'Quick Actions',
        title: 'Download Resume (PDF)',
        subtitle: `${info.name} · ${info.title}`,
        badge: '.pdf',
        keywords: 'resume cv pdf download export document',
        icon: 'spark',
        run: async () => {
          this.statusMessage.set('Generating PDF...');
          await this.pdfGenerator.downloadCurrentResume();
          this.close();
        },
      },
      {
        id: 'act-vcard',
        group: 'Quick Actions',
        title: 'Download Contact vCard (.vcf)',
        subtitle: `${info.name} · ${info.title}`,
        badge: '.vcf',
        keywords: 'vcard vcf download contact card phone address',
        icon: 'spark',
        run: () => {
          downloadPersonalVCard(info, currentCompany);
          this.close();
        },
      },
    ];

    if (linkedInUrl) {
      actionEntries.push({
        id: 'act-linkedin',
        group: 'Quick Actions',
        title: 'Open LinkedIn Profile',
        subtitle: linkedInUrl.replace(/^https?:\/\/(www\.)?/, ''),
        badge: 'External',
        keywords: 'linkedin social profile network external',
        icon: 'spark',
        run: () => {
          window.open(linkedInUrl, '_blank', 'noopener,noreferrer');
          this.close();
        },
      });
    }

    return [...navEntries, ...projectEntries, ...skillEntries, ...actionEntries];
  });

  protected readonly filteredEntries = computed<CommandEntry[]>(() => {
    const term = this.query().trim().toLowerCase();
    const list = this.allEntries();
    if (!term) {
      return list;
    }

    const tokens = term.split(/\s+/);
    return list.filter((entry) => {
      const haystack = `${entry.title} ${entry.subtitle} ${entry.keywords} ${entry.group}`.toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });
  });

  protected readonly groupedEntries = computed<CommandGroupView[]>(() => {
    const flat = this.filteredEntries();
    const indexMap = new Map<string, number>();
    flat.forEach((entry, idx) => indexMap.set(entry.id, idx));

    return GROUP_ORDER.map((group) => ({
      label: group,
      entries: flat
        .filter((entry) => entry.group === group)
        .map((entry) => ({
          entry,
          flatIndex: indexMap.get(entry.id) ?? 0,
        })),
    })).filter((group) => group.entries.length > 0);
  });

  protected readonly activeEntryId = computed<string | null>(() => {
    const list = this.filteredEntries();
    const idx = this.activeIndex();
    return list[idx]?.id ?? null;
  });

  @HostListener('document:keydown', ['$event'])
  protected handleGlobalShortcut(event: KeyboardEvent): void {
    const isModK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (!isModK) {
      return;
    }

    const target = event.target as HTMLElement | null;
    const isEditable =
      !!target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    // Explicitly allow Meta+K / Ctrl+K even inside editable inputs while ignoring plain keys
    if (isEditable && !(event.metaKey || event.ctrlKey)) {
      return;
    }

    event.preventDefault();
    if (this.isOpen()) {
      this.close();
    } else {
      this.open();
    }
  }

  open(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog) {
      return;
    }

    this.query.set('');
    this.activeIndex.set(0);
    this.statusMessage.set('');

    if (!dialog.open) {
      dialog.showModal();
    }
    this.isOpen.set(true);

    queueMicrotask(() => {
      this.inputRef()?.nativeElement.focus();
    });
  }

  close(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.isOpen.set(false);
    this.statusMessage.set('');
  }

  protected handleNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    this.isOpen.set(false);
    this.statusMessage.set('');
  }

  protected handlePointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    this.pressedOutside = this.isPointerOutside(event, dialog);
  }

  protected handlePointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    if (this.pressedOutside && this.isPointerOutside(event, dialog)) {
      this.close();
    }
    this.pressedOutside = false;
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.activeIndex.set(0);
  }

  protected clearQuery(): void {
    this.query.set('');
    this.activeIndex.set(0);
    this.inputRef()?.nativeElement.focus();
  }

  protected setActiveIndex(index: number): void {
    this.activeIndex.set(index);
  }

  protected onInputKeydown(event: KeyboardEvent): void {
    const list = this.filteredEntries();
    if (list.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (this.activeIndex() + 1) % list.length;
      this.activeIndex.set(next);
      this.scrollActiveIntoView(list[next]?.id);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (this.activeIndex() - 1 + list.length) % list.length;
      this.activeIndex.set(prev);
      this.scrollActiveIntoView(list[prev]?.id);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const current = list[this.activeIndex()];
      if (current) {
        void current.run();
      }
    }
  }

  protected executeEntry(entry: CommandEntry): void {
    void entry.run();
  }

  private scrollActiveIntoView(entryId: string | undefined): void {
    if (!entryId) {
      return;
    }
    queueMicrotask(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const el = dialog?.querySelector<HTMLElement>(`[data-cmd-id="${CSS.escape(entryId)}"]`);
      el?.scrollIntoView({ block: 'nearest' });
    });
  }

  private isPointerOutside(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }
}
