import { distributor, film, flyer, partner, user } from './data';
import { expect, test } from './fixtures';

const path = '/film/' + film._id;
const endpoint = 'GET /film-group' + path;

test('a single film keeps three compact releases side by side and counts shared flyers once', async ({ api, page }) => {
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
  const frames = page.locator('app-release-flyers');
  await expect(frames.last()).toContainText('wznowienie · Wersja 4K');
  const boxes = await frames.evaluateAll((items) =>
    items.map((item) => {
      const { left, right, top, width } = item.getBoundingClientRect();
      return { left, right, top, width };
    })
  );
  expect(boxes).toHaveLength(3);
  expect(boxes.every((box) => box.top === boxes[0].top && box.width < 330)).toBe(true);
  expect(boxes[1].left - boxes[0].right).toBeLessThan(20);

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
  const films = page.locator('section.film');
  const empty = films.first().locator('app-release-flyers');
  await expect(empty.first()).toHaveCSS('opacity', '0.5');
  await expect(empty.last()).toHaveCSS('opacity', '0.75');
  await expect(empty.getByRole('meter')).toHaveText('70%');
  await expect(page.getByText(/brak ulotki/i)).toHaveCount(0);
  await expect(films.first().locator('app-film-summary')).toHaveCSS('opacity', '0.75');
  await expect(films.nth(1).locator('app-film-summary')).toHaveCSS('opacity', '1');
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
