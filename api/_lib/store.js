'use strict';
/* Persistent storage for articles.
   Production (Vercel): the GitHub repository is the database. Every save is one commit that updates
   content/articles.json (all articles, drafts included), regenerates js/data.js (published only) and adds
   any uploaded pubmats under assets/images/news/. Vercel redeploys the site automatically on each commit.
   Local development (ADMIN_STORAGE=local, set by scripts/dev-server.js): the same files are written to disk. */
const fs = require('fs');
const path = require('path');
const {dataJs} = require('./articles');

const CONTENT = 'content/articles.json';
const DATA_JS = 'js/data.js';
const ROOT = path.join(__dirname, '..', '..');

const mode = () => (process.env.ADMIN_STORAGE === 'local' && !process.env.VERCEL ? 'local' : 'github');

function missingConfig() {
  if (mode() === 'local') return [];
  return ['GITHUB_TOKEN', 'GITHUB_REPO'].filter(k => !process.env[k]);
}

class StoreError extends Error { constructor(msg, status = 500) { super(msg); this.status = status; } }

/* ---------- GitHub ---------- */
const branch = () => process.env.GITHUB_BRANCH || 'main';
async function gh(method, url, body) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPO}${url}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'an-lawig-admin',
      ...(body ? {'Content-Type': 'application/json'} : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* keep null */ }
  if (!res.ok) {
    const err = new StoreError(
      res.status === 401 ? 'Hindi tinanggap ng GitHub ang GITHUB_TOKEN (expired o mali).'
        : res.status === 403 || res.status === 404 ? 'Walang pahintulot ang GITHUB_TOKEN sa repository, o mali ang GITHUB_REPO/GITHUB_BRANCH.'
          : `GitHub error ${res.status}: ${json?.message || 'hindi alam'}`, 502);
    err.githubStatus = res.status;
    throw err;
  }
  return json;
}

async function ghHead() {
  const ref = await gh('GET', `/git/ref/heads/${encodeURIComponent(branch())}`);
  const commit = await gh('GET', `/git/commits/${ref.object.sha}`);
  return {commitSha: ref.object.sha, treeSha: commit.tree.sha};
}

async function ghReadArticles(commitSha) {
  const file = await gh('GET', `/contents/${CONTENT}?ref=${commitSha}`);
  let raw;
  if (file.content && file.encoding === 'base64') raw = Buffer.from(file.content, 'base64').toString('utf8');
  else { // files over 1 MB come back without inline content
    const blob = await gh('GET', `/git/blobs/${file.sha}`);
    raw = Buffer.from(blob.content, 'base64').toString('utf8');
  }
  return JSON.parse(raw);
}

/* ---------- Local ---------- */
const localRead = () => JSON.parse(fs.readFileSync(path.join(ROOT, CONTENT), 'utf8'));
function localWrite(articles, images) {
  for (const img of images) fs.writeFileSync(path.join(ROOT, img.path), img.buffer);
  fs.writeFileSync(path.join(ROOT, CONTENT), JSON.stringify(articles, null, 1) + '\n');
  fs.writeFileSync(path.join(ROOT, DATA_JS), dataJs(articles));
}

/* ---------- Public API ---------- */
async function list() {
  if (mode() === 'local') return localRead();
  const head = await ghHead();
  return ghReadArticles(head.commitSha);
}

/* fn(articles) -> {articles, message, result}. Retries when someone else committed in the meantime. */
async function mutate(fn, images = []) {
  if (mode() === 'local') {
    const out = fn(localRead());
    localWrite(out.articles, images);
    return {result: out.result, commit: null};
  }
  const blobs = [];
  for (const img of images) {
    const b = await gh('POST', '/git/blobs', {content: img.buffer.toString('base64'), encoding: 'base64'});
    blobs.push({path: img.path, mode: '100644', type: 'blob', sha: b.sha});
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    const head = await ghHead();
    const out = fn(await ghReadArticles(head.commitSha));
    const tree = await gh('POST', '/git/trees', {
      base_tree: head.treeSha,
      tree: [
        ...blobs,
        {path: CONTENT, mode: '100644', type: 'blob', content: JSON.stringify(out.articles, null, 1) + '\n'},
        {path: DATA_JS, mode: '100644', type: 'blob', content: dataJs(out.articles)}
      ]
    });
    const commit = await gh('POST', '/git/commits', {message: out.message, tree: tree.sha, parents: [head.commitSha]});
    try {
      await gh('PATCH', `/git/refs/heads/${encodeURIComponent(branch())}`, {sha: commit.sha, force: false});
      return {result: out.result, commit: commit.sha};
    } catch (e) {
      if (e.githubStatus !== 422) throw e; // 422 = branch moved; rebuild on the new head
    }
  }
  throw new StoreError('Hindi ma-save dahil sabay-sabay ang pagbabago. Subukang muli.', 409);
}

module.exports = {mode, missingConfig, list, mutate, StoreError};
