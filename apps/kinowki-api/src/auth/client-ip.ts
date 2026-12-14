import { isIP } from 'node:net';

import type { Request } from 'express';

export function clientIp(req: Pick<Request, 'headers' | 'ip'>, trustRailwayIp: boolean): string {
  // Railway's HTTP edge overwrites X-Real-IP. TCP and private connections bypass it.
  if (trustRailwayIp) {
    const ip = req.headers['x-real-ip'];
    if (typeof ip === 'string' && !ip.includes('%') && isIP(ip)) return ip;
  }
  return req.ip ?? 'unknown';
}
