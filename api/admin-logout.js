const { clearAdminCookie, sendJson } = require('../lib/server');

module.exports = function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  }
  return sendJson(res, 200, { ok: true }, { 'Set-Cookie': clearAdminCookie() });
};
