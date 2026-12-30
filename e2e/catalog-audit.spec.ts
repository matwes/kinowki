import { distributor, film, flyer } from './data';
import { expect, test } from './fixtures';

const audit = 'GET /catalog-audit';
const item = { _id: flyer._id, kind: 'flyer', name: 'Wersja A', date: '2026-03-05' };
const empty = { json: { data: [], totalRecords: 0 } };

test('catalog audit stays private and never makes audit requests for a member', async ({ api, page }) => {
  api.role = 'user';
  await page.goto('/admin/kontrola');
  await expect(page).toHaveURL(/\/ulotki$/);
  expect(api.calls(audit)).toHaveLength(0);
});

test('an admin can find films without releases and add their first release', async ({ api, page }) => {
  api.respond(audit, empty, {
    json: { data: [{ kind: 'film', _id: film._id, name: film.title, year: film.year }], totalRecords: 1 },
  });
  api.respond('GET /film/' + film._id + '/edit', { json: { data: { ...film, releases: [] } } });
  await page.goto('/admin/kontrola');
  const view = page.locator('app-catalog-audit');
  await expect(view).toContainText('Nie znaleziono problemów');
  await view.locator('p-select').click();
  await page.getByRole('option', { name: 'Filmy bez premier' }).click();
  await view.getByRole('button', { name: 'Edytuj Kino' }).click();
  await expect(page).toHaveURL(/filtr=releases/);
  expect(new URL(api.calls(audit)[1].url()).searchParams.get('check')).toBe('releases');
  const editor = page.locator('app-film-dialog');
  await expect(editor.locator('app-film-release')).toHaveCount(0);
  await editor.getByRole('button', { name: 'Dodaj premierę' }).click();
  await expect(editor.locator('app-film-release')).toHaveCount(1);
});

test('filtering issues and saving a film or distributor refreshes the current check', async ({ api, page }) => {
  api.respond(
    audit,
    empty,
    { json: { data: [{ kind: 'film', _id: film._id, name: film.title, year: film.year }], totalRecords: 1 } },
    empty,
    { json: { data: [{ kind: 'distributor', ...distributor }], totalRecords: 1 } },
    empty
  );
  api.respond('GET /film/' + film._id + '/edit', { json: { data: film } });
  api.respond('PUT /film/' + film._id, { json: { data: film } });
  api.respond('PUT /distributor/' + distributor._id, { json: { data: distributor } });
  await page.goto('/admin/grupy');
  await page.getByRole('link', { name: 'Kontrola' }).click();
  const view = page.locator('app-catalog-audit');
  await expect(view).toContainText('Nie znaleziono problemów');
  await view.locator('p-select').click();
  await page.getByRole('option', { name: 'Filmy bez IMDb' }).click();
  await view.getByRole('button', { name: 'Edytuj Kino' }).click();
  await expect(page).toHaveURL(/filtr=imdb/);
  const edit = page.locator('app-film-dialog');
  await edit.locator('#imdb').fill('12345');
  await edit.getByRole('button', { name: 'Zapisz' }).click();
  await expect(view).toContainText('Nie znaleziono problemów');
  await view.locator('p-select').click();
  await page.getByRole('option', { name: 'Dystrybutorzy bez logo' }).click();
  await view.getByRole('button', { name: 'Edytuj Dystrybucja' }).click();
  const logo = page.locator('app-distributor-dialog');
  await logo.locator('#logo').fill('studio.png');
  await logo.getByRole('button', { name: 'Zapisz' }).click();
  await expect(view).toContainText('Nie znaleziono problemów');
  expect(api.calls(audit).map((req) => new URL(req.url()).searchParams.get('check'))).toEqual([
    'scans',
    'imdb',
    'imdb',
    'logo',
    'logo',
  ]);
  expect(api.calls('PUT /distributor/' + distributor._id)[0].postDataJSON()).toEqual({
    name: distributor.name,
    revision: 0,
    logo: 'studio.png',
  });
});

test('the HQ filter lists affected paths without loading images and refreshes after editing', async ({ api, page }) => {
  const original = '2026/03/back.jpg';
  api.respond(audit, empty, { json: { data: [{ ...item, paths: [original] }], totalRecords: 1 } }, empty);
  api.respond('GET /flyer/' + flyer._id + '/edit', { json: { data: { ...flyer, images: [{ original }] } } });
  const save = 'PUT /flyer/' + flyer._id;
  api.respond(save, { json: { data: flyer } });
  await page.goto('/admin/kontrola');
  const view = page.locator('app-catalog-audit');
  await expect(view).toContainText('Nie znaleziono problemów');
  const images: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'image') images.push(request.url());
  });
  await view.locator('p-select').click();
  await page.getByRole('option', { name: 'Ulotki bez skanów HQ' }).click();
  await expect(view.locator('.path')).toHaveText(original);
  expect(new URL(api.calls(audit)[1].url()).searchParams.get('check')).toBe('hq');
  expect(images).toEqual([]);
  await view.getByRole('button', { name: 'Edytuj Wersja A' }).click();
  const edit = page.locator('app-flyer-dialog');
  await edit.locator('#image-thumbnail-0').fill('2026/03/backth.jpg');
  await edit.getByRole('button', { name: 'Zapisz' }).click();
  await expect(view).toContainText('Nie znaleziono problemów');
  expect(api.calls(save)[0].postDataJSON().images).toEqual([{ original, thumbnail: '2026/03/backth.jpg' }]);
});

