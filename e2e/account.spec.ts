import { UserFlyerStatus } from '@kinowki/shared';
import { flyer, user } from './data';
import { expect, test } from './fixtures';

const unavailable = { status: 503, json: { code: 'INTERNAL_ERROR' } };

test('a session outage keeps the protected URL and allows manual retry', async ({ api, page }) => {
  api.respond('GET /auth/check', unavailable, unavailable);
  await page.goto('/ustawienia');
  await expect(page.getByRole('alert')).toContainText('Nie udało się sprawdzić sesji');
  await expect(page).toHaveURL(/\/ustawienia$/);
  expect(api.calls('GET /auth/check')).toHaveLength(2);
  expect(api.calls('GET /user/me')).toHaveLength(0);
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  await expect(page.locator('#city')).toHaveValue('Kraków');
  expect(api.calls('GET /auth/check')).toHaveLength(3);
});

test('one transient error automatically recovers without redirecting the admin', async ({ api, page }) => {
  api.respond('GET /auth/check', unavailable);
  await page.goto('/admin/grupy');
  await expect(page.locator('tr.table-row')).toContainText('Seria');
  await expect(page).toHaveURL(/\/admin\/grupy$/);
  expect(api.calls('GET /auth/check')).toHaveLength(2);
  expect(api.calls('GET /film-group')).toHaveLength(1);
});

test('login and logout propagate to a second tab and remove protected views', async ({ page, context, api }) => {
  api.role = null;
  await page.goto('/kontakt');
  const second = await context.newPage();
  await second.goto('/kontakt');
  await second.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(second.locator('app-login-dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  const login = page.locator('app-login-dialog');
  await login.locator('#email').fill(user.email);
  await login.locator('#password').fill('Test12345');
  await login.getByRole('button', { name: 'Zaloguj się' }).click();
  await expect(second.getByRole('button', { name: user.name })).toBeVisible();
  await expect(second.locator('app-login-dialog')).toHaveCount(0);
  await second.getByRole('button', { name: user.name }).click();
  await second.getByText('Administracja', { exact: true }).click();
  await expect(second.locator('tr.table-row')).toContainText('Seria');
  await second.getByRole('button', { name: 'Dodaj' }).click();
  await expect(second.locator('app-name-dialog')).toBeVisible();
  await page.getByRole('button', { name: user.name }).click();
  await page.getByText('Wyloguj', { exact: true }).click();
  await expect(second).toHaveURL(/\/ulotki$/);
  await expect(second.locator('app-admin, app-name-dialog')).toHaveCount(0);
  await expect(second.getByRole('button', { name: 'Zaloguj się' })).toBeVisible();
  expect(api.calls('POST /auth/login')).toHaveLength(1);
  expect(api.calls('POST /auth/logout')).toHaveLength(1);
});

test('an anonymous visitor can request another activation email from the login form', async ({ api, page }) => {
  api.role = null;
  api.respond('POST /auth/resend-activation', { status: 202, json: { message: 'Accepted' } });
  await page.goto('/kontakt');
  await page.getByRole('button', { name: 'Zaloguj się' }).click();
  await page.locator('app-login-dialog #email').fill(user.email);
  await page.getByRole('button', { name: 'Wyślij ponownie link aktywacyjny' }).click();
  const dialog = page.locator('app-email-link-dialog');
  await expect(dialog.locator('#email')).toHaveValue(user.email);
  await dialog.getByRole('button', { name: 'Wyślij' }).click();
  await expect(page.getByText('Przyjęto zgłoszenie')).toBeVisible();
  expect(api.calls('POST /auth/resend-activation').map((r) => r.postDataJSON())).toEqual([{ email: user.email }]);
  expect(api.calls('GET /auth/check')).toHaveLength(1);
});

test('a failed profile save unlocks the form and clearing city sends null', async ({ api, page }) => {
  api.role = 'user';
  await page.goto('/ustawienia');
  await expect(page.locator('#city')).toHaveValue('Kraków');
  await page.locator('#city').fill('');
  api.respond('PUT /user/me', unavailable, { json: { message: 'ok' } });
  const save = page.getByRole('button', { name: 'Zapisz zmiany' });
  await save.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(save).toBeEnabled();
  expect(api.calls('PUT /user/me')).toHaveLength(1);
  await save.click();
  await expect(page.getByRole('button', { name: 'Zapisano' })).toBeDisabled();
  expect(api.calls('PUT /user/me')[1].postDataJSON()).toMatchObject({ city: null });
});

test('a member can turn tile backgrounds off and back on without changing the status', async ({ api, page }) => {
  api.role = 'user';
  const userFlyer = { _id: '8'.repeat(24), user: user._id, status: UserFlyerStatus.HAVE };
  const flyers = { json: { data: [{ ...flyer, userFlyer }], totalRecords: 1 } };
  api.respond('GET /flyer', flyers, flyers, flyers);
  const preference = page.getByRole('switch', { name: 'Koloruj tło kafelków według statusu ulotki' });
  const tile = page.locator('app-large-flyer');
  const status = tile.locator('[data-status="status-have"]');
  const transparent = 'rgba(0, 0, 0, 0)';
  const toggle = async (enabled: boolean) => {
    await expect(preference).toBeChecked({ checked: !enabled });
    await preference.click();
    api.respond('PUT /user/me', { json: { message: 'ok' } });
    await page.getByRole('button', { name: 'Zapisz zmiany' }).click();
    await expect(page.getByRole('button', { name: 'Zapisano' })).toBeDisabled();
    expect(api.calls('PUT /user/me').at(-1)?.postDataJSON()).toMatchObject({ colorFlyerTiles: enabled });
    await page.getByRole('link', { name: 'Ulotki', exact: true }).click();
    await expect(status).toBeVisible();
  };

  await page.goto('/ustawienia');
  await toggle(false);
  await expect(tile).toHaveCSS('background-color', transparent);
  const saved = { ...user, role: 'user', colorFlyerTiles: false };
  api.respond('GET /auth/check', { json: saved }, { json: saved });
  await page.reload();
  await expect(tile).toHaveCSS('background-color', transparent);
  api.respond('GET /user/me', { json: { data: saved } });
  await page.goto('/ustawienia');
  await toggle(true);
  await expect(tile).not.toHaveCSS('background-color', transparent);
});

test('bulk marking requires confirmation and refreshes the total once', async ({ api, page }) => {
  api.role = 'user';
  await page.goto('/ustawienia');
  await page.getByRole('button', { name: 'Oznacz wszystkie jako „szukam”' }).click();
  expect(api.calls('POST /unmarked-flyers')).toHaveLength(0);
  api.respond('POST /unmarked-flyers', { json: { message: 'ok' } });
  api.respond('GET /unmarked-flyers', { json: { data: 0 } });
  await page.getByRole('button', { name: 'Oznacz wszystkie', exact: true }).click();
  await expect(page.getByText('Wszystkie ulotki zostały już oznaczone')).toBeVisible();
  expect(api.calls('POST /unmarked-flyers')).toHaveLength(1);
  expect(api.calls('GET /unmarked-flyers')).toHaveLength(2);
});
