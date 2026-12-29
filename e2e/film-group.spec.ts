import { distributor, film, flyer, partner, user } from './data';
import { expect, test } from './fixtures';

const path = '/film/' + film._id;
const endpoint = 'GET /film-group' + path;

test('a single film shows each flyer once with its dates and shares status updates with the list', async ({
  api,
  page,
}) => {
  const first = film.releases[0];
  const owned = {
    ...first.flyers[0],
    _id: '8'.repeat(24),
    userFlyer: { _id: '7'.repeat(24), user: user._id, status: 0 },
  };
  const third = {
    ...first,
    _id: '3'.repeat(24),
    date: '2026-12-03',
    releaseType: 4,
    note: 'Wersja 4K',
    flyers: [owned],
  };
  api.respond(endpoint, {
    json: {
      data: {
        group: { id: film._id, name: film.title, virtual: true },
        films: [{ ...film, releases: [...film.releases, third] }],
      },
    },
  });
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto(path);
  const header = page.locator('app-film header');
  await expect(header).toContainText('1 film · 3 premiery · 2 ulotki');
  await expect(header).toContainText('1 / 2');
  const cards = page.locator('app-gallery-flyer');
  await expect(cards).toHaveCount(2);
  await expect(cards.first().locator('time')).toHaveCount(2);
  await expect(cards.last()).toContainText('wznowienie · Wersja 4K');
  expect(api.calls('GET /flyer/' + flyer._id + '/passport')).toHaveLength(0);

  api.respond('POST /user-flyer', {
    status: 201,
    json: {
      data: { _id: '9'.repeat(24), flyer: flyer._id, user: user._id, status: 1, flyerName: film.title },
      statuses: { have: [partner._id], trade: [user._id], want: [] },
    },
  });
  await page.getByRole('button', { name: 'Zmień status ulotki' }).first().click();
  const draft = page.locator('.p-popover form');
  await draft.locator('.p-togglebutton').nth(1).click();
  await draft.locator('button[type="submit"]').click();
  await expect(header).toContainText('2 / 2');
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  const frames = page.locator('app-release-flyers');
  await expect(frames).toHaveCount(3);
  await expect(frames.last()).toContainText('wznowienie · Wersja 4K');
  await expect(frames.locator('.users')).toHaveText(['2', '2', '1']);
  expect(api.calls(endpoint)).toHaveLength(1);
});

test('a series distinguishes missing flyers from missing scans on desktop and mobile', async ({ api, page }) => {
  api.role = null;
  const [first, second] = film.releases;
  const past = {
    ...first,
    date: '2000-01-02',
    note: 'Wersja odrestaurowana z dodatkowym materiałem i długą notatką',
    flyers: [],
  };
  const future = {
    ...second,
    date: '2099-01-02',
    flyers: [],
    distributors: [{ ...distributor, pastReleasesCount: 10, flyerProbability: 70 }],
  };
  const cards = Array.from({ length: 4 }, (_, index) => ({
    ...first.flyers[0],
    _id: String(index).repeat(24),
    images: [],
  }));
  api.respond(endpoint, {
    json: {
      data: {
        group: { id: '6'.repeat(24), name: 'Cykl', virtual: false },
        films: [
          { ...film, year: 2000, releases: [past, future] },
          { ...film, _id: '2'.repeat(24), title: 'Kino II', releases: [{ ...first, flyers: cards }] },
          { ...film, _id: '3'.repeat(24), title: 'Kino III', releases: [] },
        ],
      },
    },
  });
  await page.goto(path);
  await expect(page.locator('app-film h1')).toHaveText('Cykl');
  await expect(page.locator('app-film header')).toContainText('2000 – 2026');
  await expect(page.locator('app-film header')).toContainText('3 filmy · 3 premiery · 4 ulotki');
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByText('Brak ulotek do tego filmu.')).toBeVisible();
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  const films = page.locator('section.film-row');
  const empty = films.first().locator('app-release-flyers');
  await expect(empty.first()).toHaveCSS('opacity', '0.5');
  await expect(empty.last()).toHaveCSS('opacity', '0.75');
  await expect(empty.getByRole('meter')).toHaveText('70%');
  await expect(page.getByText(/brak ulotki/i)).toHaveCount(0);
  await expect(films.first().locator('.intro')).toHaveCSS('opacity', '0.75');
  await expect(films.nth(1).locator('.intro')).toHaveCSS('opacity', '1');
  await expect(films.nth(1).locator('app-release-flyers')).toHaveCSS('opacity', '1');
  await expect(page.getByText('brak skanów')).toHaveCount(4);
  await expect(page.getByText('Brak premier')).toBeVisible();
  for (const width of [1440, 768, 375, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const overflow = await page
      .locator('app-film, app-release-flyers, app-flyer-tile')
      .evaluateAll((nodes) => nodes.map((node) => node.scrollWidth - node.clientWidth));
    expect(Math.max(...overflow)).toBeLessThanOrEqual(1);
  }
});

