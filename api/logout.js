'use strict';
/* POST /api/logout -> clears the session cookie */
const auth = require('./_lib/auth');
const {send, sameOrigin} = require('./_lib/http');

module.exports = (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, {error: 'POST lamang.'}); }
  if (!sameOrigin(req)) return send(res, 403, {error: 'Tinanggihan ang request.'});
  res.setHeader('Set-Cookie', auth.clearCookie(req));
  return send(res, 200, {ok: true});
};
