import { user } from './data';
import { expect, test } from './fixtures';

test('the mobile header keeps both social links visible and the drawer logo returns home', async ({ api, page }) => {
  api.role = null;
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/kontakt');
  const header = page.getByRole('banner');
  for (const name of ['Facebook', 'Instagram']) {
    await expect(header.getByRole('link', { name })).toBeInViewport({ ratio: 1 });
  }
  const toggle = header.getByRole('button', { name: 'Otwórz menu' });
  await toggle.click();
  const drawer = page.locator('.drawer');
  await expect(drawer.getByRole('link', { name: 'Kontakt' })).toHaveAttribute('aria-current', 'page');
  await expect(drawer.getByRole('button', { name: 'Zaloguj się' })).toBeVisible();
  await drawer.getByRole('button', { name: 'Zamknij menu' }).click();
  await expect(drawer).toBeHidden();
  await toggle.click();
  await drawer.getByRole('link', { name: 'Kinówki – strona główna' }).click();
  await expect(page).toHaveURL('/');
  await expect(drawer).toBeHidden();
});

test('a long account name leaves the desktop navigation accessible', async ({ api, page }) => {
  const name = 'Aleksandra Kolekcjonerka';
  api.respond('GET /auth/check', { json: { ...user, name, role: 'user' } });
  await page.setViewportSize({ width: 1011, height: 768 });
  await page.goto('/ulotki');
  const header = page.getByRole('banner');
  const logo = header.locator('app-logo img');
  await expect(logo).toHaveJSProperty('naturalWidth', 221);
  await header.getByRole('link', { name: 'Kontakt' }).click();
  await expect(page).toHaveURL(/\/kontakt$/);
  const account = header.getByRole('button', { name });
  await expect(account).toBeInViewport({ ratio: 1 });
  await account.click();
  await expect(page.getByText('Ustawienia', { exact: true })).toBeVisible();
  await expect(page.getByText('Administracja', { exact: true })).toHaveCount(0);
});

test('mobile administration is available in the account section', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/kontakt');
  await page.getByRole('button', { name: 'Otwórz menu' }).click();
  await page.getByRole('link', { name: 'Administracja' }).click();
  await expect(page).toHaveURL(/\/admin\/grupy$/);
  await expect(page.locator('.drawer')).toBeHidden();
});
