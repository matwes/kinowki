import type { Page } from '@playwright/test';

import { type CollectionFlyerDto, FlyerOrientation, UserFlyerStatus } from '@kinowki/shared';
import { partner, user } from './data';
import { expect, test } from './fixtures';

const memberNavigation = ['Ulotki', 'Filmy', 'Premiery', 'Dystrybutorzy', 'Kolekcja', 'Wymiana', 'Kontakt'];
const endpoint = 'GET /flyer/collection';
const statuses = [
  UserFlyerStatus.WANT,
  UserFlyerStatus.HAVE,
  UserFlyerStatus.TRADE,
  UserFlyerStatus.UNWANTED,
  undefined,
];

function album(count: number): CollectionFlyerDto[] {
  return Array.from({ length: count }, (_, i) => {
    const id = (i + 1).toString().padStart(24, '0');
    const title = 'Kino ' + (i + 1).toString().padStart(3, '0');
    const status = statuses[i % statuses.length];
    return {
      _id: id,
      film: { _id: id, title },
      filmCount: 1,
      filterName: title,
      sortName: title,
      sortDate: '2025-0' + ((i % 5) + 1) + '-01',
      images: ['front', 'back'].map((side) => ({
        original: '/' + id + '-' + side + '.jpg',
        thumbnail: '/thumb-' + id + '-' + side + '.jpg',
      })),
      have: status === UserFlyerStatus.HAVE ? [user._id] : [],
      trade: status === UserFlyerStatus.TRADE ? [user._id] : [partner._id],
      want: status === UserFlyerStatus.WANT ? [user._id] : [],
      userFlyer:
        status === undefined
          ? undefined
          : {
              _id: id,
              user: user._id,
              status,
              note: 'Moja notatka',
            },
    };
  });
}

function stat(page: Page, status: string) {
  return page.locator('button[data-status="' + status + '"]');
}

