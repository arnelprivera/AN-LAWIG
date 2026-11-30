'use strict';
/* Server-side authentication for the AN LAWIG admin API.
   - The admin password is never stored in plain text: ADMIN_PASSWORD_HASH holds an scrypt hash
     (generate it with `node scripts/hash-password.js`).
   - Sessions are HMAC-signed, HttpOnly, SameSite=Strict cookies that expire after 8 hours.
     Changing ADMIN_PASSWORD_HASH or SESSION_SECRET signs everyone out. */
const crypto = require('crypto');

const COOKIE = 'al_admin_session';
const SESSION_SECONDS = 8 * 60 * 60;

function missingConfig() {
  const need = ['ADMIN_PASSWORD_HASH', 'SESSION_SECRET'];
  const missing = need.filter(k => !process.env[k]);
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length < 32 && !missing.includes('SESSION_SECRET')) missing.push('SESSION_SECRET (kailangang 32+ karakter)');
  return missing;
}

/* Format: scrypt:N:r:p:salt:hash (base64url). The older scrypt$N$r$p$salt$hash form is still accepted,
   but ":" is preferred because some .env importers treat "$" as a variable reference and alter the value. */
function parseHash(stored) {
  const clean = String(stored || '').trim().replace(/^ADMIN_PASSWORD_HASH=/, '').replace(/^(['"])(.*)\1$/, '$2');
  const parts = clean.split(clean.includes(':') ? ':' : '$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return null;
  const [, N, r, p, salt, hash] = parts;
  const expected = Buffer.from(hash, 'base64');
  if (!(+N > 1) || !(+r > 0) || !(+p > 0) || expected.length < 32 || Buffer.from(salt, 'base64').length < 16) return null;
  return {N: +N, r: +r, p: +p, salt: Buffer.from(salt, 'base64'), expected};
}
const hashFormatOk = () => !!parseHash(process.env.ADMIN_PASSWORD_HASH);

function verifyPassword(password, stored) {
  const h = parseHash(stored);
  if (!h) return false;
  let actual;
  try {
    actual = crypto.scryptSync(String(password), h.salt, h.expected.length, {N: h.N, r: h.r, p: h.p, maxmem: 256 * 1024 * 1024});
  } catch { return false; }
  return crypto.timingSafeEqual(h.expected, actual);
}

function hashPassword(password) {
  const N = 32768, r = 8, p = 1, salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64, {N, r, p, maxmem: 256 * 1024 * 1024});
  return ['scrypt', N, r, p, salt.toString('base64url'), hash.toString('base64url')].join(':');
}

const key = () => crypto.createHash('sha256').update(`${process.env.SESSION_SECRET}\n${process.env.ADMIN_PASSWORD_HASH}`).digest();
const sign = data => crypto.createHmac('sha256', key()).update(data).digest('base64url');

function createSession() {
  const now = Math.floor(Date.now() / 1000);
  const data = Buffer.from(JSON.stringify({iat: now, exp: now + SESSION_SECONDS, n: crypto.randomBytes(8).toString('hex')})).toString('base64url');
  return `${data}.${sign(data)}`;
}

function readSession(req) {
  if (missingConfig().length) return null;
  const token = parseCookies(req)[COOKIE];
  if (!token || !token.includes('.')) return null;
  const [data, mac] = token.split('.');
  const good = Buffer.from(sign(data)), given = Buffer.from(mac || '');
  if (good.length !== given.length || !crypto.timingSafeEqual(good, given)) return null;
  try {
    const s = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    return s.exp > Date.now() / 1000 ? s : null;
  } catch { return null; }
}

function parseCookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

const secure = req => process.env.ADMIN_STORAGE !== 'local' || req.headers['x-forwarded-proto'] === 'https';
function sessionCookie(req, token) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_SECONDS}${secure(req) ? '; Secure' : ''}`;
}
function clearCookie(req) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure(req) ? '; Secure' : ''}`;
}

/* Best-effort brute-force protection (per serverless instance): 5 failures lock that IP for 10 minutes. */
const failures = new Map();
const clientIp = req => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
function isLocked(req) {
  const f = failures.get(clientIp(req));
  return !!(f && f.until > Date.now());
}
function recordFailure(req) {
  const ip = clientIp(req), f = failures.get(ip) || {count: 0, until: 0};
  f.count += 1;
  if (f.count >= 5) { f.until = Date.now() + 10 * 60 * 1000; f.count = 0; }
  failures.set(ip, f);
}
const clearFailures = req => failures.delete(clientIp(req));

module.exports = {missingConfig, hashFormatOk, verifyPassword, hashPassword, createSession, readSession, sessionCookie, clearCookie, isLocked, recordFailure, clearFailures};
