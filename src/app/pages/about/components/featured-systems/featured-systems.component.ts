import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ExperienceItem, Project } from '../../../../shared/models/portfolio.model';
import { SystemBlueprintComponent } from '../system-blueprint/system-blueprint.component';

export interface SpotlightSystem extends Project {
  company: string;
  position: string;
  period: string;
}

@Component({
  selector: 'app-featured-systems',
  standalone: true,
  imports: [RouterLink, SystemBlueprintComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './featured-systems.component.html',
  styleUrl: './featured-systems.component.scss',
})
export class FeaturedSystemsComponent {
  readonly experiences = input.required<ExperienceItem[]>();
  readonly selectedIndex = signal(0);

  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tabBtn');

  readonly allSystems = computed<SpotlightSystem[]>(() => {
    const flattened: SpotlightSystem[] = [];
    for (const exp of this.experiences()) {
      for (const proj of exp.projects) {
        flattened.push({
          ...proj,
          company: exp.company,
          position: exp.position,
          period: exp.period,
        });
      }
    }
    return flattened;
  });

  readonly totalSystems = computed(() => this.allSystems().length);

  readonly spotlightSystems = computed<SpotlightSystem[]>(() => {
    const all = this.allSystems();
    if (!all.length) return [];

    const flagged = all.filter((item) => item.featured === true);
    if (flagged.length > 0) return flagged.slice(0, 6);

    return [...all]
      .sort(
        (a, b) =>
          b.techs.length +
          b.responsibilities.length +
          b.achievements.length -
          (a.techs.length + a.responsibilities.length + a.achievements.length),
      )
      .slice(0, 6);
  });

  readonly activeSystem = computed<SpotlightSystem | null>(() => {
    const list = this.spotlightSystems();
    if (!list.length) return null;
    const idx = Math.min(this.selectedIndex(), list.length - 1);
    return list[idx] ?? list[0];
  });

  selectSystem(index: number): void {
    this.selectedIndex.set(index);
  }

  onTabKeydown(event: KeyboardEvent, currentIndex: number): void {
    const list = this.spotlightSystems();
    const count = list.length;
    if (count <= 1) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % count;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      this.selectedIndex.set(nextIndex);
      this.tabButtons()[nextIndex]?.nativeElement.focus();
    }
  }
}
