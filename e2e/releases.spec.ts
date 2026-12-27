import { film, releases } from './data';
import { expect, test } from './fixtures';

const calendar = '/premiery?r=2026&m=12';

test('calendar groups days, counts all flyers, opens collapsed weeks and filters locally', async ({ api, page }) => {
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
  await expect(page.locator('.day time.friday')).toHaveCount(3);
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

test('week shortcuts and collapsing a sticky heading keep the selected week in view', async ({ api, page }) => {
  const data = Array.from({ length: 24 }, (_, i) => ({
    ...releases[0],
    _id: i.toString().padStart(24, '0'),
    date: '2026-12-' + ['04', '11', '18'][Math.floor(i / 8)],
  }));
  api.respond('GET /release', { json: { data, totalRecords: data.length } });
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
