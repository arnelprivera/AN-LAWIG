'use strict';
/* AN LAWIG admin dashboard. All data goes through the server API (api/*.js):
   the server checks the session cookie on every request, validates input and stores articles in the
   GitHub repository, which Vercel then redeploys. Nothing here is trusted for access control.
   Uses CATS, t(), esc(), fmt() and src() from js/main.js. */
(function () {
  const $ = id => document.getElementById(id);
  const state = {articles: [], storage: '', view: ''};

  /* ---------- API ---------- */
  async function api(path, {method = 'GET', body} = {}) {
    let res;
    try {
      res = await fetch(path, {
        method, credentials: 'same-origin', cache: 'no-store',
        headers: {'X-Anlawig-Admin': '1', ...(body ? {'Content-Type': 'application/json'} : {})},
        body: body ? JSON.stringify(body) : undefined
      });
    } catch {
      throw new Error('Walang koneksyon sa server. Suriin ang internet at subukang muli.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/api/login') { showLogin(); throw new Error(data.error || 'Nag-expire ang session. Mag-login muli.'); }
    if (!res.ok) throw Object.assign(new Error(data.error || `May error (${res.status}).`), {status: res.status, data});
    return data;
  }

  /* ---------- UI helpers ---------- */
  const loading = on => { $('loading').hidden = !on; };
  function toast(msg, err) {
    const el = Object.assign(document.createElement('div'), {className: 'toast' + (err ? ' err' : ''), textContent: msg});
    el.setAttribute('role', err ? 'alert' : 'status');
    $('toasts').append(el);
    setTimeout(() => el.remove(), err ? 9000 : 5000);
  }
  function busy(btn, on) { btn.disabled = on; btn.classList.toggle('busy', on); }
  function confirmDialog(msg) {
    return new Promise(resolve => {
      const d = $('confirm'); $('confirm-msg').textContent = msg;
      d.addEventListener('close', () => resolve(d.returnValue === 'ok'), {once: true});
      d.showModal();
    });
  }
  const statusBadge = a => a.status === 'published' ? '<span class="badge pub">Nailathala</span>' : '<span class="badge draft">Draft</span>';
  const sorted = list => [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.order || b.id) - (a.order || a.id));

  /* ---------- Auth ---------- */
  function showLogin(session) {
    $('app').hidden = true; $('login-view').hidden = false;
    const cfg = $('config-msg');
    if (session && !session.configured) {
      cfg.hidden = false;
      cfg.textContent = `Hindi pa naka-configure ang admin sa server. Kulang na environment variable: ${session.missing.join(', ')}. Tingnan ang ADMIN-GUIDE.md.`;
    } else cfg.hidden = true;
    setTimeout(() => $('login-pw').focus(), 0);
  }
  async function showApp() {
    $('login-view').hidden = true; $('app').hidden = false;
    await loadArticles();
    route();
  }
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('login-pw'), btn = e.submitter || e.target.querySelector('button');
    $('login-err').textContent = ''; pw.removeAttribute('aria-invalid');
    if (!pw.value) { $('login-err').textContent = 'Ilagay ang password.'; pw.setAttribute('aria-invalid', 'true'); return pw.focus(); }
    busy(btn, true);
    try {
      await api('/api/login', {method: 'POST', body: {password: pw.value}});
      pw.value = '';
      await showApp();
    } catch (err) {
      $('login-err').textContent = err.message; pw.setAttribute('aria-invalid', 'true'); pw.select();
    } finally { busy(btn, false); }
  });
  $('logout').addEventListener('click', async () => {
    try { await api('/api/logout', {method: 'POST'}); } catch { /* cookie is cleared on the server either way */ }
    state.articles = []; location.hash = ''; showLogin();
    toast('Naka-logout na.');
  });

  /* ---------- Data ---------- */
  async function loadArticles() {
    loading(true);
    try {
      const data = await api('/api/articles');
      state.articles = data.articles; state.storage = data.storage;
      $('storage-badge').textContent = data.storage === 'local' ? 'Lokal na pagsubok' : 'Naka-online (GitHub)';
      $('events').innerHTML = [...new Set(state.articles.map(a => a.event).filter(Boolean))].map(e => `<option value="${esc(e)}">`).join('');
    } catch (err) { toast(err.message, true); }
    finally { loading(false); }
  }

  /* ---------- Views ---------- */
  const TITLES = {overview: 'Pangkalahatang-tanaw', articles: 'Mga artikulo', editor: 'Bagong artikulo'};
  function show(view, title) {
    state.view = view;
    for (const v of ['overview', 'articles', 'editor']) $('v-' + v).hidden = v !== view;
    document.querySelectorAll('.side nav a[data-view]').forEach(a => a.classList.toggle('on', a.dataset.view === view && !(view === 'editor' && location.hash.startsWith('#edit'))));
    $('view-title').textContent = title || TITLES[view];
    document.title = `${title || TITLES[view]} | Dashboard | AN LAWIG`;
    $('app').classList.remove('nav-open'); $('menu-btn').setAttribute('aria-expanded', 'false');
  }
  function route() {
    if ($('app').hidden) return;
    const h = location.hash;
    const m = /^#edit\/(\d+)$/.exec(h);
    if (m) {
      const a = state.articles.find(x => x.id === +m[1]);
      if (!a) { toast('Hindi makita ang artikulong iyon.', true); location.hash = '#articles'; return; }
      fillEditor(a); show('editor', 'I-edit ang artikulo');
    } else if (h === '#new') { fillEditor(null); show('editor'); }
    else if (h === '#articles') { drawList(); show('articles'); }
    else { drawOverview(); show('overview'); }
    $('main').focus({preventScroll: true}); scrollTo(0, 0);
  }
  addEventListener('hashchange', route);
  $('menu-btn').addEventListener('click', () => {
    const open = $('app').classList.toggle('nav-open'); $('menu-btn').setAttribute('aria-expanded', open);
  });

  function drawOverview() {
    const all = state.articles, pub = all.filter(a => a.status === 'published');
    $('stats').innerHTML = [
      [all.length, 'Lahat ng artikulo'], [pub.length, 'Nailathala'], [all.length - pub.length, 'Draft'],
      [pub.filter(a => a.category === 'Sports').length, 'Pampalakasan']
    ].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('');
    $('cat-counts').innerHTML = CATS.map(c => `<li><span>${esc(t(c))}</span><span class="muted">${all.filter(a => a.category === c).length}</span></li>`).join('');
    const recent = sorted(all).slice(0, 6);
    $('recent').innerHTML = recent.length ? recent.map(a => `<li><a href="#edit/${a.id}">${esc(a.title)}</a><small>${esc(t(a.category))} · ${fmt(a.date)} · ${a.status === 'published' ? 'Nailathala' : 'Draft'}</small></li>`).join('')
      : '<li class="muted">Wala pang artikulo.</li>';
  }

  $('fcat').innerHTML = '<option value="">Lahat ng kategorya</option>' + CATS.map(c => `<option value="${c}">${esc(t(c))}</option>`).join('');
  function drawList() {
    const q = $('q').value.trim().toLowerCase(), c = $('fcat').value, s = $('fstatus').value;
    const list = sorted(state.articles).filter(a => (!c || a.category === c) && (!s || a.status === s)
      && (!q || `${a.title} ${a.author} ${a.kicker} ${a.event}`.toLowerCase().includes(q)));
    $('list-count').textContent = `${list.length} sa ${state.articles.length} artikulo`;
    $('rows').innerHTML = list.length ? list.map(a => `<tr>
      <td class="ttl">${esc(a.title)}${a.featured ? ' <span class="badge" title="Itinatampok">★ Tampok</span>' : ''}<small>${esc(a.author)}${a.kicker ? ' · ' + esc(a.kicker) : ''}</small></td>
      <td>${esc(t(a.category))}</td><td style="white-space:nowrap">${fmt(a.date)}</td><td>${statusBadge(a)}</td>
      <td class="acts"><a class="btn ghost" href="#edit/${a.id}">I-edit</a>${a.status === 'published' ? `<a class="btn ghost" href="article-details.html?id=${a.id}" target="_blank" rel="noopener">Tingnan</a>` : ''}<button type="button" class="btn ghost" data-del="${a.id}">Burahin</button></td>
    </tr>`).join('') : `<tr><td colspan="5" class="empty">Walang tumugmang artikulo.</td></tr>`;
  }
  ['q', 'fcat', 'fstatus'].forEach(id => $(id).addEventListener(id === 'q' ? 'input' : 'change', drawList));
  $('rows').addEventListener('click', async e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    const a = state.articles.find(x => x.id === +b.dataset.del);
    if (!a || !await confirmDialog(`Burahin ang “${a.title}”? Hindi na ito maibabalik mula sa dashboard.`)) return;
    busy(b, true);
    try {
      await api(`/api/articles?id=${a.id}`, {method: 'DELETE'});
      state.articles = state.articles.filter(x => x.id !== a.id);
      drawList(); toast('Nabura ang artikulo.' + liveNote());
    } catch (err) { toast(err.message, true); busy(b, false); }
  });

  /* ---------- Editor ---------- */
  $('e-cat').innerHTML = CATS.map(c => `<option value="${c}">${esc(t(c))}</option>`).join('');
  let pendingImage = null;
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  function setPreview(url) { $('img-preview').innerHTML = url ? `<img src="${esc(url)}" alt="Preview ng pubmat">` : '<span class="muted small">Walang larawan</span>'; }
  function fillEditor(a) {
    $('editor').reset(); pendingImage = null;
    $('editor').querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
    $('e-id').value = a?.id || '';
    $('e-title').value = a?.title || '';
    $('e-body').value = (a?.body || []).join('\n\n');
    $('e-credits').value = (a?.credits || []).join('\n');
    $('e-status').value = a?.status || 'draft';
    $('e-feat').checked = !!a?.featured;
    $('e-cat').value = a?.category || 'News';
    $('e-author').value = a?.author || '';
    $('e-date').value = a?.date || today();
    $('e-kick').value = a?.kicker || '';
    $('e-event').value = a?.event || '';
    $('e-cap').value = a?.caption || '';
    setPreview(a ? src(a.thumb || a.image) : '');
    updateSaveLabel();
  }
  function updateSaveLabel() {
    const pub = $('e-status').value === 'published', editing = !!$('e-id').value;
    $('save-btn').querySelector('span').textContent = pub ? (editing ? 'I-save at ilathala' : 'Ilathala') : 'I-save bilang draft';
    $('publish-note').textContent = pub ? 'Makikita ito ng publiko kapag na-save.' : 'Ang draft ay hindi isinasama sa pampublikong website.';
  }
  $('e-status').addEventListener('change', updateSaveLabel);

  /* Resize in the browser so uploads stay small: full width 1600px max, thumbnail 640px, both JPEG. */
  async function toJpeg(file, maxW, quality) {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxW / bmp.width);
    const c = Object.assign(document.createElement('canvas'), {width: Math.round(bmp.width * scale), height: Math.round(bmp.height * scale)});
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    return c.toDataURL('image/jpeg', quality);
  }
  const kb = dataUrl => Math.round(dataUrl.length * 0.75 / 1024);
  $('e-img').addEventListener('change', async e => {
    const f = e.target.files[0]; pendingImage = null;
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('JPG, PNG o WebP lamang ang tinatanggap.', true); e.target.value = ''; return; }
    if (f.size > 15 * 1024 * 1024) { toast('Masyadong malaki ang file (hanggang 15 MB).', true); e.target.value = ''; return; }
    try {
      let full = await toJpeg(f, 1600, 0.86);
      if (kb(full) > 2500) full = await toJpeg(f, 1280, 0.78);
      const thumb = await toJpeg(f, 640, 0.8);
      pendingImage = {full, thumb};
      setPreview(thumb);
    } catch { toast('Hindi mabasa ang larawan. Subukan ang ibang file.', true); e.target.value = ''; }
  });

  function collect() {
    const fields = {title: 'e-title', body: 'e-body', author: 'e-author', date: 'e-date', category: 'e-cat'};
    let firstBad = null;
    for (const id of Object.values(fields)) {
      const el = $(id), bad = !el.value.trim();
      if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      if (bad && !firstBad) firstBad = el;
    }
    if (firstBad) { firstBad.focus(); throw new Error('Punan ang mga kinakailangang field (may *).'); }
    return {
      id: $('e-id').value ? +$('e-id').value : null,
      title: $('e-title').value, body: $('e-body').value, credits: $('e-credits').value,
      status: $('e-status').value, featured: $('e-feat').checked, category: $('e-cat').value,
      author: $('e-author').value, date: $('e-date').value, kicker: $('e-kick').value,
      event: $('e-event').value, caption: $('e-cap').value,
      ...(pendingImage ? {newImage: pendingImage} : {})
    };
  }
  const liveNote = () => state.storage === 'github' ? ' Lalabas ang pagbabago sa website sa loob ng 1–2 minuto.' : '';
  $('editor').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = $('save-btn');
    let body;
    try { body = collect(); } catch (err) { return toast(err.message, true); }
    busy(btn, true);
    try {
      const {article} = await api('/api/articles', {method: 'POST', body});
      const i = state.articles.findIndex(a => a.id === article.id);
      if (article.featured) state.articles.forEach(a => { a.featured = false; });
      if (i >= 0) state.articles[i] = article; else state.articles.push(article);
      toast((article.status === 'published' ? 'Nailathala ang artikulo.' : 'Na-save ang draft.') + (article.status === 'published' ? liveNote() : ''));
      location.hash = '#articles';
    } catch (err) {
      toast(err.message, true);
    } finally { busy(btn, false); }
  });

  /* ---------- Start ---------- */
  (async () => {
    try {
      const s = await api('/api/session');
      if (s.authenticated && s.configured) await showApp();
      else showLogin(s);
    } catch (err) {
      showLogin(); $('config-msg').hidden = false;
      $('config-msg').textContent = 'Hindi maabot ang admin API (/api/session). Tiyaking naka-deploy ito sa Vercel o patakbuhin ang scripts/dev-server.js.';
    } finally { loading(false); }
  })();
})();
