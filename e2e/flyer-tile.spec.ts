import { type CollectionFlyerDto, type ExchangeFlyerDto, UserFlyerStatus } from '@kinowki/shared';

import { distributor, film, flyer, offer, passport, partner, releases, user } from './data';
import { expect, test } from './fixtures';

const exchangeUrl = '/wymiana?uzytkownik=' + partner._id + '&status=trade';
const note = 'z tyłu SUPER PROMOCJA Vision Express, wydanie specjalne';
const details = { ...passport, note, tags: [{ _id: '3'.repeat(24), name: 'Festiwal' }] };
const passportUrl = 'GET /flyer/' + flyer._id + '/passport';

for (const collection of [true, false]) {
  const view = collection ? 'collection' : 'exchange';
  test(view + ' opens the passport on demand without moving the grid', async ({ api, page }) => {
    await page.setViewportSize({ width: 1100, height: 920 });
    const data = Array.from({ length: 9 }, (_, i): CollectionFlyerDto | ExchangeFlyerDto => {
      const row = { ...offer, _id: i ? String(i).repeat(24) : flyer._id };
      if (!collection) return row;
      const { releases, ...item } = row;
      return { ...item, film: releases[0].film, filterName: film.title, sortName: film.title + i };
    });
    api.respond(passportUrl, { json: { data: details } });
    const endpoint = collection ? 'GET /flyer/collection' : 'GET /user-flyer';
    api.respond(endpoint, { json: { data, totalRecords: data.length } });
    await page.goto(collection ? '/kolekcja?r=2026' : exchangeUrl);
    const tiles = page.locator('app-flyer-tile');
    await expect(tiles).toHaveCount(data.length);
    const positions = await tiles.evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().left));
    const nextRow = positions.findIndex((left, i) => i > 0 && left < positions[i - 1]);
    expect(positions[nextRow]).toBe(positions[0]);
    const triggers = tiles.getByRole('button', { name: 'Szczegóły ulotki' });
    await expect(triggers).toHaveCount(data.length);
    const button = triggers.first();
    const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button.locator('time')).toHaveText('2026-12-01');

    const positionsOfDates = () =>
      tiles.evaluateAll((elements) =>
        elements.map((tile) => {
          const card = tile.getBoundingClientRect();
          const date = tile.querySelector('time')?.getBoundingClientRect();
          if (!date) throw new Error('Missing date');
          return { left: date.x - card.x, top: date.y, height: card.height };
        })
      );
    const before = await positionsOfDates();
    expect(Math.abs(before[0].left - before[2].left)).toBeLessThan(1);
    expect(before[0].height).toBeCloseTo(before[2].height, 1);
    await button.hover();
    await expect(panel).toBeHidden();
    expect(api.calls(passportUrl)).toHaveLength(0);
    await button.press('Enter');
    await expect(panel.getByRole('button', { name: 'Zamknij paszport' })).toBeFocused();
    await expect(panel).toContainText(note);
    await expect(panel).toContainText('Festiwal');
    await expect(panel).toContainText('Dystrybucja');
    await expect(panel).toContainText('Cinema');
    await expect(panel.locator('time')).toHaveText(['2026-12-01', '2026-12-02']);
    expect(await positionsOfDates()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await button.click();
    await expect(panel).toContainText(note);
    expect(api.calls(passportUrl)).toHaveLength(1);
    expect(api.calls(endpoint)).toHaveLength(1);
  });
}

