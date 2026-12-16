import { DatePipe } from '@angular/common';
import { inject, Pipe, type PipeTransform } from '@angular/core';

@Pipe({ name: 'releaseDate' })
export class ReleaseDatePipe implements PipeTransform {
  private readonly datePipe = inject(DatePipe);

  transform(date: string | null | undefined, mode: 'long' | 'short' | 'full' = 'long'): string {
    if (!date) return '';

    const [year, month, day] = date.split('-');

    if (mode === 'short') {
      if (!day || day === '00') {
        return `${year}-${month}`;
      }
      return `${year}-${month}-${day}`;
    }

    if (mode === 'full') {
      const monthOnly = !day || day === '00';
      return this.datePipe.transform(monthOnly ? `${year}-${month}-01` : date, monthOnly ? 'LLLL y' : 'd MMMM y') ?? '';
    }

    if (day === '00') {
      return 'Brak konkretnej daty';
    }

    return this.datePipe.transform(date, 'd MMMM') ?? '';
  }
}
