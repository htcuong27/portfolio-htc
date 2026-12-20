import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SocialLink } from '../../../../models/portfolio.model';

@Component({
  selector: 'app-social-links',
  templateUrl: './social-links.component.html',
  styleUrl: './social-links.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SocialLinksComponent {
  readonly links = input.required<SocialLink[]>();

  protected formatHandle(url: string): string {
    return url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  }
}
