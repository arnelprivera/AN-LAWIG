'use strict';
/* Loading screen (once per session), header shadow, reading progress, image lightbox */
(function () {
  const ld = document.getElementById('loader');
  if (ld) {
    const seen = (() => { try { return sessionStorage.getItem('al_seen'); } catch { return 1; } })();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hide = () => { ld.classList.add('done'); setTimeout(() => ld.remove(), 600); };
    if (seen || calm) ld.remove();
    else {
      try { sessionStorage.setItem('al_seen', 1); } catch {}
      const start = Date.now(), go = () => setTimeout(hide, Math.max(0, 1500 - (Date.now() - start)));
      document.readyState === 'complete' ? go() : addEventListener('load', go);
      setTimeout(hide, 4000);
    }
  }
  const header = document.getElementById('site-header');
  const bar = document.body.dataset.page === 'article' ? Object.assign(document.createElement('div'), {className: 'progress'}) : null;
  if (bar) { bar.setAttribute('aria-hidden', 'true'); document.body.prepend(bar); }
  addEventListener('scroll', () => {
    header?.classList.toggle('shrink', scrollY > 40);
    if (bar) bar.style.transform = `scaleX(${Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
  }, {passive: true});

  /* Lightbox for [data-zoom] buttons (Pamatnugutan photos) */
  const lb = document.getElementById('lb');
  if (lb) {
    const im = lb.querySelector('img');
    document.addEventListener('click', e => {
      const z = e.target.closest('[data-zoom]');
      if (z) { im.src = z.dataset.zoom; im.alt = z.dataset.alt || ''; lb.showModal(); }
      else if (e.target === lb || e.target.closest('dialog button')) lb.close();
    });
  }
})();
