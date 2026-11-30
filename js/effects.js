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

  /* Pen-nib floating control: appears after scrolling and returns the reader to the top of the page */
  const NIB = '<svg viewBox="0 0 24 38" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M12 1c1.2 5.6 4.2 11.6 9 17.4-.6 3.6-2.6 6.6-3.9 9.6H6.9C5.6 25 3.6 22 3 18.4 7.8 12.6 10.8 6.6 12 1Zm-.45 3.2v13.1a2.3 2.3 0 1 0 .9 0V4.2h-.9Z"/><rect x="6.2" y="29.3" width="11.6" height="2.2" rx="1.1"/><rect x="6.2" y="32.6" width="11.6" height="3.2" rx="1.6"/></svg>';
  const pen = Object.assign(document.createElement('button'), {type: 'button', className: 'pen-top', innerHTML: NIB});
  pen.setAttribute('aria-label', 'Bumalik sa itaas ng pahina'); pen.title = 'Bumalik sa itaas';
  pen.addEventListener('click', event => {
    scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    // Keyboard users (Enter/Space give e.detail 0) continue from the logo; mouse/touch users just scroll up.
    // Never focus the hidden "Lumaktaw sa nilalaman" skip link, which would make it appear.
    if (event.detail === 0) document.querySelector('.site-header .brand')?.focus({preventScroll: true});
    else pen.blur();
  });
  if (document.body.dataset.page !== 'admin') document.body.append(pen);
  const showPen = () => pen.classList.toggle('show', scrollY > 480);
  addEventListener('scroll', showPen, {passive: true}); showPen();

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
