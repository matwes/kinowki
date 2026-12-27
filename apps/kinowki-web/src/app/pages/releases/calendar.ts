import type { ReleaseQueryDto } from '@kinowki/shared';
import type { QueryParams } from '../../shared/list/list-query';
import { years } from '../../shared/utils/calendar-years';

type CalendarMonth = Required<Pick<ReleaseQueryDto, 'year' | 'month'>>;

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

interface ReleaseDay<T> {
  date: string;
  number: number;
  friday: boolean;
  releases: T[];
}

interface ReleaseWeek<T> {
  range: string;
  days: ReleaseDay<T>[];
  releases: number;
  flyers: number;
}

// The API orders each day by Polish title. Keep this order even when filtering.
export function groupReleases<T extends { date: string; flyers: readonly unknown[] }>(
  rows: readonly T[],
  { year, month }: CalendarMonth,
  onlyWithFlyers: boolean
) {
  const end = new Date(year, month, 0).getDate();
  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const weeks = new Map<number, ReleaseWeek<T>>();
  let releases = 0;
  let flyers = 0;
  for (const row of rows) {
    if (onlyWithFlyers && !row.flyers.length) continue;
    const number = Number(row.date.slice(8));
    const weekday = (offset + number - 1) % 7;
    // A month-only date (YYYY-MM-00) belongs after all dated weeks.
    const start = number ? number - weekday : end + 1;
    let week = weeks.get(start);
    if (!week) {
      const first = Math.max(start, 1);
      const last = Math.min(start + 6, end);
      week = {
        range: !number ? '' : first === last ? String(first) : `${first}–${last}`,
        days: [],
        releases: 0,
        flyers: 0,
      };
      weeks.set(start, week);
    }
    let day = week.days.at(-1);
    if (!day || day.number !== number) {
      day = { date: row.date, number, friday: weekday === 4, releases: [] };
      week.days.push(day);
    }
    day.releases.push(row);
    week.releases++;
    week.flyers += row.flyers.length;
    releases++;
    flyers += row.flyers.length;
  }
  return { weeks: [...weeks].sort(([a], [b]) => a - b).map(([, week]) => week), releases, flyers };
}
