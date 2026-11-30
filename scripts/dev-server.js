'use strict';
/* Local preview of the whole site, including the admin API, without Vercel.
   Usage:  node scripts/dev-server.js        then open http://localhost:3000/admin.html
   Reads settings from .env.local (never committed). In this mode saves are written straight to
   content/articles.json, js/data.js and assets/images/news/ on this computer (ADMIN_STORAGE=local). */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = +process.env.PORT || 3000;
const envFile = path.join(ROOT, '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
if (!process.env.GITHUB_TOKEN) process.env.ADMIN_STORAGE = 'local';

const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon'};
const BLOCKED = /^\/(api\/_lib|content|scripts|node_modules|\.)/;

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const route = /^\/api\/([a-z]+)$/.exec(url.pathname);
  if (route && fs.existsSync(path.join(ROOT, 'api', route[1] + '.js'))) {
    req.query = Object.fromEntries(url.searchParams);
    if (!['GET', 'HEAD'].includes(req.method)) {
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 4.5 * 1024 * 1024) { res.statusCode = 413; return res.end('{"error":"Masyadong malaki ang request."}'); } chunks.push(c); }
      const raw = Buffer.concat(chunks).toString('utf8');
      try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = raw; }
    }
    try { return await require(path.join(ROOT, 'api', route[1] + '.js'))(req, res); }
    catch (e) { console.error(e); res.statusCode = 500; return res.end('{"error":"server"}'); }
  }
  let file = decodeURIComponent(url.pathname);
  if (file.endsWith('/')) file += 'index.html';
  const full = path.normalize(path.join(ROOT, file));
  if (!full.startsWith(ROOT + path.sep) || BLOCKED.test(file.split(path.sep).join('/')) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.statusCode = 404; return res.end('Not found');
  }
  res.setHeader('Content-Type', TYPES[path.extname(full).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(full).pipe(res);
}).listen(PORT, () => console.log(`AN LAWIG: http://localhost:${PORT}  (storage: ${process.env.ADMIN_STORAGE === 'local' ? 'local files' : 'GitHub'})`));
