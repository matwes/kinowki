import { DatePipe } from '@angular/common';
import { inject, Pipe, type PipeTransform } from '@angular/core';

@Pipe({ name: 'releaseDate' })
export class ReleaseDatePipe implements PipeTransform {
  private readonly datePipe = inject(DatePipe);

  transform(date: string | null | undefined, mode: 'short' | 'full'): string {
    if (!date) return '';

    const [year, month, day] = date.split('-');
    const monthOnly = !day || day === '00';
    if (mode === 'short') return monthOnly ? `${year}-${month}` : `${year}-${month}-${day}`;

    return this.datePipe.transform(monthOnly ? `${year}-${month}-01` : date, monthOnly ? 'LLLL y' : 'd MMMM y') ?? '';
  }
}
