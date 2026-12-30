import { UserFlyerStatus } from '@kinowki/shared';
import { collectors, flyer, offer, partner, user } from './data';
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
  await expect(page).toHaveURL(/ulotki=0/);
});

test('exchange filters preserve the selected flyers and do not reload the directory', async ({ api, page }) => {
  const data = [{ ...collectors[0], recentlyActive: false }, collectors[1]];
  api.respond('GET /user', { json: { data, totalRecords: data.length } });
  await page.goto('/wymiana');
  const tabs = page.getByRole('group', { name: 'Aktywność użytkowników' });
  await expect(tabs.getByRole('button')).toHaveText(['Aktywni 1', 'Nieaktywni 1', 'Wszyscy 2']);
  const names = page.locator('app-collectors .user-name');
  await expect(names).toHaveText([user.name]);
  await tabs.getByText('Nieaktywni').click();
  await expect(names).toHaveText([partner.name]);
  await page.getByRole('button', { name: 'Ulotki w kolekcji Olek: 7' }).click();
  await expect(page.locator('app-flyer-tile')).toBeVisible();
  await tabs.getByText('Wszyscy').click();
  await expect(names).toHaveText([user.name, partner.name]);
  await expect(page).toHaveURL(/aktywnosc=all/);
  await tabs.getByRole('button', { name: 'Aktywni', exact: true }).click();
  await expect(names).toHaveText([user.name]);
  await expect(page.locator('app-exchange header h2')).toHaveText('Olek');
  await expect(page.locator('app-exchange header button[aria-pressed=true]')).toContainText('Kolekcja');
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
  await expect(detail.locator('header h2')).toHaveText('Olek');
  await expect(detail.locator('header button[aria-pressed=true]')).toContainText('Mogę zdobyć');
  await detail.getByRole('button', { name: 'Wróć do użytkowników' }).click();
  await expect(inactive).toHaveAttribute('aria-pressed', 'true');
  await expect(detail).toBeHidden();
  await match.click();
  await expect(detail).toBeVisible();
  await page.goBack();
  await expect(match).toBeVisible();
  await expect(inactive).toHaveAttribute('aria-pressed', 'true');
});

test('exchange remembers sorting per account, searches locally and switches the selected offer', async ({
  api,
  page,
}) => {
  const extra = { ...collectors[0], name: 'Ania', city: 'Łódź', _id: 'c'.repeat(24), haveTotal: 1245 };
  const data = [...collectors, extra];
  const response = { json: { data, totalRecords: data.length } };
  api.respond('GET /user', response, response);
  await page.goto('/wymiana');
  const directory = page.locator('app-collectors');
  const names = directory.locator('.user-name');
  const sort = page.getByRole('combobox', { name: 'Sortowanie kolekcjonerów' });
  await expect(names).toHaveText([user.name, partner.name, extra.name]);
  await directory.getByRole('button', { name: partner.name, exact: true }).click();
  await expect(page).toHaveURL(/status=trade-match/);
  const filters = page.getByRole('group', { name: 'Ulotki kolekcjonera' });
  await expect(filters.getByRole('button')).toHaveCount(6);
  await expect(page.locator('app-exchange header a')).toHaveAttribute('href', 'mailto:' + partner.email);
  await sort.selectOption('have');
  await expect(names).toHaveText([user.name, extra.name, partner.name]);
  const search = page.getByRole('searchbox', { name: 'Szukaj po nicku lub mieście' });
  await search.fill('lodz');
  await expect(names).toHaveText([extra.name]);
  await expect(page.locator('app-exchange header h2')).toHaveText(partner.name);
  expect(api.calls('GET /user')).toHaveLength(1);
  expect(api.calls('GET /user-offer')).toHaveLength(1);
  expect(api.calls('GET /user-flyer')).toHaveLength(1);
  await filters.getByRole('button', { name: /Na wymianę/ }).click();
  await expect(page).toHaveURL(/status=trade&/);
  await page.reload();
  await expect(sort).toHaveValue('have');
  await expect(names).toHaveText([user.name, extra.name, partner.name]);
  await directory.getByRole('button', { name: 'Moje ulotki' }).click();
  await expect(filters.getByRole('button')).toHaveCount(4);
  await expect(page.locator('app-exchange header a')).toHaveCount(0);
  api.role = null;
  await page.reload();
  await expect(sort).toHaveValue('name');
});

test('exchange keeps the directory page on mobile return and resets it on search', async ({ api, page }) => {
  const data = Array.from({ length: 17 }, (_, i) => ({
    ...collectors[0],
    _id: String(i + 1).padStart(24, '0'),
    name: 'Nick' + String(i).padStart(2, '0'),
  }));
  api.respond('GET /user', { json: { data, totalRecords: data.length } });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/wymiana');
  const directory = page.locator('app-collectors');
  await expect(directory.locator('.user-name')).toHaveCount(15);
  await directory.locator('.p-paginator-next').click();
  await expect(directory.locator('.user-name')).toHaveText(['Nick15', 'Nick16']);
  await directory.getByRole('button', { name: 'Nick16', exact: true }).click();
  await expect(page.locator('app-exchange header h2')).toHaveText('Nick16');
  await page.getByRole('button', { name: 'Wróć do użytkowników' }).click();
  await expect(directory.locator('.user-name')).toHaveText(['Nick15', 'Nick16']);
  await directory.getByRole('searchbox').fill('Nick01');
  await expect(directory.locator('.user-name')).toHaveText(['Nick01']);
  expect(api.calls('GET /user')).toHaveLength(1);
});

