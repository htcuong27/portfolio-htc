import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Service } from '../../../../shared/models/portfolio.model';

export interface DisciplineRow {
  service: Service;
  diagramKind: 'architecture' | 'performance' | 'responsive';
  connectedSkills: string[];
}

@Component({
  selector: 'app-services-section',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './services-section.component.html',
  styleUrl: './services-section.component.scss',
})
export class ServicesSectionComponent {
  readonly services = input.required<Service[]>();
  readonly coreSkills = input.required<string[]>();

  readonly activeIndex = signal<number>(0);

  readonly rows = computed<DisciplineRow[]>(() => {
    const skills = this.coreSkills();
    return this.services().map((service, index) => {
      const icon = service.icon.toLowerCase();
      let diagramKind: DisciplineRow['diagramKind'] = 'architecture';
      let targets: string[] = ['Angular', 'TypeScript', 'RxJS', 'ASP.NET', 'Git'];

      if (icon.includes('rocket') || index === 1) {
        diagramKind = 'performance';
        targets = ['RxJS', 'JavaScript', 'SQL Server', 'SQL', 'Docker', 'CI/CD'];
      } else if (icon.includes('palette') || index === 2) {
        diagramKind = 'responsive';
        targets = ['Angular', 'ReactJS', 'Model-Viewer', 'Claude'];
      }

      const matched = skills.filter((s) =>
        targets.some((t) => t.toLowerCase() === s.toLowerCase()),
      );

      return {
        service,
        diagramKind,
        connectedSkills: matched.length > 0 ? matched : skills.slice(0, 4),
      };
    });
  });

  setActive(index: number): void {
    this.activeIndex.set(index);
  }

  toggleRow(index: number): void {
    this.activeIndex.update((cur) => (cur === index ? -1 : index));
  }
}
