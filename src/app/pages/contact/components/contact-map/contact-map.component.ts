import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-contact-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contact-map.component.html',
  styleUrl: './contact-map.component.scss',
})
export class ContactMapComponent {
  readonly title = input<string>(
    'Interactive map of Ho Chi Minh City, Vietnam — Studio base coordinates 10.8231° N, 106.6297° E',
  );
  readonly locationLabel = input<string>('Ho Chi Minh City, VietNam');
  readonly mapsExternalUrl =
    'https://www.google.com/maps/place/Ho+Chi+Minh+City,+Vietnam/@10.8230989,106.6296638,11z';
}
