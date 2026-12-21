import { distributor, film, flyer, sizeIds } from './data';
import { expect, test } from './fixtures';

test('nested group and distributor creation preserves the film draft and targets just one release', async ({
  page,
  api,
}) => {
  const group = { _id: '8'.repeat(24), name: 'Nowa grupa', revision: 0 };
  const partner = { _id: '9'.repeat(24), name: 'Nowy partner', revision: 0 };
  api.respond('POST /film-group', { json: { data: group } });
  api.respond('POST /distributor', { json: { data: partner } });
  await page.goto('/filmy');
  const row = page.locator('tr.table-row');
  await row.hover();
  await row.locator('.pi-pencil').click();
  const dialog = page.locator('app-film-dialog');
  await dialog.locator('#title').fill('Nowy tytuł');
  await dialog.getByRole('button', { name: 'Dodaj grupę filmową' }).click();
  const name = page.locator('app-name-dialog');
  await name.locator('#name').fill(group.name);
  await name.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.locator('#group')).toContainText(group.name);
  const add = dialog.getByRole('button', { name: 'Dodaj dystrybutora' }).nth(1);
  await add.click();
  const create = page.locator('app-distributor-dialog');
  await create.getByRole('button', { name: 'Anuluj' }).click();
  await expect(create).toBeHidden();
  expect(api.calls('POST /distributor')).toHaveLength(0);
  await add.click();
  await create.locator('#name').fill(partner.name);
  await create.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.locator('#release-distributors-1')).toContainText(partner.name);
  await expect(dialog.locator('#release-distributors-0')).not.toContainText(partner.name);
  const key = 'PUT /film/' + film._id;
  api.respond(key, { json: { data: film } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)[0].postDataJSON()).toMatchObject({
    title: 'Nowy tytuł',
    group: group._id,
    releases: [{ distributors: [distributor._id] }, { distributors: [distributor._id, partner._id] }],
  });
  await row.hover();
  await row.locator('.pi-pencil').click();
  await dialog.locator('#group').click();
  await expect(page.getByRole('option', { name: group.name })).toBeVisible();
});

test('a size and tag can be added in a flyer draft, including a failed submission and retry', async ({ page, api }) => {
  const first = { _id: '3'.repeat(24), name: 'Festiwal', revision: 0 };
  const tag = { _id: '8'.repeat(24), name: 'Seria', revision: 0 };
  const size = { _id: '9'.repeat(24), name: 'Zakładka', width: 65, height: 150, isDefault: false, revision: 0 };
  api.respond('GET /flyer', { json: { data: [{ ...flyer, tags: [first], size: sizeIds.a6 }], totalRecords: 1 } });
  api.respond('POST /tag', { json: { data: tag } });
  api.respond('POST /flyer-size', { status: 409, json: { code: 'CONFLICT', message: 'Taki rozmiar już istnieje.' } });
  await page.goto('/ulotki');
  const tile = page.locator('app-large-flyer');
  await tile.hover();
  await tile.getByRole('button', { name: 'Edytuj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  await dialog.locator('#note').fill('Wersja z logo');
  await dialog.getByRole('button', { name: 'Dodaj tag' }).click();
  const name = page.locator('app-name-dialog');
  await name.locator('#name').fill(tag.name);
  await name.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.locator('#tags')).toContainText(tag.name);
  await dialog.getByRole('button', { name: 'Dodaj rozmiar' }).click();
  const create = page.locator('app-flyer-size-dialog');
  await create.locator('#width').fill('60');
  await create.locator('#height').fill('150');
  await create.locator('#name').fill(size.name);
  await create.getByRole('button', { name: 'Zapisz' }).click();
  await expect(create).toContainText('Taki rozmiar już istnieje.');
  await expect(dialog.locator('#size')).toContainText('A6');
  api.respond('POST /flyer-size', { json: { data: size } });
  await create.locator('#width').fill('65');
  await create.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.locator('#size')).toContainText(size.name);
  const key = 'PUT /flyer/' + flyer._id;
  api.respond(key, { json: { data: flyer } });
  await dialog.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog).toBeHidden();
  expect(api.calls(key)[0].postDataJSON()).toMatchObject({
    note: 'Wersja z logo',
    size: size._id,
    tags: [first._id, tag._id],
  });
});

test('a saved tag stays in the flyer filter even when its parent is cancelled', async ({ page, api }) => {
  const tag = { _id: '8'.repeat(24), name: 'Plener', revision: 0 };
  api.respond('POST /tag', { json: { data: tag } });
  await page.goto('/ulotki');
  const tile = page.locator('app-large-flyer');
  await tile.hover();
  await tile.getByRole('button', { name: 'Edytuj ulotkę' }).click();
  const dialog = page.locator('app-flyer-dialog');
  await dialog.getByRole('button', { name: 'Dodaj tag' }).click();
  const name = page.locator('app-name-dialog');
  await name.locator('#name').fill(tag.name);
  await name.getByRole('button', { name: 'Zapisz' }).click();
  await expect(dialog.locator('#tags')).toContainText(tag.name);
  await dialog.getByRole('button', { name: 'Anuluj' }).click();
  await expect(dialog).toBeHidden();
  await page.locator('p-select[placeholder="Tag"]').click();
  await expect(page.getByRole('option', { name: 'Plener' })).toBeVisible();
  expect(api.calls('PUT /flyer/' + flyer._id)).toHaveLength(0);
  expect(api.calls('GET /tag')).toHaveLength(1);
});