test('duplicates show the shared scan and support direct flyer editing on a phone', async ({ api, page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  api.respond(audit, { json: { data: [{ ...item, paths: ['2026/03/front.jpg'] }], totalRecords: 1 } }, empty);
  api.respond('GET /flyer/' + flyer._id + '/edit', { json: { data: flyer } });
  api.respond('PUT /flyer/' + flyer._id, { json: { data: flyer } });
  await page.goto('/admin/kontrola?filtr=duplicates');
  await expect(page.getByText('2026/03/front.jpg')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.getByRole('button', { name: 'Edytuj Wersja A' }).click();
  const edit = page.locator('app-flyer-dialog');
  await edit.locator('#image-original-0').fill('2026/03/b.jpg');
  await edit.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Nie znaleziono problemów.')).toBeVisible();
});

test('mini checks are opt-in, skip blanks, probe each file once and recheck a correction', async ({ page, api }) => {
  const paths = ['one.jpg', 'two.png', 'blank', 'one.jpg', 'unsupported.gif'];
  const candidates = { json: { data: [{ ...item, paths }], totalRecords: 1 } };
  api.respond(audit, candidates);
  const files: string[] = [];
  await page.route('**/*.mini.webp', (route) => {
    files.push(new URL(route.request().url()).pathname);
    return route.request().url().endsWith('two.mini.webp') ? route.fulfill({ status: 404 }) : route.fallback();
  });
  await page.goto('/admin/kontrola?filtr=mini');
  await page.getByLabel('Rok premiery').fill('2026');
  expect(api.calls(audit)).toHaveLength(0);
  await page.getByRole('button', { name: 'Sprawdź' }).click();
  await expect(page.getByRole('status')).toContainText('Zakończono');
  expect(new URL(api.calls(audit)[0].url()).searchParams.get('year')).toBe('2026');
  expect(files.sort()).toEqual(['/one.mini.webp', '/two.mini.webp']);
  await expect(page.locator('.path')).toContainText('two.mini.webp');
  api.respond('GET /flyer/' + flyer._id + '/edit', { json: { data: flyer } });
  api.respond('PUT /flyer/' + flyer._id, {
    json: { data: { ...flyer, sortName: item.name, sortDate: item.date, images: [{ original: 'fixed.jpg' }] } },
  });
  await page.getByRole('button', { name: 'Edytuj Wersja A' }).click();
  const edit = page.locator('app-flyer-dialog');
  await edit.locator('#image-original-0').fill('fixed.jpg');
  await edit.getByRole('button', { name: 'Zapisz' }).click();
  await expect(page.getByText('Nie znaleziono problemów.')).toBeVisible();
  expect(files).toContain('/fixed.mini.webp');
});

test('stopping a mini check cancels pending images and keeps the partial result', async ({ page, api }) => {
  const paths = Array.from({ length: 15 }, (_, index) => index + '.jpg');
  api.respond(audit, { json: { data: [{ ...item, paths }], totalRecords: 1 } });
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route('**/*.mini.webp', async (route) => {
    requests++;
    if (route.request().url().endsWith('/0.mini.webp')) return route.fulfill({ status: 404 });
    await wait;
    await route.abort();
  });
  await page.goto('/admin/kontrola?filtr=mini');
  await page.getByRole('button', { name: 'Sprawdź' }).click();
  try {
    await expect(page.locator('.path')).toContainText('0.mini.webp');
    await page.getByRole('button', { name: 'Przerwij' }).click();
    await expect(page.getByRole('status')).toContainText('Wyniki są częściowe');
    expect(requests).toBeLessThanOrEqual(5);
  } finally {
    release();
  }
  await expect(page.locator('.path')).toHaveCount(1);
  await page.getByLabel('Rok premiery').fill('2025');
  await expect(page.locator('.path')).toHaveCount(0);
});

test('Filmweb audit opens a film editor that accepts external links and saves only IDs', async ({ api, page }) => {
  api.respond(
    audit,
    { json: { data: [{ kind: 'film', _id: film._id, name: film.title, year: film.year }], totalRecords: 1 } },
    empty
  );
  api.respond('GET /film/' + film._id + '/edit', { json: { data: film } });
  const put = 'PUT /film/' + film._id;
  api.respond(put, { json: { data: film } });
  await page.goto('/admin/kontrola?filtr=filmweb');
  await expect(page.locator('app-catalog-audit p-select')).toContainText('Filmy bez Filmwebu');
  await page.getByRole('button', { name: 'Edytuj Kino' }).click();
  const dialog = page.locator('app-film-dialog');
  await expect(dialog.getByRole('link', { name: 'Szukaj w IMDb' })).toHaveAttribute(
    'href',
    'https://www.imdb.com/find/?s=tt&q=Cinema%202026'
  );
  await expect(dialog.getByRole('link', { name: 'Szukaj w Filmwebie' })).toHaveAttribute(
    'href',
    'https://www.filmweb.pl/films/search?q=Kino%202026'
  );
  const save = dialog.getByRole('button', { name: 'Zapisz' });
  await dialog.locator('#filmweb').fill('https://www.filmweb.pl/person/Test-123');
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('Filmweb');
  expect(api.calls(put)).toHaveLength(0);
  for (const [site, link, id] of [
    ['filmweb', 'https://www.filmweb.pl/film/Egzamin+%E2%80%9984-2026-10061886', '10061886'],
    ['imdb', 'https://www.imdb.com/title/tt0086879/', '86879'],
  ]) {
    const field = dialog.locator('#' + site);
    await field.evaluate((node, url) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', url);
      node.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
    }, link);
    await expect(field).toHaveValue(id);
  }
  await save.click();
  await expect(dialog).toBeHidden();
  expect(api.calls(put)[0].postDataJSON()).toMatchObject({ imdb: 86879, filmweb: 10061886 });
  await expect(page.locator('app-catalog-audit')).toContainText('Nie znaleziono problemów');
});
