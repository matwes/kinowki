import type { Page } from '@playwright/test';

import { distributor, film, flyer, offer, partner, releases, sizeIds, sizes } from './data';
import { expect, test } from './fixtures';

async function fixSnapshotFont(page: Page) {
  // Playwright's Linux dependencies include Liberation Sans. Pin only the font for pixel comparisons.
  await page.addStyleTag({ content: 'html { font-family: "Liberation Sans", Arial, sans-serif }' });
  await page.evaluate(() => document.fonts.ready);
}

for (const path of ['ulotki', 'wymiana']) {
  test(path + ' keeps the borderless paginator fully visible', async ({ page }) => {
    await page.goto('/' + path);
    if (path === 'wymiana') {
      await page.getByRole('button', { name: 'Ulotki w kolekcji Olek: 7' }).click();
    }
    const paginator = page.locator('.p-dataview-paginator-bottom');
    await expect(paginator).toContainText('1-1 z 1');
    await expect(paginator).toBeInViewport({ ratio: 0.99 });
    await expect(paginator).toHaveCSS('border-top-width', '0px');
    if (path === 'ulotki') {
      await expect(page.locator('.p-dataview-header')).toHaveCSS('padding-top', '0px');
    }
  });
}

for (const width of [1920, 1024, 375]) {
  test('flyer filters stay in place as results shrink at ' + width + 'px', async ({ api, page }) => {
    await page.setViewportSize({ width, height: 900 });
    const data = Array.from({ length: 10 }, (_, i) => ({ ...flyer, _id: String(i).repeat(24) }));
    api.respond(
      'GET /flyer',
      { json: { data, totalRecords: data.length } },
      { json: { data: [flyer], totalRecords: 1 } },
      { json: { data: [], totalRecords: 0 } }
    );
    await page.goto('/ulotki');
    const cards = page.locator('app-large-flyer');
    const search = page.getByPlaceholder('Szukaj wg tytułu...');
    const positions = () =>
      page.locator('.filter-bar > *').evaluateAll((controls) =>
        controls.map((control) => {
          const { x, y } = control.getBoundingClientRect();
          return [x, y];
        })
      );
    await expect(cards).toHaveCount(data.length);
    const initial = await positions();
    expect(initial.length).toBeGreaterThan(1);
    await search.fill('21 gr');
    await expect(cards).toHaveCount(1);
    expect(await positions()).toEqual(initial);
    await search.fill('brak wyników');
    await expect(page.getByText('Nie znaleziono pasujących ulotek')).toBeVisible();
    expect(await positions()).toEqual(initial);
  });
}

test('calendar groups the month selector, weekly shortcuts and flyer filter', async ({ page }) => {
  await page.goto('/premiery?r=2026&m=12');
  const year = page.locator('#release-year .p-select-label');
  await expect(year).toHaveText('2026');
  await expect(page.locator('.releases-header nav button')).toHaveText('1–6');
  await fixSnapshotFont(page);
  await expect(page.locator('.releases-header')).toHaveScreenshot('calendar.png', { maxDiffPixelRatio: 0.005 });
});

