import path from 'node:path';
import crypto from 'node:crypto';

export function resolveAuthSecret(env = process.env) {
  if (env.AUTH_SECRET) return env.AUTH_SECRET;
  if (env.NODE_ENV === 'production') {
    throw new Error('AUTH_SECRET environment variable is required in production');
  }
  return crypto.randomBytes(32).toString('hex');
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  dbPath: process.env.DB_PATH || path.resolve('data/db.json'),
  // Same secret the payment gateway uses to sign webhooks (test value).
  webhookSecret: process.env.WEBHOOK_SECRET || 'whsec_test_123',
  authSecret: resolveAuthSecret(),
  authTokenTtlMs: Number(process.env.AUTH_TOKEN_TTL_MS) || 24 * 60 * 60 * 1000,
};
