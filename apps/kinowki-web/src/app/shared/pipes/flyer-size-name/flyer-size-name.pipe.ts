import { Pipe, type PipeTransform } from '@angular/core';
import { flyerSizeMap } from '@kinowki/shared';

@Pipe({ name: 'flyerSizeName' })
export class FlyerSizeNamePipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) {
      return 'nieznany';
    }
    return flyerSizeMap[value] ?? 'nieznany';
  }
}
