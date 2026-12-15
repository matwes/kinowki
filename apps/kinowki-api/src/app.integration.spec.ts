import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { createConnection } from 'mongoose';

import { integration, testMongoUrl } from '../test/mongo';
import { AppModule } from './app.module';
import { readEnvironment } from './config/environment.schema';
import { EnvironmentService } from './config/environment.service';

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
    ).toBeGreaterThanOrEqual(2);
    expect(await connection.collection('userflyers').indexes()).toContainEqual(
      expect.objectContaining({ key: { user: 1, flyer: 1 }, unique: true })
    );
    for (const name of ['sessions', 'ratelimits']) {
      expect(await connection.collection(name).indexes()).toContainEqual(
        expect.objectContaining({ expireAfterSeconds: 0 })
      );
    }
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

  it('normalizes validation and authorization errors', async () => {
    const invalid = await fetch(url + '/film?rows=101');
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ statusCode: 400, code: 'INVALID_REQUEST' });
    const personal = await fetch(url + '/user/me');
    expect(personal.status).toBe(401);
    expect(await personal.json()).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
  });
});
