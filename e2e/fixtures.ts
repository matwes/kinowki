import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test as base, type Request } from '@playwright/test';

import type { ExchangeCollectorDto, UserRole } from '@kinowki/shared';
import {
  collectors,
  distributor,
  film,
  flyer,
  home,
  offer,
  passport,
  partner,
  releases,
  sizeIds,
  sizes,
  user,
} from './data';

const browser = resolve('dist/apps/kinowki-web/browser');

function list(data: unknown[], totalRecords = data.length) {
  return { data, totalRecords };
}

export const exchangeList = 'GET /exchange/collectors';
export function collectorPage(
  data: ExchangeCollectorDto[],
  totalRecords = data.length,
  active = totalRecords,
  all = totalRecords
) {
  return {
    json: {
      data: data.map((item) => ({ ...item, otherTotals: undefined })),
      totalRecords,
      counts: { active, all, archive: all - active },
    },
  };
}

interface Response {
  status?: number;
  json?: unknown;
}

class Api {
  role: UserRole | null = 'admin';
  sizes = sizes;
  readonly unexpected: string[] = [];
  private readonly requests: Request[] = [];
  private readonly overrides = new Map<string, Response[]>();

  calls(key: string) {
    return this.requests.filter((request) => key === request.method() + ' ' + new URL(request.url()).pathname);
  }

  respond(key: string, ...responses: Response[]) {
    this.overrides.set(key, responses);
  }

  handle(request: Request): Response {
    this.requests.push(request);
    const { pathname, searchParams } = new URL(request.url());
    const key = request.method() + ' ' + pathname;
    const override = this.overrides.get(key)?.shift();
    if (override) return override;
    switch (key) {
      case 'GET /home':
        return { json: { data: home } };
      case 'GET /auth/check':
        return this.role ? { json: { ...user, role: this.role } } : { status: 401, json: { code: 'UNAUTHORIZED' } };
      case 'POST /auth/login':
        this.role = user.role;
        return { json: { user } };
      case 'POST /auth/logout':
        this.role = null;
        return { status: 204 };
      case 'GET /user/me':
        return { json: { data: user } };
      case 'GET /unmarked-flyers':
        return { json: { data: 3 } };
      case 'GET /user/names':
        return { json: list(collectors.map(({ _id, name }) => ({ _id, name }))) };
      case exchangeList:
        return collectorPage(
          [collectors[1], collectors[0]].map((item) => (this.role ? item : { ...item, incoming: 0, outgoing: 0 }))
        );
      case exchangeList + '/' + user._id:
      case exchangeList + '/' + partner._id: {
        const profile = pathname.endsWith(user._id) ? collectors[1] : collectors[0];
        return {
          json: { data: this.role ? profile : { ...profile, otherTotals: undefined, incoming: 0, outgoing: 0 } },
        };
      }
      case 'GET /film-group/film/' + film._id:
        return { json: { data: { group: { id: film._id, name: film.title, virtual: true }, films: [film] } } };
      case 'GET /flyer/' + flyer._id + '/passport':
        return { json: { data: passport } };
      case 'GET /user-flyer':
        return { json: list([offer]) };
      case 'GET /flyer':
        return { json: list([flyer]) };
      case 'GET /flyer-size':
        return { json: { data: this.sizes } };
      case 'GET /flyer-size/admin':
        return { json: { data: this.sizes.map((size) => ({ ...size, count: size._id === sizeIds.a5 ? 2 : 0 })) } };
      case 'GET /tag':
        return { json: list([{ _id: '3'.repeat(24), name: 'Festiwal', revision: 0 }]) };
      case 'GET /film-group':
        return { json: list([{ _id: '4'.repeat(24), name: 'Seria', revision: 0 }]) };
      case 'GET /distributor':
        return { json: list([distributor]) };
      case 'GET /release':
        return { json: list(releases) };
      case 'GET /film': {
        const title = searchParams.get('title') || film.title;
        return { json: list([{ ...film, title: title + ' #' + Number(searchParams.get('first')) }], 41) };
      }
      default:
        this.unexpected.push(key);
        return { status: 500, json: { code: 'UNEXPECTED_REQUEST' } };
    }
  }
}

export const test = base.extend<{ api: Api }>({
  api: [
    async ({ context, baseURL }, use) => {
      if (!existsSync(resolve(browser, 'index.html'))) throw new Error('Najpierw wykonaj npm run build:web');
      const api = new Api();
      const errors: string[] = [];
      context.on('weberror', (event) => errors.push(event.error().message));
      // The production bundle uses absolute URLs. Keep the entire context offline, including secondary tabs.
      await context.route('**/*', (route) => {
        const request = route.request();
        const { origin, pathname } = new URL(request.url());
        if (origin === baseURL) {
          const file = request.isNavigationRequest() ? 'index.html' : '.' + pathname;
          return route.fulfill({ path: resolve(browser, file) });
        }
        if (origin === 'https://cdn.kinowki.pl' && request.resourceType() === 'image') {
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"><rect width="100%" height="100%" fill="#275b76"/></svg>',
          });
        }
        if (origin === 'https://api.kinowki.pl') {
          const headers = {
            'access-control-allow-origin': String(baseURL),
            'access-control-allow-credentials': 'true',
            'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? 'content-type',
            'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
          };
          return route.fulfill({
            headers,
            ...(request.method() === 'OPTIONS' ? { status: 204 } : api.handle(request)),
          });
        }
        api.unexpected.push(request.url());
        return route.abort();
      });
      await use(api);
      expect(api.unexpected, 'Unmocked network requests').toEqual([]);
      expect(errors, 'Unhandled browser exceptions').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
