import type { Page } from '@playwright/test';

import { type CollectionFlyerDto, type ExchangeFlyerDto, UserFlyerStatus } from '@kinowki/shared';

import { distributor, film, flyer, offer, passport, partner, releases, sizeIds, user } from './data';
import { expect, test } from './fixtures';

const exchangeUrl = '/wymiana?uzytkownik=' + partner._id + '&status=trade';
const note = 'z tyłu SUPER PROMOCJA Vision Express, wydanie specjalne';
const releaseNote = 'Wersja odrestaurowana 4K z dodatkową sceną po napisach';
const details = {
  ...passport,
  releases: [{ ...passport.releases[0], note: releaseNote }, passport.releases[1]],
  note,
  tags: [{ _id: '3'.repeat(24), name: 'Festiwal' }],
};
const passportUrl = 'GET /flyer/' + flyer._id + '/passport';

for (const collection of [true, false]) {
  const view = collection ? 'collection' : 'exchange';
  test(view + ' opens all films from the compact title on mobile', async ({ api, page }) => {
    await page.setViewportSize({ width: 375, height: 780 });
    const first = { ...film, title: 'Niesamowite przygody skarpetek. Do roboty! Jeszcze dłuższy tytuł' };
    const second = { ...film, _id: '8'.repeat(24), title: 'Drugi film' };
    const rows = [
      { ...passport.releases[0], film: first },
      { ...passport.releases[1], film: second },
    ];
    const { releases, ...item } = offer;
    const entry = collection
      ? { ...item, film: first, filmCount: 2, filterName: first.title, sortName: first.title }
      : {
          ...item,
          releases: [
            { ...releases[1], film: second },
            { ...releases[0], film: first },
          ],
        };
    api.respond(collection ? 'GET /flyer/collection' : 'GET /user-flyer', { json: { data: [entry], totalRecords: 1 } });
    api.respond(passportUrl, { json: { data: { ...passport, releases: rows } } });
    await page.goto(collection ? '/kolekcja?r=2026' : exchangeUrl);
    const tile = page.locator('app-flyer-tile');
    const link = tile.locator('.film-link');
    await expect(link).toHaveText(first.title);
    expect(
      await link.evaluate((el) => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight))
    ).toBeLessThanOrEqual(2);
    await expect(tile.locator('time')).toHaveText(rows[0].date);
    const more = tile.getByRole('button', { name: /Pokaż wszystkie filmy/ });
    await expect(more).toHaveText('+1');
    expect(api.calls(passportUrl)).toHaveLength(0);
    await more.click();
    const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
    await expect(panel.locator('.film-link')).toHaveText([first.title, second.title]);
    await panel.getByRole('button', { name: 'Zamknij paszport' }).click();
    await expect(more).toBeFocused();
    expect(api.calls(passportUrl)).toHaveLength(1);
  });

  test(view + ' opens the passport on demand without moving the grid', async ({ api, page }) => {
    await page.setViewportSize({ width: 1100, height: 920 });
    const data = Array.from({ length: 9 }, (_, i): CollectionFlyerDto | ExchangeFlyerDto => {
      const row = { ...offer, _id: i ? String(i).repeat(24) : flyer._id };
      if (!collection) return row;
      const { releases, ...item } = row;
      return { ...item, film: releases[0].film, filmCount: 1, filterName: film.title, sortName: film.title + i };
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
    await expect(tiles.first().locator('.details time')).toHaveText('2026-12-01');
    await expect(button.locator('time')).toHaveCount(0);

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
    const rows = panel.locator('.detail.release');
    await expect(rows).toHaveText([`2026-12-01 · kinowa · ${releaseNote}`, '2026-12-02 · kinowa']);
    expect(await rows.first().evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await positionsOfDates()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await button.click();
    await expect(panel).toContainText(note);
    expect(api.calls(passportUrl)).toHaveLength(1);
    expect(api.calls(endpoint)).toHaveLength(1);
  });
}

test('medium flyers align dates below titles and keep the owner count between status and passport', async ({
  api,
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  const data = ['Kino', 'Niesamowite przygody skarpetek. Do roboty!'].map((title, index) => ({
    ...offer,
    _id: String(index).repeat(24),
    film: { _id: film._id, title },
    filterName: title,
    sortName: title,
    have: Array.from({ length: 10 }, (_, i) => String(i)),
    trade: [partner._id, user._id],
  }));
  api.respond('GET /flyer/collection', { json: { data, totalRecords: data.length } });
  await page.goto('/kolekcja?r=2026');
  const tiles = page.locator('app-flyer-tile');
  await expect(tiles).toHaveCount(2);
  await expect(tiles.first().locator('.users')).toHaveText('12');
  const dates = await tiles.evaluateAll((nodes) =>
    nodes.map((tile) => {
      const bounds = tile.getBoundingClientRect();
      const box = (selector: string) => {
        const element = tile.querySelector(selector);
        if (!element) throw new Error('Missing ' + selector);
        return element.getBoundingClientRect();
      };
      const date = box('time');
      const scans = box('.scans');
      const status = box('app-user-flyer-status-button button');
      const owners = box('.users');
      const info = box('app-flyer-passport button');
      const center = bounds.left + bounds.width / 2;
      return {
        top: date.top,
        betweenTitleAndScans: box('app-flyer-title').bottom <= date.top && date.bottom <= scans.top,
        dateOffset: date.left + date.width / 2 - center,
        ownersOffset: owners.left + owners.width / 2 - center,
        ordered: status.right <= owners.left && owners.right <= info.left && info.right <= bounds.right,
      };
    })
  );
  expect(dates[0].top).toEqual(dates[1].top);
  for (const date of dates) {
    expect(date.betweenTitleAndScans).toBe(true);
    expect(date.dateOffset).toBeCloseTo(0, 0);
    expect(date.ownersOffset).toBeCloseTo(0, 0);
    expect(date.ordered).toBe(true);
  }
});

test('exchange loads only the mini scan until zoom requests the original', async ({ page }) => {
  const paths: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname === 'cdn.kinowki.pl') paths.push(url.pathname);
  });
  await page.goto(exchangeUrl);
  const scans = page.locator('app-flyer-tile app-flyer-scans');
  await expect(scans.locator('img')).toHaveJSProperty('naturalWidth', 100);
  expect(paths).toEqual(['/scan.mini.webp']);
  await scans.locator('.p-image-preview-mask').click();
  await expect(page.locator('.p-image-original')).toBeInViewport();
  expect(paths).toEqual(['/scan.mini.webp', '/scan.jpg']);
});

