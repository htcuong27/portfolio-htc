import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpotlightSystem } from '../featured-systems/featured-systems.component';

@Component({
  selector: 'app-system-blueprint',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './system-blueprint.component.html',
  styleUrl: './system-blueprint.component.scss',
})
export class SystemBlueprintComponent {
  readonly system = input.required<SpotlightSystem>();
  readonly tabId = input.required<string>();
}
