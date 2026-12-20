import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  EducationItem,
  Language,
} from '../../../../shared/models/portfolio.model';
import { TimelineHeaderComponent } from '../timeline-header/timeline-header.component';

@Component({
  selector: 'app-education-section',
  standalone: true,
  imports: [TimelineHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './education-section.component.html',
  styleUrl: './education-section.component.scss',
})
export class EducationSectionComponent {
  readonly items = input.required<EducationItem[]>();
  readonly languages = input<Language[]>([]);
}
