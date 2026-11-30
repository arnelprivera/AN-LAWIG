'use strict';
/* GET /api/session -> whether the admin is configured and whether this browser is signed in */
const auth = require('./_lib/auth');
const store = require('./_lib/store');
const {send} = require('./_lib/http');

module.exports = (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(res, 405, {error: 'GET lamang.'}); }
  const missing = [...auth.missingConfig(), ...store.missingConfig()];
  return send(res, 200, {
    configured: missing.length === 0,
    missing,
    passwordHashValid: auth.hashFormatOk(), // false = ADMIN_PASSWORD_HASH was pasted incompletely or altered
    authenticated: !!auth.readSession(req),
    storage: store.mode()
  });
};
