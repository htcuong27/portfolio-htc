import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { DataService } from '../../shared/services/data.service';
import { ResumePdfGeneratorService } from '../../shared/services/resume-pdf-generator.service';
import { EducationSectionComponent } from './components/education-section/education-section.component';
import {
  ExperienceSectionComponent,
  FilteredExperienceGroup,
} from './components/experience-section/experience-section.component';
import { SkillsSectionComponent } from './components/skills-section/skills-section.component';
import {
  canonicalTechLabel,
  deriveTopTechPills,
  projectMatchesQuery,
  projectUsesTech,
  slugifyProjectId,
  techMatches,
} from './resume-archive.utils';

@Component({
  selector: 'app-resume',
  standalone: true,
  imports: [
    ExperienceSectionComponent,
    SkillsSectionComponent,
    EducationSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resume.component.html',
  styleUrl: './resume.component.scss',
})
export class ResumeComponent {
  private readonly dataService = inject(DataService);
  private readonly pdfGenerator = inject(ResumePdfGeneratorService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private scrollTimer: ReturnType<typeof setTimeout> | null = null;

  readonly isGeneratingPdf = this.pdfGenerator.isGenerating;

  readonly education = computed(() => this.dataService.getEducation() ?? []);
  readonly experience = computed(() => this.dataService.getExperience() ?? []);
  readonly skills = computed(
    () => this.dataService.getSkills() ?? { core: [], soft: [] },
  );
  readonly languages = computed(() => this.dataService.getLanguages() ?? []);

  readonly searchQuery = signal('');
  readonly selectedCompany = signal('all');
  readonly selectedTech = signal('');
  readonly highlightedProject = signal('');
  readonly allSpecsExpanded = signal(true);
  readonly expandedMap = signal<Record<string, boolean>>({});

  readonly companies = computed(() =>
    this.experience().map((exp) => exp.company),
  );

  readonly totalProjects = computed(() =>
    this.experience().reduce((sum, exp) => sum + exp.projects.length, 0),
  );

  readonly techPills = computed(() =>
    deriveTopTechPills(this.experience(), this.selectedTech(), 11),
  );

  readonly filteredGroups = computed<FilteredExperienceGroup[]>(() => {
    const query = this.searchQuery();
    const companyFilter = this.selectedCompany();
    const techFilter = this.selectedTech();

    const groups: FilteredExperienceGroup[] = [];
    for (const exp of this.experience()) {
      if (
        companyFilter !== 'all' &&
        exp.company.toLowerCase() !== companyFilter.toLowerCase()
      ) {
        continue;
      }

      const matchingProjects = exp.projects.filter((project) => {
        if (techFilter && !projectUsesTech(project, techFilter)) {
          return false;
        }
        return projectMatchesQuery(project, exp.company, exp.position, query);
      });

      if (matchingProjects.length > 0) {
        groups.push({
          item: {
            ...exp,
            projects: matchingProjects,
          },
          totalOrgProjects: exp.projects.length,
        });
      }
    }

    return groups;
  });

  readonly visibleProjects = computed(() =>
    this.filteredGroups().reduce(
      (sum, g) => sum + g.item.projects.length,
      0,
    ),
  );

  readonly hasActiveFilters = computed(
    () =>
      Boolean(this.searchQuery().trim()) ||
      this.selectedCompany() !== 'all' ||
      Boolean(this.selectedTech().trim()) ||
      Boolean(this.highlightedProject().trim()),
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.scrollTimer !== null) {
        clearTimeout(this.scrollTimer);
      }
    });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const techParam = (params.get('tech') ?? '').trim();
        const projectParam = (params.get('project') ?? '').trim();

        this.selectedTech.set(techParam ? canonicalTechLabel(techParam) : '');
        this.highlightedProject.set(projectParam);

        if (projectParam) {
          this.selectedCompany.set('all');
          this.searchQuery.set('');
          this.ensureProjectExpandedAndScroll(projectParam);
        }
      });
  }

  isTechPillActive(label: string): boolean {
    const active = this.selectedTech();
    return Boolean(active) && techMatches(label, active);
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
  }

  clearSearch(): void {
    this.searchQuery.set('');
  }

  onCompanyChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedCompany.set(value);
  }

  selectAllTechs(): void {
    this.selectedTech.set('');
    this.syncQueryParams({ tech: null });
  }

  toggleTech(tech: string): void {
    const current = this.selectedTech();
    const next = current && techMatches(tech, current) ? '' : canonicalTechLabel(tech);
    this.selectedTech.set(next);
    this.syncQueryParams({ tech: next || null });
  }

  onCoreSkillSelect(skill: string): void {
    const current = this.selectedTech();
    const next = current && techMatches(skill, current) ? '' : skill;
    this.selectedTech.set(next);
    this.syncQueryParams({ tech: next || null });
    this.scrollToElement('career-chronology');
  }

  clearProjectSpotlight(): void {
    this.highlightedProject.set('');
    this.syncQueryParams({ project: null });
  }

  resetAllFilters(): void {
    this.searchQuery.set('');
    this.selectedCompany.set('all');
    this.selectedTech.set('');
    this.highlightedProject.set('');
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
      replaceUrl: true,
    });
  }

  toggleProjectExpand(projectDomId: string): void {
    const currentMap = this.expandedMap();
    const currentVal = Object.prototype.hasOwnProperty.call(
      currentMap,
      projectDomId,
    )
      ? currentMap[projectDomId]
      : this.allSpecsExpanded();

    this.expandedMap.set({
      ...currentMap,
      [projectDomId]: !currentVal,
    });
  }

  toggleAllSpecs(): void {
    const next = !this.allSpecsExpanded();
    this.allSpecsExpanded.set(next);
    this.expandedMap.set({});
  }

  async onDownloadResumePdf(): Promise<void> {
    await this.pdfGenerator.downloadCurrentResume();
  }

  private syncQueryParams(patch: Record<string, string | null>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: patch,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private ensureProjectExpandedAndScroll(projectTitle: string): void {
    const normalized = projectTitle.toLowerCase();
    for (const exp of this.experience()) {
      const found = exp.projects.find(
        (p) => p.title.trim().toLowerCase() === normalized,
      );
      if (found) {
        const domId = slugifyProjectId(exp.company, found.title);
        this.expandedMap.update((prev) => ({ ...prev, [domId]: true }));
        this.scrollToElement(domId, 'center');
        return;
      }
    }
  }

  private scrollToElement(
    elementId: string,
    block: ScrollLogicalPosition = 'start',
  ): void {
    if (this.scrollTimer !== null) {
      clearTimeout(this.scrollTimer);
    }
    this.scrollTimer = setTimeout(() => {
      const el = this.doc.getElementById(elementId);
      el?.scrollIntoView({ behavior: 'smooth', block });
      this.scrollTimer = null;
    }, 90);
  }
}
