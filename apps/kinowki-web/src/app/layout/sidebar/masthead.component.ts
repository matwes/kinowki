import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LogoComponent } from '../logo';

@Component({
  selector: 'app-masthead',
  imports: [LogoComponent, RouterLink],
  host: { '[class.compact]': 'compact()' },
  template: `
    <div class="bar">
      <a routerLink="/" aria-label="Kinówki – strona główna" (click)="homeClick.emit()">
        <app-logo />
      </a>
      <ng-content />
    </div>
  `,
  styleUrl: './masthead.component.sass',
})
export class MastheadComponent {
  readonly compact = input(false);
  readonly homeClick = output<void>();
}
