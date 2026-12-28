import { film, releases } from './data';
import { expect, test } from './fixtures';

const calendar = '/premiery?r=2026&m=12';

test('calendar groups days, counts all flyers, opens collapsed weeks and filters locally', async ({ api, page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z'));
  const data = ['00', '04', '04', '06', '07', '11', '25'].map((day, i) => ({
    ...releases[0],
    _id: String(i).repeat(24),
    date: '2026-12-' + day,
    film: { ...film, title: ['Brak daty', 'Adam', 'Zenon', 'Niedziela', 'Pusty', 'Piątek', 'Święta'][i] },
    flyers: Array.from({ length: [1, 0, 4, 0, 0, 2, 0][i] }, (_, x) => ({
      ...releases[0].flyers[0],
      _id: String(x).repeat(24),
    })),
  }));
  api.respond('GET /release', { json: { data, totalRecords: data.length } });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(calendar + '&ulotki=0');
  const weeks = page.locator('.week-heading');
  await expect(weeks.locator('strong')).toHaveText([
    '1–6 grudnia',
    '7–13 grudnia',
    '21–27 grudnia',
    'Bez ustalonej daty',
  ]);
  const dates = page.locator('.day time');
  await expect(dates.first()).toHaveCSS('opacity', '1');
  await expect(dates.nth(1)).toHaveCSS('opacity', '0.5');
  await expect(dates.first()).toHaveCSS('color', await dates.nth(1).evaluate((el) => getComputedStyle(el).color));
  await expect(page.locator('.day').first().locator('.film-link')).toHaveText(['Adam', 'Zenon']);
  await expect(page.locator('.releases-header .stats')).toHaveText('7 premier · 7 ulotek');
  await weeks.first().click();
  await expect(page.getByText('Zenon')).toBeHidden();
  await page.getByRole('button', { name: '1–6', exact: true }).click();
  await expect(page.getByText('Zenon')).toBeVisible();
  await expect(weeks.first()).toBeFocused();
  await page.getByText('Tylko z ulotkami').click();
  await expect(page).toHaveURL(/ulotki=1/);
  await expect(page.locator('.film-link')).toHaveText(['Zenon', 'Piątek', 'Brak daty']);
  await expect(page.locator('.releases-header .stats')).toHaveText('3 premiery · 7 ulotek');
  await expect(weeks.first().locator('.stats')).toHaveText('1 premiera · 4 ulotki');
  await expect(page.locator('.releases-header nav button')).toHaveText(['1–6', '7–13', 'Bez daty']);
  await page.goBack();
  await expect(page.locator('.film-link')).toHaveCount(7);
  expect(api.calls('GET /release')).toHaveLength(1);
});

test('the flyer toggle persists across films and premieres while explicit URLs take precedence', async ({
  api,
  page,
}) => {
  await page.goto('/filmy');
  await page.getByText('Tylko z ulotkami').click();
  await expect(page).toHaveURL(/ulotki=1/);
  await page.goto(calendar);
  const toggle = page.locator('#withFlyers');
  await expect(toggle).toBeChecked();
  await page.goto(calendar + '&ulotki=0');
  await expect(toggle).not.toBeChecked();
  await page.getByRole('button', { name: 'Poprzedni miesiąc' }).click();
  await expect(page).toHaveURL(/m=11&ulotki=0/);
  await expect(toggle).not.toBeChecked();
  await page.goto('/filmy');
  await expect(toggle).toBeChecked();
  await expect(page.locator('.film-link')).toBeVisible();
  expect(api.calls('GET /film').at(-1)?.url()).toContain('withFlyers=1');
  await page.goto(calendar);
  await page.getByText('Tylko z ulotkami').click();
  await expect(page).toHaveURL(/ulotki=0/);
  await expect(toggle).not.toBeChecked();
  await page.goto('/filmy');
  await expect(toggle).not.toBeChecked();
  await expect(page.locator('.film-link')).toBeVisible();
  expect(api.calls('GET /film').at(-1)?.url()).not.toContain('withFlyers');
});

const threeWeeks = Array.from({ length: 24 }, (_, i) => ({
  ...releases[0],
  _id: i.toString().padStart(24, '0'),
  date: '2026-12-' + ['04', '11', '18'][Math.floor(i / 8)],
}));

test('a zoomed scan covers the whole calendar, including sticky headings and other flyers', async ({ api, page }) => {
  api.respond('GET /release', { json: { data: threeWeeks, totalRecords: threeWeeks.length } });
  await page.goto(calendar);
  const viewport = page.locator('.calendar');
  const scans = viewport.locator('.p-image-preview-mask');
  await expect(scans).toHaveCount(threeWeeks.length);
  const start = await viewport.evaluate((el) => {
    el.scrollTop = 320;
    return el.scrollTop;
  });
  const trigger = scans.nth(4);
  await trigger.click();
  const preview = page.locator('.p-image-mask');
  await expect(preview.locator('.p-image-original')).toBeInViewport();
  await expect(preview.getByRole('button').last()).toBeFocused();
  expect(await preview.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() });
  for (const target of [viewport.locator('.week-heading').first(), scans.nth(5)]) {
    const covered = await target.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return !!document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.p-image-mask');
    });
    expect(covered).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await viewport.evaluate((el) => el.scrollTop)).toBe(start);
});

