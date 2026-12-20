import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { ExperienceItem, Skill } from '../../../../shared/models/portfolio.model';
import { countProjectsForSkill, techMatches } from '../../resume-archive.utils';
import { TimelineHeaderComponent } from '../timeline-header/timeline-header.component';

export interface CoreSkillMetric {
  readonly name: string;
  readonly projectCount: number;
}

@Component({
  selector: 'app-skills-section',
  standalone: true,
  imports: [TimelineHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skills-section.component.html',
  styleUrl: './skills-section.component.scss',
})
export class SkillsSectionComponent {
  readonly skills = input.required<Skill>();
  readonly experiences = input<ExperienceItem[]>([]);
  readonly activeTech = input<string>('');

  readonly skillSelect = output<string>();

  readonly coreSkillMetrics = computed<CoreSkillMetric[]>(() => {
    const core = this.skills().core ?? [];
    const exps = this.experiences();
    return core.map((name) => ({
      name,
      projectCount: countProjectsForSkill(exps, name),
    }));
  });

  readonly softSkills = computed(() => {
    const raw = this.skills().soft ?? [];
    const seen = new Set<string>();
    return raw.filter((item) => {
      const normalized = item.trim().toLowerCase();
      if (!normalized || seen.has(normalized)) {
        return false;
      }
      const subsumedByLonger = raw.some((other) => {
        const otherNorm = other.trim().toLowerCase();
        return otherNorm !== normalized && otherNorm.startsWith(`${normalized} &`);
      });
      if (subsumedByLonger) {
        return false;
      }
      seen.add(normalized);
      return true;
    });
  });

  readonly matrixMeta = computed(
    () =>
      `${this.coreSkillMetrics().length} core technologies · ${this.softSkills().length} working principles`,
  );

  isSkillActive(skillName: string): boolean {
    const current = this.activeTech();
    return Boolean(current) && techMatches(skillName, current);
  }

  onSelectSkill(skillName: string): void {
    this.skillSelect.emit(skillName);
  }
}
