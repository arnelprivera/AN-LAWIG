'use strict';
/* Prototype dashboard: add, edit, delete articles in any category. Saves to this browser only (localStorage).
   "I-download ang data.js" exports everything so you can replace js/data.js and publish for all visitors. */
const F = id => document.getElementById(id);
/* Client-side gate only (NOT real security). Change this password: it is the SHA-256 of "anlawig2026". */
const PW_HASH = '648c0214d6d41696dd2e2a3afff8701d9c00dec6b58fc9c5e25c6ae7223ca390';
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const unlock = () => { F('gate').hidden = true; F('admin-app').hidden = false; };
if (sessionStorage.getItem('al_admin') === '1') unlock();
F('gate').addEventListener('submit', async e => {
  e.preventDefault();
  if (await sha(F('gate-pw').value) === PW_HASH) { sessionStorage.setItem('al_admin', '1'); unlock(); }
  else F('gate-err').textContent = 'Maling password.';
});
F('logout').addEventListener('click', () => { sessionStorage.removeItem('al_admin'); location.reload(); });

let articles = getArticles(), imageData = '';
F('f-cat').innerHTML = CATS.map(c => `<option value="${c}">${t(c)}</option>`).join('');
F('f-filter').innerHTML = '<option value="">Lahat</option>' + CATS.map(c => `<option value="${c}">${t(c)}</option>`).join('');
const sync = () => { store.set(KEY, articles); draw(); };
function draw() {
  const f = F('f-filter').value, list = articles.filter(a => !f || a.category === f)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.order || b.id) - (a.order || a.id));
  F('art-table').innerHTML = `<table><tr><th>Pamagat</th><th>Katayuan</th><th></th></tr>${list.map(a =>
    `<tr><td>${esc(a.title)}${a.featured ? ' ★' : ''}<br><small class="muted">${esc(t(a.category))}${a.kicker ? ' · ' + esc(a.kicker) : ''}</small></td><td>${a.status === 'draft' ? 'Draft' : 'Nailathala'}</td><td><button data-edit="${a.id}">I-edit</button> <button data-del="${a.id}">Burahin</button></td></tr>`).join('')}</table>`;
}
function reset() { F('art-form').reset(); F('f-id').value = ''; imageData = ''; F('f-date').value = new Date().toISOString().slice(0, 10); }
F('f-filter').addEventListener('change', draw);
F('f-img').addEventListener('change', e => { const r = new FileReader(); r.onload = () => imageData = r.result; if (e.target.files[0]) r.readAsDataURL(e.target.files[0]); });
F('art-reset').addEventListener('click', reset);
F('art-form').addEventListener('submit', e => {
  e.preventDefault();
  const id = +F('f-id').value || Math.max(0, ...articles.map(a => a.id)) + 1, old = articles.find(a => a.id === id);
  const body = F('f-body').value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const rec = {...(old || {}), id, title: F('f-title').value, kicker: F('f-kick').value, event: old?.event || F('f-kick').value || 'Iba pa', order: old?.order || id,
    category: F('f-cat').value, author: F('f-author').value, date: F('f-date').value,
    image: imageData || old?.image || '', thumb: imageData ? '' : (old?.thumb || ''), caption: F('f-cap').value,
    credits: old?.credits || ['Ulat ni ' + F('f-author').value], summary: body[0]?.slice(0, 170) || '', body, status: F('f-status').value, featured: F('f-feat').checked};
  if (rec.featured) articles.forEach(a => a.featured = false);
  articles = old ? articles.map(a => a.id === id ? rec : a) : [rec, ...articles];
  sync(); reset();
});
F('art-table').addEventListener('click', e => {
  const ed = e.target.dataset.edit, del = e.target.dataset.del;
  if (ed) { const a = articles.find(x => x.id == ed);
    F('f-id').value = a.id; F('f-title').value = a.title; F('f-kick').value = a.kicker || ''; F('f-cat').value = a.category; F('f-author').value = a.author;
    F('f-date').value = a.date; F('f-cap').value = a.caption || ''; F('f-body').value = a.body.join('\n\n'); F('f-status').value = a.status; F('f-feat').checked = !!a.featured; imageData = ''; scrollTo({top: 0, behavior: 'smooth'}); }
  if (del && confirm('Burahin ang artikulong ito?')) { articles = articles.filter(a => a.id != del); sync(); }
});
F('export').addEventListener('click', () => {
  const clean = articles.map(a => ({...a, image: /^data:/.test(a.image) ? '' : a.image, thumb: /^data:/.test(a.thumb) ? '' : a.thumb}));
  const blob = new Blob([`'use strict';\nconst AL_ARTICLES = ${JSON.stringify(clean, null, 1)};\n`], {type: 'text/javascript'});
  Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: 'data.js'}).click();
  if (articles.some(a => /^data:/.test(a.image))) alert('May mga larawang in-upload sa dashboard. Hindi ito kasama sa data.js; ilagay ang file sa assets/images/news/ at ilagay ang path sa artikulo.');
});
F('reset-all').addEventListener('click', () => { if (confirm('Ibalik ang lahat sa orihinal na data.js? Mabubura ang mga pagbabago sa browser na ito.')) { localStorage.removeItem(KEY); location.reload(); } });
reset(); draw();