test('missing mini scans retry once per side with the thumbnail or the only image', async ({ page, api }) => {
  const images = [
    { original: '/2026/01/Film-1.jpg', thumbnail: '/2026/01/Film-1th.jpg' },
    { original: '/2026/01/Film-2.PNG' },
  ];
  api.respond('GET /user-flyer', { json: { data: [{ ...offer, orientation: null, images }], totalRecords: 1 } });
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning' && message.text().startsWith('[mini]')) warnings.push(message.text());
  });
  const missing: string[] = [];
  await page.route('**/*.mini.webp', (route) => {
    missing.push(new URL(route.request().url()).pathname);
    return route.fulfill({ status: 404 });
  });
  await page.goto(exchangeUrl);
  const scans = page.locator('app-flyer-tile app-flyer-scans img');
  await expect(scans.first()).toHaveAttribute('src', 'https://cdn.kinowki.pl/2026/01/Film-1th.jpg');
  await expect(scans.last()).toHaveAttribute('src', 'https://cdn.kinowki.pl/2026/01/Film-2.PNG');
  for (const scan of await scans.all()) await expect(scan).toHaveJSProperty('naturalWidth', 100);
  expect(missing.sort()).toEqual(['/2026/01/Film-1.mini.webp', '/2026/01/Film-2.mini.webp']);
  expect(warnings).toHaveLength(2);
  const cdn = 'https://cdn.kinowki.pl/2026/01/';
  for (const [index, fallback] of ['Film-1th.jpg', 'Film-2.PNG'].entries()) {
    const warning = warnings.find((line) => line.includes(cdn + 'Film-' + (index + 1) + '.mini.webp'));
    expect(warning).toContain(cdn + fallback);
  }
});

test('exchange counts a repeated film once, saves a status and updates the member count', async ({ page, api }) => {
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
  await expect(tile.locator('.film-link')).toHaveCount(1);
  await expect(tile.getByRole('button', { name: /Pokaż wszystkie filmy/ })).toHaveCount(0);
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

test('the same small flyer shares its passport across releases and links to the filmography', async ({ page, api }) => {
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
  await expect(page.locator('app-film h1')).toHaveText(film.title);
  await expect(page.locator('app-gallery-flyer time')).toHaveText(['1 grudnia 2026', '2 grudnia 2026']);
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.locator('app-release-flyers time')).toHaveText(['1 grudnia 2026', '2 grudnia 2026']);
  await expect(tiles).toHaveCount(2);
  expect(api.calls(passportUrl)).toHaveLength(1);
});

for (const path of ['/filmy', '/premiery?r=2026&m=12', '/dystrybutorzy?dystrybutor=' + distributor._id]) {
  test(path + ' wraps small flyers in the available column and leaves the passport unloaded', async ({ api, page }) => {
    const flyers = Array.from({ length: 9 }, (_, index) => ({
      ...releases[0].flyers[0],
      _id: String(index).repeat(24),
      images: [{ original: '/front.jpg', thumbnail: '/thumb.jpg' }, { original: index === 0 ? 'blank' : '/back.jpg' }],
    }));
    const films = path === '/filmy';
    const row = films ? { ...film, releases: [{ ...film.releases[0], flyers }] } : { ...releases[0], flyers };
    api.respond(films ? 'GET /film' : 'GET /release', { json: { data: [row], totalRecords: 1 } });
    await page.goto(path);
    const frame = page.locator('app-release-flyers');
    await expect(frame).toHaveCount(1);
    await expect(page.locator('.film-row app-distributor-badge')).toHaveCount(1);
    const tiles = frame.locator('app-flyer-tile.small');
    const more = frame.getByRole('button', { name: 'Pokaż pozostałe (5)' });
    await expect(tiles).toHaveCount(4);
    await more.click();
    await expect(tiles).toHaveCount(flyers.length);
    const firstTile = tiles.first();
    await expect(firstTile.locator('img')).toHaveAttribute('src', /\/front\.mini\.webp$/);
    await expect(tiles.nth(1).locator('img').last()).toHaveAttribute('src', /\/back\.mini\.webp$/);
    await expect(firstTile.locator('.blank')).toHaveCSS('--ratio', String(100 / 140));
    const bounds = await frame.boundingBox();
    if (!bounds) throw new Error('Missing flyer group');
    const boxes = await tiles.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { x, y, width, right, bottom } = el.getBoundingClientRect();
        return { x, y, width, right, bottom, overflow: el.scrollWidth - el.clientWidth };
      })
    );
    expect(boxes[0].y).toBeCloseTo(bounds.y, 0);
    const end = Math.max(...boxes.map((box) => box.right));
    expect(end).toBeLessThanOrEqual(bounds.x + bounds.width);
    await frame.getByRole('button', { name: 'Zwiń ulotki' }).click();
    await expect(tiles).toHaveCount(4);
    await expect(more).toBeVisible();
    if (path.startsWith('/dystrybutorzy')) expect(boxes[0].x).toEqual(bounds.x);
    else expect(boxes[0].x).toBeGreaterThan(bounds.x);
    const start = boxes.findIndex((box) => box.y > boxes[0].y);
    expect(start).toBeGreaterThan(1);
    expect(boxes[start].x).toEqual(boxes[0].x);
    expect(boxes.every((box) => box.width >= 106 && box.overflow <= 1)).toBe(true);
    expect(api.unexpected).toEqual([]);
  });
}

