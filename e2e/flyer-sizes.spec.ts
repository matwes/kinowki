import { flyer, sizeIds, user } from './data';
import { expect, test } from './fixtures';

const bookmarkId = '6b3fac244520a6ac0f218e54';
const sizeFilter = '.filter-bar p-select[placeholder="Rozmiar"]';

test('a regular user cannot access size management or usage counts', async ({ api, page }) => {
  api.role = 'user';
  await page.goto('/admin/rozmiary');
  await expect(page).toHaveURL(/\/ulotki$/);
  await expect(page.locator('app-large-flyer')).toBeVisible();
  expect(api.calls('GET /flyer-size/admin')).toHaveLength(0);
});

test('a legacy numeric size is ignored without losing unrelated filters', async ({ api, page }) => {
  await page.goto('/ulotki?rozmiar=501&typ=5');
  await expect(page.locator('app-large-flyer')).toBeVisible();
  const params = new URL(api.calls('GET /flyer')[0].url()).searchParams;
  expect(params.has('flyerSize')).toBe(false);
  expect(params.get('flyerType')).toBe('5');
});

test('ObjectId size links and grouped filters round-trip through the URL and the API', async ({ api, page }) => {
  api.role = null;
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/ulotki?rozmiar=' + sizeIds.a5);
  await page.getByRole('button', { name: /Filtry 1/ }).click();
  const filter = page.locator(sizeFilter);
  const requestedSize = () => {
    const request = api.calls('GET /flyer').at(-1);
    return request && new URL(request.url()).searchParams.get('flyerSize');
  };
  await expect(filter).toContainText('A5');
  await expect.poll(requestedSize).toBe(sizeIds.a5);
  for (const [label, value] of [
    ['Mniejsze od A6', 'smaller'],
    ['Większe od A6', 'larger'],
    ['Nieznany rozmiar', 'unknown'],
    ['A6', 'a6'],
    ['6×9 cm', sizeIds.card],
  ]) {
    await filter.click();
    await page.getByRole('option', { name: label, exact: true }).click();
    await expect(page).toHaveURL((url) => url.searchParams.get('rozmiar') === value);
    await expect.poll(requestedSize).toBe(value);
    await expect(filter).toContainText(label);
    const selection = filter.locator('.p-select-label');
    expect(await selection.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.goBack();
  await expect(filter).toContainText('A6');
  await expect.poll(requestedSize).toBe('a6');
  expect(api.calls('GET /flyer-size')).toHaveLength(1);
});

test('a new size is normalized and available in filters, metadata and editing without reloading', async ({
  api,
  page,
}) => {
  await page.goto('/ulotki');
  await expect(page.getByRole('button', { name: 'Dodaj ulotkę' })).toBeEnabled();
  await page.getByRole('button', { name: user.name }).click();
  await page.getByText('Administracja', { exact: true }).click();
  await page.locator('app-admin a[href="/admin/rozmiary"]').click();
  await page.getByRole('button', { name: 'Dodaj rozmiar' }).click();
  const dialog = page.locator('app-flyer-size-dialog');
  await dialog.locator('#width').fill('149');
  await dialog.locator('#height').fill('66');
  await expect(dialog.locator('[aria-live]')).toContainText('6.5×15 cm · Mniejsza od A6');
  await dialog.locator('#name').fill('Zakładka');
  const input = { width: 65, height: 150, name: 'Zakładka' };
  const created = { ...input, _id: bookmarkId, isDefault: false, revision: 0 };
  api.sizes = [...api.sizes, created];
  api.respond('POST /flyer-size', { json: { data: created } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls('POST /flyer-size')[0].postDataJSON()).toEqual(input);
  await expect(page.locator('tr.table-row').filter({ hasText: input.name })).toBeVisible();

  const data = [{ ...flyer, size: created._id }];
  api.respond('GET /flyer', { json: { data, totalRecords: 1 } }, { json: { data, totalRecords: 1 } });
  await page.locator('app-sidebar a[href="/ulotki"]').click();
  const tile = page.locator('app-large-flyer');
  await expect(tile).toContainText(input.name);
  await page.locator(sizeFilter).click();
  await page.getByRole('option', { name: input.name, exact: true }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get('rozmiar') === created._id);
  await tile.hover();
  await tile.getByRole('button', { name: 'Edytuj ulotkę' }).click();
  const editor = page.locator('app-flyer-dialog');
  await expect(editor.locator('#size')).toContainText(input.name);
  await editor.getByRole('button', { name: 'Anuluj' }).click();
  await expect(editor).toBeHidden();
  await page.getByRole('button', { name: 'Dodaj ulotkę' }).click();
  await expect(editor.locator('#size')).toContainText('A6');
});

test('admin protects A6 and used sizes, and edits and deletes unused sizes with the current revision', async ({
  api,
  page,
}) => {
  const size = { _id: bookmarkId, isDefault: false, width: 65, height: 150, name: 'Zakładka', revision: 4 };
  api.sizes = [...api.sizes, size];
  await page.goto('/admin/rozmiary');
  const rows = page.locator('tr.table-row');
  await rows.filter({ has: page.getByText('A6', { exact: true }) }).hover();
  await expect(page.getByRole('button', { name: /^(Edytuj|Usuń) A6$/ })).toHaveCount(0);
  await rows.filter({ hasText: 'A5' }).hover();
  await expect(page.getByRole('button', { name: 'Usuń A5' })).toBeDisabled();

  await page.getByRole('searchbox', { name: 'Szukaj rozmiaru' }).fill('6,5 x 15 cm');
  await expect(rows).toHaveCount(1);
  await rows.filter({ hasText: size.name }).hover();
  await page.getByRole('button', { name: 'Edytuj Zakładka' }).click();
  const dialog = page.locator('app-flyer-size-dialog');
  const updated = { ...size, name: 'Wąska', revision: 5 };
  await dialog.locator('#name').fill(updated.name);
  api.sizes = api.sizes.map((item) => (item._id === size._id ? updated : item));
  api.respond('PUT /flyer-size/' + size._id, { json: { data: updated } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls('PUT /flyer-size/' + size._id)[0].postDataJSON()).toEqual({
    width: size.width,
    height: size.height,
    name: updated.name,
    revision: 4,
  });

  const row = rows.filter({ hasText: updated.name });
  await row.hover();
  await page.getByRole('button', { name: 'Usuń Wąska' }).click();
  await expect(page.locator('.p-confirmdialog-message')).toContainText(updated.name);
  api.sizes = api.sizes.filter((item) => item._id !== size._id);
  api.respond('DELETE /flyer-size/' + size._id, { json: { data: updated } });
  await page.locator('.p-confirmdialog-accept-button').click();
  await expect(row).toHaveCount(0);
  expect(api.calls('DELETE /flyer-size/' + size._id)[0].postDataJSON()).toEqual({ revision: 5 });
});

test('a failed dictionary request can be retried without resetting the list or editing an empty size', async ({
  api,
  page,
}) => {
  api.respond('GET /flyer-size', { status: 503, json: { code: 'SERVICE_UNAVAILABLE' } });
  await page.goto('/ulotki?rozmiar=' + sizeIds.a5);
  const add = page.getByRole('button', { name: 'Dodaj ulotkę' });
  await expect(page.locator('app-large-flyer')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Nie udało się pobrać rozmiarów ulotek.');
  await expect(add).toBeDisabled();
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  await expect(page.locator(sizeFilter)).toContainText('A5');
  await expect(add).toBeEnabled();
  expect(api.calls('GET /flyer-size')).toHaveLength(2);
  expect(api.calls('GET /flyer')).toHaveLength(1);
});

test('a size conflict keeps the draft open and allows a correction on a small screen', async ({ api, page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/admin/rozmiary');
  await page.getByRole('button', { name: 'Dodaj rozmiar' }).click();
  const dialog = page.locator('app-flyer-size-dialog');
  await dialog.locator('#width').fill('148');
  await dialog.locator('#height').fill('105');
  await expect(dialog.locator('[aria-live]')).toContainText('10.5×15 cm · A6');
  const message = 'Rozmiar o takich wymiarach lub nazwie już istnieje.';
  api.respond('POST /flyer-size', { status: 409, json: { code: 'CONFLICT', message } });
  const save = dialog.getByRole('button', { name: 'Zapisz' });
  await save.click();
  await expect(dialog.getByRole('alert')).toHaveText(message);
  await expect(dialog.locator('#height')).toHaveValue('105');
  await expect(save).toBeEnabled();
  await dialog.locator('#width').fill('156');
  await expect(dialog.locator('[aria-live]')).toContainText('10.5×15.5 cm · Większa od A6');
  await expect(save).toBeInViewport();
  await dialog.getByRole('button', { name: 'Anuluj' }).click();
});
