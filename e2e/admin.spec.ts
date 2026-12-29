import { randomBytes } from 'node:crypto';

import type { Page } from '@playwright/test';

import { film, flyer, releases } from './data';
import { expect, test } from './fixtures';

async function editFilm(page: Page) {
  await page.goto('/filmy');
  const row = page.locator('tr.table-row');
  await row.hover();
  await row.locator('.pi-pencil').click();
  const dialog = page.locator('app-film-dialog');
  await expect(dialog.locator('#release-date-0 input')).toHaveValue('01.12.2026');
  return dialog;
}

test('a regular user cannot load admin pages directly', async ({ api, page }) => {
  api.role = 'user';
  await page.goto('/admin/grupy');
  await expect(page).toHaveURL(/\/ulotki$/);
  await expect(page.locator('app-large-flyer')).toBeVisible();
  await expect(page.locator('app-sidebar a[href="/admin"]')).toHaveCount(0);
  expect(api.calls('GET /film-group')).toHaveLength(0);
});

test('admin switches from groups to tags and submits the edited tag with its revision', async ({ api, page }) => {
  await page.goto('/admin');
  const row = page.locator('tr.table-row');
  await expect(row).toContainText('Seria');
  expect(api.calls('GET /tag')).toHaveLength(0);
  await page.locator('app-admin a[href="/admin/tagi"]').click();
  await expect(row).toContainText('Festiwal');
  await row.hover();
  await row.getByRole('button', { name: 'Edytuj Festiwal' }).click();
  const dialog = page.locator('app-name-dialog');
  await dialog.locator('#name').fill('  Plener  ');
  const key = 'PUT /tag/' + '3'.repeat(24);
  api.respond(key, { json: { message: 'ok' } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)[0].postDataJSON()).toEqual({ name: 'Plener', revision: 0 });
});

test('removing a group explains what happens to its films and sends the current revision', async ({ api, page }) => {
  const group = { _id: '4'.repeat(24), name: 'Seria', revision: 3 };
  api.respond('GET /film-group', { json: { data: [group], totalRecords: 1 } });
  await page.goto('/admin/grupy');
  const row = page.locator('tr.table-row');
  await row.hover();
  await row.getByRole('button', { name: 'Usuń Seria' }).click();
  await expect(page.locator('.p-confirmdialog-message')).toContainText('Filmy z tej grupy pozostaną w katalogu.');
  const key = 'DELETE /film-group/' + group._id;
  api.respond(key, { json: { data: group } });
  api.respond('GET /film-group', { json: { data: [], totalRecords: 0 } });
  await page.locator('.p-confirmdialog-accept-button').click();
  await expect(row).toHaveCount(0);
  expect(api.calls(key)[0].postDataJSON()).toEqual({ revision: group.revision });
});

