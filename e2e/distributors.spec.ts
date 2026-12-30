import type { DistributorDto } from '@kinowki/shared';
import { distributor, film, flyer, releases } from './data';
import { expect, test } from './fixtures';

const archived: DistributorDto = {
  ...distributor,
  name: 'Luna Cinema',
  logo: 'luna.png',
  releasesCount: 14,
  pastReleasesCount: 14,
  pastReleasesWithFlyersCount: 7,
  pastReleasesWithFlyersPercent: 50,
  flyerProbability: 40,
  firstYear: 2015,
  lastYear: 2015,
  isArchived: true,
};

for (const role of ['admin', 'user'] as const) {
  test(`percentage headers align with their values for ${role}`, async ({ api, page }) => {
    api.role = role;
    api.respond('GET /distributor', { json: { data: [archived], totalRecords: 1 } });
    await page.goto('/dystrybutorzy');
    const labels = page.locator('.labels .caption ~ span');
    const metrics = page.getByRole('meter');
    await expect(metrics).toHaveCount(2);
    for (const width of [1550, 850, 375]) {
      await page.setViewportSize({ width, height: 900 });
      for (let i = 0; i < 2; i++) {
        const label = await labels.nth(i).boundingBox();
        const value = await metrics.nth(i).boundingBox();
        if (!label || !value) throw new Error('Missing percentage or label');
        expect(label.x + label.width).toBeCloseTo(value.x + value.width, 0);
      }
    }
  });
}

