const assert = require('node:assert/strict');
const { after, test } = require('node:test');
const {
  createAdminCookie,
  getAnswer,
  getTimestamp,
  hasAdminSession,
  verifyAdminPassword
} = require('../lib/server');

const originalPassword = process.env.ADMIN_PASSWORD;
const originalSessionSecret = process.env.ADMIN_SESSION_SECRET;
process.env.ADMIN_PASSWORD = 'a-test-password-longer-than-16';
process.env.ADMIN_SESSION_SECRET = 'test-secret-value-that-is-at-least-32-characters-long';

after(() => {
  if (originalPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = originalPassword;
  if (originalSessionSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
  else process.env.ADMIN_SESSION_SECRET = originalSessionSecret;
});

test('admin session cookie validates and rejects tampering or expiry', () => {
  const cookie = createAdminCookie();
  const request = { headers: { cookie: cookie.split(';')[0] } };
  assert.equal(hasAdminSession(request), true);

  const [name, token] = cookie.split(';')[0].split('=');
  const [payload, signature] = token.split('.');
  const altered = `${name}=${payload}.${signature[0] === 'a' ? 'b' : 'a'}${signature.slice(1)}`;
  assert.equal(hasAdminSession({ headers: { cookie: altered } }), false);

  const expired = createAdminCookie(Date.now() - 9 * 60 * 60 * 1000).split(';')[0];
  assert.equal(hasAdminSession({ headers: { cookie: expired } }), false);
});

test('admin password comparison and answer validation are strict', () => {
  assert.equal(verifyAdminPassword(process.env.ADMIN_PASSWORD), true);
  assert.equal(verifyAdminPassword('incorrect password'), false);
  assert.equal(getAnswer({ answer: 'I forgive you' }), 'I forgive you');
  assert.throws(() => getAnswer({ answer: 'anything else' }), { status: 422 });
});

test('timestamps reject malformed input and normalize valid values', () => {
  assert.equal(getTimestamp('2026-11-29T00:00:00.000Z'), '2026-11-29T00:00:00.000Z');
  assert.throws(() => getTimestamp('not a date'), { status: 422 });
});