test('exchange keeps all film links, saves a status and updates the member count', async ({ page, api }) => {
  const payload = { flyer: flyer._id, status: UserFlyerStatus.TRADE };
  api.respond('POST /user-flyer', {
    status: 201,
    json: {
      data: { ...payload, _id: '9'.repeat(24), user: user._id, flyerName: flyer.filterName },
      statuses: { have: [partner._id], trade: [user._id], want: [] },
    },
  });
  await page.goto(exchangeUrl);
  const tile = page.locator('app-flyer-tile');
  await expect(tile.locator('.film-link')).toHaveCount(2);
  await tile.getByRole('button', { name: 'Zmień status ulotki' }).click();
  const draft = page.locator('.p-popover form');
  await draft.locator('.p-togglebutton').nth(UserFlyerStatus.TRADE).click();
  await draft.locator('button[type="submit"]').click();
  await expect(tile.getByRole('button', { name: 'Pokaż użytkowników według statusu' })).toHaveText('2');
  expect(api.calls('POST /user-flyer').map((request) => request.postDataJSON())).toEqual([payload]);
  expect(api.calls('GET /user-flyer')).toHaveLength(1);
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 760 } });
  test('guests can read passports and retry without editing statuses', async ({ api, page }) => {
    api.role = null;
    api.respond(passportUrl, { status: 503, json: { code: 'INTERNAL_ERROR' } }, { json: { data: details } });
    await page.goto(exchangeUrl);
    const button = page.getByRole('button', { name: 'Szczegóły ulotki' });
    await button.tap();
    const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
    await panel.getByRole('button', { name: 'Spróbuj ponownie' }).tap();
    await expect(panel).toContainText(note);
    await expect(panel).toBeInViewport({ ratio: 0.99 });
    await panel.getByRole('button', { name: 'Zamknij paszport' }).tap();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(api.calls(passportUrl)).toHaveLength(2);
    await expect(page.getByRole('button', { name: 'Zmień status ulotki' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pokaż użytkowników według statusu' })).toBeVisible();
  });
});

test('exchange fits 18 flyers in three rows at Full HD and paginates without gaps', async ({ api, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const data = Array.from({ length: 19 }, (_, i) => ({ ...offer, _id: String(i).padStart(24, '0') }));
  api.respond(
    'GET /user-flyer',
    { json: { data: data.slice(0, 18), totalRecords: data.length } },
    { json: { data: data.slice(18), totalRecords: data.length } }
  );
  await page.goto(exchangeUrl);
  const tiles = page.locator('app-flyer-tile');
  await expect(tiles).toHaveCount(18);
  const tops = await tiles.evaluateAll((elements) => elements.map((tile) => tile.getBoundingClientRect().top));
  expect([...new Set(tops)].map((top) => tops.filter((y) => y === top).length)).toEqual([6, 6, 6]);
  await expect(tiles.last()).toBeInViewport({ ratio: 0.99 });
  await page.locator('.p-paginator-next').click();
  await expect(page).toHaveURL(/p=18/);
  await expect(tiles).toHaveCount(1);
  await expect(page.locator('.p-paginator-current')).toHaveText('19-19 z 19');
  expect(
    api.calls('GET /user-flyer').map((request) => {
      const params = new URL(request.url()).searchParams;
      return [params.get('first'), params.get('rows')];
    })
  ).toEqual([
    ['0', '18'],
    ['18', '18'],
  ]);
});

test('the same small flyer shares its passport across releases and links to the medium group view', async ({
  page,
  api,
}) => {
  await page.goto('/premiery?r=2026&m=12');
  const tiles = page.locator('app-flyer-tile.small');
  await expect(tiles).toHaveCount(2);
  await expect(tiles.locator('.title, time')).toHaveCount(0);
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  for (const tile of await tiles.all()) {
    await tile.getByRole('button', { name: 'Szczegóły ulotki' }).click();
    await expect(panel).toContainText('Cinema');
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
  }
  expect(api.calls(passportUrl)).toHaveLength(1);
  await tiles.first().getByRole('button', { name: 'Szczegóły ulotki' }).click();
  await panel.locator('.film-link').first().click();
  await expect(page).toHaveURL('/film/' + film._id);
  await expect(page.locator('app-flyer-tile .title')).toHaveText([film.title, film.title]);
  await expect(page.locator('app-flyer-tile time')).toHaveText(['2026-12-01', '2026-12-02']);
  expect(api.calls(passportUrl)).toHaveLength(1);
});

for (const path of ['/filmy', '/dystrybutorzy?dystrybutor=' + distributor._id]) {
  test(path + ' wraps small flyers in the available column and leaves the passport unloaded', async ({ api, page }) => {
    const flyers = Array.from({ length: 9 }, (_, index) => ({
      ...releases[0].flyers[0],
      _id: String(index).repeat(24),
      images: [{ original: '/front.jpg', thumbnail: '/thumb.jpg' }, { original: index === 0 ? 'blank' : '/back.jpg' }],
    }));
    const first = path === '/filmy';
    const row = first ? { ...film, releases: [{ ...film.releases[0], flyers }] } : { ...releases[0], flyers };
    api.respond(first ? 'GET /film' : 'GET /release', { json: { data: [row], totalRecords: 1 } });
    await page.goto(path);
    const tiles = page.locator('app-flyer-tile.small');
    await expect(tiles).toHaveCount(flyers.length);
    const firstTile = tiles.first();
    await expect(firstTile.locator('img')).toHaveAttribute('src', /\/thumb.jpg$/);
    await expect(tiles.nth(1).locator('img').last()).toHaveAttribute('src', /\/back.jpg$/);
    await expect(firstTile.locator('.blank')).toHaveCSS('--ratio', String(100 / 140));
    const boxes = await tiles.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { x, y, width } = el.getBoundingClientRect();
        return { x, y, width, overflow: el.scrollWidth - el.clientWidth };
      })
    );
    const start = boxes.findIndex((box) => box.y > boxes[0].y);
    expect(start).toBeGreaterThan(1);
    expect(boxes[start].x).toEqual(boxes[0].x);
    expect(boxes.every((box) => box.width >= 106 && box.overflow <= 1)).toBe(true);
    expect(api.unexpected).toEqual([]);
  });
}