test('guest cannot open the collection or see its link in either menu', async ({ api, page }) => {
  api.role = null;
  await page.goto('/kolekcja?r=2025');
  await expect(page).toHaveURL(/\/ulotki$/);
  await expect(page.locator('app-large-flyer')).toBeVisible();
  await expect(page.locator('.top-bar-menu a[href="/kolekcja"]')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Otwórz menu' }).click();
  const menu = page.locator('.drawer');
  await expect(menu.locator('a[href="/wymiana"]')).toBeVisible();
  await expect(menu.locator('a[href="/kolekcja"]')).toHaveCount(0);
  expect(api.calls(endpoint)).toHaveLength(0);
});

for (const role of ['user', 'admin'] as const) {
  test(role + ' can open a collection link and loses access on logout', async ({ api, page }) => {
    api.role = role;
    api.respond(endpoint, { json: { data: album(5), totalRecords: 5 } });
    await page.goto('/kolekcja?r=2025');
    await expect(page.locator('app-flyer-tile')).toHaveCount(5);
    await expect(stat(page, 'have')).toContainText('2');
    const menu = page.locator('.top-bar-menu');
    await expect(menu.locator('a[href="/kolekcja"]')).toBeVisible();

    await menu.getByRole('button', { name: user.name }).click();
    await page.getByText('Wyloguj', { exact: true }).click();
    await expect(page).toHaveURL(/\/ulotki$/);
    await expect(page.locator('app-collection')).toHaveCount(0);
    await expect(menu.locator('a[href="/kolekcja"]')).toHaveCount(0);
  });
}

test('a user can reach the collection from the tablet menu between distributors and exchange', async ({
  api,
  page,
}) => {
  api.role = 'user';
  await page.setViewportSize({ width: 960, height: 768 });
  api.respond(endpoint, { json: { data: [], totalRecords: 0 } });
  await page.goto('/kontakt');
  await page.getByRole('button', { name: 'Otwórz menu' }).click();
  const menu = page.locator('.drawer');
  await expect(menu.locator('nav a')).toHaveText(memberNavigation);
  await menu.getByRole('link', { name: 'Kolekcja' }).click();
  await expect(page).toHaveURL(/\/kolekcja/);
  await expect(menu).toBeHidden();
  await expect(page.locator('.collection-header')).toBeInViewport();
  await expect(stat(page, 'all')).toContainText('0');
  expect(api.calls(endpoint)).toHaveLength(1);
});

test('remembers the chosen sort per account without saving a sort from a link', async ({ api, page }) => {
  const response = { json: { data: album(5), totalRecords: 5 } };
  api.respond(endpoint, ...Array.from({ length: 6 }, () => response));
  const sort = page.locator('#collection-sort');
  const firstTitle = page.locator('app-flyer-tile .film-link').first();
  await page.goto('/kolekcja');
  await sort.click();
  await page.getByRole('option', { name: 'Od najnowszej' }).click();
  await expect(firstTitle).toHaveText('Kino 005');
  await page.locator('.top-bar-menu a[href="/kolekcja"]').click();
  await expect(page).toHaveURL(/\/kolekcja$/);
  await expect(sort).toContainText('Od najnowszej');
  expect(api.calls(endpoint)).toHaveLength(1);

  await page.goto('/kolekcja?r=2024');
  await expect(sort).toContainText('Od najnowszej');
  await expect(firstTitle).toHaveText('Kino 005');
  await page.goto('/kolekcja?r=2025&sort=oldest');
  await expect(sort).toContainText('Od najstarszej');

  api.respond('GET /auth/check', { json: { ...user, ...partner } });
  await page.goto('/kolekcja');
  await expect(sort).toContainText('Alfabetycznie A–Z');
  await page.goto('/kolekcja');
  await expect(sort).toContainText('Od najnowszej');
  await sort.click();
  await page.getByRole('option', { name: 'Alfabetycznie A–Z' }).click();
  await expect(firstTitle).toHaveText('Kino 001');
  await page.goto('/kolekcja');
  await expect(sort).toContainText('Alfabetycznie A–Z');
});

test('the collection restores local filters and fetches new data only when the year changes', async ({ api, page }) => {
  const data = album(5);
  api.respond(endpoint, { json: { data, totalRecords: data.length } }, { json: { data: [], totalRecords: 0 } });
  await page.goto('/kolekcja?r=2025&status=want&sort=oldest&m=1&tytul=Kino');
  const titles = page.locator('app-flyer-tile .film-link');
  await expect(titles).toHaveText(['Kino 001']);
  await expect(page.locator('.top-bar-menu nav a')).toHaveText(memberNavigation);
  await expect(page.locator('#collection-year')).toContainText('2025');
  await expect(page.locator('#collection-sort')).toContainText('Od najstarszej');
  await expect(stat(page, 'want')).toHaveAttribute('aria-pressed', 'true');
  await expect(stat(page, 'all')).toContainText('5');
  await expect(stat(page, 'have')).toContainText('2');
  await expect(stat(page, 'trade')).toContainText('1');
  await expect(page.locator('.completion')).toContainText('40%');
  const search = page.getByPlaceholder('Szukaj wg tytułu...');
  await expect(search).toHaveValue('Kino');
  await stat(page, 'all').click();
  await expect(page).not.toHaveURL(/status=/);
  await expect(titles).toHaveText(['Kino 001']);
  await page.locator('#collection-month').click();
  await page.getByRole('option').first().click();
  await expect(titles).toHaveCount(5);
  await page.locator('#collection-sort').click();
  await page.getByRole('option', { name: 'Od najnowszej' }).click();
  await expect(titles.first()).toHaveText('Kino 005');
  await expect(page).toHaveURL(/sort=newest/);
  await search.fill('004');
  await expect(titles).toHaveText(['Kino 004']);
  await expect(page).toHaveURL(/tytul=004/);
  await page.goBack();
  await expect(titles).toHaveCount(5);
  expect(api.calls(endpoint)).toHaveLength(1);
  await page.getByRole('button', { name: 'Poprzedni rok' }).click();
  await expect(page).toHaveURL(/r=2024/);
  await expect(stat(page, 'all')).toContainText('0');
  await expect(titles).toHaveCount(0);
  expect(api.calls(endpoint).map((request) => Object.fromEntries(new URL(request.url()).searchParams))).toEqual([
    { year: '2025', first: '0' },
    { year: '2024', first: '0' },
  ]);
});

test('both densities size scans for two A6 sides and stack wide scans of a folded portrait flyer', async ({
  api,
  page,
}) => {
  const data = album(3);
  data[1].images = data[1].images.slice(0, 1);
  data[2].orientation = FlyerOrientation.PORTRAIT;
  await page.route('**/*003-*.mini.webp', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="120"/>',
    })
  );
  api.respond(endpoint, { json: { data, totalRecords: data.length } });
  await page.goto('/kolekcja?r=2025');
  const scans = page.locator('app-flyer-tile .scans');
  await expect(scans).toHaveCount(3);
  for (const compact of [false, true]) {
    const view = compact ? 'Małe ulotki' : 'Średnie ulotki';
    const button = page.getByRole('button', { name: view });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('app-flyer-tile.small')).toHaveCount(compact ? data.length : 0);
    await expect(scans.first().locator('img').first()).toHaveAttribute('src', /001-front\.mini\.webp$/);
    const [pair, postcard, bookmark] = await scans.evaluateAll((elements) =>
      elements.map((el) => el.getBoundingClientRect().height)
    );
    const side = await scans
      .first()
      .locator('img')
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
    expect(side).toBeGreaterThan(0);
    expect(Math.abs(pair - (side * 148) / 105)).toBeLessThan(1);
    expect(postcard).toBeCloseTo(pair, 0);
    expect(bookmark).toBeCloseTo(pair, 0);
    if (compact) {
      const margins = await page
        .locator('app-flyer-tile.small')
        .first()
        .evaluate((tile) => {
          const scan = tile.querySelector('.scans');
          const count = tile.querySelector('.users span');
          if (!scan || !count) throw new Error('Missing scan or user count');
          const bounds = tile.getBoundingClientRect();
          return {
            left: scan.getBoundingClientRect().left - bounds.left,
            right: bounds.right - count.getBoundingClientRect().right,
          };
        });
      expect(Math.abs(margins.left - margins.right)).toBeLessThan(4);
    }
    const images = scans.last().locator('img');
    await expect(images.first()).toHaveCSS('object-position', '50% 100%');
    await expect(images.last()).toHaveCSS('object-position', '50% 0%');
  }
  expect(api.calls(endpoint)).toHaveLength(1);
  await expect(page.locator('app-flyer-tile .title')).toHaveCount(0);
  await expect(page.locator('app-flyer-tile time')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Szczegóły ulotki' })).toHaveCount(data.length);
  await scans.nth(1).locator('.p-image-preview-mask').click();
  await expect(page.locator('.p-image-original')).toBeInViewport();
});

