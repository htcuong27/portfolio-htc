import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PersonalInfo } from '../../../../models/portfolio.model';

@Component({
  selector: 'app-sidebar-header',
  templateUrl: './sidebar-header.component.html',
  styleUrl: './sidebar-header.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarHeaderComponent {
  readonly personalInfo = input.required<PersonalInfo>();
  readonly currentCompany = input('');
  readonly currentPeriod = input('');
  readonly isDesktop = input(false);
  readonly isOpen = input(false);
  readonly toggleContacts = output<void>();
}