test('films stack releases with aligned scans and move captions above them on phones', async ({ api, page }) => {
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
  const groups = page.locator('.releases > app-release-flyers');
  await expect(groups).toHaveCount(2);
  await expect(groups.locator('time')).toHaveText(['1 grudnia 2026', '2 grudnia 2026']);
  await expect(groups.first()).toContainText('Vivarto');
  await expect(groups.last()).toContainText('Wersja odrestaurowana 4K');
  const positions = () =>
    groups.evaluateAll((nodes) =>
      nodes.map((el) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();
        const scans = el.querySelector('.scans')?.getBoundingClientRect();
        const caption = el.querySelector('app-distributor-badge')?.getBoundingClientRect();
        if (!scans || !caption) throw new Error('Missing release details');
        return {
          top,
          left,
          right,
          bottom,
          scanLeft: scans.left,
          scanTop: scans.top,
          captionRight: caption.right,
          captionBottom: caption.bottom,
        };
      })
    );
  const [a, b] = await positions();
  expect(a.bottom).toBeLessThan(b.top);
  expect(a.scanLeft).toEqual(b.scanLeft);
  expect(a.captionRight).toBeLessThan(a.scanLeft);
  expect(b.captionRight).toBeLessThan(b.scanLeft);
  const parts = await groups
    .last()
    .locator('time, .badge-name, .badge-note')
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
  expect(parts[0]).toBeLessThan(parts[1]);
  expect(parts[1]).toBeLessThan(parts[2]);
  expect(a.left).toEqual(b.left);
  await page.setViewportSize({ width: 768, height: 900 });
  const [left, right] = await positions();
  expect(left.bottom).toBeLessThan(right.top);
  expect(left.scanLeft).toEqual(right.scanLeft);
  await page.setViewportSize({ width: 375, height: 720 });
  const [first, second] = await positions();
  expect(first.bottom).toBeLessThanOrEqual(second.top);
  expect(first.scanLeft).toEqual(second.scanLeft);
  for (const item of [first, second]) {
    expect(item.captionBottom).toBeLessThan(item.scanTop);
    expect(item.right).toBeLessThanOrEqual(375);
  }
  await expect(page.getByPlaceholder('Szukaj wg tytułu...')).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Dodaj film' })).toBeInViewport();
});

