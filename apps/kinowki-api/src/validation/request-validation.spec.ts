import { BadRequestException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { of } from 'rxjs';

import { AuthController } from '../auth/auth.controller';
import { TagController } from '../tag/tag.controller';
import { UserController } from '../user/user.controller';
import { RequestValidation } from './request-validation';
import { flyerBodies, releaseBodies, userFlyerBodies } from './schemas';

describe('Request validation', () => {
  const validation = new RequestValidation(new Reflector());
  const id = 'a'.repeat(24);
  const next = { handle: () => of(null) };

  it('uses the controller schema on inherited CRUD handlers and drops a matching document id', () => {
    const req = { method: 'PUT', params: { id }, query: {}, body: { _id: id, name: '  Test  ' } };
    const context = new ExecutionContextHost([req], TagController, TagController.prototype.update);
    validation.intercept(context, next);
    expect(req.body).toStrictEqual({ name: 'Test' });
  });

  it.each([{ name: 'Test', _id: 'b'.repeat(24) }, { name: 'Test', other: 1 }, {}, { name: '  ' }])(
    'rejects invalid tag updates %j',
    (body) => {
      const req = { method: 'PUT', params: { id }, query: {}, body };
      const context = new ExecutionContextHost([req], TagController, TagController.prototype.update);
      expect(() => validation.intercept(context, next)).toThrow(BadRequestException);
    }
  );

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

  it('checks nested data, IDs, numeric enum values and mutable status fields', () => {
    expect(flyerBodies.update.safeParse({ images: [{ original: 'film.jpg', extra: true }] }).success).toBe(false);
    expect(flyerBodies.update.safeParse({ tags: ['unknown'] }).success).toBe(false);
    expect(userFlyerBodies.update.safeParse({ status: 0 }).success).toBe(true);
    for (const input of [{ status: '0' }, { status: 4 }, { status: 1, user: id }, { flyer: id }]) {
      expect(userFlyerBodies.update.safeParse(input).success).toBe(false);
    }
  });

  it('supports releases with an unknown day while validating actual calendar dates', () => {
    expect(releaseBodies.update.safeParse({ date: '2026-02-00' }).success).toBe(true);
    expect(releaseBodies.update.safeParse({ date: '2026-02-29' }).success).toBe(false);
  });
});
