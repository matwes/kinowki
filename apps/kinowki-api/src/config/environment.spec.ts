import { readEnvironment } from './environment.schema';

const valid = {
  MONGO_URL: 'mongodb://127.0.0.1:27017',
  JWT_ACTIVATION_SECRET: 'test',
  FRONTEND_URL: 'https://example.test/',
  RESEND_API_KEY: 'test',
  CONTACT_EMAIL: 'contact@example.test',
  RESEND_FROM: 'Kinówki <service@example.test>',
};

describe('Environment', () => {
  it('uses the default HTTP port and normalizes email link prefixes', () => {
    expect(readEnvironment(valid)).toMatchObject({
      PORT: 3000,
      FRONTEND_URL: 'https://example.test',
      trustRailwayIp: false,
    });
    expect(readEnvironment({ ...valid, FRONTEND_URL: 'http://localhost:4200', PORT: '9000' }).PORT).toBe(9000);
  });

  it('only accepts a single contact mailbox', () => {
    expect(() => readEnvironment({ ...valid, CONTACT_EMAIL: 'a@example.test,b@example.test' })).toThrow(
      'CONTACT_EMAIL'
    );
  });

  it.each(Object.keys(valid))('rejects a missing %s', (key) => {
    expect(() => readEnvironment({ ...valid, [key]: ' ' })).toThrow(key);
  });

  it.each(['-1', '65536', '0', '4200.1', '3000foo'])('rejects invalid port %s', (PORT) => {
    expect(() => readEnvironment({ ...valid, PORT })).toThrow('PORT');
  });

  it('reports all invalid keys without including their values', () => {
    expect(() => readEnvironment({ ...valid, MONGO_URL: 'private', FRONTEND_URL: 'http://example.test' })).toThrow(
      /^Invalid environment variables: MONGO_URL, FRONTEND_URL$/
    );
  });

  it('only trusts Railway HTTP deployments without TCP proxying', () => {
    const railway = { ...valid, RAILWAY_DEPLOYMENT_ID: 'test' };
    expect(readEnvironment(railway).trustRailwayIp).toBe(true);
    expect(readEnvironment({ ...railway, RAILWAY_TCP_PROXY_DOMAIN: 'tcp.example.test' }).trustRailwayIp).toBe(false);
  });
});
