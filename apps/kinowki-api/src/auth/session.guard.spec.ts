import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';

import { AuthController } from './auth.controller';
import { SessionBrowser } from './session-browser';
import { SessionGuard } from './session.guard';
import { SessionService } from './session.service';

describe('Cookie authentication', () => {
  const token = 'a'.repeat(64);
  const renewedUntil = new Date(Date.UTC(2027, 0, 1));
  const user = { _id: 'collector' };
  const authenticate = jest.fn();
  let guard: SessionGuard;

  beforeAll(async () => {
    const original = process.env.FRONTEND_URL;
    process.env.FRONTEND_URL = 'https://kinowki.example/';
    try {
      const moduleRef = await Test.createTestingModule({
        providers: [SessionGuard, SessionBrowser, Reflector, { provide: SessionService, useValue: { authenticate } }],
      }).compile();
      guard = moduleRef.get(SessionGuard);
    } finally {
      if (original === undefined) delete process.env.FRONTEND_URL;
      else process.env.FRONTEND_URL = original;
    }
  });

  function request(method: string, origin?: string) {
    const req = { method, headers: { origin, cookie: '__Host-kinowki=' + token }, user: null };
    const res = { setHeader: jest.fn(), cookie: jest.fn(), clearCookie: jest.fn() };
    const handler = method === 'POST' ? AuthController.prototype.login : AuthController.prototype.check;
    return { req, res, context: new ExecutionContextHost([req, res], AuthController, handler) };
  }

  it.each([undefined, 'null', 'https://kinowki.example.invalid', 'http://kinowki.example'])(
    'rejects untrusted origin %s even on login',
    async (origin) => {
      const { context } = request('POST', origin);
      await expect(guard.canActivate(context)).rejects.toBeInstanceOf(ForbiddenException);
    }
  );

  it('accepts the configured frontend without refreshing an old cookie on login', async () => {
    const { context, res } = request('POST', 'https://kinowki.example');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(res.cookie).not.toHaveBeenCalled();
  });

  it('renews a host-only HttpOnly cookie at the server deadline', async () => {
    authenticate.mockResolvedValueOnce({ user, renewedUntil });
    const { context, req, res } = request('GET');
    await guard.canActivate(context);
    expect(req.user).toEqual(user);
    expect(res.cookie).toHaveBeenCalledWith('__Host-kinowki', token, {
      secure: true,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      expires: renewedUntil,
    });
  });

  it('discards an invalid cookie without blocking public reads', async () => {
    authenticate.mockResolvedValueOnce(null);
    const { context, req, res } = request('GET');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.user).toBeNull();
    expect(res.clearCookie).toHaveBeenCalledWith('__Host-kinowki', expect.objectContaining({ path: '/' }));
  });
});
