const {
  createAdminCookie,
  readJsonBody,
  sendError,
  sendJson,
  verifyAdminPassword
} = require('../lib/server');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }

  try {
    const body = await readJsonBody(req);
    if (!verifyAdminPassword(body && body.password)) {
      return sendJson(res, 401, { ok: false, error: 'Incorrect password' });
    }
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': createAdminCookie() });
  } catch (error) {
    return sendError(res, error, 'api/admin-login');
  }
};
