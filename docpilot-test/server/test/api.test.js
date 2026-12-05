import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = await mkdtemp(path.join(os.tmpdir(), 'docpilot-'));
process.env.DB_PATH = path.join(dir, 'db.json');

const { buildSeed } = await import('../src/seedData.js');
const { createApp } = await import('../src/app.js');
const { config, resolveAuthSecret } = await import('../src/config.js');
const { issueToken } = await import('../src/auth.js');
const { ensureUserReferralCodes } = await import('../src/referral.js');

let server;
let base;

before(async () => {
  await writeFile(process.env.DB_PATH, JSON.stringify(buildSeed()));
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

async function call(method, url, { token, body } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

async function login(email) {
  const r = await call('POST', '/api/auth/login', { body: { email, password: 'test1234' } });
  assert.equal(r.status, 200);
  return r.body.token;
}

test('login works with the right password', async () => {
  const r = await call('POST', '/api/auth/login', { body: { email: 'asha@test.com', password: 'test1234' } });
  assert.equal(r.status, 200);
  assert.ok(r.body.token);
  assert.equal(r.body.user.passwordHash, undefined);
});

test('login fails with a wrong password', async () => {
  const r = await call('POST', '/api/auth/login', { body: { email: 'asha@test.com', password: 'nope123' } });
  assert.equal(r.status, 401);
});

test('file list shows only my files', async () => {
  const token = await login('asha@test.com');
  const r = await call('GET', '/api/files', { token });
  assert.equal(r.status, 200);
  assert.ok(r.body.items.every((f) => f.ownerId === 'u_asha'));
});

test('running a tool uses one credit', async () => {
  const token = await login('asha@test.com');
  const before = (await call('GET', '/api/me', { token })).body.user.credits;
  const r = await call('POST', '/api/tools/run', { token, body: { tool: 'compress', fileId: 'f_1001' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.credits, before - 1);
});

test('cannot run a tool with zero credits, and 1 credit goes to zero', async () => {
  const raviToken = await login('ravi@test.com');
  const raviMeBefore = await call('GET', '/api/me', { token: raviToken });
  assert.equal(raviMeBefore.body.user.credits, 0);
  const jobsBefore = (await call('GET', '/api/jobs', { token: raviToken })).body.total;
  const denied = await call('POST', '/api/tools/run', {
    token: raviToken,
    body: { tool: 'compress', fileId: 'f_1003' },
  });
  assert.equal(denied.status, 402);
  assert.deepEqual(denied.body, { error: 'NO_CREDITS' });

  const raviMe = await call('GET', '/api/me', { token: raviToken });
  assert.equal(raviMe.body.user.credits, 0);
  const jobsAfter = (await call('GET', '/api/jobs', { token: raviToken })).body.total;
  assert.equal(jobsAfter, jobsBefore);

  const kiranToken = await login('kiran@test.com');
  const kiranMeBefore = await call('GET', '/api/me', { token: kiranToken });
  assert.equal(kiranMeBefore.body.user.credits, 1);
  const ok = await call('POST', '/api/tools/run', {
    token: kiranToken,
    body: { tool: 'compress', fileId: 'f_1005' },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.credits, 0);

  const kiranMe = await call('GET', '/api/me', { token: kiranToken });
  assert.equal(kiranMe.body.user.credits, 0);
});

test('expired plan cannot run tools when credits are zero', async () => {
  const token = await login('neha@test.com');
  const meBefore = await call('GET', '/api/me', { token });
  assert.equal(meBefore.status, 200);
  assert.equal(meBefore.body.user.planActive, false);
  assert.equal(meBefore.body.user.credits, 0);

  const jobsBefore = (await call('GET', '/api/jobs', { token })).body.total;
  const denied = await call('POST', '/api/tools/run', {
    token,
    body: { tool: 'compress', fileId: 'f_1004' },
  });
  assert.equal(denied.status, 402);
  assert.deepEqual(denied.body, { error: 'NO_CREDITS' });

  const meAfter = await call('GET', '/api/me', { token });
  assert.equal(meAfter.body.user.credits, 0);
  const jobsAfter = (await call('GET', '/api/jobs', { token })).body.total;
  assert.equal(jobsAfter, jobsBefore);
});

test('active weekly plan runs tools without using credits', async () => {
  const token = await login('neha@test.com');
  const orderRes = await call('POST', '/api/payments/create-order', {
    token,
    body: { pack: 'weekly' },
  });
  assert.equal(orderRes.status, 201);

  const webhookBody = JSON.stringify({
    type: 'payment.captured',
    data: { orderId: orderRes.body.order.id, paymentId: 'pay_test_weekly' },
  });
  const signature = crypto
    .createHmac('sha256', config.webhookSecret)
    .update(webhookBody)
    .digest('hex');
  const webhookRes = await fetch(`${base}/api/payments/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-signature': signature },
    body: webhookBody,
  });
  assert.equal(webhookRes.status, 200);

  const meBefore = await call('GET', '/api/me', { token });
  assert.equal(meBefore.status, 200);
  assert.equal(meBefore.body.user.planActive, true);
  assert.equal(meBefore.body.user.credits, 0);

  const runRes = await call('POST', '/api/tools/run', {
    token,
    body: { tool: 'compress', fileId: 'f_1004' },
  });
  assert.equal(runRes.status, 200);
  assert.equal(runRes.body.job.usedCredit, false);
  assert.equal(runRes.body.credits, 0);

  const meAfter = await call('GET', '/api/me', { token });
  assert.equal(meAfter.body.user.credits, 0);
});

test('duplicate payment webhook only grants credits once', async () => {
  const token = await login('ravi@test.com');
  const meBefore = await call('GET', '/api/me', { token });
  assert.equal(meBefore.body.user.credits, 0);

  const orderRes = await call('POST', '/api/payments/create-order', {
    token,
    body: { pack: 'pack10' },
  });
  assert.equal(orderRes.status, 201);

  const paymentId = 'pay_test_dup_1';
  const webhookBody = JSON.stringify({
    type: 'payment.captured',
    data: { orderId: orderRes.body.order.id, paymentId },
  });
  const signature = crypto
    .createHmac('sha256', config.webhookSecret)
    .update(webhookBody)
    .digest('hex');

  for (let i = 0; i < 2; i++) {
    const res = await fetch(`${base}/api/payments/webhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-signature': signature },
      body: webhookBody,
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  }

  const meAfter = await call('GET', '/api/me', { token });
  assert.equal(meAfter.body.user.credits, 10);

  const db = JSON.parse(await readFile(process.env.DB_PATH, 'utf8'));
  const matchingPayments = db.payments.filter((p) => p.id === paymentId);
  assert.equal(matchingPayments.length, 1);
});

test('webhook rejects invalid signature without changing credits or payments', async () => {
  const token = await login('ravi@test.com');
  const creditsBefore = (await call('GET', '/api/me', { token })).body.user.credits;
  const paymentsBefore = JSON.parse(await readFile(process.env.DB_PATH, 'utf8')).payments.length;

  const orderRes = await call('POST', '/api/payments/create-order', {
    token,
    body: { pack: 'pack10' },
  });
  assert.equal(orderRes.status, 201);

  const webhookBody = JSON.stringify({
    type: 'payment.captured',
    data: { orderId: orderRes.body.order.id, paymentId: 'pay_test_bad_sig' },
  });
  const res = await fetch(`${base}/api/payments/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-signature': 'invalid_signature' },
    body: webhookBody,
  });
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: 'BAD_SIGNATURE' });

  const creditsAfter = (await call('GET', '/api/me', { token })).body.user.credits;
  assert.equal(creditsAfter, creditsBefore);
  const paymentsAfter = JSON.parse(await readFile(process.env.DB_PATH, 'utf8')).payments.length;
  assert.equal(paymentsAfter, paymentsBefore);
});

test('job history paginates newest-first starting from page 1 without overlap', async () => {
  const token = await login('asha@test.com');
  const runRes = await call('POST', '/api/tools/run', {
    token,
    body: { tool: 'ocr', fileId: 'f_1001' },
  });
  assert.equal(runRes.status, 200);
  const newJobId = runRes.body.job.id;

  const page1 = await call('GET', '/api/jobs?page=1&limit=10', { token });
  assert.equal(page1.status, 200);
  assert.equal(page1.body.items.length, 10);
  assert.equal(page1.body.items[0].id, newJobId);
  for (let i = 1; i < page1.body.items.length; i++) {
    assert.ok(page1.body.items[i - 1].createdAt >= page1.body.items[i].createdAt);
  }

  const page2 = await call('GET', '/api/jobs?page=2&limit=10', { token });
  assert.equal(page2.status, 200);
  assert.equal(page2.body.items.length, page1.body.total - 10);
  for (let i = 1; i < page2.body.items.length; i++) {
    assert.ok(page2.body.items[i - 1].createdAt >= page2.body.items[i].createdAt);
  }
  assert.ok(page1.body.items[page1.body.items.length - 1].createdAt >= page2.body.items[0].createdAt);

  const page1Ids = new Set(page1.body.items.map((j) => j.id));
  assert.ok(page2.body.items.every((j) => !page1Ids.has(j.id)));
});

test('existing and new users have unique 6-char uppercase alphanumeric referral codes', async () => {
  const emails = ['asha@test.com', 'ravi@test.com', 'neha@test.com', 'kiran@test.com'];
  const codes = new Set();
  for (const email of emails) {
    const token = await login(email);
    const me = await call('GET', '/api/me', { token });
    assert.equal(me.status, 200);
    assert.match(me.body.user.referralCode, /^[A-Z0-9]{6}$/);
    codes.add(me.body.user.referralCode);
  }
  assert.equal(codes.size, emails.length);

  // Legacy DB records without referralCode also get backfilled uniquely
  const legacyDb = { users: [{ id: 'u_legacy_1' }, { id: 'u_legacy_2' }] };
  assert.equal(ensureUserReferralCodes(legacyDb), true);
  for (const u of legacyDb.users) {
    assert.match(u.referralCode, /^[A-Z0-9]{6}$/);
  }
  assert.notEqual(legacyDb.users[0].referralCode, legacyDb.users[1].referralCode);
});

test('signup supports referralCode and legacy ref, and rejects invalid referral codes', async () => {
  // Signup without referral gets 3 credits and a valid referralCode
  const plain = await call('POST', '/api/auth/signup', {
    body: { name: 'Plain User', email: 'plain_ref@test.com', password: 'password123' },
  });
  assert.equal(plain.status, 201);
  assert.equal(plain.body.user.credits, 3);
  assert.match(plain.body.user.referralCode, /^[A-Z0-9]{6}$/);

  const referrerToken = plain.body.token;
  const referrerCode = plain.body.user.referralCode;

  // Web field: referralCode
  const viaWeb = await call('POST', '/api/auth/signup', {
    body: {
      name: 'Web Referred',
      email: 'web_ref@test.com',
      password: 'password123',
      referralCode: referrerCode,
    },
  });
  assert.equal(viaWeb.status, 201);
  assert.equal(viaWeb.body.user.credits, 8);
  assert.match(viaWeb.body.user.referralCode, /^[A-Z0-9]{6}$/);

  let referrerMe = await call('GET', '/api/me', { token: referrerToken });
  assert.equal(referrerMe.body.user.credits, 8);

  // Old Android app field: ref
  const viaAndroid = await call('POST', '/api/auth/signup', {
    body: {
      name: 'Android Referred',
      email: 'android_ref@test.com',
      password: 'password123',
      ref: referrerCode,
    },
  });
  assert.equal(viaAndroid.status, 201);
  assert.equal(viaAndroid.body.user.credits, 8);

  referrerMe = await call('GET', '/api/me', { token: referrerToken });
  assert.equal(referrerMe.body.user.credits, 13);

  // Invalid referral code fails with 400 and creates no user
  const invalid = await call('POST', '/api/auth/signup', {
    body: {
      name: 'Bad Ref',
      email: 'bad_ref@test.com',
      password: 'password123',
      referralCode: 'NOPE99',
    },
  });
  assert.equal(invalid.status, 400);
  assert.deepEqual(invalid.body, { error: 'INVALID_REFERRAL_CODE' });

  const loginAttempt = await call('POST', '/api/auth/login', {
    body: { email: 'bad_ref@test.com', password: 'password123' },
  });
  assert.equal(loginAttempt.status, 401);
});

test('referrer is rewarded for at most 20 signups while 21st new user still gets +5', async () => {
  const referrerSignup = await call('POST', '/api/auth/signup', {
    body: { name: 'Top Referrer', email: 'top_ref@test.com', password: 'password123' },
  });
  assert.equal(referrerSignup.status, 201);
  const referrerToken = referrerSignup.body.token;
  const code = referrerSignup.body.user.referralCode;

  for (let i = 1; i <= 20; i++) {
    const r = await call('POST', '/api/auth/signup', {
      body: {
        name: `Ref User ${i}`,
        email: `cap_${i}@test.com`,
        password: 'password123',
        referralCode: code,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.body.user.credits, 8);
  }

  const after20 = await call('GET', '/api/me', { token: referrerToken });
  assert.equal(after20.body.user.credits, 3 + 20 * 5);

  const user21 = await call('POST', '/api/auth/signup', {
    body: {
      name: 'Ref User 21',
      email: 'cap_21@test.com',
      password: 'password123',
      referralCode: code,
    },
  });
  assert.equal(user21.status, 201);
  assert.equal(user21.body.user.credits, 8);

  const after21 = await call('GET', '/api/me', { token: referrerToken });
  assert.equal(after21.body.user.credits, 3 + 20 * 5);
});

test('auth tokens require valid signature, unexpired lifetime, and existing user', async () => {
  // Valid token is accepted
  const validToken = await login('asha@test.com');
  assert.equal(validToken.split('.').length, 2);
  const validRes = await call('GET', '/api/me', { token: validToken });
  assert.equal(validRes.status, 200);
  assert.equal(validRes.body.user.email, 'asha@test.com');

  // Missing token is rejected
  const missingRes = await call('GET', '/api/me');
  assert.equal(missingRes.status, 401);
  assert.deepEqual(missingRes.body, { error: 'UNAUTHORIZED' });

  // Unsigned legacy Base64 token is rejected
  const legacyToken = Buffer.from('u_asha').toString('base64');
  const legacyRes = await call('GET', '/api/me', { token: legacyToken });
  assert.equal(legacyRes.status, 401);
  assert.deepEqual(legacyRes.body, { error: 'UNAUTHORIZED' });

  // Invalid signature is rejected
  const [bodyPart] = validToken.split('.');
  const badSigToken = `${bodyPart}.invalid_signature_value`;
  const badSigRes = await call('GET', '/api/me', { token: badSigToken });
  assert.equal(badSigRes.status, 401);
  assert.deepEqual(badSigRes.body, { error: 'UNAUTHORIZED' });

  // Modified payload with original signature is rejected
  const raviToken = await login('ravi@test.com');
  const [, raviSig] = raviToken.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({ sub: 'u_asha', iat: Date.now(), exp: Date.now() + 60000 }),
    'utf8',
  ).toString('base64url');
  const tamperedRes = await call('GET', '/api/files', { token: `${tamperedPayload}.${raviSig}` });
  assert.equal(tamperedRes.status, 401);
  assert.deepEqual(tamperedRes.body, { error: 'UNAUTHORIZED' });

  // Expired token is rejected
  const expiredToken = issueToken('u_asha', -1000);
  const expiredRes = await call('GET', '/api/me', { token: expiredToken });
  assert.equal(expiredRes.status, 401);
  assert.deepEqual(expiredRes.body, { error: 'UNAUTHORIZED' });

  // Signed token for non-existent user is rejected on protected routes
  const ghostToken = issueToken('u_does_not_exist');
  const ghostMe = await call('GET', '/api/me', { token: ghostToken });
  assert.equal(ghostMe.status, 401);
  assert.deepEqual(ghostMe.body, { error: 'UNAUTHORIZED' });

  const ghostFiles = await call('GET', '/api/files', { token: ghostToken });
  assert.equal(ghostFiles.status, 401);
  assert.deepEqual(ghostFiles.body, { error: 'UNAUTHORIZED' });

  // Production refuses to start without AUTH_SECRET
  assert.throws(
    () => resolveAuthSecret({ NODE_ENV: 'production' }),
    /AUTH_SECRET environment variable is required in production/,
  );
});
