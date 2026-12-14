import { Injectable } from '@nestjs/common';
import { parse } from 'cookie';
import type { CookieOptions, Request, Response } from 'express';

@Injectable()
export class SessionBrowser {
  readonly origins: string[];
  private readonly name: string;
  private readonly options: CookieOptions;

  constructor() {
    if (!process.env.FRONTEND_URL) throw new Error('FRONTEND_URL is required');
    const frontend = new URL(process.env.FRONTEND_URL);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname);
    const secure = frontend.protocol === 'https:';
    if (!secure && !(local && frontend.protocol === 'http:')) {
      throw new Error('FRONTEND_URL must use HTTPS outside localhost');
    }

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