test('mobile flyer list fits the viewport', async ({ api, page }) => {
  const second = { ...flyer.releases[1], film: { ...film, _id: '8'.repeat(24), title: 'Drugi film' } };
  const item = { ...flyer, releases: [flyer.releases[0], second] };
  api.respond('GET /flyer', { json: { data: [item], totalRecords: 1 } });
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto('/ulotki');
  const scans = page.locator('app-large-flyer app-flyer-scans');
  await expect(scans.locator('img')).toBeVisible();
  await expect(scans.locator('img')).toHaveJSProperty('complete', true);
  await expect(scans.locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/thumb.jpg');
  await expect(scans).toHaveText('HQ');
  await expect(page.locator('.p-dataview-paginator-bottom')).toBeInViewport({ ratio: 0.99 });
  await fixSnapshotFont(page);
  await expect(page).toHaveScreenshot('mobile-flyers.png', { maxDiffPixelRatio: 0.005 });
});

test('large flyers fit unfolded scans above each other without changing the A6 frame', async ({ api, page }) => {
  const data = [
    { ...flyer, images: [{ original: '/front.jpg' }, { original: '/back.jpg' }] },
    {
      ...flyer,
      _id: '8'.repeat(24),
      images: [{ original: '/wide-front.jpg' }, { original: '/wide-back.jpg' }],
    },
  ];
  api.respond('GET /flyer', { json: { data, totalRecords: data.length } });
  await page.route('**/wide-*.jpg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="840" height="300"/>',
    })
  );
  await page.goto('/ulotki');
  const scans = page.locator('app-large-flyer app-flyer-scans');
  const regular = scans.first();
  const unfolded = scans.last();
  await expect(regular.locator('img').first()).toHaveJSProperty('naturalWidth', 100);
  await expect(unfolded.locator('img').first()).toHaveCSS('object-position', '50% 100%');
  const [normal, wide] = await scans.evaluateAll((frames) =>
    frames.map((frame) => ({
      height: frame.getBoundingClientRect().height,
      sides: Array.from(frame.querySelectorAll('img'), (img) => {
        const { width, height, left, right, top, bottom } = img.getBoundingClientRect();
        return { width, height, left, right, top, bottom };
      }),
    }))
  );
  expect(wide.height).toBeCloseTo(normal.height, 0);
  expect(normal.sides[1].left).toBeGreaterThan(normal.sides[0].right);
  const [front, back] = wide.sides;
  expect(back.top - front.bottom).toBeCloseTo(3, 0);
  expect(front.width).toBeGreaterThan(normal.sides[0].width * 1.9);
  expect(front.width / front.height).toBeCloseTo(2.8, 2);
});

test('large flyers infer orientation and blank-side proportions from the first available scan', async ({
  api,
  page,
}) => {
  const item = { ...flyer, orientation: null, images: [{ original: 'blank' }, { original: '/landscape.jpg' }] };
  api.respond('GET /flyer', { json: { data: [item], totalRecords: 1 } });
  await page.route('**/landscape.jpg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"/>',
    })
  );
  await page.goto('/ulotki');
  const scans = page.locator('app-large-flyer app-flyer-scans');
  await expect(scans.locator('img')).toHaveCSS('object-position', '50% 0%');
  await expect(scans.locator('.blank')).toHaveCSS('--ratio', '3');
  await expect(scans).toHaveText('');
});

test('large flyers align scans and actions across different releases and overflowing notes', async ({ api, page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const note = 'Wydanie specjalne z informacją o przedsprzedaży i inną wersją rewersu';
  const data = Array.from({ length: 7 }, (_, index) => ({
    ...flyer,
    _id: String(index).repeat(24),
    releases: index === 0 ? flyer.releases : flyer.releases.slice(0, 1),
    size: sizeIds.a6,
    note: index === 1 ? note : null,
    kindNote: index === 1 ? 'Dodatkowe informacje o dystrybucji na zamkniętym pokazie' : null,
    tags: index === 1 ? [{ _id: '8'.repeat(24), name: 'Festiwal' }] : [],
  }));
  api.respond('GET /flyer', { json: { data, totalRecords: data.length } });
  api.role = null;
  await page.goto('/ulotki');
  const tiles = page.locator('app-large-flyer');
  await expect(tiles).toHaveCount(data.length);
  await expect(tiles.first().getByRole('link', { name: 'Kino' })).toHaveCount(1);
  await expect(tiles.first().getByRole('link', { name: 'Dystrybucja' })).toHaveCount(1);
  const more = tiles.nth(1).getByRole('button', { name: /Pokaż paszport/ });
  await expect(more).toHaveText('+2');
  await expect(tiles.nth(1).getByText(note)).toBeHidden();
  await more.click();
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  await expect(panel.getByText(note)).toBeVisible();
  await panel.getByRole('button', { name: 'Zamknij paszport' }).click();
  await expect(more).toBeFocused();
  await expect(panel).toBeHidden();
  await expect(tiles.nth(1)).toContainText('Festiwal');
  await expect(tiles.nth(1)).toContainText('A6');
  await expect(tiles.getByRole('button', { name: /Edytuj|Usuń|Zmień status/ })).toHaveCount(0);

  const scans = await tiles.locator('app-flyer-scans').evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    })
  );
  expect(scans.filter(({ y }) => y === scans[0].y)).toHaveLength(5);
  expect(scans[5].x).toBe(scans[0].x);
  expect(scans[0].height).toBeCloseTo(((scans[0].width - 3) * 148) / 210, 1);
  const users = tiles.getByRole('button', { name: 'Pokaż użytkowników według statusu' });
  const tops = await users.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().y));
  expect(tops[0]).toBe(tops[1]);
  await users.first().click();
  await expect(page.locator('.flyer-users')).toContainText('Olek');
  expect(api.calls('GET /flyer')).toHaveLength(1);
});