test('mouse wheel scrolls through sticky week boundaries in both directions and over the side gutters', async ({
  api,
  page,
}) => {
  api.respond('GET /release', { json: { data: threeWeeks, totalRecords: threeWeeks.length } });
  await page.setViewportSize({ width: 1920, height: 800 });
  await page.goto(calendar);
  const viewport = page.locator('.calendar');
  const headings = page.locator('.week-heading');
  await expect(headings).toHaveCount(3);
  const start = await viewport.evaluate((el) => {
    const next = el.querySelectorAll('section')[1];
    el.scrollTop = next.getBoundingClientRect().top - el.getBoundingClientRect().top - 70;
    return el.scrollTop;
  });
  const wheel = async (delta: number, offset: number) => {
    await page.mouse.wheel(0, delta);
    await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeCloseTo(start + offset, 0);
  };

  await page.mouse.move(420, 400);
  await wheel(48, 48);
  const gap = await headings.evaluateAll(
    ([first, second]) => second.getBoundingClientRect().top - first.getBoundingClientRect().bottom
  );
  expect(Math.abs(gap)).toBeLessThan(1);
  await wheel(120, 168);
  await expect(headings.first()).not.toBeInViewport();
  await expect(headings.nth(1)).toBeInViewport();
  await wheel(-168, 0);
  await page.mouse.move(120, 400);
  await wheel(120, 120);
  await page.mouse.move(1800, 400);
  await wheel(-120, 0);
});

test('week shortcuts and collapsing a sticky heading keep the selected week in view', async ({ api, page }) => {
  api.respond('GET /release', { json: { data: threeWeeks, totalRecords: threeWeeks.length } });
  await page.setViewportSize({ width: 1200, height: 610 });
  await page.goto(calendar);
  const viewport = page.locator('.calendar');
  const secondWeek = page.locator('.week-heading').nth(1);
  await page.getByRole('button', { name: '7–13', exact: true }).click();
  await expect(secondWeek).toBeFocused();
  await expect(secondWeek).toBeInViewport();
  await viewport.evaluate((el) => el.scrollBy(0, 320));
  await expect(secondWeek).toBeInViewport();
  await secondWeek.click();
  await expect(secondWeek).toHaveAttribute('aria-expanded', 'false');
  await expect(secondWeek).toBeInViewport();
});

test('mixed film rows keep the title bright and restore subdued details on hover or focus', async ({ api, page }) => {
  const past = { ...film.releases[0], date: '2000-05-01', flyers: [] };
  const upcoming = { ...film.releases[1], date: '2099-05-01', flyers: [] };
  const data = [
    { ...film, releases: [past, film.releases[1]] },
    { ...film, _id: '3'.repeat(24), flyerCount: 0, releases: [past, upcoming] },
    { ...film, _id: '4'.repeat(24), flyerCount: 0, releases: [past] },
  ];
  api.respond('GET /film', { json: { data, totalRecords: data.length } });
  await page.goto('/filmy');
  const rows = page.locator('.film-row');
  const titles = rows.locator('app-film-summary');
  await expect(titles.first()).toHaveCSS('opacity', '1');
  await expect(rows.first().locator('app-release-flyers').first()).toHaveCSS('opacity', '0.5');
  await expect(titles.nth(1)).toHaveCSS('opacity', '0.75');
  await expect(titles.last()).toHaveCSS('opacity', '0.5');
  await titles.last().hover();
  await expect(titles.last()).toHaveCSS('opacity', '1');
  await expect(rows.last().locator('.admin')).toHaveCSS('opacity', '1');
  await page.mouse.move(0, 0);
  await rows.nth(1).locator('app-distributor-links a').last().focus();
  await expect(titles.nth(1)).toHaveCSS('opacity', '1');
  await expect(rows.nth(1).locator('app-release-flyers').last()).toHaveCSS('opacity', '1');
});
