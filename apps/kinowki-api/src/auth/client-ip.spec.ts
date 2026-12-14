import { clientIp } from './client-ip';

describe('Client IP for authentication limits', () => {
  const peer = '192.0.2.1';

  it.each(['203.0.113.1', '2001:db8::1'])('uses the Railway client address %s', (ip) => {
    expect(clientIp({ ip: peer, headers: { 'x-real-ip': ip, 'x-forwarded-for': '192.0.2.2' } }, true)).toBe(ip);
  });

  it.each([undefined, '', 'not-an-ip', '203.0.113.1, 203.0.113.2', 'fe80::1%eth0'])(
    'uses the peer when X-Real-IP is missing or invalid (%s)',
    (ip) => {
      expect(clientIp({ ip: peer, headers: { 'x-real-ip': ip, 'x-forwarded-for': '192.0.2.2' } }, true)).toBe(peer);
    }
  );

  it('ignores X-Real-IP when proxy headers are not trusted', () => {
    expect(clientIp({ ip: peer, headers: { 'x-real-ip': '203.0.113.1' } }, false)).toBe(peer);
  });
});
