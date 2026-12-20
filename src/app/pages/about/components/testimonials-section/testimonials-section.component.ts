import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, input, signal } from '@angular/core';
import { Testimonial } from '../../../../shared/models/portfolio.model';
import { TestimonialCardComponent } from '../testimonial-card/testimonial-card.component';

@Component({
  selector: 'app-testimonials-section',
  standalone: true,
  imports: [TestimonialCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './testimonials-section.component.html',
  styleUrl: './testimonials-section.component.scss',
})
export class TestimonialsSectionComponent {
  readonly testimonials = input.required<Testimonial[]>();
  readonly currentIndex = signal(0);

  next(): void {
    const total = this.testimonials().length;
    if (total <= 1) return;
    this.currentIndex.update((cur) => (cur + 1) % total);
  }

  prev(): void {
    const total = this.testimonials().length;
    if (total <= 1) return;
    this.currentIndex.update((cur) => (cur === 0 ? total - 1 : cur - 1));
  }
}