test('four selections keep their names in the genre filter and film editor', async ({ api, page }) => {
  const distributors = ['Kino Świat', 'Gutek Film', 'Best Film', 'Next Film'].map((name, i) => ({
    _id: String(i + 1).repeat(24),
    name,
    revision: 0,
  }));
  const item = {
    ...film,
    genres: [1, 3, 12, 27],
    releases: film.releases.map((release) => ({ ...release, distributors })),
  };
  api.respond('GET /film', { json: { data: [item], totalRecords: 1 } });
  api.respond('GET /distributor', { json: { data: distributors, totalRecords: distributors.length } });
  await page.goto('/filmy?gatunek=1,3,12,27');
  const genres = 'Animacja, Anime, Dramat, Komedia';
  await expect(page.locator('.genre-filter .p-multiselect-label')).toHaveText(genres);
  const row = page.locator('tr.table-row');
  await row.hover();
  await row.locator('.pi-pencil').click();
  const field = page.locator('#genres');
  await expect(field.locator('.p-multiselect-label')).toHaveText(genres);
  await expect(field).toHaveAttribute('title', genres);
  await expect(page.locator('#release-distributors-0 .p-multiselect-label')).toHaveText(
    distributors.map((d) => d.name).join(', ')
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(field.locator('.p-multiselect-label')).toHaveText(genres);
});

test('editing a film and removing a release uses a single versioned write', async ({ page, api }) => {
  const dialog = await editFilm(page);
  const fields = dialog.locator('#genres,#release-distributors-0,#title,#year');
  await expect(fields).toHaveCount(4);
  const heights = await fields.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height));
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(2);

  await dialog.locator('#release-note-0').fill('Pierwsza');
  await dialog.locator('#release-note-1').fill('Druga');
  const remove = dialog.getByRole('button', { name: 'Usuń premierę' }).first();
  await remove.click();
  await expect(dialog.locator('#release-note-0')).toHaveValue('Druga');
  await dialog.getByRole('button', { name: 'Cofnij usunięcie' }).click();
  await expect(dialog.locator('#release-note-0')).toHaveValue('Pierwsza');
  await expect(dialog.locator('#release-note-1')).toHaveValue('Druga');
  await remove.click();
  await dialog.locator('#originalTitle').clear();
  const key = 'PUT /film/' + film._id;
  api.respond(key, { json: { data: film } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)).toHaveLength(1);
  const payload = api.calls(key)[0].postDataJSON();
  expect(payload).toMatchObject({
    revision: film.revision,
    originalTitle: null,
    releases: [{ _id: film.releases[1]._id, note: 'Druga', date: '2026-12-02' }],
    deletedReleaseIds: [film.releases[0]._id],
  });
  expect(payload).not.toHaveProperty('firstLetter');
  expect(api.calls('GET /distributor')).toHaveLength(1);
  expect(api.calls('GET /film-group')).toHaveLength(1);
});

test('filtered films retain all releases for editing and deletion', async ({ api, page }) => {
  const filmUrl = '/film/' + film._id;
  const visible = { ...film, releases: film.releases.slice(0, 1) };
  const editor = { json: { data: film } };
  api.respond('GET /film', { json: { data: [visible], totalRecords: 1 } }, { json: { data: [], totalRecords: 0 } });
  api.respond('GET ' + filmUrl + '/edit', editor, editor);
  api.respond('DELETE ' + filmUrl, { json: { data: film } });
  await page.goto('/filmy?ulotki=1');
  const row = page.locator('tr.table-row');
  await expect(row.locator('app-release-flyers')).toHaveCount(1);
  expect(api.calls('GET ' + filmUrl + '/edit')).toHaveLength(0);
  await row.hover();
  await row.locator('.pi-pencil').click();
  const dialog = page.locator('app-film-dialog');
  await expect(dialog.locator('#release-date-1 input')).toHaveValue('02.12.2026');
  await dialog.getByRole('button', { name: 'Anuluj' }).click();
  await row.hover();
  await row.locator('.pi-trash').click();
  await expect(page.locator('.p-confirmdialog-message')).toContainText('Liczba premier do usunięcia wynosi 2');
  await page.locator('.p-confirmdialog-accept-button').click();
  await expect(row).toHaveCount(0);
  expect(api.calls('DELETE ' + filmUrl)[0].postDataJSON()).toEqual({
    revision: film.revision,
    releaseIds: film.releases.map((release) => release._id),
  });
});

