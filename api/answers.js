const { randomUUID } = require('node:crypto');
const {
  ApiError,
  ensureSchema,
  getAnswer,
  getSql,
  getTimestamp,
  hasAdminSession,
  readJsonBody,
  sendError,
  sendJson
} = require('../lib/server');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  try {
    if (req.method === 'GET') {
      if (!hasAdminSession(req)) {
        return sendJson(res, 401, { ok: false, error: 'Admin login required' });
      }
      const sql = getSql();
      await ensureSchema(sql);
      const answers = await sql`
        SELECT id, answer, created_at AS timestamp
        FROM apology_answers
        ORDER BY created_at DESC
      `;
      return sendJson(res, 200, { ok: true, answers });
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new ApiError(400, 'Invalid request body');
      }
      const answer = getAnswer(body);
      const timestamp = getTimestamp(body.timestamp);
      const sql = getSql();
      await ensureSchema(sql);
      await sql`
        INSERT INTO apology_answers (id, answer, created_at)
        VALUES (${randomUUID()}, ${answer}, ${timestamp})
      `;
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'PATCH' || req.method === 'DELETE') {
      if (!hasAdminSession(req)) {
        return sendJson(res, 401, { ok: false, error: 'Admin login required' });
      }
      const body = await readJsonBody(req);
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.id !== 'string' || !body.id.trim()) {
        throw new ApiError(400, 'A response ID is required');
      }

      const sql = getSql();
      await ensureSchema(sql);
      if (req.method === 'PATCH') {
        const answer = getAnswer(body);
        const rows = await sql`
          UPDATE apology_answers SET answer = ${answer}
          WHERE id = ${body.id}
          RETURNING id
        `;
        if (!rows.length) throw new ApiError(404, 'Response not found');
      } else {
        const rows = await sql`
          DELETE FROM apology_answers WHERE id = ${body.id}
          RETURNING id
        `;
        if (!rows.length) throw new ApiError(404, 'Response not found');
      }
      return sendJson(res, 200, { ok: true });
    }

    res.setHeader('Allow', 'GET, POST, PATCH, DELETE, OPTIONS');
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (error) {
    return sendError(res, error, 'api/answers');
  }
};
