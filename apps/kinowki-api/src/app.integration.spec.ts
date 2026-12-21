import { ok } from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { createConnection } from 'mongoose';
import type { CreateEmailResponse } from 'resend';

import { integration, testMongoUrl } from '../test/mongo';
import { AppModule } from './app.module';
import { readEnvironment } from './config/environment.schema';
import { EnvironmentService } from './config/environment.service';
import { UserService } from './user/user.service';

const mockSend = jest.fn<Promise<CreateEmailResponse>, [{ html: string; to: string }]>();
jest.mock('resend', () => ({ Resend: jest.fn(() => ({ emails: { send: mockSend } })) }));

integration('API startup and global HTTP providers (MongoDB)', () => {
  const connection = createConnection();
  const origin = 'http://localhost:4200';
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    const config = readEnvironment({
      MONGO_URL: testMongoUrl(),
      FRONTEND_URL: origin,
      RESEND_FROM: 'local@example.test',
      RESEND_API_KEY: 'local-test',
      CONTACT_EMAIL: 'contact@example.test',
      JWT_ACTIVATION_SECRET: randomUUID(),
    });
    await connection.openUri(config.MONGO_URL, { dbName: 'startup_test_' + randomUUID(), autoIndex: false });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EnvironmentService)
      .useValue({ config })
      .overrideProvider(getConnectionToken())
      .useValue(connection)
      .compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
  }, 30000);

  afterAll(async () => {
    if (connection.readyState === 1) await connection.dropDatabase();
    await app?.close();
    await connection.close();
  });

  it('finishes migrations and creates unique and TTL indexes before serving requests', async () => {
    expect(
      await connection.collection('migrations').countDocuments({ completedAt: { $exists: true } })
    ).toBeGreaterThanOrEqual(3);
    expect(await connection.collection('userflyers').indexes()).toContainEqual(
      expect.objectContaining({ key: { user: 1, flyer: 1 }, unique: true })
    );
    for (const name of ['sessions', 'ratelimits']) {
      expect(await connection.collection(name).indexes()).toContainEqual(
        expect.objectContaining({ expireAfterSeconds: 0 })
      );
    }
  });

  describe('Contact form', () => {
    const post = (values: Record<string, string> = {}, image?: Blob) => {
      const body = new FormData();
      for (const [key, value] of Object.entries({
        topic: 'Pytanie',
        email: 'reader@example.test',
        message: '  Test  ',
        ...values,
      })) {
        body.set(key, value);
      }
      if (image) body.set('image', image, 'upload.html');
      return fetch(url + '/contact', { method: 'POST', headers: { origin }, body });
    };

    beforeEach(async () => {
      await connection.collection('ratelimits').deleteMany({ _id: /^contact:/ });
      mockSend.mockReset().mockResolvedValue({ data: { id: randomUUID() }, error: null });
    });

    it('sends plain text with a fixed recipient, reply address and safe filename', async () => {
      const image = new Blob(
        [
          Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
            'base64'
          ),
        ],
        { type: 'image/png' }
      );
      const response = await post(
        { topic: 'Błąd w katalogu', url: 'https://example.test/film', message: '  <i>tekst</i>  ' },
        image
      );
      expect(response.status).toBe(202);
      expect(mockSend).toHaveBeenCalledWith({
        from: 'local@example.test',
        to: 'contact@example.test',
        replyTo: 'reader@example.test',
        subject: '[Kinówki] Błąd w katalogu',
        text: 'Adres do odpowiedzi: reader@example.test\n\nhttps://example.test/film\n\n<i>tekst</i>',
        attachments: [
          {
            content: Buffer.from(await image.arrayBuffer()).toString('base64'),
            contentType: 'image/png',
            filename: 'zdjecie.png',
          },
        ],
      });
    });

    it('drops honeypot messages and rejects invalid fields and disguised images', async () => {
      expect((await post({ website: 'spam' })).status).toBe(202);
      expect((await post({ to: 'someone@example.test' })).status).toBe(400);
      expect((await post({ topic: 'Błąd w katalogu', url: 'javascript:alert(1)' })).status).toBe(400);
      expect((await post({ message: '  ' })).status).toBe(400);
      expect((await post({}, new Blob(['not a picture'], { type: 'image/jpeg' }))).status).toBe(400);
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('enforces the upload limit and reports provider failure without leaking its message', async () => {
      const image = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' });
      expect((await post({}, image)).status).toBe(413);
      expect(mockSend).not.toHaveBeenCalled();
      mockSend.mockRejectedValueOnce(new Error('private'));
      const response = await post();
      expect(response.status).toBe(503);
      expect(await response.text()).not.toContain('private');
    });

    it('allows the exact attachment and message limits, including browser line endings', async () => {
      const bytes = new Uint8Array(5 * 1024 * 1024);
      bytes.set([0xff, 0xd8, 0xff, 0xe0]);
      const message = 'a\nbc'.repeat(500);
      expect((await post({ message }, new Blob([bytes], { type: 'image/jpeg' }))).status).toBe(202);
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ text: 'Adres do odpowiedzi: reader@example.test\n\n' + message })
      );
    });

    it('limits anonymous submissions by IP even with different reply addresses', async () => {
      for (let i = 0; i < 5; i++) expect((await post({ email: 'guest' + i + '@example.test' })).status).toBe(202);
      const response = await post();
      expect(response.status).toBe(429);
      expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
      expect(mockSend).toHaveBeenCalledTimes(5);
    });
  });

  describe('Activation emails', () => {
    const post = (path: string, data: object) =>
      fetch(url + '/auth/' + path, {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify(data),
      });

    const resend = async (email: string) => {
      const response = await post('resend-activation', { email });
      expect(response.status).toBe(202);
      return response.json();
    };

    function sentToken() {
      const html = mockSend.mock.calls[0]?.[0].html;
      const link = html?.match(/href="([^"]+)"/)?.[1];
      ok(link);
      const token = new URL(link).searchParams.get('token');
      ok(token);
      return token;
    }

    beforeEach(() => {
      mockSend.mockReset().mockResolvedValue({ data: { id: randomUUID() }, error: null });
    });

    it('recovers after a provider rejection and accepts only one concurrent activation', async () => {
      const email = 'pending@example.test';
      mockSend.mockResolvedValueOnce({ data: null, error: { name: 'application_error', message: 'private' } });
      const failure = await post('register', { name: 'Pending', email, password: 'pass1234' });
      expect(failure.status).toBe(503);
      expect(await failure.text()).not.toContain('private');
      const duplicate = await post('register', { name: 'Another', email, password: 'pass9876' });
      expect(duplicate.status).toBe(409);
      mockSend.mockClear();
      const accepted = await resend(email);
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({ to: email }));
      const token = sentToken();
      const attempts = await Promise.all([post('activate', { token }), post('activate', { token })]);
      expect(attempts.map(({ status }) => status).sort()).toEqual([201, 400]);
      expect(await connection.collection('users').findOne({ email })).toMatchObject({
        name: 'Pending',
        isActive: true,
        activationPending: false,
      });

      mockSend.mockClear();
      expect(await resend(email)).toEqual(accepted);
      expect(await resend('absent@example.test')).toEqual(accepted);
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('cancels outstanding links and does not issue new ones after administrative deactivation', async () => {
      const email = 'disabled@example.test';
      expect((await post('register', { name: 'Disabled', email, password: 'pass1234' })).status).toBe(201);
      const token = sentToken();
      const service = app.get(UserService);
      const user = await service.findByEmail(email);
      ok(user);
      await service.update(user._id, { isActive: false });
      mockSend.mockClear();
      await resend(email);
      expect(mockSend).not.toHaveBeenCalled();
      expect((await post('activate', { token })).status).toBe(400);
      expect((await service.findByEmail(email))?.isActive).toBe(false);
    });

    it('honours existing links for legacy registrations only while the email and revocation state still match', async () => {
      const users = connection.collection('users');
      const email = 'legacy@example.test';
      const { insertedId } = await users.insertOne({ email, name: 'Legacy', role: 'user', isActive: false });
      await resend(email);
      expect(mockSend).not.toHaveBeenCalled();
      const activate = (target: string) =>
        post('activate', { token: app.get(JwtService).sign({ sub: insertedId.toString(), email: target }) });
      expect((await activate('changed@example.test')).status).toBe(400);
      expect((await activate(email)).status).toBe(201);
      await users.updateOne(
        { email },
        { $set: { isActive: false, sessionVersion: 1 }, $unset: { activationPending: 1 } }
      );
      expect((await activate(email)).status).toBe(400);
    });

    it('rate limits requests even for absent addresses', async () => {
      for (let i = 0; i < 3; i++) await resend('limit@example.test');
      const response = await post('resend-activation', { email: 'LIMIT@example.test' });
      expect(response.status).toBe(429);
      expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
    });
  });

  it('keeps tile colors enabled by default and restores the saved choice on login', async () => {
    const email = 'tiles@example.test';
    const password = 'example123';
    const account = await app.get(UserService).create({ email, password, name: 'Tiles', role: 'user', isActive: true });
    const login = () =>
      fetch(url + '/auth/login', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
    const initial = await login();
    expect(await initial.json()).toMatchObject({ user: { colorFlyerTiles: true } });
    const cookie = initial.headers.get('set-cookie')?.split(';')[0];
    ok(cookie);
    const headers = { origin, 'content-type': 'application/json', cookie };
    const save = (changes: object) =>
      fetch(url + '/user/me', { method: 'PUT', headers, body: JSON.stringify(changes) });
    expect((await save({ colorFlyerTiles: 'false' })).status).toBe(400);
    expect((await save({ colorFlyerTiles: false })).status).toBe(200);
    expect((await save({ city: 'Poznań' })).status).toBe(200);
    expect(await (await fetch(url + '/user/me', { headers })).json()).toMatchObject({
      data: { colorFlyerTiles: false, city: 'Poznań' },
    });
    expect(await (await fetch(url + '/auth/check', { headers })).json()).toMatchObject({ colorFlyerTiles: false });
    const publicProfile = await fetch(url + '/user/' + account._id, { headers });
    expect(publicProfile.status).toBe(200);
    expect(await publicProfile.json()).not.toHaveProperty('data.colorFlyerTiles');
    expect((await fetch(url + '/auth/logout', { method: 'POST', headers })).status).toBe(204);
    expect(await (await login()).json()).toMatchObject({ user: { colorFlyerTiles: false } });
  });

  it('checks a real admin session on catalogue edits and invalidates it on logout', async () => {
    const email = 'editor@example.test';
    const password = 'example123';
    await app.get(UserService).create({ email, password, name: 'Editor', role: 'admin', isActive: true });
    const headers = { origin, 'content-type': 'application/json' };
    const login = await fetch(url + '/auth/login', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, password }),
    });
    expect(login.status).toBe(201);
    const cookie = login.headers.get('set-cookie')?.split(';')[0];
    ok(cookie);
    const authenticated = { ...headers, cookie };
    expect((await fetch(url + '/auth/check', { headers: authenticated })).status).toBe(200);
    const { insertedId: tag } = await connection.collection('tags').insertOne({ name: 'Before' });
    const edit = () =>
      fetch(url + '/tag/' + tag, {
        method: 'PUT',
        headers: authenticated,
        body: JSON.stringify({ name: 'After', revision: 0 }),
      });
    expect((await edit()).status).toBe(200);
    const conflict = await edit();
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ code: 'CONFLICT' });
    expect((await fetch(url + '/auth/logout', { method: 'POST', headers: authenticated })).status).toBe(204);
    expect((await fetch(url + '/auth/check', { headers: authenticated })).status).toBe(401);
  });

  it('keeps Retry-After and the error contract when a limit is reached', async () => {
    const request = () =>
      fetch(url + '/auth/request-password-reset', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'absent@example.test' }),
      });
    for (let i = 0; i < 3; i++) expect((await request()).status).toBe(201);
    const response = await request();
    expect(response.status).toBe(429);
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(await response.json()).toMatchObject({ statusCode: 429, code: 'RATE_LIMITED' });
  });

  it.each([
    ['tag', 'tags'],
    ['film-group', 'filmgroups'],
    ['distributor', 'distributors'],
  ])('filters both %s results and totals before pagination', async (route, collection) => {
    await connection.collection(collection).insertMany([{ name: 'Film. A' }, { name: 'film. B' }, { name: 'Film C' }]);
    const response = await fetch(url + '/' + route + '?name=FILM.&first=1&rows=1');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ data: [{ name: 'film. B' }], totalRecords: 2 });
  });

  it('exposes only the public size dictionary to anonymous users', async () => {
    const sizes = await fetch(url + '/flyer-size');
    expect(sizes.status).toBe(200);
    const { data } = await sizes.json();
    expect(data).toHaveLength(95);
    expect(data[0]).toEqual({
      _id: expect.stringMatching(/^[a-f0-9]{24}$/),
      isDefault: true,
      name: 'A6',
      width: 105,
      height: 150,
      revision: 0,
    });
    for (const [method, suffix] of [
      ['GET', '/admin'],
      ['POST', ''],
      ['PUT', '/' + data[1]._id],
      ['DELETE', '/' + data[1]._id],
    ]) {
      const response = await fetch(url + '/flyer-size' + suffix, { method, headers: { origin } });
      expect(response.status).toBe(401);
    }
  });

  it('normalizes validation and authorization errors', async () => {
    const invalid = await fetch(url + '/film?rows=101');
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ statusCode: 400, code: 'INVALID_REQUEST' });
    const personal = await fetch(url + '/user/me');
    expect(personal.status).toBe(401);
    expect(await personal.json()).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
  });
});
