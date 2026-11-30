'use strict';
/* Page rendering: home, lists, category pages, article reader */
const $ = id => document.getElementById(id);
const href = a => `${ROOT}article-details.html?id=${a.id}`;
const thumb = a => src(a.thumb || a.image) || ph(a.id);
/* Previews show the pubmat and the headline only: no byline, date, label or summary. */
const card = (a, i = 0) => `<article class="card" style="--i:${i}"><a class="shot" href="${href(a)}" tabindex="-1" aria-hidden="true"><img src="${thumb(a)}" alt="" loading="lazy" width="640" height="360"></a><div class="txt"><h3><a href="${href(a)}">${esc(a.title)}</a></h3></div></article>`;
/* Byline icons: pen for the reporter, calendar for the date (decorative, hidden from screen readers) */
const ICON_PEN = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const ICON_DATE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4.5" width="18" height="16" rx="2"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/></svg>';
/* The default "Pubmat ng AN LAWIG" credit is not shown as a caption; real captions still are. */
const caption = a => a.caption && !/^pubmat ng an lawig\b/i.test(a.caption.trim()) ? `<figcaption>${esc(a.caption)}</figcaption>` : '';

function listResults(items, emptyMsg) {
  $('count').textContent = items.length ? `${items.length} artikulo` : '';
  $('results').innerHTML = items.length ? items.map(card).join('')
    : `<p class="empty">${emptyMsg || 'Walang nahanap na artikulo. Subukan ang ibang salita o pumili ng ibang kategorya.'}</p>`;
}
const pages = {
  home() {
    const all = published(), events = ['Lahat', ...new Set(all.map(a => a.event).filter(Boolean))];
    /* "Lahat" highlight: the 3 newest Balita and the 3 newest Pampalakasan, mixed in one grid (Balita first). */
    const news = all.filter(a => a.category !== 'Sports').slice(0, 3), sports = all.filter(a => a.category === 'Sports').slice(0, 3);
    const highlight = [0, 1, 2].flatMap(i => [news[i], sports[i]]).filter(Boolean);
    $('chips').innerHTML = events.map((c, i) => `<button type="button" class="chip${i ? '' : ' on'}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    const draw = c => {
      const list = c === 'Lahat' ? highlight : all.filter(a => a.event === c).slice(0, 6);
      $('top-grid').innerHTML = list.map((a, i) =>
        `<article class="story${i ? '' : ' big'}" style="--i:${i}"><a class="shot" href="${href(a)}" tabindex="-1" aria-hidden="true"><img src="${i ? thumb(a) : src(a.image) || thumb(a)}" alt="" ${i ? 'loading="lazy"' : ''}></a><div class="txt"><h3><a href="${href(a)}">${esc(a.title)}</a></h3></div></article>`).join('')
        || '<p class="empty">Wala pang artikulo sa pangkat na ito.</p>';
    };
    $('chips').addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      document.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
      draw(b.dataset.c);
    });
    draw('Lahat');
  },
  articles() {
    const q = $('q'), cat = $('cat'), p = new URLSearchParams(location.search);
    cat.innerHTML += CATS.map(c => `<option value="${c}">${t(c)}</option>`).join('');
    q.value = p.get('q') || ''; cat.value = p.get('cat') || '';
    const run = () => listResults(published().filter(a => matches(a, q.value, cat.value)));
    q.addEventListener('input', run); cat.addEventListener('change', run);
    $('filter-form').addEventListener('submit', e => { e.preventDefault(); run(); });
    run();
  },
  category() {
    const c = document.body.dataset.cat; $('cat-title').textContent = t(c); document.title = `${t(c)} | AN LAWIG`;
    listResults(published().filter(a => a.category === c), `Wala pang nailalathalang artikulo sa ${esc(t(c))}. <a href="${ROOT}articles.html">Tingnan ang lahat ng artikulo</a>.`);
  },
  article() {
    const all = published(), id = +new URLSearchParams(location.search).get('id');
    const i = all.findIndex(a => a.id === id), a = all[i];
    if (!a) { $('article').innerHTML = '<h1>Hindi makita ang artikulo</h1><p>Maaaring hindi pa ito nailalathala. <a href="articles.html">Tingnan ang lahat ng artikulo</a>.</p>'; $('related-wrap').hidden = true; return; }
    document.title = `${a.title} | AN LAWIG`;
    document.querySelector('meta[name=description]')?.setAttribute('content', a.summary);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', `${a.title} | AN LAWIG`);
    const url = encodeURIComponent(location.href), ttl = encodeURIComponent(a.title);
    const credits = (a.credits || []).map(c => `<p>${esc(c)}</p>`).join('');
    $('article').innerHTML = `<h1>${esc(a.title)}</h1>
      <div class="by"><span>${ICON_PEN}<span>Ulat ni <span class="author">${esc(a.author)}</span></span></span><span>${ICON_DATE}<time datetime="${esc(a.date)}">${fmt(a.date)}</time></span></div>
      <figure><img src="${src(a.image) || ph(a.id)}" alt="Pubmat ng balita: ${esc(a.title)}" width="1280" height="720">${caption(a)}</figure>
      <div class="body">${a.body.map(p => `<p>${esc(p)}</p>`).join('')}</div>
      ${credits ? `<div class="credits">${credits}</div>` : ''}
      <div class="share"><span>Ibahagi:</span><a href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener">Facebook</a><a href="mailto:?subject=${ttl}&body=${url}">Email</a><button type="button" id="copy">Kopyahin ang link</button></div>
      <nav class="pn" aria-label="Iba pang artikulo"><div>${all[i + 1] ? `<a href="${href(all[i + 1])}"><small>Nakaraan</small>${esc(all[i + 1].title)}</a>` : ''}</div><div>${all[i - 1] ? `<a href="${href(all[i - 1])}"><small>Susunod</small>${esc(all[i - 1].title)}</a>` : ''}</div></nav>`;
    $('copy').addEventListener('click', e => { navigator.clipboard?.writeText(location.href); e.target.textContent = 'Nakopya na'; });
    const rel = all.filter(x => x.id !== a.id && x.category === a.category && x.event === a.event).slice(0, 3);
    $('related').innerHTML = rel.map(card).join('') || '<p class="muted">Wala pang kaugnay na artikulo.</p>';
  }
};
pages[document.body.dataset.page]?.();