test('exchange opens extra statuses on demand and restores the current one on Back', async ({ api, page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/wymiana?uzytkownik=' + partner._id + '&status=have');
  const menu = page.locator('app-exchange header button[aria-haspopup=menu]');
  await expect(page.locator('app-flyer-tile')).toBeVisible();
  await expect(menu).toHaveText('Pozostałe');
  await menu.click();
  const unmarked = page.getByRole('menuitem', { name: /Nieoznaczone/ });
  await expect(unmarked).toContainText('1234');
  await expect(page.getByRole('menuitem', { name: /Nie interesuje mnie/ })).toContainText('8');
  expect(api.calls('GET /user-flyer')).toHaveLength(1);
  await unmarked.click();
  await expect(menu).toContainText('Nieoznaczone');
  await expect.poll(() => api.calls('GET /user-flyer').length).toBe(2);
  expect(Object.fromEntries(new URL(api.calls('GET /user-flyer')[1].url()).searchParams)).toEqual({
    user: partner._id,
    state: 'unmarked',
    first: '0',
    rows: '18',
  });
  await menu.click();
  await page.getByRole('menuitem', { name: /Nie interesuje mnie/ }).click();
  await expect(page).toHaveURL(/status=unwanted/);
  await expect(menu).toContainText('Nie interesuje mnie');
  await page.goBack();
  await expect(menu).toContainText('Nieoznaczone');
  await page.goto('/wymiana?uzytkownik=' + user._id + '&status=unmarked');
  await expect(menu).toContainText('1240');
});

test('exchange skips restricted lists when a guest follows a saved URL', async ({ api, page }) => {
  api.role = null;
  await page.goto('/wymiana?uzytkownik=' + partner._id + '&status=unmarked');
  await expect(page).not.toHaveURL(/status=/);
  await expect(page.locator('app-collectors .user-name')).toHaveCount(2);
  expect(api.calls('GET /user-flyer')).toHaveLength(0);
});

test('guests can browse public collections and offers without match controls', async ({ api, page }) => {
  api.role = null;
  await page.goto('/wymiana');
  await expect(page.locator('app-collectors select')).toHaveValue('name');
  await page.getByRole('button', { name: 'Ulotki na wymianę Olek: 4' }).click();
  await expect(page.locator('app-flyer-tile')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Ulotki kolekcjonera' }).getByRole('button')).toHaveCount(3);
  expect(api.calls('GET /user-offer')).toHaveLength(0);
});

test('exchange updates both match counters after changing a flyer status', async ({ api, page }) => {
  await page.goto('/wymiana?uzytkownik=' + partner._id + '&status=trade-match');
  const matches = page.getByRole('group', { name: 'Ulotki kolekcjonera' });
  await expect(matches.getByRole('button', { name: /Mogę zdobyć/ })).toContainText('2');
  api.respond('GET /user-offer', {
    json: { data: { activeUser: user._id, offers: { trade: { [partner._id]: 1 }, want: { [partner._id]: 1 } } } },
  });
  api.respond('POST /user-flyer', {
    status: 201,
    json: {
      data: { _id: '9'.repeat(24), user: user._id, flyer: flyer._id, status: 0, flyerName: flyer.filterName },
      statuses: { have: [user._id, partner._id], trade: [], want: [] },
    },
  });
  await page.getByRole('button', { name: 'Zmień status ulotki' }).click();
  const draft = page.locator('.p-popover form');
  await draft.locator('.p-togglebutton').first().click();
  await draft.locator('button[type="submit"]').click();
  await expect(matches.getByRole('button', { name: /Mogę zdobyć/ })).toContainText('1');
  await expect(page.getByRole('button', { name: 'Ulotki na wymianę Olek, których szukam: 1' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  await expect.poll(() => api.calls('GET /user-flyer').length).toBe(2);
});

test('removing a trade from my collection refreshes the exchange page and preserves the offer', async ({
  api,
  page,
}) => {
  const entry = { _id: '9'.repeat(24), user: user._id, status: UserFlyerStatus.TRADE };
  const trade = { ...offer, trade: [user._id], userFlyer: entry };
  const removed = { ...entry, inCollection: false };
  const statuses = { have: trade.have, trade: trade.trade, want: trade.want, tradeOnlyCount: 1 };
  api.respond(
    'GET /user-flyer',
    { json: { data: [trade], totalRecords: 1 } },
    { json: { data: [], totalRecords: 0 } },
    { json: { data: [{ ...trade, ...statuses, userFlyer: removed }], totalRecords: 1 } }
  );
  const directory = (haveTotal: number) => ({
    json: { data: [{ ...collectors[1], haveTotal, tradeTotal: 1 }], totalRecords: 1 },
  });
  api.respond('GET /user', directory(1), directory(0));
  api.respond('PUT /user-flyer/' + entry._id, {
    json: { data: { ...removed, flyer: trade._id, flyerName: 'Film' }, statuses },
  });
  await page.goto('/wymiana?uzytkownik=' + user._id + '&status=have');
  const tabs = page.getByRole('group', { name: 'Ulotki kolekcjonera' });
  const collection = tabs.getByRole('button', { name: /Kolekcja/ });
  await expect(collection).toContainText('1');
  await page.getByRole('button', { name: 'Zmień status ulotki' }).click();
  const draft = page.locator('.p-popover form');
  await draft.getByText('Uwzględnij w kolekcji').click();
  await draft.locator('button[type="submit"]').click();
  await expect(collection).toContainText('0');
  await expect(page.locator('app-flyer-tile')).toHaveCount(0);
  await tabs.getByRole('button', { name: /Na wymianę/ }).click();
  await expect(page.locator('app-flyer-tile')).toHaveCount(1);
  expect(api.calls('GET /user-flyer')).toHaveLength(3);
});