test('distributor filters reset only the directory page and preserve the selected premiere list', async ({
  api,
  page,
}) => {
  const active = { ...archived, _id: '8'.repeat(24), name: 'Luna Film', isArchived: false, lastYear: 2099 };
  api.respond(
    'GET /distributor',
    { json: { data: [archived], totalRecords: 11 } },
    { json: { data: [active], totalRecords: 1 } },
    { json: { data: [archived], totalRecords: 1 } }
  );
  api.respond('GET /release', {
    json: { data: [{ ...releases[0], distributors: [active, archived] }], totalRecords: 14 },
  });
  await page.goto('/dystrybutorzy?aktywnosc=all&p=10&nazwa=Luna&premiery=10&dystrybutor=' + archived._id);
  const row = page.locator('.directory > p-table tbody tr');
  await expect(row.locator('.years')).toHaveText('14 premier · 2015');
  await expect(row.getByRole('img', { name: 'Archiwum' })).toBeVisible();
  await expect(row.getByRole('meter')).toHaveText(['50%', '40%']);
  const header = page.locator('app-distributor-releases > header');
  await expect(header.locator('h2')).toHaveText('Luna Cinema');
  await expect(header.locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/logos/luna.png');
  await page.getByRole('button', { name: 'Aktywni', exact: true }).click();
  await expect(row).toContainText(active.name);
  await expect(header.locator('h2')).toHaveText('Luna Cinema');
  await expect(header.locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/logos/luna.png');
  await page.getByRole('button', { name: 'Nieaktywni' }).click();
  await expect(row).toContainText(archived.name);
  const requests = api.calls('GET /distributor').map((request) => new URL(request.url()).searchParams);
  expect(requests.map((params) => params.get('activity'))).toEqual([null, 'active', 'archive']);
  expect(requests.map((params) => params.get('first'))).toEqual(['10', '0', '0']);
  expect(requests.every((params) => params.get('name') === 'Luna')).toBe(true);
  expect(api.calls('GET /release')).toHaveLength(1);
  expect(new URL(page.url()).searchParams.get('premiery')).toBe('10');
});

test('shared releases link only the other distributors and follow the current selection', async ({ api, page }) => {
  const studio = {
    ...distributor,
    _id: '8'.repeat(24),
    name: 'Stowarzyszenie Kin Studyjnych',
    logo: 'kino.png',
    pastReleasesCount: 10,
    flyerProbability: 100,
  };
  const festival = { ...distributor, _id: '9'.repeat(24), name: 'Młode Horyzonty Dystrybucja' };
  const shared = { ...releases[0], distributors: [studio, distributor, festival], releaseType: 4, note: 'Wersja 4K' };
  const pair = { ...releases[1], date: '2099-12-01', distributors: [archived, studio], flyers: [] };
  const solo = { ...releases[0], _id: '4'.repeat(24), date: '2099-12-01' };
  api.respond(
    'GET /release',
    {
      json: {
        data: [shared, pair, solo],
        totalRecords: 3,
        stats: { distributor, years: [{ year: 2026, releases: 3, withFlyers: 2, flyers: 2 }] },
      },
    },
    {
      json: {
        data: [shared, pair],
        totalRecords: 2,
        stats: { distributor: studio, years: [{ year: 2026, releases: 2, withFlyers: 1, flyers: 1 }] },
      },
    }
  );
  await page.goto('/dystrybutorzy?dystrybutor=' + distributor._id);
  const badges = page.locator('app-distributor-releases app-distributor-badge');
  const first = badges.first();
  await expect(first.getByText('wraz z', { exact: true })).toHaveCount(1);
  await expect(first.getByRole('link')).toHaveText([studio.name, festival.name]);
  await expect(first.locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/logos/kino.png');
  await expect(first).toContainText('wznowienie · Wersja 4K');
  await expect(badges.nth(1).getByRole('link')).toHaveText(studio.name);
  await expect(badges.getByRole('meter')).toHaveText('100%');
  await expect(badges.last()).toBeEmpty();
  await expect(page.locator('.film-row time').last()).toHaveAttribute('datetime', '2099-12-01');
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const [a, b] = await first
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => link.getBoundingClientRect()));
    expect(a.bottom).toBeLessThanOrEqual(b.top);
    expect(a.left).toEqual(b.left);
    const meter = badges.getByRole('meter');
    expect(await meter.evaluate((el) => el.clientHeight)).toBeLessThanOrEqual(20);
    expect(await badges.nth(1).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await first.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  await first.getByRole('link', { name: studio.name }).click();
  await expect(page.locator('app-distributor-releases > header h2')).toHaveText(studio.name);
  await expect(first.getByRole('link')).toHaveText([distributor.name, festival.name]);
  await expect(badges.getByRole('meter')).toHaveText('40%');
  await expect(page.locator('app-distributor-releases .heading .stats')).toHaveText('2 premiery · 1 ulotka');
  expect(api.calls('GET /release').map((req) => new URL(req.url()).searchParams.get('omitStats'))).toEqual([
    null,
    null,
  ]);
});

test('a distributor with no past releases shows no percentage and can be opened on mobile', async ({ api, page }) => {
  const upcoming = {
    ...archived,
    isArchived: false,
    firstYear: 2099,
    lastYear: 2099,
    releasesCount: 1,
    pastReleasesCount: 0,
    pastReleasesWithFlyersCount: 0,
    pastReleasesWithFlyersPercent: 0,
    flyerProbability: 0,
  };
  api.respond('GET /distributor', { json: { data: [upcoming], totalRecords: 1 } });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/dystrybutorzy');
  const row = page.locator('.directory > p-table tbody tr');
  await expect(page.getByRole('button', { name: 'Aktywni', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(new URL(api.calls('GET /distributor')[0].url()).searchParams.get('activity')).toBe('active');
  await expect(row.locator('.metric')).toHaveText(['—', '—']);
  await expect(row.locator('.years')).toHaveText('1 premiera · 2099');
  await row.click();
  await expect(page.locator('app-distributor-releases > header h2')).toHaveText('Luna Cinema');
  await page.getByRole('button', { name: 'Wróć do dystrybutorów' }).click();
  await expect(row).toBeVisible();
});

test('the two meters explain their different sample sizes on hover and focus', async ({ api, page }) => {
  api.respond('GET /distributor', { json: { data: [archived], totalRecords: 1 } });
  await page.goto('/dystrybutorzy');
  const tooltip = page.getByRole('tooltip');
  await page.getByRole('meter', { name: 'Ogółem' }).hover();
  await expect(tooltip).toContainText('7 z 14');
  await page.mouse.move(0, 0);
  await expect(tooltip).toHaveCount(0);
  await page.getByRole('meter', { name: 'Ostatnie 10' }).focus();
  await expect(tooltip).toContainText('4 z 10');
});

test('upcoming releases show individual results beside each distributor with history', async ({ api, page }) => {
  const small = { ...distributor, _id: '8'.repeat(24), name: 'Studio', pastReleasesCount: 3, flyerProbability: 66 };
  const unknown = { ...distributor, _id: '9'.repeat(24), name: 'Nowy', pastReleasesCount: 0, flyerProbability: 0 };
  const data = [
    { ...releases[0], date: '2099-12-01', flyers: [], distributors: [archived, small, unknown] },
    { ...releases[1], date: '2099-12-02', distributors: [small] },
  ];
  api.respond('GET /release', { json: { data, totalRecords: data.length } });
  await page.goto('/premiery?r=2026&m=12');
  const badges = page.locator('app-distributor-badge');
  await expect(badges.first().getByRole('link')).toHaveText([archived.name, small.name, unknown.name]);
  const meters = badges.getByRole('meter');
  await expect(meters).toHaveText(['40%', '66%']);
  await expect(meters.locator('.bar')).toHaveCount(0);
  await meters.first().hover();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toContainText(/Luna Cinema.*4 z 10/s);
  await page.mouse.move(0, 0);
  await meters.last().focus();
  await expect(tooltip).toContainText(/Studio.*2 z 3/s);
});

test('logos use the CDN only for assigned files and fall back to initials when missing', async ({ api, page }) => {
  api.role = 'user';
  const data = [
    { ...archived, name: 'Kino Świat', logo: 'kino-swiat.png' },
    { ...archived, _id: '8'.repeat(24), name: 'Gutek Film', logo: null },
    { ...archived, _id: '9'.repeat(24), name: 'Studio', logo: 'missing.ico' },
  ];
  api.respond('GET /distributor', { json: { data, totalRecords: data.length } });
  const urls: string[] = [];
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await page.route('https://cdn.kinowki.pl/logos/**', (route) => {
    const url = route.request().url();
    urls.push(url);
    return url.endsWith('/missing.ico') ? route.fulfill({ status: 404 }) : route.fallback();
  });
  await page.goto('/dystrybutorzy');
  const logos = page.locator('.directory app-distributor-logo');
  await expect(logos.first().locator('img')).toHaveJSProperty('complete', true);
  await expect(logos.nth(1)).toHaveText('GF');
  await expect(logos.last()).toHaveText('ST');
  expect(urls.sort()).toEqual([
    'https://cdn.kinowki.pl/logos/kino-swiat.png',
    'https://cdn.kinowki.pl/logos/missing.ico',
  ]);
  expect(warnings.some((text) => text.includes('[logo]') && text.includes('missing.ico'))).toBe(true);
});

test('admin previews a logo, saves only its filename and can clear it', async ({ api, page }) => {
  const item = { ...archived, name: 'Kino Świat', logo: 'kino-swiat.png' };
  const path = 'PUT /distributor/' + item._id;
  api.respond('GET /distributor', { json: { data: [], totalRecords: 0 } }, { json: { data: [item], totalRecords: 1 } });
  api.respond('POST /distributor', { json: { data: item }, status: 201 });
  api.respond(path, { json: { data: { ...item, logo: null } } });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.route('https://cdn.kinowki.pl/logos/brak.png', (route) => route.fulfill({ status: 404 }));
  await page.goto('/dystrybutorzy');
  await page.getByRole('button', { name: 'Dodaj dystrybutora' }).click();
  const dialog = page.getByRole('dialog');
  const logo = dialog.getByLabel('Logo (opcjonalne)');
  const preview = dialog.locator('app-distributor-logo');
  const save = dialog.getByRole('button', { name: 'Zapisz' });
  await dialog.getByLabel('Nazwa').fill(item.name);
  await expect(preview).toHaveText('KŚ');
  await logo.fill('../logo.png');
  await save.click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  expect(api.calls('POST /distributor')).toHaveLength(0);
  await logo.fill('brak.png');
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expect(dialog.getByText(/Nie udało się wczytać logo/)).toBeVisible();
  await expect(preview).toHaveText('KŚ');
  await logo.fill(item.logo);
  await expect(dialog.getByText(/Nie udało się wczytać logo/)).toHaveCount(0);
  await expect(preview.locator('img')).toHaveAttribute('src', 'https://cdn.kinowki.pl/logos/kino-swiat.png');
  await save.click();
  const row = page.locator('.directory .table-row');
  await expect(row.locator('app-distributor-logo img')).toBeVisible();
  expect(api.calls('POST /distributor')[0].postDataJSON()).toEqual({ name: item.name, logo: item.logo });
  await row.getByRole('button', { name: 'Edytuj dystrybutora' }).click();
  await expect(logo).toHaveValue(item.logo);
  await logo.clear();
  await expect(preview).toHaveText('KŚ');
  await save.click();
  await expect(dialog).toHaveCount(0);
  expect(api.calls(path)[0].postDataJSON()).toEqual({ name: item.name, logo: null, revision: item.revision });
});

test('distributor links open the selected release list from every catalogue view', async ({ api, page }) => {
  for (const path of ['/ulotki', '/filmy', '/film/' + film._id, '/premiery?r=2026&m=12']) {
    await page.goto(path);
    const link = page.locator('app-distributor-links a').first();
    await expect(link).toHaveText(distributor.name);
    await expect(link.locator('app-distributor-logo')).toHaveCSS('width', path === '/ulotki' ? '14px' : '18px');
    await link.click();
    await expect(page.locator('app-distributor-releases > header h2')).toHaveText(distributor.name);
    const params = new URL(page.url()).searchParams;
    expect(params.get('dystrybutor')).toBe(distributor._id);
    expect(params.get('aktywnosc')).toBe('all');
    const request = api.calls('GET /release').at(-1);
    if (!request) throw new Error('Missing distributor releases request');
    expect(new URL(request.url()).searchParams.get('distributor')).toBe(distributor._id);
    await page.goBack();
    await expect(page).toHaveURL(path);
  }
});

for (const mobile of [false, true]) {
  test('passport links each distributor separately on ' + (mobile ? 'mobile' : 'desktop'), async ({ api, page }) => {
    const studio = { ...archived, name: 'Łódź & Film', logo: 'studio.png' };
    const distributors = [
      { _id: '8'.repeat(24), name: 'Bez logo' },
      studio,
      { _id: '9'.repeat(24), name: 'Uszkodzone logo', logo: 'missing.png' },
    ];
    const item = { ...flyer, releases: [{ ...flyer.releases[0], distributors }] };
    const endpoint = 'GET /flyer/' + flyer._id + '/passport';
    const origin = mobile ? '/ulotki' : '/premiery?r=2026&m=12';
    if (mobile) {
      await page.setViewportSize({ width: 375, height: 800 });
      api.respond('GET /flyer', { json: { data: [item], totalRecords: 1 } });
    } else {
      api.respond(endpoint, { json: { data: item } });
    }
    api.respond('GET /distributor', { json: { data: [studio], totalRecords: 1 } });
    await page.route('https://cdn.kinowki.pl/logos/missing.png', (route) => route.fulfill({ status: 404 }));
    await page.goto(origin);
    await page.getByRole('button', { name: 'Szczegóły ulotki' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Paszport ulotki' });
    const links = dialog.locator('app-distributor-links a');
    await expect(links).toHaveText(distributors.map((item) => item.name));
    await expect(links.locator('.pi-building')).toHaveCount(2);
    const logo = links.nth(1).locator('img');
    await expect(logo).toHaveAttribute('src', 'https://cdn.kinowki.pl/logos/studio.png');
    await expect(logo).toHaveCSS('width', '18px');
    expect(api.calls(endpoint)).toHaveLength(mobile ? 0 : 1);
    await logo.click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('app-distributor-releases > header h2')).toHaveText(studio.name);
    expect(new URL(page.url()).searchParams.get('nazwa')).toBe(studio.name);
    await page.goBack();
    await expect(page).toHaveURL(origin);
    await expect(dialog).toBeHidden();
  });
}

test('following a passport link within the distributor page dismisses the passport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/dystrybutorzy?dystrybutor=' + distributor._id);
  await page.getByRole('button', { name: 'Szczegóły ulotki' }).first().click();
  const dialog = page.locator('dialog[aria-label="Paszport ulotki"]');
  await dialog.locator('app-distributor-links a').first().click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('app-distributor-releases > header h2')).toHaveText(distributor.name);
  await page.getByRole('button', { name: 'Szczegóły ulotki' }).first().click();
  await dialog.locator('app-distributor-links a').first().click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Boolean(history.state?.passport))).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL('/dystrybutorzy?dystrybutor=' + distributor._id);
});

test('year sections show complete totals, collapse and filter without reloading the directory', async ({
  api,
  page,
}) => {
  const stats = {
    distributor,
    years: [
      { year: 2026, releases: 11, withFlyers: 1, flyers: 1 },
      { year: 2025, releases: 1, withFlyers: 0, flyers: 0 },
    ],
  };
  const empty = { ...releases[1], date: '2025-12-00', flyers: [] };
  api.respond('GET /distributor', {
    json: { data: [distributor], totalRecords: 1, counts: { all: 3, active: 1, archive: 2 } },
  });
  api.respond(
    'GET /release',
    { json: { data: [releases[0], empty], totalRecords: 12, stats } },
    { json: { data: [empty], totalRecords: 1 } },
    { json: { data: [], totalRecords: 0 } },
    { json: { data: [releases[0]], totalRecords: 1 } }
  );
  await page.goto('/dystrybutorzy?dystrybutor=' + distributor._id + '&premiery=10');
  const panel = page.locator('app-distributor-releases');
  await expect(page.locator('app-activity-filter small')).toHaveText(['1', '2', '3']);
  await expect(panel.locator('.heading .stats')).toHaveText('12 premier · 1 ulotka');
  const first = panel.locator('.year-heading').first();
  await expect(first).toContainText('11 premier · 1 ulotka');
  await first.click();
  await expect(first).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.locator('article')).toHaveCount(1);
  await expect(panel.locator('time')).toHaveAttribute('datetime', '2025-12');
  await first.click();
  await expect(panel.locator('article')).toHaveCount(2);
  const year = page.getByRole('combobox', { name: 'Rok premiery' });
  await year.click();
  await page.getByRole('option', { name: '2025' }).click();
  await expect(panel.locator('.year-heading')).toHaveCount(1);
  await expect(first).toContainText('2025');
  await panel.getByRole('switch').click();
  await expect(panel.getByText('Brak premier z ulotkami')).toBeVisible();
  await year.click();
  await page.getByRole('option', { name: 'Wszystkie lata' }).click();
  await expect(first).toContainText('1 premiera · 1 ulotka');
  const params = api.calls('GET /release').map((req) => new URL(req.url()).searchParams);
  expect(params.map((p) => p.get('omitStats'))).toEqual([null, '1', '1', '1']);
  expect(panel.locator('.heading .stats')).toHaveText('1 premiera · 1 ulotka');
  expect(params.map((p) => [p.get('first'), p.get('year'), p.get('withFlyers')])).toEqual([
    ['10', null, null],
    ['0', '2025', null],
    ['0', '2025', '1'],
    ['0', null, '1'],
  ]);
  expect(api.calls('GET /distributor')).toHaveLength(1);
  await page.goto('/filmy');
  await expect(page.getByRole('switch', { name: 'Tylko z ulotkami' })).toBeChecked();
});