async function selectStatus(page: Page, status: UserFlyerStatus) {
  await page.getByRole('button', { name: 'Zmień status ulotki' }).click();
  const draft = page.locator('.p-popover form');
  await draft.locator('.p-togglebutton').nth(status).click();
  return draft.locator('button[type="submit"]');
}

test('legacy trades start checked and changing just the checkbox updates ownership in both directions', async ({
  api,
  page,
}) => {
  const data = album(5);
  const target = data[2];
  const saved = { ...target.userFlyer, flyer: target._id, flyerName: target.sortName };
  const statuses = { have: [], trade: [user._id], want: [] };
  const path = 'PUT /user-flyer/' + target._id;
  api.respond(endpoint, { json: { data, totalRecords: data.length } });
  api.respond(
    path,
    { json: { data: { ...saved, inCollection: false }, statuses: { ...statuses, tradeOnlyCount: 1 } } },
    { json: { data: saved, statuses } }
  );
  await page.goto('/kolekcja?r=2025&status=trade');
  const open = page.getByRole('button', { name: 'Zmień status ulotki' });
  const owners = page.getByRole('button', { name: 'Pokaż użytkowników według statusu' });
  const form = page.locator('.p-popover form');
  const checkbox = form.getByRole('checkbox', { name: 'Uwzględnij w kolekcji' });
  const save = form.locator('button[type="submit"]');
  await open.click();
  await expect(checkbox).toBeChecked();
  await form.locator('.p-togglebutton').nth(UserFlyerStatus.HAVE).click();
  await expect(checkbox).toHaveCount(0);
  await form.locator('.p-togglebutton').nth(UserFlyerStatus.TRADE).click();
  await form.getByText('Uwzględnij w kolekcji').click();
  await expect(checkbox).not.toBeChecked();
  await save.click();
  await expect(stat(page, 'have')).toContainText('1');
  await expect(stat(page, 'trade')).toContainText('1');
  await expect(page.locator('.completion')).toContainText('20%');
  await expect(owners).toHaveText('0');
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await open.click();
  await expect(checkbox).not.toBeChecked();
  await form.getByText('Uwzględnij w kolekcji').click();
  await save.click();
  await expect(owners).toHaveText('1');
  await expect(page.locator('.completion')).toContainText('40%');
  expect(api.calls(path).map((request) => request.postDataJSON())).toEqual([
    { inCollection: false },
    { inCollection: true },
  ]);
  expect(api.calls(endpoint)).toHaveLength(1);
});

