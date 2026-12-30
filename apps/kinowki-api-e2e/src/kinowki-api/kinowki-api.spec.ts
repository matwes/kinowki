const { HOST = 'localhost', PORT = '3000' } = process.env;
const api = 'http://' + HOST + ':' + PORT;

describe('Session authentication', () => {
  it.each(['/auth/check', '/user/me', '/user-offer', '/unmarked-flyers'])('requires a session for %s', async (path) => {
    expect((await fetch(api + path)).status).toBe(401);
  });

  it('rejects a cross-origin logout before changing the cookie', async () => {
    const response = await fetch(api + '/auth/logout', {
      method: 'POST',
      headers: { Origin: 'https://untrusted.invalid', 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(response.status).toBe(403);
    expect(response.headers.has('set-cookie')).toBe(false);
  });

  it('serves a single page of the public collector directory without personal totals', async () => {
    const response = await fetch(api + '/exchange/collectors?rows=1&activity=active&sort=name');
    expect(response.status).toBe(200);
    const page = await response.json();
    expect(page.data.length).toBeLessThanOrEqual(1);
    expect(page.counts.active).toBe(page.totalRecords);
    expect(page.counts.all).toBe(page.counts.active + page.counts.archive);
    for (const row of page.data) expect(row).not.toHaveProperty('otherTotals');
  });

  it('keeps the public catalogue available without a session', async () => {
    const response = await fetch(api + '/flyer?rows=1');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: expect.any(Array) });
  });
});

describe('Catalogue request validation', () => {
  it.each([
    '/tag?rows=0',
    '/tag?rows=101',
    '/tag?rows=1&rows=2',
    '/user?first=-1',
    '/exchange/collectors?sort=unknown',
    '/exchange/collectors/invalid',
    '/release?omitStats=1',
    '/film?genres=unknown',
    '/flyer?sort=4',
    '/film-group/film/invalid',
    '/release?year=2026&month=13',
    '/distributor?unknown=1',
    '/user-flyer?state=have',
  ])('returns 400 for %s', async (path) => {
    expect((await fetch(api + path)).status).toBe(400);
  });
});