test('four films share one heading without shrinking either row of scans', async ({ api, page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const titles = ['Zakochany Paryż', 'Życie jest muzyką', 'Śniadanie na Plutonie', 'Uśpione dziecko'];
  const premieres = titles.map((title, index) => ({
    ...flyer.releases[0],
    _id: String(index + 1).repeat(24),
    date: '2006-0' + (9 - index) + '-01',
    film: { ...film, _id: String(index + 1).repeat(24), title },
  }));
  const data = Array.from({ length: 10 }, (_, index) => ({
    ...flyer,
    _id: String(index).repeat(24),
    releases: premieres.slice(-1),
  }));
  const multiple = data.map((item, index) => (index === 6 ? { ...item, releases: premieres } : item));
  api.respond('GET /flyer', { json: { data, totalRecords: 10 } }, { json: { data: multiple, totalRecords: 10 } });
  await page.goto('/ulotki');
  const cards = page.locator('app-large-flyer');
  const scans = cards.locator('app-flyer-scans');
  const heights = () => scans.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
  await expect(scans).toHaveCount(10);
  const original = await heights();
  await page.reload();
  const tile = cards.nth(6);
  const more = tile.getByRole('button', { name: /Pokaż wszystkie filmy/ });
  await expect(more).toHaveText('+3');
  await expect(tile.locator('.film-link')).toHaveText(titles[3]);
  await expect(tile.locator('.film-link')).toHaveAttribute('href', '/film/' + premieres[3].film._id);
  await expect(tile.locator('time')).toHaveText('2006-06-01');
  expect(await heights()).toEqual(original);
  await more.click();
  const panel = page.getByRole('dialog', { name: 'Paszport ulotki' });
  await expect(panel.locator('.film-link')).toHaveText(titles);
  await panel.getByRole('button', { name: 'Zamknij paszport' }).click();
  await expect(more).toBeFocused();
  expect(api.calls('GET /flyer/' + data[6]._id + '/passport')).toHaveLength(0);
});

test('ten large flyers fit below the filters at Full HD and scroll when space runs out', async ({ api, page }) => {
  const data = Array.from({ length: 10 }, (_, index) => ({
    ...flyer,
    _id: String(index).repeat(24),
    images: [{ original: '/front.jpg' }, { original: '/back.jpg' }],
    releases: index % 5 === 0 ? flyer.releases : flyer.releases.slice(0, 1),
    size: sizeIds.a6,
    note: index % 5 === 1 ? 'Pocztówka z zestawu ulotek' : null,
  }));
  api.respond('GET /flyer', { json: { data, totalRecords: 90 } });
  await page.setViewportSize({ width: 1920, height: 940 });
  await page.goto('/ulotki');
  const cards = page.locator('app-large-flyer');
  await expect(cards).toHaveCount(10);
  const list = page.locator('.p-dataview-content');
  const overflow = () => list.evaluate((el) => el.scrollHeight - el.clientHeight);
  for (const height of [940, 900]) {
    await page.setViewportSize({ width: 1920, height });
    const tops = await cards.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(2);
    expect(tops[4]).toBe(tops[0]);
    expect(tops[5]).toBeGreaterThan(tops[0]);
    expect(await overflow()).toBe(0);
    await expect(cards.last().locator('.actions')).toBeInViewport({ ratio: 0.99 });
    await expect(page.locator('.p-dataview-paginator-bottom')).toBeInViewport({ ratio: 0.99 });
  }
  await page.setViewportSize({ width: 1920, height: 600 });
  expect(await overflow()).toBeGreaterThan(0);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards.last().locator('.actions')).toBeInViewport({ ratio: 0.99 });
});

