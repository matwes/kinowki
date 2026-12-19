import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { DistributorLinkDto } from '@kinowki/shared';
import { DistributorLogoComponent } from './distributor-logo.component';

@Component({
  selector: 'app-distributor-links',
  imports: [DistributorLogoComponent, RouterLink],
  host: { '[class.compact]': 'compact()' },
  styleUrl: './distributor-links.component.sass',
  template: `
    @for (item of items(); track item._id) {
      <a
        routerLink="/dystrybutorzy"
        [queryParams]="{ dystrybutor: item._id, aktywnosc: 'all', nazwa: item.name }"
        [replaceUrl]="replaceUrl()">
        <app-distributor-logo [compact]="true" [name]="item.name" [logo]="item.logo" />
        <span>{{ item.name }}</span>
      </a>
    }
  `,
})
export class DistributorLinksComponent {
  readonly distributors = input.required<readonly DistributorLinkDto[]>();
  readonly compact = input(false);
  readonly replaceUrl = input(false);

  readonly items = computed(() => {
    const items = this.distributors();
    return items.length < 2 ? items : [...new Map(items.map((item) => [item._id, item])).values()];
  });
}
