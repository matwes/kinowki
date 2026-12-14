import { isIP } from 'node:net';
import type { Request } from 'express';

export function clientIp(req: Pick<Request, 'headers' | 'ip'>): string {
  // Railway's HTTP edge overwrites X-Real-IP. TCP and private connections bypass it.
  if (process.env.RAILWAY_DEPLOYMENT_ID && !process.env.RAILWAY_TCP_PROXY_DOMAIN) {
    const ip = req.headers['x-real-ip'];
    if (typeof ip === 'string' && !ip.includes('%') && isIP(ip)) return ip;
  }
  return req.ip ?? 'unknown';
}
