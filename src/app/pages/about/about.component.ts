import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataService } from '../../shared/services/data.service';
import { AboutSummaryComponent } from './components/about-summary/about-summary.component';
import { FeaturedSystemsComponent } from './components/featured-systems/featured-systems.component';
import { ServicesSectionComponent } from './components/services-section/services-section.component';
import { TestimonialsSectionComponent } from './components/testimonials-section/testimonials-section.component';

export type SkillDomain = 'all' | 'interface' | 'backend' | 'tooling';

export interface EnrichedSkill {
  name: string;
  domain: Exclude<SkillDomain, 'all'>;
  projectCount: number;
  archiveQuery: string;
}

const INTERFACE_SKILLS = new Set([
  'angular',
  'reactjs',
  'typescript',
  'javascript',
  'rxjs',
  'model-viewer',
]);

const BACKEND_SKILLS = new Set(['asp.net', '.net', 'sql', 'sql server']);

@Component({
  selector: 'app-about',
  standalone: true,
  imports: [
    RouterLink,
    AboutSummaryComponent,
    FeaturedSystemsComponent,
    ServicesSectionComponent,
    TestimonialsSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
})
export class AboutComponent {
  private readonly dataService = inject(DataService);

  readonly personalInfo = computed(() => this.dataService.getPersonalInfo());
  readonly summary = computed(() => this.dataService.getSummary() ?? '');
  readonly experiences = computed(() => this.dataService.getExperience() ?? []);
  readonly services = computed(() => this.dataService.getServices() ?? []);
  readonly testimonials = computed(() => this.dataService.getTestimonials() ?? []);
  readonly coreSkills = computed(() => this.dataService.getSkills()?.core ?? []);
  readonly languages = computed(() => this.dataService.getLanguages() ?? []);

  readonly selectedDomain = signal<SkillDomain>('all');

  readonly enrichedSkills = computed<EnrichedSkill[]>(() => {
    const exps = this.experiences();

    return this.coreSkills().map((skill) => {
      const lower = skill.trim().toLowerCase();
      let domain: Exclude<SkillDomain, 'all'> = 'tooling';
      if (INTERFACE_SKILLS.has(lower)) {
        domain = 'interface';
      } else if (BACKEND_SKILLS.has(lower)) {
        domain = 'backend';
      }

      const aliases =
        lower === 'asp.net'
          ? ['asp.net', '.net']
          : lower === 'sql' || lower === 'sql server'
            ? ['sql', 'sql server']
            : [lower];

      let projectCount = 0;
      let matchedCanonical: string | null = null;

      for (const exp of exps) {
        for (const proj of exp.projects) {
          const hit = proj.techs.find((t) => aliases.includes(t.trim().toLowerCase()));
          if (hit) {
            projectCount += 1;
            if (!matchedCanonical) matchedCanonical = hit;
          }
        }
      }

      return {
        name: skill,
        domain,
        projectCount,
        archiveQuery: matchedCanonical ?? skill,
      };
    });
  });

  readonly domainFilters = computed(() => {
    const list = this.enrichedSkills();
    return [
      { id: 'all' as const, label: 'All', count: list.length },
      {
        id: 'interface' as const,
        label: 'Interface & State',
        count: list.filter((s) => s.domain === 'interface').length,
      },
      {
        id: 'backend' as const,
        label: 'Backend & Data',
        count: list.filter((s) => s.domain === 'backend').length,
      },
      {
        id: 'tooling' as const,
        label: 'Tooling & AI',
        count: list.filter((s) => s.domain === 'tooling').length,
      },
    ];
  });

  readonly sortedLanguages = computed(() =>
    [...this.languages()].sort((a, b) => {
      const aRank = a.level.toLowerCase() === 'native' ? 0 : 1;
      const bRank = b.level.toLowerCase() === 'native' ? 0 : 1;
      return aRank - bRank;
    }),
  );

  selectDomain(domain: SkillDomain): void {
    this.selectedDomain.update((cur) => (cur === domain && domain !== 'all' ? 'all' : domain));
  }

  isSkillHighlighted(skill: EnrichedSkill): boolean {
    const active = this.selectedDomain();
    return active === 'all' || skill.domain === active;
  }

  languageSegments(level: string): number {
    const lower = level.trim().toLowerCase();
    if (lower.includes('native') || lower.includes('bilingual')) return 4;
    if (lower.includes('fluent') || lower.includes('advanced') || lower.includes('upper')) return 3;
    if (lower.includes('intermediate')) return 2;
    return 1;
  }
}
