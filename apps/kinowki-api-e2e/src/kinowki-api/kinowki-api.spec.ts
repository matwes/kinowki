import axios from 'axios';

describe('Session authentication', () => {
  it.each(['/auth/check', '/user/me', '/user-offer', '/unmarked-flyers'])('requires a session for %s', async (path) => {
    await expect(axios.get(path)).rejects.toMatchObject({ response: { status: 401 } });
  });

  it('rejects a cross-origin logout before changing the cookie', async () => {
    const response = await axios.post(
      '/auth/logout',
      {},
      {
        headers: { Origin: 'https://untrusted.invalid' },
        validateStatus: () => true,
      }
    );
    expect(response.status).toBe(403);
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('keeps the public catalogue available without a session', async () => {
    const response = await axios.get('/flyer', { params: { rows: 1 } });
    expect(response.status).toBe(200);
    expect(Array.isArray(response.data.data)).toBe(true);
  });
});