test('films keep multiple flyers together and preserve month-only releases without scans', async ({ api, page }) => {
  const [first, second] = film.releases;
  const versions = [
    { ...first, flyers: [...first.flyers, { ...first.flyers[0], _id: '8'.repeat(24) }] },
    {
      ...second,
      date: '2099-10-00',
      distributors: [{ ...distributor, pastReleasesCount: 10, flyerProbability: 80 }],
      flyers: [],
    },
  ];
  api.respond('GET /film', { json: { data: [{ ...film, releases: versions }], totalRecords: 1 } });
  await page.goto('/filmy');
  const groups = page.locator('.releases > app-release-flyers');
  await expect(groups.last().locator('time')).toHaveText('październik 2099');
  await expect(groups.last()).toContainText('80%');
  await expect(groups.last().locator('app-flyer-tile')).toHaveCount(0);
  const tiles = groups.first().locator('app-flyer-tile');
  await expect(tiles).toHaveCount(2);
  for (const width of [1440, 766, 375, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const [a, b] = await tiles.evaluateAll((nodes) =>
      nodes.map((node) => {
        const { top, left, right } = node.getBoundingClientRect();
        return { top, left, right, overflow: node.scrollWidth - node.clientWidth };
      })
    );
    expect(a.top).toEqual(b.top);
    expect(a.right).toBeLessThanOrEqual(b.left);
    expect(b.right).toBeLessThanOrEqual(width);
    expect(Math.max(a.overflow, b.overflow)).toBeLessThanOrEqual(1);
  }
  expect(api.calls(passportUrl)).toHaveLength(0);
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
  const actions = tiles.nth(1).locator('.actions button');
  await expect(actions.nth(0)).toHaveAttribute('aria-label', 'Zmień status ulotki');
  await expect(actions.nth(1)).toHaveAttribute('aria-label', 'Pokaż użytkowników według statusu');
  await expect(actions.nth(2)).toHaveAttribute('aria-label', 'Szczegóły ulotki');
  const counter = tiles.nth(1).locator('.users');
  await counter.hover();
  await expect(counter).toHaveText('12');
  const measures = await tiles.evaluateAll((nodes) =>
    nodes.map((tile) => {
      const [front, back] = Array.from(tile.querySelectorAll('img'), (img) => img.getBoundingClientRect());
      const controls = Array.from(tile.querySelectorAll('.actions button'), (button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        const icon = button.querySelector('i');
        if (!icon) throw new Error('Missing action icon');
        const count = button.querySelector('span');
        const leftInset = icon.getBoundingClientRect().left - x;
        const rightInset = x + width - (count ?? icon).getBoundingClientRect().right;
        return { x, y, width, height, leftInset, rightInset, size: getComputedStyle(icon).fontSize };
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
    for (const button of controls) {
      expect(button).toMatchObject({ x: first.x, width: first.width, height: first.height, size: first.size });
      expect(button.leftInset).toBeCloseTo(button.rightInset, 1);
      expect(button.rightInset).toBeGreaterThanOrEqual(4);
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
  const details = {
    releaseType: 4,
    note: 'Wersja odrestaurowana 4K',
    distributors: [{ ...distributor, logo: 'studio.png' }],
  };
  const movie = {
    ...film,
    year: 1984,
    imdb: 86879,
    filmweb: 10061886,
    genres: [6, 11, 36],
    releases: [{ ...film.releases[0], ...details }],
  };
  const release = { ...releases[0], film: movie, ...details };
  for (const path of ['/filmy', '/premiery?r=2026&m=12', '/dystrybutorzy?dystrybutor=' + distributor._id]) {
    const films = path === '/filmy';
    api.respond(films ? 'GET /film' : 'GET /release', { json: { data: [films ? movie : release], totalRecords: 1 } });
    await page.goto(path);
    const row = page.locator('.table-row').filter({ has: page.locator('app-film-summary') });
    await expect(row.locator('.film-link')).toHaveText(movie.title);
    await expect(row.getByRole('link', { name: 'IMDb' })).toHaveAttribute(
      'href',
      'https://www.imdb.com/title/tt0086879'
    );
    await expect(row.getByRole('link', { name: 'Filmweb' })).toHaveAttribute(
      'href',
      'https://www.filmweb.pl/entityLink/film/10061886'
    );
    const genres = row.locator('.attributes span');
    await expect(genres).toHaveText(['Biograficzny', 'Dokumentalny', 'Muzyczny']);
    const tops = await genres.evaluateAll((tags) => tags.map((tag) => tag.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
    const badge = row.locator('app-distributor-badge');
    await expect(badge.locator('.badge-note')).toHaveText('wznowienie · ' + release.note);
    const yearLabel = row.locator('.inline-year');
    await expect(yearLabel).toContainText('1984');
    await expect(yearLabel).toBeVisible();
    const title = await row.locator('.film-link').boundingBox();
    const year = await yearLabel.boundingBox();
    if (!title || !year) throw new Error('Missing film title or year');
    expect(year.x).toBeGreaterThanOrEqual(title.x + title.width);
    if (path.startsWith('/premiery')) {
      await expect(badge.locator('time')).toHaveCount(0);
      await expect(page.locator('.week-heading')).toContainText('1–6 grudnia');
      await expect(page.locator('.day time')).toHaveAttribute('datetime', '2026-12-01');
    } else if (films) {
      await expect(badge.locator('time')).toHaveText('1 grudnia 2026');
    } else {
      await expect(row.locator('time')).toHaveAttribute('datetime', '2026-12-01');
      await expect(page.locator('.year-heading')).toContainText('2026');
    }
    if (path.startsWith('/dystrybutorzy')) {
      await expect(page.locator('app-distributor-releases th')).toHaveCount(0);
      await expect(badge).not.toContainText(distributor.name);
    } else {
      await expect(badge.getByRole('link', { name: distributor.name })).toBeVisible();
      await expect(badge.locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/logos/studio.png');
    }
  }
});

for (const path of ['/premiery?r=2026&m=12', '/dystrybutorzy?dystrybutor=' + distributor._id]) {
  test(path + ' keeps the distributor and small flyers readable on phones', async ({ api, page }) => {
    const [first, second] = releases;
    const card = first.flyers[0];
    const data = [
      { ...first, film: { ...film, title: 'Rozważna i romantyczna', year: 1995 } },
      {
        ...second,
        date: '2099-12-01',
        flyers: [],
        distributors: [{ ...distributor, pastReleasesCount: 10, flyerProbability: 70 }],
      },
      { ...first, date: '2099-12-02', _id: '8'.repeat(24), flyers: [card, { ...card, _id: '9'.repeat(24) }] },
    ];
    api.respond('GET /release', { json: { data, totalRecords: data.length } });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const rows = page.locator('.film-row');
    await expect(rows).toHaveCount(data.length);
    await expect(rows.first().locator('.movie')).toContainText('1995');
    const meter = rows.nth(1).getByRole('meter');
    if (path.startsWith('/dystrybutorzy')) await expect(meter).toHaveCount(0);
    else await expect(meter).toHaveText('70%');
    for (const width of [320, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      for (const row of [rows.first(), rows.nth(1)]) {
        if (path.startsWith('/dystrybutorzy') && !(await row.locator('app-flyer-tile').count())) {
          await expect(row.locator('time')).toBeVisible();
          await expect(row.locator('.releases')).toBeHidden();
          continue;
        }
        const summary = await row
          .locator(path.startsWith('/dystrybutorzy') ? '.intro' : 'app-film-summary')
          .boundingBox();
        const group = await row.locator('app-release-flyers').boundingBox();
        if (!summary || !group) throw new Error('Missing release columns');
        expect(group.x).toEqual(summary.x);
        expect(group.y).toBeGreaterThanOrEqual(summary.y + summary.height);
        expect(group.x + group.width).toBeLessThanOrEqual(width);
      }
      const singleRow = rows.first();
      for (const row of [singleRow, rows.last()]) {
        const badge = await row
          .locator(path.startsWith('/dystrybutorzy') ? 'time' : 'app-distributor-badge')
          .boundingBox();
        const scan = await row.locator('app-flyer-scans').first().boundingBox();
        if (!badge || !scan) throw new Error('Missing mobile release details');
        expect(badge.y + badge.height).toBeLessThanOrEqual(scan.y);
      }
      const scans = rows.locator('app-flyer-scans');
      await expect(scans).toHaveCount(3);
      const [single, left, right] = await scans.evaluateAll((nodes) =>
        nodes.map((node) => {
          const { width, left, right, y } = node.getBoundingClientRect();
          return { width, left, right, y };
        })
      );
      expect(Math.min(single.width, left.width, right.width)).toBeGreaterThan(55);
      expect(left.y).toEqual(right.y);
      expect(left.right).toBeLessThan(right.left);
      expect(right.right).toBeLessThanOrEqual(width);
      if (path.startsWith('/dystrybutorzy')) {
        const date = rows.first().locator('time');
        await expect(rows.first().locator('.badge-note, .badge-name')).toHaveCount(0);
        await expect(date).toBeVisible();
        const year = rows.first().locator('.inline-year');
        await expect(year).toBeVisible();
        expect(await year.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeLessThanOrEqual(
          await date.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
        );
      } else {
        const [prev, next] = await page
          .locator('.month-picker > p-button button')
          .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().top));
        expect(prev).toEqual(next);
      }
    }
  });
}

async function measureFlyerGroups(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  return page.locator('app-release-flyers').evaluateAll((items) =>
    items.map((item) => ({
      right: item.getBoundingClientRect().right,
      admin: item.closest('.film-row')?.querySelector('.admin')?.getBoundingClientRect().left,
      scans: item.querySelector('.scans')?.getBoundingClientRect().left,
      scanWidth: item.querySelector('.scans')?.getBoundingClientRect().width,
      actions: item.querySelector('.actions')?.getBoundingClientRect().left,
      tiles: Array.from(item.querySelectorAll('.slot'), (tile) => {
        const { left, right, top, width } = tile.getBoundingClientRect();
        return { left, right, top, width };
      }),
    }))
  );
}

const seriesPath = '/film/' + film._id;
for (const path of ['/filmy', '/premiery?r=2026&m=12', '/dystrybutorzy?dystrybutor=' + distributor._id, seriesPath]) {
  test.describe(path + ' flyer alignment', () => {
    test.beforeEach(async ({ api, page }) => {
      const movie = { ...film, imdb: 86879, genres: [6, 11, 36] };
      const data = [1, 2, 5].map((count) => {
        const flyers = Array.from({ length: count }, (_, index) => ({
          ...releases[0].flyers[0],
          _id: String(index).repeat(24),
        }));
        const _id = String(count).repeat(24);
        return path === '/filmy' || path === seriesPath
          ? { ...movie, _id, releases: [{ ...film.releases[0], flyers }] }
          : {
              ...releases[0],
              film: movie,
              _id,
              flyers,
              distributors: count === 5 && path.startsWith('/premiery') ? [] : releases[0].distributors,
            };
      });
      if (path === seriesPath) {
        api.respond('GET /film-group' + path, {
          json: { data: { group: { id: film._id, name: 'Cykl', virtual: false }, films: data } },
        });
      } else {
        api.respond(path === '/filmy' ? 'GET /film' : 'GET /release', { json: { data, totalRecords: data.length } });
      }
      await page.goto(path);
      if (path === seriesPath) await page.getByRole('button', { name: 'Lista', exact: true }).click();
      await expect(page.locator('app-release-flyers')).toHaveCount(3);
      await page.getByRole('button', { name: 'Pokaż pozostałe (1)' }).click();
    });

    test('keeps scan and action columns aligned when flyers wrap', async ({ page }) => {
      const widths = path.startsWith('/dystrybutorzy') ? [1280, 1420, 1550, 1920] : [844, 936, 1060, 1440, 1920];
      for (const width of widths) {
        const rows = await measureFlyerGroups(page, width);
        const [single, pair] = rows;
        expect(single.scans).toBeDefined();
        expect(single.actions).toBeDefined();
        for (const row of rows) {
          expect(row.scans).toEqual(single.scans);
          expect(row.scanWidth).toBe(single.scanWidth);
          expect(row.scanWidth).toBeGreaterThanOrEqual(112);
          expect(row.actions).toEqual(single.actions);
          expect(row.tiles.every((tile) => tile.width === single.tiles[0].width)).toBe(true);
          const end = Math.max(...row.tiles.map((tile) => tile.right));
          expect(end).toBeLessThanOrEqual(row.right);
          if (row.admin !== undefined) expect(row.admin).toBeGreaterThan(row.right);
          for (const [index, tile] of row.tiles.entries()) {
            if (index && tile.top > row.tiles[index - 1].top) expect(tile.left).toEqual(single.tiles[0].left);
          }
        }
        expect(pair.tiles[0].top).toEqual(pair.tiles[1].top);
        if (width === 1920 && path.startsWith('/dystrybutorzy')) {
          expect(rows[2].tiles[3].top).toEqual(rows[2].tiles[0].top);
        }
      }
    });

    test('aligns wrapped flyer groups and their last row with the single flyer on mobile', async ({ page }) => {
      const summary = page.locator('app-film-summary').first();
      await page.setViewportSize({ width: 390, height: 900 });
      await expect(summary.locator('.original')).toBeVisible();
      await expect(summary.locator('.original')).toHaveText('Cinema');
      await expect(summary.locator('.inline-year')).toBeVisible();
      const titles = await summary.locator('.titles').boundingBox();
      const attributes = await summary.locator('.attributes').boundingBox();
      if (!titles || !attributes) throw new Error('Missing mobile film header');
      expect(attributes.x).toEqual(titles.x);
      expect(attributes.y).toBeGreaterThan(titles.y + titles.height);
      for (const width of [320, 390, 456, 648]) {
        const [single, pair, many] = await measureFlyerGroups(page, width);
        for (const group of [pair, many]) {
          expect(group.right).toBeCloseTo(single.right, 0);
          expect(group.tiles[0].left).toEqual(single.tiles[0].left);
          expect(group.tiles.every((tile) => tile.right <= group.right)).toBe(true);
          expect(group.tiles[0].left).toBeLessThan(group.tiles[1].left);
          expect(group.tiles.every((tile) => tile.width === single.tiles[0].width)).toBe(true);
          for (const [index, tile] of group.tiles.entries()) {
            if (index && tile.top > group.tiles[index - 1].top) expect(tile.left).toEqual(single.tiles[0].left);
          }
        }
        expect(many.tiles[4].top).toBeGreaterThan(many.tiles[0].top);
      }
    });
  });
}

test('the large tile opens the displayed release only and synchronises gallery status changes', async ({
  api,
  page,
}) => {
  const [first, later] = flyer.releases;
  const item = {
    ...flyer,
    releases: [
      { ...later, flyerCount: 5 },
      { ...first, flyerCount: 2 },
    ],
    note: 'Bez napisu Helios',
    images: [...flyer.images, { original: '/reverse.jpg' }],
  };
  const other = { ...item, _id: '8'.repeat(24), note: 'Helios' };
  const single = { ...flyer, _id: '9'.repeat(24), releases: [{ ...later, flyerCount: 1 }] };
  const path = 'GET /release/' + first._id + '/flyers';
  api.respond('GET /flyer', { json: { data: [item, single], totalRecords: 2 } });
  api.respond(path, { json: { data: [other, item], totalRecords: 2 } });
  await page.goto('/ulotki');
  const tiles = page.locator('app-large-flyer');
  const trigger = tiles.getByRole('button', { name: /Zobacz wszystkie/ });
  await expect(trigger).toHaveText('2 ulotki');
  expect(api.calls(path)).toHaveLength(0);
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: film.title });
  const cards = dialog.locator('app-gallery-flyer');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Wybrana ulotka');
  await expect(cards.first()).toContainText(item.note);
  await expect(cards.first().locator('.scans img')).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Rewers', exact: true }).click();
  await expect(cards.first().locator('.scans img')).toHaveCount(1);

  api.respond('POST /user-flyer', {
    status: 201,
    json: {
      data: { _id: '4'.repeat(24), flyer: item._id, user: user._id, status: 1, flyerName: film.title },
      statuses: { have: [partner._id], trade: [user._id], want: [] },
    },
  });
  await cards.first().getByRole('button', { name: 'Zmień status ulotki' }).click();
  const form = page.locator('.p-popover form');
  await form.locator('.p-togglebutton').nth(1).click();
  await form.locator('button[type="submit"]').click();
  await expect(cards.first().locator('[data-status="status-trade"]')).toBeVisible();
  await expect(form).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await expect(tiles.first().locator('[data-status="status-trade"]')).toBeVisible();
  expect(api.calls('GET /flyer')).toHaveLength(1);
});

test('the variants badge fits next to a long title on mobile and retries a failed gallery', async ({ api, page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const title = 'Niesamowite przygody skarpetek. Do roboty! Jeszcze dłuższy tytuł';
  api.role = null;
  const release = { ...flyer.releases[0], film: { ...film, title }, flyerCount: 5 };
  const data = Array.from({ length: 5 }, (_, i) => ({ ...flyer, _id: i ? String(i).repeat(24) : flyer._id }));
  api.respond('GET /flyer', { json: { data: [{ ...flyer, releases: [release] }], totalRecords: 1 } });
  api.respond(
    'GET /release/' + release._id + '/flyers',
    { status: 503 },
    { json: { data, totalRecords: data.length } }
  );
  await page.goto('/ulotki');
  const heading = page.locator('app-large-flyer app-flyer-title');
  await expect(heading.getByRole('link')).toHaveText(title);
  const badge = heading.getByRole('button', { name: /Zobacz wszystkie/ });
  await expect(badge).toHaveText('5 ulotek');
  expect(await heading.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await badge.click();
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog.locator('app-gallery-flyer')).toHaveCount(5);
  await expect(dialog.getByRole('button', { name: 'Zmień status ulotki' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Awers', exact: true }).click();
  expect(await dialog.locator('.wall').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole('button', { name: 'Zamknij galerię' }).click();
  await expect(page.locator('app-release-gallery')).toHaveCount(0);
});

test('large flyers prioritise the note and reuse their data for both passport buttons', async ({ api, page }) => {
  const item = {
    ...flyer,
    releases: [{ ...flyer.releases[0], film: { ...film, genres: [6, 36], imdb: 86879, filmweb: 10061886 } }],
    size: sizeIds.card,
    orientation: 2,
    type: 16,
    kind: 4,
    kindNote: 'Nowe Horyzonty vod',
    note: 'cyfrowa istota',
  };
  api.respond('GET /flyer', { json: { data: [item], totalRecords: 1 } });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/ulotki');
  const tile = page.locator('app-large-flyer');
  const row = tile.locator('app-flyer-metadata');
  const more = row.getByRole('button', { name: /Pokaż paszport/ });
  const info = tile.getByRole('button', { name: 'Szczegóły ulotki' });
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  await expect(more).toHaveText('+1');
  await expect(row.getByText(item.note)).toBeVisible();
  await expect(row.getByText('karta')).toBeVisible();
  await expect(row.getByText(item.kindNote)).toBeHidden();
  await expect(row.getByText('kwadratowa')).toHaveCount(0);
  await info.hover();
  const labels = await row.boundingBox();
  const controls = await info.boundingBox();
  if (!labels || !controls) throw new Error('Missing flyer controls');
  expect(controls.y - (labels.y + labels.height)).toBeGreaterThanOrEqual(3);

  for (const button of [more, info]) {
    await button.click();
    await expect(panel).toContainText('6×9 cm');
    await expect(panel).toContainText('kwadratowa');
    await expect(panel).toContainText(item.kindNote);
    await expect(panel).toContainText(item.note);
    await expect(panel.locator('.year')).toHaveText('2026');
    await expect(panel.getByRole('link', { name: 'IMDb' })).toHaveAttribute(
      'href',
      'https://www.imdb.com/title/tt0086879'
    );
    await expect(panel.getByRole('link', { name: 'Filmweb' })).toHaveAttribute(
      'href',
      'https://www.filmweb.pl/entityLink/film/10061886'
    );
    await expect(panel.locator('.attributes span')).toHaveText(['Biograficzny', 'Muzyczny']);
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  }

  await page.setViewportSize({ width: 560, height: 800 });
  await expect(more).toBeHidden();
  await expect(row.getByText(item.kindNote)).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(more).toHaveText('+1');
  expect(api.calls(passportUrl)).toHaveLength(0);
});

test('the passport enlarges just the first available scan and keeps the original for zoom', async ({ api, page }) => {
  const images = [
    { original: 'blank' },
    { original: '/cover.jpg', thumbnail: '/cover-thumb.jpg' },
    { original: '/other.jpg' },
  ];
  const release = releases[0];
  const item = { ...release, flyers: [{ ...release.flyers[0], images }] };
  api.respond('GET /release', { json: { data: [item], totalRecords: 1 } });
  await page.goto('/premiery?r=2026&m=12');
  await page.getByRole('button', { name: 'Szczegóły ulotki' }).click();
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  const image = panel.getByAltText('skan ulotki');
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute('src', /\/cover-thumb.jpg$/);
  await expect.poll(() => image.evaluate((node) => node.clientWidth)).toBeGreaterThanOrEqual(175);
  await panel.locator('app-flyer-scans button').first().click();
  const preview = panel.getByRole('dialog');
  await expect(preview.locator('img')).toHaveAttribute('src', /\/cover.jpg$/);
  await expect.poll(() => preview.evaluate((node) => node.clientWidth)).toEqual(page.viewportSize()?.width);
  await expect(preview.getByRole('button').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
  await expect(panel).toBeVisible();
});

for (const count of [1, 2]) {
  const placement = count === 1 ? 'the film for a single release' : 'both columns for multiple releases';
  test(`desktop passport places metadata under ${placement}`, async ({ api, page }) => {
    const item = { ...passport, releases: passport.releases.slice(0, count), size: sizeIds.a6, type: 1, note };
    api.respond(passportUrl, { json: { data: item } });
    await page.goto(exchangeUrl);
    await page.getByRole('button', { name: 'Szczegóły ulotki' }).click();
    const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
    const metadata = panel.locator('app-flyer-metadata');
    await expect(metadata).toContainText('A6');
    await expect(metadata.getByText(note)).toBeVisible();
    const [cover, films, fields] = await panel.locator('.cover, .releases, app-flyer-metadata').evaluateAll((nodes) =>
      nodes.map((node) => {
        const { left, right, top, bottom } = node.getBoundingClientRect();
        return { left, right, top, bottom };
      })
    );
    expect(fields.top).toBeGreaterThan(films.bottom);
    expect(fields.right).toBeCloseTo(films.right, 0);
    if (count === 1) {
      expect(fields.left).toBeCloseTo(films.left, 0);
      expect(fields.top).toBeLessThan(cover.bottom);
    } else {
      expect(fields.left).toBeCloseTo(cover.left, 0);
      expect(fields.top).toBeGreaterThan(cover.bottom);
    }
    expect(await metadata.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  });
}

test('a short mobile passport is centered and ends just below its metadata', async ({ api, page }) => {
  await page.setViewportSize({ width: 430, height: 900 });
  api.respond('GET /flyer', {
    json: { data: [{ ...flyer, releases: flyer.releases.slice(0, 1), size: sizeIds.a6 }], totalRecords: 1 },
  });
  await page.goto('/ulotki');
  await page.getByRole('button', { name: 'Szczegóły ulotki' }).click();
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  const metadata = panel.locator('app-flyer-metadata');
  await expect(metadata).toContainText('A6');
  const box = await panel.boundingBox();
  const end = await metadata.boundingBox();
  const film = await panel.locator('.releases').boundingBox();
  if (!box || !end || !film) throw new Error('Missing mobile passport');
  expect(end.y).toBeGreaterThan(film.y + film.height);
  expect(end.width).toBeCloseTo(film.width, 0);
  expect(box.y).toBeGreaterThan(24);
  expect(box.y + box.height / 2).toBeCloseTo(450, 0);
  expect(box.y + box.height - end.y - end.height).toBeLessThan(24);
  await panel.getByRole('button', { name: 'Zamknij paszport' }).click();
  await expect(panel).toBeHidden();
});

test('mobile passport scrolls under its close button and returns to the list on Back or backdrop tap', async ({
  api,
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  api.respond(passportUrl, { json: { data: details } });
  await page.goto(exchangeUrl);
  const trigger = page.getByRole('button', { name: 'Szczegóły ulotki' });
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  const close = panel.getByRole('button', { name: 'Zamknij paszport' });
  await trigger.click();
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(note);
  await expect(close).toBeFocused();
  const cover = await panel.getByAltText('skan ulotki').boundingBox();
  const title = await panel.locator('.film-link').first().boundingBox();
  if (!cover || !title) throw new Error('Missing passport scan or title');
  expect(cover.y + cover.height).toBeLessThan(title.y);
  const before = await close.boundingBox();
  await panel.getByText(note).scrollIntoViewIfNeeded();
  await expect(panel.getByText(note)).toBeInViewport();
  expect(await close.boundingBox()).toEqual(before);
  await page.goBack();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(exchangeUrl);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(panel).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(api.calls(passportUrl)).toHaveLength(1);
  expect(api.calls('GET /user-flyer')).toHaveLength(1);
});

test('a flyer without a scan keeps the passport and metadata available', async ({ api, page }) => {
  api.respond('GET /flyer', { json: { data: [{ ...flyer, images: [], note }], totalRecords: 1 } });
  await page.goto('/ulotki');
  await page.getByRole('button', { name: 'Szczegóły ulotki' }).click();
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  await expect(panel.getByText('brak skanów')).toBeVisible();
  await expect(panel.getByText(note)).toBeVisible();
  expect(api.calls(passportUrl)).toHaveLength(0);
});
