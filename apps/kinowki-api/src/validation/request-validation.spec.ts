import { BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { of } from 'rxjs';

import { AuthController } from '../auth/auth.controller';
import { TagController } from '../tag/tag.controller';
import { UserController } from '../user/user.controller';
import { RequestValidation } from './request-validation';
import {
  distributorBodies,
  exchangeQuery,
  filmBodies,
  flyerBodies,
  releaseBodies,
  releaseQuery,
  userBodies,
  userFlyerBodies,
} from './schemas';

describe('Request validation', () => {
  const validation = new RequestValidation(new Reflector());
  const id = 'a'.repeat(24);
  const next = { handle: () => of(null) };

  it('uses the handler schema and drops a matching document id', () => {
    const req = { method: 'PUT', params: { id }, query: {}, body: { _id: id, revision: 0, name: '  Test  ' } };
    const context = new ExecutionContextHost([req], TagController, TagController.prototype.update);
    validation.intercept(context, next);
    expect(req.body).toStrictEqual({ name: 'Test', revision: 0 });
  });

  it.each([{ name: 'Test', _id: 'b'.repeat(24) }, { name: 'Test', other: 1 }, {}, { name: '  ' }])(
    'rejects invalid tag updates %j',
    (body) => {
      const req = { method: 'PUT', params: { id }, query: {}, body: { revision: 0, ...body } };
      const context = new ExecutionContextHost([req], TagController, TagController.prototype.update);
      expect(() => validation.intercept(context, next)).toThrow(BadRequestException);
    }
  );

  it('validates collector filters and defaults to a single directory page', () => {
    expect(exchangeQuery.parse({})).toEqual({ first: 0, rows: 15 });
    expect(exchangeQuery.parse({ first: '15', name: ' Łódź ', sort: 'incoming', activity: 'archive' })).toEqual({
      first: 15,
      rows: 15,
      name: 'Łódź',
      sort: 'incoming',
      activity: 'archive',
    });
    for (const query of [{ sort: 'unknown' }, { activity: 'any' }, { rows: '101' }, { first: '-1' }]) {
      expect(exchangeQuery.safeParse(query).success).toBe(false);
    }
  });

  it('only skips annual totals for a selected distributor', () => {
    expect(releaseQuery.safeParse({ omitStats: '1' }).success).toBe(false);
    expect(releaseQuery.safeParse({ distributor: id, omitStats: '1', year: '2026', withFlyers: '1' }).success).toBe(
      true
    );
    expect(releaseQuery.safeParse({ distributor: id, omitStats: 'true' }).success).toBe(false);
  });

  it('only accepts local logo filenames on distributor writes', () => {
    const name = 'Kino Świat';
    for (const logo of ['kino-swiat.png', 'kino-2.ico', 'kino.webp', null, undefined]) {
      expect(distributorBodies.create.safeParse({ name, logo }).success).toBe(true);
    }
    for (const logo of [
      '../kino.png',
      'logos/kino.png',
      'https://other.test/kino.png',
      'kino.svg',
      'file.png?v=2',
      'a'.repeat(125) + '.png',
    ]) {
      expect(distributorBodies.update.safeParse({ name, logo, revision: 0 }).success).toBe(false);
    }
  });

  it('restricts profile changes independently of administrator CRUD fields', () => {
    const req = { method: 'PUT', params: {}, query: {}, body: { name: 'Test', role: 'admin' } };
    const context = new ExecutionContextHost([req], UserController, UserController.prototype.updateCurrentUser);
    expect(() => validation.intercept(context, next)).toThrow(BadRequestException);
  });

  it('validates the entire body even for a single extracted field', () => {
    const req = { method: 'POST', params: {}, query: {}, body: { email: 'collector@example.test', extra: true } };
    const context = new ExecutionContextHost([req], AuthController, AuthController.prototype.requestPasswordReset);
    expect(() => validation.intercept(context, next)).toThrow(BadRequestException);
  });

  it('strips derived fields without accepting empty updates or extra fields', () => {
    expect(filmBodies.update.parse({ revision: 0, title: 'Film', firstLetter: 'X' })).toStrictEqual({
      revision: 0,
      title: 'Film',
    });
    expect(filmBodies.update.safeParse({ revision: 0, firstLetter: 'X' }).success).toBe(false);
    expect(filmBodies.update.safeParse({ revision: 0, title: 'Film', unexpected: true }).success).toBe(false);
    expect(flyerBodies.update.safeParse({ revision: 0, sortName: 'ignored' }).success).toBe(false);
    expect(userFlyerBodies.create.parse({ flyer: id, status: 0, flyerName: 'ignore' })).toStrictEqual({
      flyer: id,
      status: 0,
    });
    expect(userBodies.update.safeParse({ role: 'other' }).success).toBe(false);
  });

  it('requires a valid revision and at least one editable field', () => {
    for (const revision of [undefined, -1, null, 0.1, '1']) {
      expect(filmBodies.update.safeParse({ revision, title: 'Test' }).success).toBe(false);
    }
    for (const schema of [filmBodies.update, releaseBodies.update, flyerBodies.update]) {
      expect(schema.safeParse({ revision: 0 }).success).toBe(false);
    }
  });

  it('checks nested data, IDs, numeric enum values and mutable status fields', () => {
    expect(flyerBodies.update.safeParse({ revision: 0, images: [{ original: 'film.jpg', extra: true }] }).success).toBe(
      false
    );
    expect(flyerBodies.update.safeParse({ revision: 0, tags: ['unknown'] }).success).toBe(false);
    expect(userFlyerBodies.update.safeParse({ status: 0 }).success).toBe(true);
    expect(userFlyerBodies.update.safeParse({ inCollection: false }).success).toBe(true);
    for (const input of [
      { status: '0' },
      { status: 4 },
      { status: 1, user: id },
      { flyer: id },
      { inCollection: 'false' },
      { inCollection: null },
    ]) {
      expect(userFlyerBodies.update.safeParse(input).success).toBe(false);
    }
  });

  it('supports releases with an unknown day while validating actual calendar dates', () => {
    expect(releaseBodies.update.safeParse({ revision: 0, date: '2026-02-00' }).success).toBe(true);
    expect(releaseBodies.update.safeParse({ revision: 0, date: '2026-02-29' }).success).toBe(false);
  });
});