test('film releases share a row on desktop and wrap with their own flyers on mobile', async ({ api, page }) => {
  const versions = film.releases.map((release, index) => ({
    ...release,
    note: index ? 'Wersja odrestaurowana 4K' : null,
    distributors: [{ ...distributor, name: index ? 'Past Perfect' : 'Vivarto' }],
  }));
  api.respond('GET /film', {
    json: { data: [{ ...film, genres: [6, 36], imdb: 12345, releases: versions }], totalRecords: 1 },
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/filmy');
  const groups = page.locator('.releases > .release');
  await expect(groups).toHaveCount(2);
  await expect(groups.first()).toContainText('Vivarto');
  await expect(groups.last()).toContainText('Wersja odrestaurowana 4K');
  const positions = () =>
    groups.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        const scans = el.querySelector('.scans')?.getBoundingClientRect();
        if (!scans) throw new Error('Missing release scans');
        return { top, left, right, bottom, scanLeft: scans.left, scanTop: scans.top };
      })
    );
  const [a, b] = await positions();
  expect(a.top).toEqual(b.top);
  expect(a.scanTop).toEqual(b.scanTop);
  expect(a.right).toBeLessThan(b.left);
  await page.setViewportSize({ width: 375, height: 720 });
  const [first, second] = await positions();
  expect(first.bottom).toBeLessThanOrEqual(second.top);
  for (const item of [first, second]) {
    expect(item.scanLeft).toBeGreaterThanOrEqual(item.left);
    expect(item.right).toBeLessThanOrEqual(375);
  }
  await expect(page.getByPlaceholder('Szukaj wg tytułu...')).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Dodaj film' })).toBeInViewport();
});

