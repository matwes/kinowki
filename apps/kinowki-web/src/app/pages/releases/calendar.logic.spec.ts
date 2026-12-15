import { years } from '../../shared/utils/calendar-years';
import { adjacentMonth, readMonth } from './calendar';

describe('Release calendar', () => {
  it('moves both year and month across New Year and stays in the visible range', () => {
    const december = { year: 2023, month: 12 };
    const january = { year: 2024, month: 1 };
    expect(adjacentMonth(december, 1)).toEqual(january);
    expect(adjacentMonth(january, -1)).toEqual(december);
    const first = { year: 1990, month: 1 };
    const last = { year: years[0], month: 12 };
    expect(adjacentMonth(first, -1)).toEqual(first);
    expect(adjacentMonth(last, 1)).toEqual(last);
  });

  it('keeps a valid part of a URL and defaults a malformed part to today', () => {
    const now = new Date(2025, 6, 12);
    expect(readMonth(new URLSearchParams('r=2001&m=6.5'), now)).toEqual({ year: 2001, month: 7 });
    expect(readMonth(new URLSearchParams('r=1900&m=12'), now)).toEqual({ year: 2025, month: 12 });
  });
});
