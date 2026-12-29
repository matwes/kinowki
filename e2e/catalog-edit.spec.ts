import { distributor, film, flyer, offer, partner, sizeIds } from './data';
import { expect, test } from './fixtures';

const filmPath = '/film/' + film._id;
const distributorPath = '/dystrybutorzy?dystrybutor=' + distributor._id;
const flyerPath = '/flyer/' + flyer._id;
const source = {
  ...flyer,
  kind: 2,
  kindNote: 'Test',
  note: 'Przód',
  type: 1,
  size: sizeIds.a5,
  tags: [{ _id: '3'.repeat(24), name: 'Festiwal' }],
  images: [{ original: '/first.jpg', thumbnail: '/firstth.jpg' }, { original: '/back.png' }],
};

for (const path of [filmPath, distributorPath]) {
  test('edit a film and refresh the current view at ' + path, async ({ api, page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(path);
    const list = path === filmPath ? 'GET /film-group' + filmPath : 'GET /release';
    api.respond('GET ' + filmPath + '/edit', { json: { data: film } });
    const edit = page.getByRole('button', { name: 'Edytuj ' + film.title }).first();
    await edit.click();
    const dialog = page.locator('app-film-dialog');
    await expect(dialog.locator('#release-date-1 input')).toHaveValue('02.12.2026');
    await dialog.locator('#title').fill('Nowy tytuł');
    api.respond('PUT ' + filmPath, { json: { data: film } });
    const before = api.calls('GET /distributor').length;
    await dialog.getByRole('button', { name: 'Zapisz' }).click();
    await expect(dialog).toBeHidden();
    expect(api.calls('PUT ' + filmPath)[0].postDataJSON()).toMatchObject({
      title: 'Nowy tytuł',
      revision: film.revision,
    });
    await expect.poll(() => api.calls(list).length).toBe(2);
    if (path === distributorPath) await expect.poll(() => api.calls('GET /distributor').length).toBe(before + 1);
    await expect(page).toHaveURL(path);
  });

  test('members see no editors at ' + path, async ({ api, page }) => {
    api.role = 'user';
    await page.goto(path);
    await page.getByRole('button', { name: 'Szczegóły ulotki' }).first().click();
    await expect(page.locator('app-flyer-passport-details')).toBeVisible();
    await expect(page.getByRole('button', { name: /Edytuj|Duplikuj/ })).toHaveCount(0);
    expect(api.calls('GET ' + flyerPath + '/edit')).toHaveLength(0);
    expect(api.calls('GET /tag')).toHaveLength(0);
  });
}

test('the film editor refreshes its distributor choices after a change on the same page', async ({ api, page }) => {
  await page.goto(distributorPath);
  const edit = page.getByRole('button', { name: 'Edytuj ' + film.title }).first();
  const response = { json: { data: film } };
  api.respond('GET ' + filmPath + '/edit', response, response);
  await edit.click();
  const dialog = page.locator('app-film-dialog');
  await dialog.getByRole('button', { name: 'Anuluj' }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole('button', { name: 'Dodaj dystrybutora' }).click();
  const added = { ...distributor, _id: '8'.repeat(24), name: 'Nowa firma' };
  const editor = page.locator('app-distributor-dialog');
  await editor.getByLabel('Nazwa').fill(added.name);
  api.respond('POST /distributor', { json: { data: added }, status: 201 });
  const list = { json: { data: [distributor, added], totalRecords: 2 } };
  api.respond('GET /distributor', list, list);
  await editor.getByRole('button', { name: 'Zapisz' }).click();
  await expect(editor).toBeHidden();
  await edit.click();
  await dialog.locator('#release-distributors-0').click();
  await expect(page.getByRole('option', { name: added.name })).toBeVisible();
  expect(api.calls('GET /film-group')).toHaveLength(1);
});

test('the pencil in a series opens the selected film', async ({ api, page }) => {
  const second = { ...film, _id: '6'.repeat(24), title: 'Kino 2', releases: [] };
  api.respond('GET /film-group' + filmPath, {
    json: { data: { group: { id: film._id, name: 'Seria' }, films: [film, second] } },
  });
  await page.goto(filmPath);
  api.respond('GET /film/' + second._id + '/edit', { json: { data: second } });
  await page.getByRole('button', { name: /Kino 2/ }).click();
  await page.getByRole('button', { name: 'Edytuj Kino 2' }).click();
  await expect(page.locator('app-film-dialog #title')).toHaveValue(second.title);
});

for (const width of [390, 1440]) {
  test('edit a flyer from its passport at width ' + width, async ({ api, page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/premiery?r=2026&m=12');
    const open = page.getByRole('button', { name: 'Szczegóły ulotki' }).first();
    await open.click();
    const passport = page.locator('app-flyer-passport-details');
    await expect(passport).toBeVisible();
    expect(api.calls('GET ' + flyerPath + '/edit')).toHaveLength(0);
    api.respond('GET ' + flyerPath + '/edit', { json: { data: source } });
    await passport.getByRole('button', { name: 'Edytuj ulotkę' }).click();
    const dialog = page.locator('app-flyer-dialog');
    await expect(dialog.locator('#note')).toHaveValue(source.note);
    await expect(passport).toBeHidden();
    await expect.poll(() => page.evaluate(() => Boolean(history.state?.passport))).toBe(false);
    await dialog.locator('#note').fill('Zmieniona');
    api.respond('PUT ' + flyerPath, { json: { data: source } });
    await dialog.getByRole('button', { name: 'Zapisz' }).click();
    await expect(dialog).toBeHidden();
    expect(api.calls('PUT ' + flyerPath)[0].postDataJSON()).toMatchObject({
      note: 'Zmieniona',
      images: source.images,
      revision: source.revision,
      releases: source.releases.map((r) => r._id),
      tags: [source.tags[0]._id],
    });
    await expect.poll(() => api.calls('GET /release').length).toBe(2);
    await open.click();
    await expect.poll(() => api.calls('GET ' + flyerPath + '/passport').length).toBe(2);
  });
}

for (const collection of [false, true]) {
  const path = collection ? '/kolekcja?r=2026' : '/wymiana?uzytkownik=' + partner._id + '&status=trade';
  test('cancel a passport edit without losing the selection at ' + path, async ({ api, page }) => {
    if (collection) {
      const row = { ...offer, film: offer.releases[0].film, filterName: film.title, sortName: film.title };
      api.respond('GET /flyer/collection', { json: { data: [row], totalRecords: 1 } });
    }
    api.respond('GET ' + flyerPath + '/edit', { json: { data: source } });
    await page.goto(path);
    await page.getByRole('button', { name: 'Szczegóły ulotki' }).click();
    await page.getByRole('button', { name: 'Edytuj ulotkę' }).click();
    const dialog = page.locator('app-flyer-dialog');
    await expect(dialog.locator('#note')).toHaveValue(source.note);
    await dialog.getByRole('button', { name: 'Anuluj' }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(path);
    expect(api.calls(collection ? 'GET /flyer/collection' : 'GET /user-flyer')).toHaveLength(1);
    expect(api.calls('PUT ' + flyerPath)).toHaveLength(0);
  });
}

test('duplicate creates a new flyer without scans, notes or revision', async ({ api, page }) => {
  api.respond('GET /flyer', { json: { data: [source], totalRecords: 1 } });
  await page.goto('/ulotki');
  await page.locator('app-large-flyer').hover();
  await page.getByRole('button', { name: 'Duplikuj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  await expect(dialog.locator('app-scan-preview')).toHaveCount(0);
  await expect(dialog.locator('#note')).toHaveValue('');
  await expect(dialog.locator('#kindNote')).toHaveValue('');
  api.respond('POST /flyer', { json: { data: source } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls('POST /flyer')[0].postDataJSON()).toEqual({
    kind: source.kind,
    type: source.type,
    size: source.size,
    orientation: source.orientation,
    releases: source.releases.map((r) => r._id),
    tags: [source.tags[0]._id],
    images: [],
  });
  expect(api.calls('PUT ' + flyerPath)).toHaveLength(0);
});

test('preparing and copying a scan name does not request files until scans are added', async ({ api, page }) => {
  const title = 'Żółć i Łódź';
  const name = 'Zolc-I-Lodz-Ulotka-1';
  const item = { ...flyer, images: [], releases: [{ ...flyer.releases[0], film: { ...film, title } }] };
  api.respond('GET /flyer', { json: { data: [item], totalRecords: 1 } });
  await page.context().grantPermissions(['clipboard-write']);
  const paths: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname === 'cdn.kinowki.pl' && url.pathname.includes('Ulotka-')) paths.push(url.pathname);
  });
  await page.goto('/ulotki');
  await page.locator('app-large-flyer').hover();
  await page.getByRole('button', { name: 'Edytuj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  await expect(dialog.getByLabel('Nazwa skanu')).toHaveValue(name);
  await dialog.getByRole('button', { name: 'Kopiuj nazwę skanu' }).click();
  await expect(page.getByText('Skopiowano nazwę skanu')).toBeVisible();
  await expect(dialog.locator('app-scan-preview')).toHaveCount(0);
  expect(paths).toEqual([]);

  await dialog.getByRole('button', { name: 'Dodaj skany' }).click();
  await expect(dialog.locator('#image-original-0')).toHaveValue('/2026/12/' + name + '.jpg');
  await expect(dialog.locator('app-scan-preview .pi-check')).toHaveCount(6);
  expect(paths).toContain('/2026/12/' + name + '.jpg');
});

test('scan checks wait for confirmation after editing and reordering keeps the thumbnail paired', async ({
  api,
  page,
}) => {
  api.respond('GET /flyer', { json: { data: [source], totalRecords: 1 } });
  await page.route('https://cdn.kinowki.pl/first.mini.webp', (route) => route.fulfill({ status: 404 }));
  await page.goto('/ulotki');
  await page.getByRole('button', { name: 'Szczegóły ulotki' }).click();
  await page.locator('app-flyer-passport-details').getByRole('button', { name: 'Edytuj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  const previews = dialog.locator('app-scan-preview');
  await expect(previews.first().locator('.missing')).toContainText('Mini');
  await expect(previews.last().locator('.checks > span')).toHaveCount(2);
  const requested: string[] = [];
  await page.route('https://cdn.kinowki.pl/missing*', (route) => {
    requested.push(new URL(route.request().url()).pathname);
    return route.request().url().endsWith('.jpg') ? route.fulfill({ status: 404 }) : route.fallback();
  });
  await dialog.locator('#image-original-1').fill('/missing.jpg');
  await dialog.locator('#image-thumbnail-1').fill('/missingth.jpg');
  const check = dialog.getByRole('button', { name: 'Sprawdź skan 2' });
  await expect(check).toBeVisible();
  await expect(previews.last().locator('img')).toHaveCount(0);
  expect(requested).toEqual([]);
  await check.click();
  await expect(previews.last().locator('.missing')).toHaveCount(2);
  expect(requested).toContain('/missing.jpg');
  await dialog.locator('#image-thumbnail-1').clear();
  await dialog.locator('#image-original-1').fill('blank');
  await expect(previews.last()).toContainText('Pusta strona');
  await dialog.locator('#image-original-1').fill('/new.png');
  await check.click();
  await expect(previews.last().locator('img[src$="new.mini.webp"]')).toBeVisible();
  await dialog.getByRole('button', { name: 'Przesuń skan 2 w górę' }).click();
  await expect(dialog.locator('#image-original-0')).toHaveValue('/new.png');
  await expect(dialog.locator('#image-thumbnail-1')).toHaveValue('/firstth.jpg');
  api.respond('PUT ' + flyerPath, { json: { data: source } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls('GET ' + flyerPath + '/edit')).toHaveLength(0);
  expect(api.calls('PUT ' + flyerPath)[0].postDataJSON().images).toEqual([{ original: '/new.png' }, source.images[0]]);
});