test.describe('editing a collection status', () => {
  const data = album(5);
  const target = data[0];
  const path = '/user-flyer/' + target._id;
  const update = 'PUT ' + path;
  test.beforeEach(async ({ api }) => {
    api.respond(endpoint, { json: { data, totalRecords: data.length } });
    api.respond(update, {
      json: {
        data: { ...target.userFlyer, flyer: target._id, flyerName: target.sortName, status: UserFlyerStatus.HAVE },
        statuses: { have: [user._id], trade: [partner._id], want: [] },
      },
    });
  });
  test('preserves notes, updates stats and re-applies the active filter without a reload', async ({ api, page }) => {
    await page.goto('/kolekcja?r=2025&status=want');
    const card = page.locator('app-flyer-tile');
    await expect(card).toHaveCount(1);
    expect(api.calls('GET /user/names')).toHaveLength(0);
    await card.getByRole('button', { name: 'Pokaż użytkowników według statusu' }).click();
    await expect(page.locator('.flyer-users')).toContainText(partner.name);
    await page.keyboard.press('Escape');
    const save = await selectStatus(page, UserFlyerStatus.HAVE);
    await expect(page.locator('.p-popover textarea')).toHaveValue('Moja notatka');
    await save.click();
    await expect(card).toHaveCount(0);
    await expect(stat(page, 'have')).toContainText('3');
    await expect(stat(page, 'want')).toContainText('0');
    await expect(page.locator('.completion')).toContainText('60%');
    await stat(page, 'have').click();
    await expect(card).toHaveCount(3);
    await card.first().getByRole('button', { name: 'Zmień status ulotki' }).click();
    await expect(page.locator('.p-popover textarea')).toHaveValue('Moja notatka');
    expect(api.calls(update).map((request) => request.postDataJSON())).toEqual([
      { status: UserFlyerStatus.HAVE, note: 'Moja notatka' },
    ]);
    expect(api.calls(endpoint)).toHaveLength(1);
    expect(api.calls('GET /user/names')).toHaveLength(1);
  });

  test('a status saved while its card is filtered out is included in the year totals', async ({ api, page }) => {
    let resume: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      resume = resolve;
    });
    await page.route('**' + path, async (route) => {
      if (route.request().method() === 'PUT') await pending;
      await route.fallback();
    });
    await page.goto('/kolekcja?r=2025&status=want');
    const mark = await selectStatus(page, UserFlyerStatus.HAVE);
    try {
      await mark.click();
      await expect(mark).toBeDisabled();
      await stat(page, 'unmarked').click();
      await expect(page.locator('.film-link')).toHaveText(['Kino 005']);
      await expect(stat(page, 'have')).toContainText('2');
    } finally {
      resume();
    }
    await expect(stat(page, 'have')).toContainText('3');
    await stat(page, 'have').click();
    await expect(page.locator('.film-link')).toHaveText(['Kino 001', 'Kino 002', 'Kino 003']);
    expect(api.calls(update)).toHaveLength(1);
    expect(api.calls(endpoint)).toHaveLength(1);
  });
});

test('mobile remembers density and lets the user retry a failed status update', async ({ api, page }) => {
  await page.setViewportSize({ width: 375, height: 720 });
  const flyer = album(5)[4];
  const response = { json: { data: [flyer], totalRecords: 1 } };
  const payload = { flyer: flyer._id, status: UserFlyerStatus.TRADE };
  api.respond(endpoint, response, response);
  api.respond(
    'POST /user-flyer',
    { status: 503, json: { code: 'INTERNAL_ERROR' } },
    {
      status: 201,
      json: {
        data: { ...payload, _id: flyer._id, user: user._id, flyerName: flyer.sortName },
        statuses: { have: [], trade: [user._id, partner._id], want: [] },
      },
    }
  );
  await page.goto('/kolekcja?r=2025');
  const compact = page.getByRole('button', { name: 'Małe ulotki' });
  await compact.click();
  await page.reload();
  await expect(compact).toHaveAttribute('aria-pressed', 'true');
  const save = await selectStatus(page, UserFlyerStatus.TRADE);
  await save.click();
  const error = page.locator('.p-popover [role="alert"]');
  await expect(error).toBeVisible();
  await expect(stat(page, 'unmarked')).toContainText('1');
  await save.click();
  await expect(page.locator('app-flyer-tile app-user-flyer-status-button .pi-arrow-right-arrow-left')).toBeVisible();
  await expect(error).toBeHidden();
  await expect(stat(page, 'unmarked')).toContainText('0');
  await expect(stat(page, 'have')).toContainText('1');
  expect(api.calls('POST /user-flyer').map((request) => request.postDataJSON())).toEqual([payload, payload]);
});

