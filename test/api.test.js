const assert = require('node:assert/strict');
const { test } = require('node:test');
const answersHandler = require('../api/answers');
const loginHandler = require('../api/admin-login');

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    end(body = '') {
      this.body = body;
    }
  };
}

test('answer listing rejects unauthenticated requests before accessing storage', async () => {
  process.env.ADMIN_SESSION_SECRET = 'test-secret-value-that-is-at-least-32-characters-long';
  delete process.env.DATABASE_URL;
  const res = createResponse();

  await answersHandler({ method: 'GET', headers: {} }, res);

  assert.equal(res.statusCode, 401);
  assert.deepEqual(JSON.parse(res.body), { ok: false, error: 'Admin login required' });
});

test('answer submission reports missing database configuration instead of claiming success', async () => {
  delete process.env.DATABASE_URL;
  const res = createResponse();

  await answersHandler({
    method: 'POST',
    headers: {},
    body: { answer: 'I forgive you', timestamp: '2026-11-29T00:00:00.000Z' }
  }, res);

  assert.equal(res.statusCode, 503);
  assert.equal(JSON.parse(res.body).ok, false);
  assert.match(JSON.parse(res.body).error, /DATABASE_URL/);
});

test('admin login never creates a session for an incorrect password', async () => {
  process.env.ADMIN_PASSWORD = 'a-test-password-longer-than-16';
  process.env.ADMIN_SESSION_SECRET = 'test-secret-value-that-is-at-least-32-characters-long';
  const res = createResponse();

  await loginHandler({ method: 'POST', headers: {}, body: { password: 'wrong password' } }, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.headers['set-cookie'], undefined);
});
