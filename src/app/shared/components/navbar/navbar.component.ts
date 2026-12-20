import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  output,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ThemeService } from '../../services/theme.service';

export interface NavChapter {
  readonly label: string;
  readonly mobileLabel: string;
  readonly route: string;
  readonly showProjectCount?: boolean;
}

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavbarComponent {
  private readonly dataService = inject(DataService);
  protected readonly themeService = inject(ThemeService);
  private readonly destroyRef = inject(DestroyRef);

  readonly openPalette = output<void>();

  private readonly timeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  protected readonly hcmcTime = signal(this.formatHcmcTime());

  protected readonly ownerName = computed(
    () => this.dataService.getPersonalInfo().name || 'Cuong Tan Huynh',
  );

  protected readonly projectCount = computed(() =>
    this.dataService
      .getExperience()
      .reduce((total, experience) => total + experience.projects.length, 0),
  );

  readonly chapters: readonly NavChapter[] = [
    { label: 'Overview', mobileLabel: 'Overview', route: '/about' },
    {
      label: 'Archive & Resume',
      mobileLabel: 'Archive',
      route: '/resume',
      showProjectCount: true,
    },
    { label: 'Contact', mobileLabel: 'Contact', route: '/contact' },
  ];

  constructor() {
    const intervalId = setInterval(() => {
      this.hcmcTime.set(this.formatHcmcTime());
    }, 30_000);

    this.destroyRef.onDestroy(() => {
      clearInterval(intervalId);
    });
  }

  protected onToggleTheme(event: MouseEvent): void {
    this.themeService.toggleTheme(event);
  }

  private formatHcmcTime(): string {
    try {
      return this.timeFormatter.format(new Date());
    } catch {
      return '00:00';
    }
  }
}
