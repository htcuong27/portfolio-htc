import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Testimonial } from '../../../../shared/models/portfolio.model';

@Component({
  selector: 'app-testimonial-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './testimonial-card.component.html',
  styleUrl: './testimonial-card.component.scss',
})
export class TestimonialCardComponent {
  readonly testimonial = input.required<Testimonial>();
  readonly active = input(false);
}
