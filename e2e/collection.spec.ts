import { collectors, flyer, partner, user } from './data';
import { expect, test } from './fixtures';

test('saving a status updates both release rows without fetching the list again', async ({ page, api }) => {
  await page.goto('/premiery?r=2026&m=12');
  const buttons = page.locator('app-user-flyer-status-button button');
  await expect(buttons).toHaveCount(2);
  await buttons.first().click();
  const draft = page.locator('.p-popover form');
  await draft.locator('.p-togglebutton').first().click();
  await draft.locator('textarea').fill(' Moja notatka ');
  const payload = { flyer: flyer._id, status: 0, note: 'Moja notatka' };
  api.respond(
    'POST /user-flyer',
    { status: 503, json: { code: 'INTERNAL_ERROR' } },
    {
      status: 201,
      json: {
        data: { ...payload, _id: '9'.repeat(24), user: user._id, flyerName: flyer.filterName },
        statuses: { have: [user._id, partner._id], trade: [], want: [] },
      },
    }
  );
  const save = draft.locator('button[type="submit"]');
  await save.click();
  await expect(draft.getByRole('alert')).toBeVisible();
  await expect(draft.locator('textarea')).toHaveValue(' Moja notatka ');
  await save.click();
  await expect(page.locator('app-flyer-tile [data-status="status-have"]')).toHaveCount(2);
  expect(api.calls('POST /user-flyer').map((request) => request.postDataJSON())).toEqual([payload, payload]);

  await buttons.last().click();
  await expect(draft.locator('textarea')).toHaveValue(payload.note);
  await save.click();
  await expect(draft).toBeHidden();
  expect(api.calls('GET /release')).toHaveLength(1);
  expect(api.calls('GET /user/names')).toHaveLength(0);

  for (const button of await page.locator('app-flyer-tile .users').all()) {
    await expect(button).toHaveText('2');
    await button.click();
    await expect(page.locator('.flyer-users')).toContainText(partner.name);
    await page.keyboard.press('Escape');
    await expect(page.locator('.flyer-users')).toBeHidden();
  }
  expect(api.calls('GET /user/names')).toHaveLength(1);
});

test('exchange sorts collectors, preserves matches in history and shares directory requests', async ({ page, api }) => {
  await page.goto('/wymiana');
  await expect(page.locator('app-collectors .user-name')).toHaveText([user.name, partner.name]);
  const trade = page.getByRole('button', { name: 'Ulotki na wymianę Olek, których szukam: 2' });
  await trade.click();
  await expect(page.locator('app-flyer-tile')).toBeVisible();
  await expect(page).toHaveURL(/status=trade-match/);
  await expect(trade).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Ulotki poszukiwane przez Olek, które mam na wymianę: 1' }).click();
  await expect(page).toHaveURL(/status=want-match/);
  await expect.poll(() => api.calls('GET /user-flyer').length).toBe(2);
  await page.goBack();
  await expect(trade).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Pokaż użytkowników według statusu' }).click();
  await expect(page.locator('.flyer-users')).toContainText(partner.name);
  expect(api.calls('GET /user-flyer')).toHaveLength(3);
  expect(api.calls('GET /user')).toHaveLength(1);
  expect(api.calls('GET /user-offer')).toHaveLength(1);
  expect(api.calls('GET /user/names')).toHaveLength(0);
});

test('film search resets offset, pagination and Back restore the filters', async ({ page, api }) => {
  await page.goto('/filmy?p=20');
  const row = page.locator('tr.table-row');
  await expect(row).toContainText('Kino #20');
  const search = page.getByPlaceholder('Szukaj wg tytułu...');
  await search.fill('Mia');
  await search.fill('Miasto');
  await expect(row).toContainText('Miasto #0');
  await expect(page).toHaveURL(/tytul=Miasto/);
  await page.locator('.p-paginator-next').click();
  await expect(row).toContainText('Miasto #20');
  await page.goBack();
  await expect(row).toContainText('Miasto #0');
  await page.goBack();
  await expect(row).toContainText('Kino #20');
  await expect(search).toHaveValue('');
  expect(api.calls('GET /film')).toHaveLength(5);
});

