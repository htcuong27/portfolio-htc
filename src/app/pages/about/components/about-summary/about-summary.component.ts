import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ExperienceItem,
  Language,
  PersonalInfo,
} from '../../../../shared/models/portfolio.model';

@Component({
  selector: 'app-about-summary',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about-summary.component.html',
  styleUrl: './about-summary.component.scss',
})
export class AboutSummaryComponent {
  readonly personalInfo = input.required<PersonalInfo>();
  readonly summary = input.required<string>();
  readonly experiences = input.required<ExperienceItem[]>();
  readonly coreSkills = input.required<string[]>();
  readonly languages = input.required<Language[]>();

  readonly totalProjects = computed(() =>
    this.experiences().reduce((sum, exp) => sum + exp.projects.length, 0),
  );

  readonly uniqueTechCount = computed(() => {
    const seen = new Set<string>();
    for (const exp of this.experiences()) {
      for (const proj of exp.projects) {
        for (const tech of proj.techs) {
          const key = tech.trim().toLowerCase();
          if (key === 'asp.net') {
            seen.add('.net');
          } else if (key === 'sql') {
            seen.add('sql server');
          } else if (key) {
            seen.add(key);
          }
        }
      }
    }
    return seen.size;
  });

  readonly currentRole = computed(() => this.experiences()[0] ?? null);

  readonly careerSpan = computed(() => {
    const list = this.experiences();
    if (!list.length) return '';
    const earliest = list[list.length - 1].period.split('-')[0]?.trim() ?? '';
    const latest = list[0].period.split('-')[1]?.trim() ?? 'Now';
    return earliest ? `${earliest} — ${latest}` : '';
  });

  readonly organizationsList = computed(() =>
    this.experiences()
      .map((exp) => exp.company)
      .join(' · '),
  );

  readonly primaryStackSummary = computed(() => {
    const priority = ['Angular', 'ReactJS', 'TypeScript', 'ASP.NET'];
    const matched = this.coreSkills().filter((skill) => priority.includes(skill));
    return (matched.length ? matched : this.coreSkills().slice(0, 4)).join(' · ');
  });

  readonly sortedLanguages = computed(() =>
    [...this.languages()].sort((a, b) => {
      const aNative = a.level.toLowerCase() === 'native' ? 0 : 1;
      const bNative = b.level.toLowerCase() === 'native' ? 0 : 1;
      return aNative - bNative;
    }),
  );

  readonly languagesSummary = computed(() =>
    this.sortedLanguages()
      .map((lang) => `${lang.name} (${lang.level})`)
      .join(' · '),
  );
}
