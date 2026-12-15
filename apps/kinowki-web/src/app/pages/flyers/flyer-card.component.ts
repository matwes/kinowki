import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from '@openng/optimus-ui/button';

import type { FlyerWithStatusesDto, SavedFlyerStatusDto } from '@kinowki/shared';
import { BigFlyerComponent } from '../../shared/components/big-flyer';
import { UserFlyerStatusClassDirective } from '../../shared/directives/user-flyer-status-color';
import { VisibleToDirective } from '../../shared/directives/visible-to.directive';
import { ReleaseDatePipe } from '../../shared/pipes/release-date';

@Component({
  selector: 'app-flyer-card',
  templateUrl: './flyer-card.component.html',
  styleUrl: './flyer-card.component.sass',
  host: { class: 'flyer-cell shadow-3' },
  imports: [
    BigFlyerComponent,
    ButtonModule,
    ReleaseDatePipe,
    RouterLink,
    UserFlyerStatusClassDirective,
    VisibleToDirective,
  ],
})
export class FlyerCardComponent {
  readonly item = input.required<FlyerWithStatusesDto>();
  readonly editDisabled = input.required<boolean>();
  readonly edit = output<void>();
  readonly remove = output<void>();
  readonly statusChanged = output<SavedFlyerStatusDto>();
  private readonly source = computed(() => this.item().releases);
  readonly releases = computed(() =>
    this.source().map((release) => ({
      ...release,
      distributorsLabel: [...new Set(release.distributors.map((d) => d.name))].join(' • '),
    }))
  );
}
