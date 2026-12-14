import { type CanActivate, type ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';

import type { SessionRequest } from './current-user';
import { SessionBrowser } from './session-browser';
import { SessionService } from './session.service';

export const SkipSession = Reflector.createDecorator<boolean>();

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly browser: SessionBrowser,
    private readonly reflector: Reflector
  ) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const req = http.getRequest<SessionRequest>();
    const res = http.getResponse<Response>();

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !this.browser.origins.includes(req.headers.origin ?? '')) {
      throw new ForbiddenException('Untrusted request origin');
    }

    res.setHeader('Cache-Control', 'private, no-store');
    req.user = null;
    if (this.reflector.get(SkipSession, context.getHandler())) return true;

    const token = this.browser.read(req);
    if (token) {
      const session = await this.sessions.authenticate(token);
      if (session) {
        req.user = session.user;
        if (session.renewedUntil) this.browser.write(res, token, session.renewedUntil);
      } else {
        this.browser.clear(res);
      }
    }
    return true;
  }
}
