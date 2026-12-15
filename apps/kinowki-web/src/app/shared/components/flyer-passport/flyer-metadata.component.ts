import { Component, computed, input } from '@angular/core';

import { flyerKindMap, FlyerOrientation, type FlyerPassportDto } from '@kinowki/shared';
import { FlyerKindIconPipe } from '../../pipes/flyer-kind-icon';
import { FlyerSizeNamePipe } from '../../pipes/flyer-size-name';
import { FlyerTypeNamePipe } from '../../pipes/flyer-type-name';

const orientations = {
  [FlyerOrientation.PORTRAIT]: { name: 'pionowa', icon: 'pi-arrows-v' },
  [FlyerOrientation.LANDSCAPE]: { name: 'pozioma', icon: 'pi-arrows-h' },
  [FlyerOrientation.SQUARE]: { name: 'kwadratowa', icon: 'pi-stop' },
};

@Component({
  selector: 'app-flyer-metadata',
  templateUrl: './flyer-metadata.component.html',
  styleUrl: './flyer-metadata.component.sass',
  host: { '[class.summary]': 'summary()' },
  imports: [FlyerKindIconPipe, FlyerSizeNamePipe, FlyerTypeNamePipe],
})
export class FlyerMetadataComponent {
  readonly flyer = input.required<FlyerPassportDto>();
  readonly summary = input(false);

  readonly orientation = computed(() => {
    const { orientation } = this.flyer();
    if (orientation === null || orientation === undefined) return null;
    return this.summary() && orientation === FlyerOrientation.PORTRAIT ? null : orientations[orientation];
  });
  readonly circulation = computed(() => {
    const { kind, kindNote } = this.flyer();
    const label = flyerKindMap[kind] ?? 'nieznany';
    if (this.summary()) return kindNote || (kind === 1 ? null : label);
    return kindNote ? `${label} · ${kindNote}` : label;
  });
}