const namedItem = { _id: '3'.repeat(24), name: 'Festiwal', revision: 0 };
for (const { url, path, rows = 10, data, scope = 'p-table', item = 'tr.table-row' } of [
  {
    url: '/ulotki',
    path: '/flyer',
    data: Array.from({ length: 10 }, (_, i) => ({ ...flyer, _id: String(i).repeat(24) })),
    scope: 'p-dataview',
    item: 'app-large-flyer',
  },
  { url: '/filmy', path: '/film', rows: 20, data: [film] },
  { url: '/dystrybutorzy', path: '/distributor', data: [distributor], scope: '.directory-list' },
  {
    url: '/dystrybutorzy?dystrybutor=' + distributor._id,
    path: '/release',
    data: [releases[0]],
    scope: '.directory-detail',
    item: 'article.table-row',
  },
  {
    url: '/wymiana?uzytkownik=' + partner._id + '&status=trade',
    path: '/user-flyer',
    rows: 18,
    data: [offer],
    scope: '.directory-detail',
    item: 'app-flyer-tile',
  },
  { url: '/admin/tagi', path: '/tag', data: [namedItem] },
  { url: '/admin/grupy', path: '/film-group', data: [namedItem] },
]) {
  test(path + ' keeps pagination visible while the next page is loading', async ({ api, page }) => {
    api.respond('GET ' + path, { json: { data, totalRecords: 51 } }, { json: { data, totalRecords: 52 } });
    await page.goto(url);
    const list = page.locator(scope);
    const report = list.locator('.p-paginator-current');
    await expect(report).toHaveText(`1-${rows} z 51`);
    await expect(list.locator(item)).toHaveCount(data.length);

    let resume: () => void = () => undefined;
    const pending = new Promise<void>((resolve) => {
      resume = resolve;
    });
    await page.route(
      (url) => url.pathname === path,
      async (route) => {
        await pending;
        await route.fallback();
      }
    );
    try {
      await list.locator('.p-paginator-next').click();
      await expect(list.locator(item)).toHaveCount(0);
      await expect(report).toHaveText(`${rows + 1}-${rows * 2} z 51`, { timeout: 1500 });
      const selected = list.locator('.p-paginator-page-selected');
      await expect(selected).toHaveText('2');
      await expect(selected).toBeInViewport();
    } finally {
      resume();
    }
    await expect(report).toHaveText(`${rows + 1}-${rows * 2} z 52`);
  });
}

test('size pagination switches rows locally without reloading the list', async ({ api, page }) => {
  api.sizes = Array.from({ length: 11 }, (_, i) => ({
    ...sizes[0],
    _id: String(i).padStart(24, '0'),
    name: 'Format ' + i,
  }));
  await page.goto('/admin/rozmiary');
  const report = page.locator('.p-paginator-current');
  await expect(report).toHaveText('1-10 z 11');
  await page.locator('.p-paginator-next').click();
  await expect(report).toHaveText('11-11 z 11');
  await expect(page.locator('tr.table-row')).toContainText('Format 10');
  expect(api.calls('GET /flyer-size/admin')).toHaveLength(1);
});

test('phone pagination keeps widely spaced touch targets on one line at both ends and in the middle', async ({
  api,
  page,
}) => {
  const response = { json: { data: [flyer], totalRecords: 9127 } };
  api.respond('GET /flyer', response, response, response);
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto('/ulotki');
  const pager = page.locator('p-paginator');
  const checkButtons = async (pages: string[]) => {
    await expect(pager.locator('.p-paginator-page:visible')).toHaveText(pages);
    const buttons = await pager
      .locator('button:visible')
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().toJSON()));
    expect(buttons).toHaveLength(pages.length + 4);
    for (const [index, button] of buttons.entries()) {
      expect(button.width).toBeGreaterThanOrEqual(44);
      expect(button.height).toBeGreaterThanOrEqual(44);
      expect(button.top).toBe(buttons[0].top);
      if (index) expect(button.left - buttons[index - 1].right).toBeGreaterThanOrEqual(4);
    }
    await expect(pager.locator('.p-paginator-last')).toBeInViewport({ ratio: 0.99 });
  };
  await checkButtons(['1', '2', '3']);
  await pager.locator('.p-paginator-page').nth(2).click();
  await checkButtons(['2', '3', '4']);
  await pager.locator('.p-paginator-last').click();
  await checkButtons(['911', '912', '913']);
  await page.setViewportSize({ width: 320, height: 680 });
  await checkButtons(['913']);
  await page.setViewportSize({ width: 520, height: 730 });
  await checkButtons(['909', '910', '911', '912', '913']);
});

