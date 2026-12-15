import { type CollectionFlyerDto, type ExchangeFlyerDto, UserFlyerStatus } from '@kinowki/shared';

import { flyer, partner, user } from './data';
import { expect, test } from './fixtures';

const exchangeUrl = '/wymiana?uzytkownik=' + partner._id + '&status=trade';
const note = 'z tyłu SUPER PROMOCJA Vision Express, wydanie specjalne';
const tags = [{ _id: '3'.repeat(24), name: 'Festiwal' }];

for (const collection of [true, false]) {
  const view = collection ? 'collection' : 'exchange';
  test(view + ' keeps the grid and the first line fixed when revealing the comment', async ({ api, page }) => {
    await page.setViewportSize({ width: 1100, height: 920 });
    const data = Array.from({ length: 9 }, (_, i): CollectionFlyerDto | ExchangeFlyerDto => {
      const row = { ...flyer, _id: String(i).repeat(24), note: i === 0 ? note : 'naklejka', tags: i === 0 ? tags : [] };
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
    await expect(comment).toHaveAttribute('aria-expanded', 'false');
    await expect(comment).toHaveText(note + ' • Festiwal');
    expect(await comment.evaluate((el) => getComputedStyle(el, '::after').content)).toContain('…');
    await expect(tiles.nth(1).locator('app-flyer-comment button')).toBeDisabled();
    const layout = () =>
      comment.locator('span').evaluate((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        const first = range.getClientRects()[0];
        return [
          first.x,
          first.y,
          first.width,
          ...Array.from(
            document.querySelectorAll('app-flyer-tile, .scans, .actions'),
            (el) => el.getBoundingClientRect().y
          ),
        ];
      });
    const before = await layout();
    await comment.hover();
    await expect(comment).toHaveAttribute('aria-expanded', 'true');
    expect(await layout()).toEqual(before);
    expect(await comment.evaluate((el) => el.clientHeight >= el.scrollHeight)).toBe(true);
    await page.mouse.move(0, 0);
    await expect(comment).toHaveAttribute('aria-expanded', 'false');
    await comment.press('Enter');
    await expect(comment).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(comment).toHaveAttribute('aria-expanded', 'false');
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
    await comment.tap();
    await expect(comment).toHaveAttribute('aria-expanded', 'true');
    await comment.tap();
    await expect(comment).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: 'Zmień status ulotki' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pokaż użytkowników według statusu' })).toBeVisible();
  });
});
