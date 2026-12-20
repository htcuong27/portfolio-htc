import { Directive } from '@angular/core';

@Directive({
  selector: '[appCanPreventDefault]',
  host: {
    '(click)': 'onClick($event)',
  },
})
export class CanPreventDefault {
  protected onClick(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
  }
}
