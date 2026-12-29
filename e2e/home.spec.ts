import { film, home } from './data';
import { expect, test } from './fixtures';

test('a guest can register or search the catalogue from the home page', async ({ api, page }) => {
  api.role = null;
  await page.goto('/');
  await page.getByRole('button', { name: 'Załóż konto' }).click();
  const dialog = page.locator('app-register-dialog');
  await expect(dialog.getByLabel('Nazwa użytkownika')).toBeVisible();
  await dialog.getByRole('button', { name: 'Anuluj' }).click();
  await expect(dialog).toBeHidden();

  const search = page.getByLabel('Tytuł filmu');
  await search.fill('  Król & Król  ');
  await search.press('Enter');
  await expect(page.getByPlaceholder('Szukaj wg tytułu...')).toHaveValue('Król & Król');
  expect(new URL(page.url()).searchParams.get('nazwa')).toBe('Król & Król');
});

test('home search shows one focus ring and keeps the submit button distinct', async ({ page }) => {
  await page.goto('/');
  const form = page.getByRole('search');
  const input = form.getByRole('searchbox');
  const submit = form.getByRole('button', { name: 'Szukaj w katalogu' });
  await input.click();
  await expect(form).toHaveCSS('outline-style', 'solid');
  await expect(input).toHaveCSS('outline-style', 'none');
  await input.press('Tab');
  await expect(submit).toBeFocused();
  await expect(submit).toHaveCSS('outline-style', 'solid');
  await expect(form).toHaveCSS('outline-style', 'none');
  await submit.press('Shift+Tab');
  await expect(input).toBeFocused();
  await expect(form).toHaveCSS('outline-style', 'solid');
  await expect(input).toHaveCSS('outline-style', 'none');
});

test('one home response supports switching feeds and opening separate editions of the same film', async ({
  api,
  page,
}) => {
  api.role = 'user';
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Moja kolekcja' })).toHaveAttribute('href', '/kolekcja');
  await expect(page.getByRole('link', { name: 'Wszystkie premiery' })).toHaveAttribute('href', '/premiery');
  const covers = page.locator('.rail a');
  await expect(covers).toHaveCount(home.premieres.length);
  await expect(covers.first()).toContainText('1 stycznia 2027');
  await page.getByRole('button', { name: 'Ostatnio dodane' }).click();
  await expect(covers).toHaveCount(2);
  await expect(covers.first()).toContainText('21 grudnia 2026');
  await expect(covers.first().locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/first.jpg');
  await expect(covers.last().locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/second.jpg');
  await expect(page.getByRole('link', { name: 'Wszystkie ulotki' })).toHaveAttribute('href', /^\/ulotki(\?|$)/);
  expect(api.calls('GET /home')).toHaveLength(1);
  expect(api.calls('GET /flyer')).toHaveLength(0);
  await covers.last().click();
  await expect(page).toHaveURL('/film/' + film._id);
});

test('a phone scrolls only the covers and changing feeds returns to the first cover', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  const rail = page.locator('.rail');
  const first = rail.locator('a').first();
  const previous = page.getByRole('button', { name: 'Poprzednie ulotki' });
  await expect(previous).toBeDisabled();
  await page.getByRole('button', { name: 'Następne ulotki' }).click();
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(previous).toBeEnabled();
  await page.getByRole('button', { name: 'Ostatnio dodane' }).click();
  await expect(first).toContainText(film.title);
  await expect(previous).toBeDisabled();
  await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBe(0);
  expect(await page.locator('main').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('retrying a failed home feed preserves the search text and refreshes the counts and covers', async ({
  api,
  page,
}) => {
  api.respond('GET /home', { status: 503, json: { code: 'INTERNAL_ERROR' } });
  await page.goto('/');
  const search = page.getByLabel('Tytuł filmu');
  await search.fill('Mój film');
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  await expect(page.locator('.rail a')).toHaveCount(home.premieres.length);
  await expect(page.getByText(String(home.stats.users), { exact: true })).toBeVisible();
  await expect(search).toHaveValue('Mój film');
});
