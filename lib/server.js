const { createHash, createHmac, timingSafeEqual } = require('node:crypto');
const { neon } = require('@neondatabase/serverless');

const COOKIE_NAME = 'apology_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const allowedAnswers = ['I forgive you', 'I need time', "I'm not ready"];
let schemaPromise;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

class ConfigurationError extends Error {}

function getAdminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 16) {
    throw new ConfigurationError('Set ADMIN_PASSWORD to a unique value with at least 16 characters.');
  }
  return password;
}

function getSessionSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new ConfigurationError('Set ADMIN_SESSION_SECRET to a random value with at least 32 characters.');
  }
  return secret;
}

function verifyAdminPassword(candidate) {
  const expected = getAdminPassword();
  if (typeof candidate !== 'string') return false;
  const candidateHash = createHash('sha256').update(candidate).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

function createAdminCookie(now = Date.now()) {
  const expiresAt = now + SESSION_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ expiresAt })).toString('base64url');
  const signature = createHmac('sha256', getSessionSecret()).update(payload).digest('base64url');
  return `${COOKIE_NAME}=${payload}.${signature}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_SECONDS}`;
}

function clearAdminCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

function hasAdminSession(req, now = Date.now()) {
  const secret = getSessionSecret();
  const cookies = String(req.headers.cookie || '').split(';');
  const sessionCookie = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${COOKIE_NAME}=`));
  if (!sessionCookie) return false;

  const token = sessionCookie.slice(COOKIE_NAME.length + 1);
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra) return false;

  const expected = createHmac('sha256', secret).update(payload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, 'base64url');
  } catch {
    return false;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Number.isSafeInteger(data.expiresAt) && data.expiresAt > now;
  } catch {
    return false;
  }
}

function getSql() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new ConfigurationError('Set DATABASE_URL to the hosted Postgres connection string.');
  }
  return neon(connectionString);
}

async function ensureSchema(sql) {
  if (!schemaPromise) {
    schemaPromise = sql`
      CREATE TABLE IF NOT EXISTS apology_answers (
        id TEXT PRIMARY KEY,
        answer TEXT NOT NULL CHECK (answer IN ('I forgive you', 'I need time', 'I''m not ready')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `.catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }
  await schemaPromise;
}

async function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        throw new ApiError(400, 'Invalid request body');
      }
    }
    if (req.body && typeof req.body === 'object') return req.body;
  }

  let rawBody = '';
  for await (const chunk of req) rawBody += chunk;
  if (!rawBody) throw new ApiError(400, 'Invalid request body');
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new ApiError(400, 'Invalid request body');
  }
}

function getAnswer(body) {
  const answer = typeof body.answer === 'string' ? body.answer.trim() : '';
  if (!allowedAnswers.includes(answer)) throw new ApiError(422, 'Invalid answer');
  return answer;
}

function getTimestamp(value) {
  if (value === undefined) return new Date().toISOString();
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new ApiError(422, 'Invalid timestamp');
  }
  return new Date(value).toISOString();
}

function sendJson(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, private');
  Object.entries(headers).forEach(([name, value]) => res.setHeader(name, value));
  res.end(JSON.stringify(data));
}

function sendError(res, error, route) {
  if (error instanceof ApiError || error instanceof ConfigurationError) {
    const status = error instanceof ConfigurationError ? 503 : error.status;
    return sendJson(res, status, { ok: false, error: error.message });
  }
  console.error(`[${route}]`, error);
  return sendJson(res, 500, { ok: false, error: 'The request could not be completed.' });
}

module.exports = {
  ApiError,
  ConfigurationError,
  allowedAnswers,
  createAdminCookie,
  clearAdminCookie,
  ensureSchema,
  getAnswer,
  getSql,
  getTimestamp,
  hasAdminSession,
  readJsonBody,
  sendError,
  sendJson,
  verifyAdminPassword
};
