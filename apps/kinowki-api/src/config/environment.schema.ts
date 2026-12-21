import { z } from 'zod';

const required = z.string().trim().min(1);

export function isLocalFrontend(url: URL) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

const frontend = required.refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) return false;
  return url.protocol === 'https:' || (url.protocol === 'http:' && isLocalFrontend(url));
});

const environmentSchema = z.object({
  MONGO_URL: required.regex(/^mongodb(?:\+srv)?:\/\/[^/\s]+/),
  FRONTEND_URL: frontend.transform((value) => value.replace(/\/+$/, '')),
  JWT_ACTIVATION_SECRET: z.string().refine((value) => value.trim().length > 0),
  RESEND_API_KEY: required,
  RESEND_FROM: required,
  CONTACT_EMAIL: required.pipe(z.email()),
  PORT: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(65535)).default(3000),
  RAILWAY_DEPLOYMENT_ID: z.string().optional(),
  RAILWAY_TCP_PROXY_DOMAIN: z.string().optional(),
  RAILWAY_PUBLIC_DOMAIN: z.string().optional(),
});

export function readEnvironment(input: NodeJS.ProcessEnv) {
  const result = environmentSchema.safeParse(input);
  if (!result.success) {
    // Never log values or the raw validation error (secrets and credentials).
    const keys = new Set(result.error.issues.map((issue) => issue.path.join('.')));
    throw new Error('Invalid environment variables: ' + [...keys].join(', '));
  }
  const { RAILWAY_DEPLOYMENT_ID, RAILWAY_TCP_PROXY_DOMAIN, ...values } = result.data;
  return Object.freeze({ ...values, trustRailwayIp: Boolean(RAILWAY_DEPLOYMENT_ID && !RAILWAY_TCP_PROXY_DOMAIN) });
}
