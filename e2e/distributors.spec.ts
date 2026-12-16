import type { DistributorDto } from '@kinowki/shared';
import { distributor, releases } from './data';
import { expect, test } from './fixtures';

const archived: DistributorDto = {
  ...distributor,
  name: 'Luna Cinema',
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
  await page.goto('/dystrybutorzy?p=10&nazwa=Luna&premiery=10&dystrybutor=' + archived._id);
  const row = page.locator('.directory > p-table tbody tr');
  await expect(row.locator('.years')).toHaveText('14 premier · 2015');
  await expect(row.getByRole('img', { name: 'Archiwum' })).toBeVisible();
  await expect(row.getByRole('meter')).toHaveText(['50%', '40%']);
  const header = page.locator('app-distributor-releases header');
  await expect(header).toHaveText('Premiery Luna Cinema');
  await page.getByRole('button', { name: 'Aktywni' }).click();
  await expect(row).toContainText(active.name);
  await expect(header).toHaveText('Premiery Luna Cinema');
  await page.getByRole('button', { name: 'Archiwum' }).click();
  await expect(row).toContainText(archived.name);
  const requests = api.calls('GET /distributor').map((request) => new URL(request.url()).searchParams);
  expect(requests.map((params) => params.get('activity'))).toEqual([null, 'active', 'archive']);
  expect(requests.map((params) => params.get('first'))).toEqual(['10', '0', '0']);
  expect(requests.every((params) => params.get('name') === 'Luna')).toBe(true);
  expect(api.calls('GET /release')).toHaveLength(1);
  expect(new URL(page.url()).searchParams.get('premiery')).toBe('10');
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
  await expect(row.locator('.metric')).toHaveText(['—', '—']);
  await expect(row.locator('.years')).toHaveText('1 premiera · 2099');
  await row.click();
  await expect(page.locator('app-distributor-releases header')).toHaveText('Premiery Luna Cinema');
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

test('upcoming releases omit missing data from the average and explain each result', async ({ api, page }) => {
  const small = { ...distributor, _id: '8'.repeat(24), name: 'Studio', pastReleasesCount: 3, flyerProbability: 66 };
  const unknown = { ...distributor, _id: '9'.repeat(24), name: 'Nowy', pastReleasesCount: 0, flyerProbability: 0 };
  const data = [
    { ...releases[0], date: '2099-12-01', flyers: [], distributors: [archived, small, unknown] },
    { ...releases[1], date: '2099-12-02', flyers: [], distributors: [unknown] },
  ];
  api.respond('GET /release', { json: { data, totalRecords: data.length } });
  await page.goto('/premiery?r=2026&m=12');
  const badges = page.locator('app-probability-badge');
  await expect(badges.last()).toHaveText('na razie brak ulotki');
  const meter = badges.getByRole('meter');
  await expect(meter).toHaveText('53%');
  await meter.hover();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toContainText(/Luna Cinema.*4 z 10.*Studio.*2 z 3.*Nowy.*Brak danych/s);
});
