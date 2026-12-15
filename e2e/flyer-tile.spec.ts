import { type CollectionFlyerDto, type ExchangeFlyerDto, UserFlyerStatus } from '@kinowki/shared';

import { flyer, partner, user } from './data';
import { expect, test } from './fixtures';

const exchangeUrl = '/wymiana?uzytkownik=' + partner._id + '&status=trade';
const note = 'z tyłu SUPER PROMOCJA Vision Express, wydanie specjalne';
const tags = [{ _id: '3'.repeat(24), name: 'Festiwal' }];

for (const collection of [true, false]) {
  const view = collection ? 'collection' : 'exchange';
  test(view + ' shows flyer information only on annotated dates without moving the grid', async ({ api, page }) => {
    await page.setViewportSize({ width: 1100, height: 920 });
    const data = Array.from({ length: 9 }, (_, i): CollectionFlyerDto | ExchangeFlyerDto => {
      const row = {
        ...flyer,
        _id: String(i).repeat(24),
        note: i === 0 ? note : i === 1 ? 'naklejka' : null,
        tags: i === 0 ? tags : [],
      };
      if (!collection) return row;
      const { releases, ...item } = row;
      return { ...item, film: releases[0].film };
    });
    const endpoint = collection ? 'GET /flyer/collection' : 'GET /user-flyer';
    api.respond(endpoint, { json: { data, totalRecords: data.length } });
    await page.goto(collection ? '/kolekcja?r=2026' : exchangeUrl);
    if (collection) await page.getByRole('button', { name: 'Widok kompaktowy' }).click();
    const tiles = page.locator('app-flyer-tile.compact');
    await expect(tiles).toHaveCount(data.length);
    const positions = await tiles.evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().left));
    const nextRow = positions.findIndex((left, i) => i > 0 && left < positions[i - 1]);
    expect(positions[nextRow]).toBe(positions[0]);
    const comment = tiles.first().locator('app-flyer-comment button');
    const panel = page.getByRole('dialog', { name: 'Informacje o ulotce' });
    await expect(comment).toHaveAttribute('aria-expanded', 'false');
    await expect(comment.locator('.pi-info-circle')).toBeVisible();
    await expect(tiles.nth(1).locator('app-flyer-comment button')).toBeEnabled();
    await expect(tiles.nth(2).locator('app-flyer-comment')).toHaveCount(0);
    await expect(tiles.nth(2).locator('time')).toHaveText('2026-12-01');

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
    await comment.locator('time').hover();
    await expect(panel).toHaveText(note + ' • Festiwal');
    expect(await positionsOfDates()).toEqual(before);
    await page.mouse.move(0, 0);
    await expect(panel).toBeHidden();
    await comment.press('Enter');
    await expect(panel).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    expect(api.calls(endpoint)).toHaveLength(1);
  });
}

test('exchange keeps all film links, saves a status and updates the member count', async ({ page, api }) => {
  const payload = { flyer: flyer._id, status: UserFlyerStatus.TRADE };
  api.respond('POST /user-flyer', {
    status: 201,
    json: {
      data: { ...payload, _id: '9'.repeat(24), user: user._id, flyerName: flyer.sortName },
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
  test('guests can read exchange comments without editing statuses', async ({ api, page }) => {
    api.role = null;
    api.respond('GET /user-flyer', { json: { data: [{ ...flyer, note, tags }], totalRecords: 1 } });
    await page.goto(exchangeUrl);
    const comment = page.locator('app-flyer-comment button');
    await comment.locator('.pi-info-circle').tap();
    await expect(page.getByRole('dialog', { name: 'Informacje o ulotce' })).toHaveText(note + ' • Festiwal');
    await expect(comment).toHaveAttribute('aria-expanded', 'true');
    await comment.tap();
    await expect(comment).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: 'Zmień status ulotki' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pokaż użytkowników według statusu' })).toBeVisible();
  });
});

test('exchange fits 18 flyers in three rows at Full HD and paginates without gaps', async ({ api, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const data = Array.from({ length: 19 }, (_, i) => ({ ...flyer, _id: String(i).padStart(24, '0') }));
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
