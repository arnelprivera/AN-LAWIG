'use strict';
/* Admin article API (session required for every method)
   GET    /api/articles          -> all articles, drafts included
   POST   /api/articles          -> create (no id) or update (with id); optional newImage {full, thumb} as JPEG data URLs
   DELETE /api/articles?id=NN    -> delete one article (its image files are kept) */
const crypto = require('crypto');
const store = require('./_lib/store');
const {validate, toId} = require('./_lib/articles');
const {send, readJson, guard} = require('./_lib/http');

const short = s => (s.length > 60 ? s.slice(0, 57) + '…' : s);

module.exports = async (req, res) => {
  const mutating = req.method !== 'GET';
  if (!guard(req, res, {methods: ['GET', 'POST', 'DELETE'], mutating})) return;
  const missing = store.missingConfig();
  if (missing.length) return send(res, 503, {error: `Hindi pa naka-configure ang storage sa server. Kulang: ${missing.join(', ')}.`, missing});

  try {
    if (req.method === 'GET') return send(res, 200, {articles: await store.list(), storage: store.mode()});

    if (req.method === 'DELETE') {
      const url = new URL(req.url, 'http://x');
      const id = toId(req.query?.id ?? url.searchParams.get('id'));
      if (!id) return send(res, 400, {error: 'Hindi wastong ID.'});
      const out = await store.mutate(list => {
        const old = list.find(a => a.id === id);
        if (!old) throw new store.StoreError('Hindi na makita ang artikulo.', 404);
        return {articles: list.filter(a => a.id !== id), message: `admin: burahin ang artikulo #${id}: ${short(old.title)}`, result: {id}};
      });
      return send(res, 200, {ok: true, id, commit: out.commit});
    }

    let input;
    try { input = await readJson(req); } catch { return send(res, 400, {error: 'Hindi wastong JSON.'}); }
    const {errors, fields, image, thumb} = validate(input || {});
    if (errors.length) return send(res, 422, {error: errors.join(' '), errors});
    const id = input.id == null || input.id === '' ? null : toId(input.id);
    if (input.id != null && input.id !== '' && !id) return send(res, 400, {error: 'Hindi wastong ID.'});

    const images = [];
    if (image && thumb) {
      const stem = `assets/images/news/u${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(4).toString('hex')}`;
      images.push({path: `${stem}.jpg`, buffer: image}, {path: `${stem}-sm.jpg`, buffer: thumb});
    }
    const out = await store.mutate(list => {
      const old = id ? list.find(a => a.id === id) : null;
      if (id && !old) throw new store.StoreError('Hindi na makita ang artikulo; maaaring nabura na.', 404);
      const newId = old ? old.id : Math.max(0, ...list.map(a => a.id)) + 1;
      const rec = {
        id: newId, ...fields,
        image: images[0]?.path || old?.image || '',
        thumb: images[1]?.path || old?.thumb || '',
        order: old?.order || newId
      };
      // keep the same key order as the existing records
      const ordered = {id: rec.id, title: rec.title, kicker: rec.kicker, event: rec.event, author: rec.author, credits: rec.credits,
        date: rec.date, category: rec.category, status: rec.status, featured: rec.featured, image: rec.image, thumb: rec.thumb,
        caption: rec.caption, summary: rec.summary, body: rec.body, order: rec.order};
      let next = old ? list.map(a => (a.id === newId ? ordered : a)) : [...list, ordered];
      if (ordered.featured) next = next.map(a => (a.id === newId ? a : {...a, featured: false}));
      return {articles: next, message: `admin: ${old ? 'i-update' : 'bagong'} artikulo #${newId}: ${short(ordered.title)}`, result: ordered};
    }, images);
    return send(res, id ? 200 : 201, {article: out.result, commit: out.commit});
  } catch (e) {
    const status = e instanceof store.StoreError ? e.status : 500;
    if (status >= 500) console.error('[api/articles]', e.message);
    return send(res, status, {error: status >= 500 && !(e instanceof store.StoreError) ? 'May error sa server. Subukang muli.' : e.message});
  }
};