for (const { url, path, row, header } of [
  { url: '/ulotki', path: '/flyer', row: flyer, header: '.filter-bar' },
  { url: '/filmy', path: '/film', row: film, header: '.filters' },
  { url: '/premiery?r=2026&m=12', path: '/release', row: releases[0], header: '.releases-header' },
  {
    url: '/dystrybutorzy?dystrybutor=' + distributor._id,
    path: '/release',
    row: releases[0],
    header: '.directory-detail header',
  },
  {
    url: '/wymiana?uzytkownik=' + partner._id + '&status=trade',
    path: '/user-flyer',
    row: offer,
    header: '.directory-detail header',
  },
]) {
  test(url + ' hides its header on mobile only and restores it when scrolling up', async ({ api, page }) => {
    const data = Array.from({ length: 10 }, (_, i) => ({ ...row, _id: String(i).repeat(24) }));
    api.respond('GET ' + path, { json: { data, totalRecords: data.length } });
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(url);
    const toolbar = page.locator(header);
    const viewport = page.locator(
      '[data-list-viewport]:visible, .p-datatable-table-container:visible, .p-dataview-content:visible'
    );
    await expect(toolbar).toBeInViewport({ ratio: 0.99 });
    await expect(viewport.locator('.table-row, app-large-flyer, .flyers-grid .slot')).toHaveCount(data.length);
    await viewport.evaluate((el) => (el.scrollTop = 240));
    await expect(toolbar).not.toBeInViewport();
    await viewport.evaluate((el) => (el.scrollTop -= 60));
    await expect(toolbar).toBeInViewport({ ratio: 0.99 });
    await viewport.evaluate((el) => (el.scrollTop = 250));
    await expect(toolbar).not.toBeInViewport();
    await page.setViewportSize({ width: 1100, height: 700 });
    await expect(toolbar).toBeInViewport({ ratio: 0.99 });
  });
}

test('focusing a hidden flyer filter at the end of the list restores it without hiding it again', async ({
  api,
  page,
}) => {
  const data = Array.from({ length: 10 }, (_, i) => ({ ...flyer, _id: String(i).repeat(24) }));
  api.respond('GET /flyer', { json: { data, totalRecords: data.length } });
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/ulotki');
  await expect(page.locator('app-large-flyer')).toHaveCount(data.length);
  const viewport = page.locator('.p-dataview-content');
  const search = page.getByPlaceholder('Szukaj wg tytułu...');
  await viewport.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(page.locator('.p-dataview-header')).not.toBeInViewport();
  await search.focus();
  await expect(search).toBeInViewport({ ratio: 0.99 });
  await expect(search).toBeFocused();
});

test('mobile flyer filters count only refinements and clear them without changing sort', async ({ api, page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const result = { json: { data: [flyer], totalRecords: 32 } };
  api.respond('GET /flyer', result, result, result);
  await page.goto('/ulotki?p=10&sort=3&nazwa=Kino&rozmiar=a6&typ=5&obieg=3&tag=' + namedItem._id);
  const bar = page.locator('.filter-bar');
  const toggle = bar.getByRole('button', { name: /Filtry 4/ });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(bar.locator('#flyer-filters')).toBeHidden();
  await expect(bar.getByRole('combobox', { name: 'Sortowanie' })).toContainText('Alfabetycznie');
  await toggle.click();
  await expect(bar.locator('#flyer-filters')).toBeVisible();
  expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await toggle.click();
  await bar.getByRole('button', { name: 'Wyczyść filtry' }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get('p') === '0' && !url.searchParams.has('nazwa'));
  await expect(bar.getByRole('searchbox')).toHaveValue('');
  await expect(bar.getByRole('button', { name: 'Filtry', exact: true })).toBeVisible();
  await expect
    .poll(() => {
      const request = api.calls('GET /flyer').at(-1);
      return request && Object.fromEntries(new URL(request.url()).searchParams);
    })
    .toEqual({ first: '0', rows: '10', sort: '3' });
  await page.goBack();
  await expect(toggle).toBeVisible();
  await expect(bar.getByRole('searchbox')).toHaveValue('Kino');
});
