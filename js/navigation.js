'use strict';
/* Sticky header: brand, nav links, Mga Babasahin dropdown, hamburger, search */
(function () {
  const el = document.getElementById('site-header'); if (!el) return;
  const file = location.pathname.split('/').pop() || 'index.html';
  const inCat = location.pathname.includes('/categories/');
  const cls = on => on ? ' class="active" aria-current="page"' : '';
  /* Balita view (News category page and News articles): logo only, without the AN LAWIG wordmark */
  const page = document.body.dataset.page, artId = +new URLSearchParams(location.search).get('id');
  const isBalita = (page === 'category' && document.body.dataset.cat === 'News')
    || (page === 'article' && getArticles().some(a => a.id === artId && a.category === 'News'));
  document.body.classList.toggle('is-balita', isBalita);
  el.innerHTML = `<nav class="nav" aria-label="Pangunahing nabigasyon">
    <a class="brand" href="${ROOT}index.html" aria-label="AN LAWIG – Pambungad"><img src="${ROOT}assets/logos/lawig-pfp.png" alt=""><span>AN LAWIG</span></a>
    <button class="burger" aria-label="Buksan o isara ang menu" aria-expanded="false" aria-controls="menu"><span></span><span></span><span></span></button>
    <ul class="menu" id="menu">
      <li><a href="${ROOT}index.html"${cls(file === 'index.html' && !inCat)}>Pambungad</a></li>
      <li><a href="${ROOT}editorial-board.html"${cls(file === 'editorial-board.html')}>Pamatnugutan</a></li>
      <li><button type="button" id="browse-btn" aria-expanded="false" aria-haspopup="true"${cls(inCat || file === 'articles.html')}>Mga Babasahin ▾</button>
        <ul class="dropdown" id="browse-menu"><li><a href="${ROOT}articles.html">Lahat ng artikulo</a></li>${CATS.map(c => `<li><a href="${ROOT}categories/${slug(c)}.html">${t(c)}</a></li>`).join('')}</ul></li>
    </ul>
    <form class="search" action="${ROOT}articles.html" role="search">
      <label class="sr" for="nav-q">Maghanap</label><input id="nav-q" name="q" type="search" placeholder="Maghanap">
      <button type="submit" aria-label="Maghanap"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></button>
    </form></nav>`;
  const nav = el.querySelector('.nav'), burger = el.querySelector('.burger');
  const btn = el.querySelector('#browse-btn'), dd = el.querySelector('#browse-menu');
  burger.addEventListener('click', () => { const o = nav.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
  const toggle = open => { dd.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
  btn.addEventListener('click', e => { e.stopPropagation(); toggle(!dd.classList.contains('open')); });
  document.addEventListener('click', e => { if (!dd.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
})();
