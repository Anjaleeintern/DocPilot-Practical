import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const dir = await mkdtemp(path.join(os.tmpdir(), 'docpilot-'));
process.env.DB_PATH = path.join(dir, 'db.json');

const { buildSeed } = await import('../src/seedData.js');
const { createApp } = await import('../src/app.js');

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