test('film letter, genre and flyer filters survive paging and returning from a movie', async ({ api, page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/filmy?p=20');
  const title = page.locator('.film-link');
  await expect(title).toHaveText('Kino #20');
  await page.locator('#select-button-letter').getByText('K', { exact: true }).click();
  await expect(title).toHaveText('Kino #0');
  await page.locator('.genre-filter').click();
  await page.getByRole('option', { name: 'Biograficzny' }).click();
  await page.keyboard.press('Escape');
  await page.getByText('Tylko z ulotkami').click();
  await expect(page).toHaveURL(/ulotki=1/);
  await page.locator('.p-paginator-next').click();
  await expect(title).toHaveText('Kino #20');
  const location = page.url();
  await title.click();
  await expect(page).toHaveURL(/\/film\//);
  await page.goBack();
  await expect(page).toHaveURL(location);
  await expect(title).toHaveText('Kino #20');
  const request = api.calls('GET /film').at(-1);
  if (!request) throw new Error('Missing film request');
  const params = new URL(request.url()).searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    first: '20',
    rows: '20',
    letter: 'K',
    genres: '6',
    withFlyers: '1',
  });
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.locator('#select-letter')).toContainText('K');
  await expect(page.locator('.genre-filter')).toContainText('Biograficzny');
  await expect(page.locator('#withFlyers')).toBeChecked();
  await page.getByText('Tylko z ulotkami').click();
  await expect(title).toHaveText('Kino #0');
  await expect(page).not.toHaveURL(/ulotki=/);
});

test('exchange filters preserve the selected flyers and do not reload the directory', async ({ api, page }) => {
  const data = [{ ...collectors[0], recentlyActive: false }, collectors[1]];
  api.respond('GET /user', { json: { data, totalRecords: data.length } });
  await page.goto('/wymiana');
  const tabs = page.getByRole('group', { name: 'Aktywność użytkowników' });
  await expect(tabs.getByRole('button')).toHaveText(['Aktywni', 'Nieaktywni', 'Wszyscy']);
  const names = page.locator('app-collectors .user-name');
  await expect(names).toHaveText([user.name]);
  await tabs.getByText('Nieaktywni').click();
  await expect(names).toHaveText([partner.name]);
  await page.getByRole('button', { name: 'Ulotki w kolekcji Olek: 7' }).click();
  await expect(page.locator('app-flyer-tile')).toBeVisible();
  await tabs.getByText('Wszyscy').click();
  await expect(names).toHaveText([user.name, partner.name]);
  await expect(page).toHaveURL(/aktywnosc=all/);
  await tabs.getByText('Aktywni', { exact: true }).click();
  await expect(names).toHaveText([user.name]);
  await expect(page.locator('app-exchange header')).toContainText('Ulotki w kolekcji Olek');
  expect(api.calls('GET /user')).toHaveLength(1);
  expect(api.calls('GET /user-flyer')).toHaveLength(1);
});

test('mobile exchange opens a match on its own and keeps the selected tab on return', async ({ api, page }) => {
  const data = [{ ...collectors[0], recentlyActive: false }, collectors[1]];
  api.respond('GET /user', { json: { data, totalRecords: data.length } });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/wymiana');
  const list = page.locator('app-collectors');
  const detail = page.locator('app-exchange p-dataview');
  await expect(detail).toBeHidden();
  const inactive = list.getByRole('button', { name: 'Nieaktywni' });
  await inactive.click();
  const match = list.getByRole('button', { name: 'Ulotki na wymianę Olek, których szukam: 2' });
  await expect(match).toBeInViewport({ ratio: 1 });
  await match.click();
  await expect(list).toBeHidden();
  await expect(detail.locator('app-flyer-tile')).toBeInViewport();
  await expect(detail.locator('header')).toContainText('Ulotki na wymianę Olek, których szukam');
  await detail.getByRole('button', { name: 'Wróć do użytkowników' }).click();
  await expect(inactive).toHaveAttribute('aria-pressed', 'true');
  await expect(detail).toBeHidden();
  await match.click();
  await expect(detail).toBeVisible();
  await page.goBack();
  await expect(match).toBeVisible();
  await expect(inactive).toHaveAttribute('aria-pressed', 'true');
});
