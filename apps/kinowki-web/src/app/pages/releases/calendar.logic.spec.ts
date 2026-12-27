import { years } from '../../shared/utils/calendar-years';
import { adjacentMonth, groupReleases, readMonth } from './calendar';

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

describe('Premieres by calendar week', () => {
  const month = { year: 2026, month: 11 };
  const rows = [
    { date: '2026-11-00', flyers: [] },
    { date: '2026-11-01', flyers: [] },
    { date: '2026-11-02', flyers: [1] },
    { date: '2026-11-06', flyers: [] },
    { date: '2026-11-06', flyers: [2, 3] },
    { date: '2026-11-08', flyers: [4] },
    { date: '2026-11-30', flyers: [] },
  ];

  it('clips Monday–Sunday weeks at month boundaries, keeps title order and puts unknown dates last', () => {
    const { weeks, releases, flyers } = groupReleases(rows, month, false);
    expect(weeks.map((w) => w.range)).toEqual(['1', '2–8', '30', '']);
    expect(weeks[1].days[1]).toMatchObject({ number: 6, friday: true, releases: rows.slice(3, 5) });
    expect(weeks[3].days[0].releases).toEqual([rows[0]]);
    expect({ releases, flyers }).toEqual({ releases: 7, flyers: 4 });
  });

  it('drops empty days and weeks, counting releases and flyers independently', () => {
    const result = groupReleases(rows, month, true);
    expect(result.weeks).toMatchObject([
      { range: '2–8', releases: 3, flyers: 4, days: [{ number: 2 }, { number: 6 }, { number: 8 }] },
    ]);
    expect(result.releases).toBe(3);
    expect(result.flyers).toBe(4);
  });

  it('includes leap day in the last partial week', () => {
    const result = groupReleases([{ date: '2024-02-29', flyers: [1] }], { year: 2024, month: 2 }, false);
    expect(result.weeks[0].range).toBe('26–29');
  });
});