test('series keep scans readable when the year moves next to the film title', async ({ api, page }) => {
  const first = film.releases[0];
  const cards = ['1', '2'].map((id) => ({
    ...first.flyers[0],
    _id: id.repeat(24),
    images: [{ original: '/front.jpg' }, { original: '/back.jpg' }],
  }));
  api.respond(endpoint, {
    json: {
      data: {
        group: { id: '6'.repeat(24), name: 'Cykl', virtual: false },
        films: [film, { ...film, _id: '2'.repeat(24), title: 'Kino II', releases: [{ ...first, flyers: cards }] }],
      },
    },
  });
  await page.goto(path);
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  const row = page.getByRole('region', { name: 'Kino II' });
  const scans = row.locator('.scans');
  await expect(scans).toHaveCount(2);
  for (const width of [820, 801, 768, 667, 567, 565, 375, 320]) {
    await page.setViewportSize({ width, height: 754 });
    const [left, right] = await scans.evaluateAll((items) =>
      items.map((item) => {
        const { width, top } = item.getBoundingClientRect();
        return { width, top };
      })
    );
    expect(Math.min(left.width, right.width), 'Scan area at ' + width + 'px').toBeGreaterThan(75);
    expect(left.top).toBe(right.top);
  }
});

test('gallery selects linked film, stacks wide scans and remembers the chosen view', async ({ api, page }) => {
  const first = film.releases[0];
  const wide = {
    ...first.flyers[0],
    note: 'Wersja A',
    type: 4,
    images: [{ original: '/wide.jpg' }, { original: '/wide-back.jpg' }],
  };
  const sticker = { ...wide, _id: '8'.repeat(24), note: '', type: 10, images: [{ original: '/front.jpg' }] };
  const data = {
    group: { id: '6'.repeat(24), name: 'Seria', virtual: false },
    films: [
      { ...film, _id: '5'.repeat(24), year: 2020, title: 'Poprzednik', flyerCount: 0, releases: [] },
      { ...film, flyerCount: 2, releases: [{ ...first, flyers: [wide, sticker] }] },
    ],
  };
  const response = { json: { data } };
  api.respond(endpoint, response, response, response);
  await page.route('**/wide*.jpg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="130"></svg>',
    })
  );
  await page.goto(path);
  const cards = page.locator('app-gallery-flyer');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Wersja A');
  await expect(page.getByRole('button', { name: 'Obie strony' })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.first().locator('img')).toHaveCount(2);
  const pair = cards.first().locator('app-flyer-scans');
  await expect(pair).toHaveClass(/stacked/);
  await expect(cards.last().locator('img')).toHaveCount(1);
  await expect(cards.last()).not.toContainText(/brak skan/i);
  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    const boxes = await pair.locator('img').evaluateAll((imgs) => imgs.map((img) => img.getBoundingClientRect()));
    expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom);
    expect(boxes[0].width).toBeGreaterThan(250);
    expect(await page.locator('app-film').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await page.getByRole('button', { name: 'Awers' }).click();
  await expect(cards.first().locator('img')).toHaveCount(1);
  await expect(cards.first().locator('img')).toHaveAttribute('src', /wide\.jpg$/);
  await page.getByRole('button', { name: 'Rewers' }).click();
  await expect(cards.first().locator('img')).toHaveCount(1);
  await expect(cards.first().locator('img')).toHaveAttribute('src', /wide-back.jpg$/);
  await expect(cards.last().locator('img')).toHaveAttribute('src', /front.jpg$/);
  await page.getByRole('button', { name: 'Poprzedni film' }).click();
  await expect(page.getByText('Brak premier')).toBeVisible();
  await page.getByRole('button', { name: 'Następny film' }).click();
  await expect(cards).toHaveCount(2);
  expect(api.calls(endpoint)).toHaveLength(1);
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await page.reload();
  await expect(page.locator('.film-row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Kino', exact: true }).click();
  await expect(cards).toHaveCount(2);
  await page.reload();
  await expect(cards).toHaveCount(2);
});
