'use strict';
/* POST /api/login  {password}  -> sets the HttpOnly session cookie */
const auth = require('./_lib/auth');
const {send, sameOrigin, readJson} = require('./_lib/http');

const pause = ms => new Promise(r => setTimeout(r, ms));

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, {error: 'POST lamang.'}); }
  const missing = auth.missingConfig();
  if (missing.length) return send(res, 503, {error: `Hindi pa naka-configure ang admin sa server. Kulang: ${missing.join(', ')}.`, missing});
  if (!sameOrigin(req)) return send(res, 403, {error: 'Tinanggihan ang request.'});
  if (auth.isLocked(req)) return send(res, 429, {error: 'Masyadong maraming maling subok. Maghintay ng 10 minuto.'});
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, {error: 'Hindi wastong request.'}); }
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password || password.length > 200 || !auth.verifyPassword(password, process.env.ADMIN_PASSWORD_HASH)) {
    auth.recordFailure(req);
    await pause(600);
    return send(res, 401, {error: 'Maling password.'});
  }
  auth.clearFailures(req);
  res.setHeader('Set-Cookie', auth.sessionCookie(req, auth.createSession()));
  return send(res, 200, {ok: true});
};
