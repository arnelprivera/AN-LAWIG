'use strict';
/* Small helpers shared by the admin API routes. */
const auth = require('./auth');

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

/* Mutating requests must come from the admin page itself: a custom header (which forces a CORS
   preflight that this API never approves) plus a same-origin Origin header when the browser sends one. */
function sameOrigin(req) {
  if (req.headers['x-anlawig-admin'] !== '1') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

async function readJson(req) {
  if (req.body !== undefined && req.body !== null && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

/* Returns true when the request may continue; otherwise it has already answered. */
function guard(req, res, {methods, mutating}) {
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '));
    send(res, 405, {error: 'Hindi pinapayagan ang method na ito.'});
    return false;
  }
  const missing = auth.missingConfig();
  if (missing.length) {
    send(res, 503, {error: `Hindi pa naka-configure ang admin sa server. Kulang: ${missing.join(', ')}.`, missing});
    return false;
  }
  if (mutating && !sameOrigin(req)) { send(res, 403, {error: 'Tinanggihan ang request (hindi galing sa admin page).'}); return false; }
  if (!auth.readSession(req)) { send(res, 401, {error: 'Kailangang mag-login muli.'}); return false; }
  return true;
}

module.exports = {send, sameOrigin, readJson, guard};
