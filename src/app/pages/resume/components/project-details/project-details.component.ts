import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { Project } from '../../../../shared/models/portfolio.model';
import {
  canonicalTechLabel,
  slugifyProjectId,
  techMatches,
} from '../../resume-archive.utils';

@Component({
  selector: 'app-project-details',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-details.component.html',
  styleUrl: './project-details.component.scss',
})
export class ProjectDetailsComponent {
  readonly project = input.required<Project>();
  readonly company = input.required<string>();
  readonly activeTech = input<string>('');
  readonly highlighted = input<boolean>(false);
  readonly expanded = input<boolean>(true);

  readonly techToggle = output<string>();
  readonly expandToggle = output<void>();

  readonly cardId = computed(() =>
    slugifyProjectId(this.company(), this.project().title),
  );
  readonly panelId = computed(() => `${this.cardId()}-spec`);

  displayTech(raw: string): string {
    return canonicalTechLabel(raw);
  }

  isTechActive(raw: string): boolean {
    const current = this.activeTech();
    return Boolean(current) && techMatches(raw, current);
  }

  onTechClick(raw: string): void {
    this.techToggle.emit(canonicalTechLabel(raw));
  }
}