test('calendar edits the whole film and refreshes all its releases in the selected month', async ({ api, page }) => {
  const filmUrl = '/film/' + film._id;
  const older = { ...film.releases[0], _id: '8'.repeat(24), date: '2021-06-10' };
  const editor = { ...film, releases: [older, ...film.releases] };
  api.respond('GET ' + filmUrl + '/edit', { json: { data: editor } });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/premiery?r=2026&m=12');
  const edit = page.getByRole('button', { name: 'Edytuj ' + film.title });
  await expect(edit).toHaveCount(2);
  expect(api.calls('GET ' + filmUrl + '/edit')).toHaveLength(0);
  await edit.last().click();
  const dialog = page.locator('app-film-dialog');
  await expect(dialog.locator('#release-date-0 input')).toHaveValue('10.06.2021');
  await expect(dialog.locator('#release-date-2 input')).toHaveValue('02.12.2026');
  const title = 'Nowy tytuł';
  await dialog.locator('#title').fill(title);
  api.respond('PUT ' + filmUrl, { json: { data: { ...film, title } } });
  const data = releases.map((release) => ({ ...release, film: { ...release.film, title } }));
  api.respond('GET /release', { json: { data, totalRecords: data.length } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.film-link')).toHaveText([title, title]);
  await expect(page).toHaveURL('/premiery?r=2026&m=12');
  expect(api.calls('PUT ' + filmUrl)[0].postDataJSON()).toMatchObject({
    revision: film.revision,
    releases: editor.releases.map(({ _id, date }) => ({ _id, date })),
    deletedReleaseIds: [],
  });
});

test('calendar editing is only available to admins', async ({ api, page }) => {
  api.role = 'user';
  await page.goto('/premiery?r=2026&m=12');
  await expect(page.locator('.film-link')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Edytuj ' + film.title })).toHaveCount(0);
});

test('conflicting film edits preserve the draft and display the server message', async ({ page, api }) => {
  const dialog = await editFilm(page);
  await dialog.locator('#title').fill('Mój szkic');
  const message = 'Ktoś zmienił film. Wczytaj dane ponownie.';
  const key = 'PUT /film/' + film._id;
  api.respond(key, { status: 409, json: { code: 'CONFLICT', message } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.getByRole('alert')).toHaveText(message);
  await expect(dialog.locator('#title')).toHaveValue('Mój szkic');
  expect(api.calls(key)).toHaveLength(1);
});

test('deleting a film explicitly includes the revision and the full release list', async ({ page, api }) => {
  const dialog = await editFilm(page);
  const remove = dialog.getByRole('button', { name: 'Usuń premierę' }).first();
  await remove.click();
  await remove.click();
  await dialog.getByText('Usuń też film').click();
  const key = 'DELETE /film/' + film._id;
  api.respond(key, { json: { data: film } });
  await dialog.getByRole('button', { name: 'Usuń film i premiery' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)[0].postDataJSON()).toEqual({
    revision: film.revision,
    releaseIds: film.releases.map((row) => row._id),
  });
});

async function editFlyer(page: Page) {
  await page.goto('/ulotki');
  const tile = page.locator('app-large-flyer');
  await tile.hover();
  await tile.getByRole('button', { name: 'Edytuj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  await dialog.locator('#releases').click();
  return dialog;
}

async function searchReleases(page: Page, title: string) {
  // Let the overlay finish opening before the dialog can redirect focus to the combobox.
  const search = page.locator('.p-multiselect-header').getByRole('searchbox');
  await search.click();
  await expect(search).toBeFocused();
  await search.fill(title);
  return search;
}

function options(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    _id: (i + 1).toString().padStart(24, '0'),
    film: { title: 'Nowy ' + (i + 1) },
    releaseType: 1,
    date: '2026-02-01',
  }));
}

test('adding a flyer keeps selected releases and tags fully visible', async ({ page, api }) => {
  // The default comes from the dictionary flag, even if it is not the first entry.
  const defaultId = randomBytes(12).toString('hex');
  api.sizes = [...api.sizes].reverse().map((size) => (size.isDefault ? { ...size, _id: defaultId } : size));
  const tagsList = ['Festiwal', 'Ulotka', 'Wersja 4K', 'Kino'].map((name, i) => ({
    _id: String(i + 1).repeat(24),
    name,
    revision: 0,
  }));
  api.respond('GET /tag', { json: { data: tagsList, totalRecords: tagsList.length } });
  const data = options(2);
  data[1].film.title = 'Nowy film z bardzo długim tytułem, który zawija się na mniejszych ekranach';
  api.respond('GET /release/options', { json: { data, totalRecords: data.length } });
  await page.goto('/ulotki');
  await page.getByRole('button', { name: 'Dodaj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  const releases = dialog.locator('#releases');
  const chips = releases.locator('.p-chip');
  await releases.click();
  const search = await searchReleases(page, 'Nowy');
  await page.getByRole('option', { name: data[0].film.title }).click();
  await expect(chips).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByLabel('Nazwa skanu')).toHaveValue('Nowy-1-Ulotka-1');
  await page.getByRole('option', { name: data[1].film.title }).click();
  await search.press('Escape');
  await expect(search).toBeHidden();

  await expect(dialog.getByLabel('Nazwa skanu')).toHaveValue(
    'Nowy-1-Nowy-Film-Z-Bardzo-Dlugim-Tytulem-Ktory-Zawija-Sie-Na-Mniejszych-Ekranach-Ulotka-1'
  );
  await dialog.locator('#tags').click();
  for (const tag of tagsList) await page.getByRole('option', { name: tag.name, exact: true }).click();
  await search.press('Escape');
  await expect(search).toBeHidden();
  const tags = dialog.locator('#tags .p-multiselect-label');
  await expect(tags).toHaveText(tagsList.map((tag) => tag.name).join(', '));
  await expect(tags).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(chips).toHaveCount(2);
  for (const chip of await chips.all()) await expect(chip).toBeInViewport({ ratio: 1 });

  api.respond('POST /flyer', { json: { data: { ...flyer, size: defaultId } } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls('POST /flyer')[0].postDataJSON()).toMatchObject({ size: defaultId, images: [] });
});

test('large release searches keep previous selections and block oversized select-all', async ({ page, api }) => {
  const dialog = await editFlyer(page);
  const data = options(50);
  api.respond('GET /release/options', { json: { data, totalRecords: 99 } });
  const search = await searchReleases(page, 'Nowy');
  await expect(page.getByText(/Zawęź wyszukiwanie/)).toBeVisible();
  await expect(page.locator('.p-multiselect-header input[type=checkbox]')).toBeHidden();
  await dialog.locator('#releases [role=combobox]').press('Control+a');
  await page.locator('.p-multiselect-option').first().click();
  await search.press('Escape');
  const key = 'PUT /flyer/' + flyer._id;
  api.respond(key, { json: { data: flyer } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)[0].postDataJSON()).toMatchObject({
    revision: flyer.revision,
    releases: [...flyer.releases.map((r) => r._id), data[0]._id],
  });
  expect(api.calls('GET /release/options')).toHaveLength(1);
});

test('select all fills the remaining 98 places with two bounded requests', async ({ page, api }) => {
  const dialog = await editFlyer(page);
  const data = options(98);
  api.respond(
    'GET /release/options',
    { json: { data: data.slice(0, 50), totalRecords: data.length } },
    { json: { data: data.slice(50), totalRecords: data.length } }
  );
  const search = await searchReleases(page, 'Nowy');
  await expect(page.locator('.p-multiselect-option')).toHaveCount(50);
  const toggle = page.locator('.p-multiselect-header input[type=checkbox]');
  await toggle.click();
  await expect(toggle).toBeChecked();
  await search.press('Escape');
  const chips = dialog.locator('#releases .p-chip');
  await expect(chips).toHaveCount(100);
  await chips.last().scrollIntoViewIfNeeded();
  await expect(chips.last()).toBeInViewport({ ratio: 1 });
  const label = await dialog.locator('label[for=releases]').boundingBox();
  const list = await dialog.locator('#releases .p-multiselect-label').boundingBox();
  if (!list || !label) throw new Error('Missing release selection or label');
  expect(list.y).toBeGreaterThanOrEqual(label.y + label.height - 1);
  const key = 'PUT /flyer/' + flyer._id;
  api.respond(key, { json: { data: flyer } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)[0].postDataJSON()).toMatchObject({
    releases: [...flyer.releases, ...data].map((r) => r._id),
  });
  expect(api.calls('GET /release/options')).toHaveLength(2);
});

test('deleting a large flyer requires confirmation and refreshes the list', async ({ api, page }) => {
  await page.goto('/ulotki');
  const tile = page.locator('app-large-flyer');
  const key = 'DELETE /flyer/' + flyer._id;
  await tile.hover();
  await tile.getByRole('button', { name: 'Usuń ulotkę' }).click();
  await expect(page.locator('.p-confirmdialog-message')).toContainText(flyer.filterName);
  expect(api.calls(key)).toHaveLength(0);
  api.respond(key, { json: { data: flyer } });
  api.respond('GET /flyer', { json: { data: [], totalRecords: 0 } });
  await page.locator('.p-confirmdialog-accept-button').click();
  await expect(page.getByText('Nie znaleziono pasujących ulotek')).toBeVisible();
  expect(api.calls(key)[0].postDataJSON()).toEqual({ revision: flyer.revision });
});
