import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { ExperienceItem, Project } from '../../../../shared/models/portfolio.model';
import { slugifyProjectId } from '../../resume-archive.utils';
import { ProjectDetailsComponent } from '../project-details/project-details.component';

@Component({
  selector: 'app-experience-item',
  standalone: true,
  imports: [ProjectDetailsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './experience-item.component.html',
  styleUrl: './experience-item.component.scss',
})
export class ExperienceItemComponent {
  readonly item = input.required<ExperienceItem>();
  readonly totalOrgProjects = input<number>(0);
  readonly activeTech = input<string>('');
  readonly highlightedProject = input<string>('');
  readonly expandedMap = input<Record<string, boolean>>({});
  readonly defaultExpanded = input<boolean>(true);

  readonly techToggle = output<string>();
  readonly projectExpandToggle = output<string>();

  projectId(project: Project): string {
    return slugifyProjectId(this.item().company, project.title);
  }

  isHighlighted(project: Project): boolean {
    const target = this.highlightedProject().trim().toLowerCase();
    return Boolean(target) && project.title.trim().toLowerCase() === target;
  }

  isExpanded(project: Project): boolean {
    if (this.isHighlighted(project)) {
      return true;
    }
    const id = this.projectId(project);
    const map = this.expandedMap();
    if (Object.prototype.hasOwnProperty.call(map, id)) {
      return map[id];
    }
    return this.defaultExpanded();
  }

  onToggleExpand(project: Project): void {
    this.projectExpandToggle.emit(this.projectId(project));
  }
}
