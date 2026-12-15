import type { ReleaseQueryDto } from '@kinowki/shared';
import type { QueryParams } from '../../shared/list/list-query';

type CalendarMonth = Required<Pick<ReleaseQueryDto, 'year' | 'month'>>;

const firstYear = 1990;
const lastYear = new Date().getFullYear() + 1;
export const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i);

export function readMonth(params: QueryParams, today = new Date()): CalendarMonth {
  const year = Number(params.get('r'));
  const month = Number(params.get('m'));
  return {
    year: years.includes(year) ? year : today.getFullYear(),
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : today.getMonth() + 1,
  };
}

export function adjacentMonth(current: CalendarMonth, direction: 1 | -1): CalendarMonth {
  const next = new Date(current.year, current.month - 1 + direction, 1);
  const year = next.getFullYear();
  return years.includes(year) ? { year, month: next.getMonth() + 1 } : current;
}