test('release scans stay together with equal controls on the right and extra space between flyers', async ({
  api,
  page,
}) => {
  const [release] = releases;
  const flyers = Array.from({ length: 3 }, (_, i) => ({
    ...release.flyers[0],
    _id: String(i).repeat(24),
    images: [{ original: '/front.jpg' }, { original: '/back.jpg' }],
    have: Array.from({ length: i ? 12 : 1 }, (_, x) => String(x)),
  }));
  api.respond('GET /release', { json: { data: [{ ...release, flyers }], totalRecords: 1 } });
  await page.goto('/premiery?r=2026&m=12');
  const tiles = page.locator('app-flyer-tile.small');
  await expect(tiles).toHaveCount(3);
  const counter = tiles.nth(1).locator('.users');
  await counter.hover();
  await expect(counter).toHaveText('12');
  const inset = await counter.locator('span').evaluate((count) => {
    const button = count.closest('button');
    if (!button) throw new Error('Missing users button');
    return button.getBoundingClientRect().right - count.getBoundingClientRect().right;
  });
  expect(inset).toBeGreaterThanOrEqual(4);
  const measures = await tiles.evaluateAll((nodes) =>
    nodes.map((tile) => {
      const [front, back] = Array.from(tile.querySelectorAll('img'), (img) => img.getBoundingClientRect());
      const controls = Array.from(tile.querySelectorAll('.actions button'), (button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        const icon = button.querySelector('i');
        if (!icon) throw new Error('Missing action icon');
        return { x, y, width, height, iconX: icon.getBoundingClientRect().x, size: getComputedStyle(icon).fontSize };
      });
      return { left: front.x, right: back.right, inside: back.left - front.right, controls };
    })
  );
  for (const [index, { controls, inside, right }] of measures.entries()) {
    expect(inside).toBeCloseTo(3, 0);
    expect(controls).toHaveLength(3);
    const [first, second, third] = controls;
    expect(first.x).toBeGreaterThan(right);
    expect(first.y + first.height).toBeLessThanOrEqual(second.y);
    expect(second.y + second.height).toBeLessThanOrEqual(third.y);
    for (const button of [second, third]) {
      expect(button).toEqual({ ...first, y: button.y });
    }
    const next = measures[index + 1];
    if (next) expect(next.left - first.x - first.width).toBeGreaterThanOrEqual(20);
  }
});

test('catalogue rows show the production year separately from the release date and share film links', async ({
  api,
  page,
}) => {
  await page.setViewportSize({ width: 1550, height: 900 });
  const movie = { ...film, year: 1984, imdb: 86879, genres: [6, 11, 36] };
  const release = { ...releases[0], film: movie, releaseType: 4 };
  for (const path of ['/filmy', '/premiery?r=2026&m=12', '/dystrybutorzy?dystrybutor=' + distributor._id]) {
    const films = path === '/filmy';
    api.respond(films ? 'GET /film' : 'GET /release', { json: { data: [films ? movie : release], totalRecords: 1 } });
    await page.goto(path);
    const row = page.locator('.table-row').filter({ has: page.locator('app-film-summary') });
    await expect(row.locator('.year')).toHaveText('1984');
    await expect(row.locator('.film-link')).toHaveText(movie.title);
    await expect(row.getByRole('link', { name: 'IMDb' })).toHaveAttribute(
      'href',
      'https://www.imdb.com/title/tt0086879'
    );
    const genres = row.locator('.attributes span');
    await expect(genres).toHaveText(['Biograficzny', 'Dokumentalny', 'Muzyczny']);
    const tops = await genres.evaluateAll((tags) => tags.map((tag) => tag.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
    if (path.startsWith('/dystrybutorzy')) {
      await expect(page.locator('app-distributor-releases th')).toHaveCount(0);
      const date = row.locator('.date');
      await expect(date).toHaveText(release.date);
      for (const width of [1550, 850, 375]) {
        await page.setViewportSize({ width, height: 900 });
        const premiere = await date.boundingBox();
        const year = await row.locator('.year').boundingBox();
        if (!premiere || !year) throw new Error('Missing film dates');
        expect(year.y).toBeGreaterThanOrEqual(premiere.y + premiere.height);
        expect(year.x + year.width / 2).toBeCloseTo(premiere.x + premiere.width / 2, 0);
      }
    }
  }
});