test('a year spanning two pages includes the final flyer in filters and totals', async ({ page, api }) => {
  const data = album(501);
  api.respond(
    endpoint,
    ...[data.slice(0, 500), data.slice(500)].map((chunk) => ({
      json: { data: chunk, totalRecords: data.length },
    }))
  );
  await page.goto('/kolekcja?r=2025&tytul=501');
  await expect(page.locator('app-flyer-tile .film-link')).toHaveText(['Kino 501']);
  await expect(stat(page, 'all')).toContainText('501');
  expect(api.calls(endpoint).map((request) => new URL(request.url()).searchParams.get('first'))).toEqual(['0', '500']);
});

// Record browser timings against the local API and SVG fixtures. Assert work, never machine-dependent durations.
async function rendered(page: Page, count: number, last = false) {
  await page.waitForFunction(
    ({ count, last }) => {
      const slots = document.querySelectorAll('.collection-grid > .slot');
      if (slots.length !== count) return false;
      const scans = slots[last ? count - 1 : 0].querySelectorAll('img');
      return scans.length === 2 && Array.from(scans).every((image) => image.naturalWidth);
    },
    { count, last }
  );
  return page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return {
      ms: Math.round(performance.now()),
      cards: document.querySelectorAll('app-flyer-tile').length,
      scans: performance.getEntriesByType('resource').filter((entry) => entry.name.endsWith('.mini.webp')).length,
    };
  });
}

for (const count of [350, 500]) {
  for (const mobile of [false, true]) {
    const device = mobile ? 'mobile' : 'desktop';
    test(device + ' lazily renders and filters ' + count + ' flyers locally', async ({ api, page }) => {
      if (mobile) await page.setViewportSize({ width: 375, height: 720 });
      api.respond(endpoint, { json: { data: album(count), totalRecords: count } });
      await page.goto('/kolekcja?r=2025');
      const initial = await rendered(page, count);
      expect(initial.cards).toBeLessThan(count / 2);
      expect(initial.scans).toBeGreaterThan(0);
      expect(initial.scans).toBeLessThan(count);
      const header = page.locator('.collection-header');
      await expect(header).toBeInViewport({ ratio: 0.99 });
      const scroll = page.locator('.collection-scroll');
      expect(await scroll.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
      const start = await scroll.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        return performance.now();
      });
      const bottom = await rendered(page, count, true);
      await expect(page.locator('.slot:last-child .film-link')).toHaveText('Kino ' + count);
      if (mobile) await expect(header).not.toBeInViewport();
      else await expect(header).toBeInViewport({ ratio: 0.99 });
      await scroll.evaluate((el) => (el.scrollTop = 0));
      await expect(header).toBeInViewport({ ratio: 0.99 });
      const filterStart = await stat(page, 'want').evaluate((button: HTMLButtonElement) => {
        const t = performance.now();
        button.click();
        return t;
      });
      const filtered = await rendered(page, count / 5);
      await expect(page).toHaveURL(/status=want/);
      expect(api.calls(endpoint)).toHaveLength(1);
      expect(api.calls('GET /user/names')).toHaveLength(0);
      console.log({
        device,
        count,
        initial,
        jumpMs: Math.round(bottom.ms - start),
        filterMs: Math.round(filtered.ms - filterStart),
        requests: api.calls(endpoint).length,
      });
    });
  }
}

test('clearing an empty collection search preserves year, density and sort', async ({ api, page }) => {
  const data = album(5);
  api.respond(endpoint, { json: { data, totalRecords: data.length } });
  await page.goto('/kolekcja?r=2025&status=want&m=4&tytul=Brak&sort=newest');
  await page.getByRole('button', { name: 'Małe ulotki' }).click();
  const empty = page.locator('app-empty-flyers');
  await expect(empty).toContainText('Nie znaleziono pasujących ulotek');
  await empty.getByRole('button', { name: 'Wyczyść filtry' }).click();
  await expect(page.locator('.collection-grid.small .slot')).toHaveCount(5);
  await expect(page.getByRole('searchbox')).toHaveValue('');
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({ r: '2025', sort: 'newest' });
  expect(api.calls(endpoint)).toHaveLength(1);
});
