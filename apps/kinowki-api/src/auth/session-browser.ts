import { Injectable } from '@nestjs/common';
import { parse } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';

import { isLocalFrontend } from '../config/environment.schema';
import { EnvironmentService } from '../config/environment.service';

@Injectable()
export class SessionBrowser {
  readonly origins: string[];
  private readonly name: string;
  private readonly options: CookieOptions;

  constructor({ config }: EnvironmentService) {
    const frontend = new URL(config.FRONTEND_URL);
    const local = isLocalFrontend(frontend);
    const secure = frontend.protocol === 'https:';
    this.origins = [frontend.origin];
    if (!local && !frontend.hostname.startsWith('www.')) {
      frontend.hostname = 'www.' + frontend.hostname;
      this.origins.push(frontend.origin);
    }
    this.name = secure ? '__Host-kinowki' : 'kinowki-dev';
    this.options = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  }

  read(req: Request) {
    const token = parse(req.headers.cookie ?? '')[this.name];
    return token && /^[a-f0-9]{64}$/.test(token) ? token : undefined;
  }

  write(res: Response, token: string, expires: Date) {
    res.cookie(this.name, token, { ...this.options, expires });
  }

  clear(res: Response) {
    res.clearCookie(this.name, this.options);
  }
}
