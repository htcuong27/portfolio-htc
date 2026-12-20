import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { ExperienceItem } from '../../../../shared/models/portfolio.model';
import { ExperienceItemComponent } from '../experience-item/experience-item.component';
import { TimelineHeaderComponent } from '../timeline-header/timeline-header.component';

export interface FilteredExperienceGroup {
  readonly item: ExperienceItem;
  readonly totalOrgProjects: number;
}

@Component({
  selector: 'app-experience-section',
  standalone: true,
  imports: [TimelineHeaderComponent, ExperienceItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './experience-section.component.html',
  styleUrl: './experience-section.component.scss',
})
export class ExperienceSectionComponent {
  readonly groups = input.required<FilteredExperienceGroup[]>();
  readonly totalProjects = input<number>(0);
  readonly visibleProjects = input<number>(0);
  readonly activeTech = input<string>('');
  readonly highlightedProject = input<string>('');
  readonly expandedMap = input<Record<string, boolean>>({});
  readonly allExpanded = input<boolean>(true);
  readonly hasActiveFilters = input<boolean>(false);

  readonly techToggle = output<string>();
  readonly projectExpandToggle = output<string>();
  readonly toggleAllSpecs = output<void>();
  readonly resetFilters = output<void>();

  readonly metaSummary = computed(() => {
    const visible = this.visibleProjects();
    const total = this.totalProjects();
    const orgCount = this.groups().length;
    if (visible === total) {
      return `${total} shipped systems · ${orgCount} organizations`;
    }
    return `Showing ${visible} of ${total} systems · ${orgCount} ${orgCount === 1 ? 'organization' : 'organizations'}`;
  });
}
