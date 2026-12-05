import crypto from 'node:crypto';
import { config } from './config.js';
import { readDb } from './db.js';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(check, Buffer.from(hash, 'hex'));
}

function signPayload(encodedPayload) {
  return crypto
    .createHmac('sha256', config.authSecret)
    .update(encodedPayload)
    .digest('base64url');
}

export function issueToken(userId, ttlMs = config.authTokenTtlMs) {
  const now = Date.now();
  const payload = { sub: userId, iat: now, exp: now + ttlMs };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${body}.${signPayload(body)}`;
}

export function verifyToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [body, sig] = parts;
  const expectedSig = signPayload(body);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (
    !payload ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp) ||
    payload.exp <= Date.now()
  ) {
    return null;
  }

  return payload.sub;
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token) return res.status(401).json({ error: 'UNAUTHORIZED' });

    const userId = verifyToken(token);
    if (!userId) return res.status(401).json({ error: 'UNAUTHORIZED' });

    const db = await readDb();
    const user = db.users.find((u) => u.id === userId);
    if (!user) return res.status(401).json({ error: 'UNAUTHORIZED' });

    req.userId = user.id;
    next();
  } catch (err) {
    next(err);
  }
}
