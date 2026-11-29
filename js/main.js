'use strict';
/* Shared data, helpers and footer for AN LAWIG. Articles come from js/data.js; dashboard edits persist in localStorage (prototype only). */
const ROOT = document.body.dataset.root || '';
const CATS = ['News','Editorial','Opinion','Features','Literary','Sports','Science and Technology','Photojournalism'];
const LABEL = {'News':'Balita','Editorial':'Editoryal','Opinion':'Opinyon','Features':'Lathalain','Literary':'Panitikan','Sports':'Isports','Science and Technology':'Agham at Teknolohiya','Photojournalism':'Potograpiya'};
const t = c => LABEL[c] || c;
const slug = c => c.toLowerCase().replace(' and ', '-').replace(/\s+/g, '-');
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const fmt = d => new Date(d + 'T00:00').toLocaleDateString('fil-PH', {year:'numeric', month:'long', day:'numeric'});
const EMAIL = 'anglawigpublication@gmail.com';
const GMAIL = `https://mail.google.com/mail/?view=cm&fs=1&to=${EMAIL}`;
const FB = 'https://www.facebook.com/share/1MbHeDwXS5/?mibextid=wwXIfr';
const IG = 'https://www.instagram.com/anlawig?psln=MWZweDF4MncxM2s1ZA==';
const src = p => !p ? '' : /^(data:|https?:)/.test(p) ? p : ROOT + p;

/* Generated placeholder image (only used when an article has no photo) */
const ph = n => {
  const h = 215 + (n * 17) % 25;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><rect width="800" height="450" fill="hsl(${h},70%,22%)"/><circle cx="400" cy="225" r="90" fill="#F2A71B" fill-opacity=".18"/></svg>`);
};

const store = {
  get(k, seed) { try { return JSON.parse(localStorage.getItem(k)) || seed; } catch { return seed; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { alert('Hindi na-save. Puno na ang storage ng browser; gumamit ng mas maliit na larawan.'); return false; } }
};
const KEY = 'al_articles_v3';
const getArticles = () => store.get(KEY, AL_ARTICLES);
const published = () => getArticles().filter(a => a.status === 'published')
  .sort((a, b) => b.date.localeCompare(a.date) || (b.order || 0) - (a.order || 0));

/* Footer (shared on every page) */
function renderFooter() {
  const el = document.getElementById('site-footer'); if (!el) return;
  el.innerHTML = `<div class="foot">
    <div><a class="brand" href="${ROOT}index.html"><img src="${ROOT}assets/logos/lawig-pfp.png" alt="">AN LAWIG</a>
      <p><em>Panulat ang Sagwan, Katotohanan ang Tangan.</em></p>
      <p>Ang Opisyal na Publikasyon ng mga Mag-aaral sa Fil. 110: Introduksyon sa Pamamahayag</p></div>
    <div><h4>Mabilisang link</h4><ul><li><a href="${ROOT}index.html">Pambungad</a></li><li><a href="${ROOT}editorial-board.html">Pamatnugutan</a></li><li><a href="${ROOT}articles.html">Lahat ng artikulo</a></li><li><a href="${ROOT}admin.html">Dashboard</a></li></ul></div>
    <div><h4>Mga Kategorya</h4><ul>${CATS.map(c => `<li><a href="${ROOT}categories/${slug(c)}.html">${t(c)}</a></li>`).join('')}</ul></div>
    <div><h4>Makipag-ugnayan</h4><p><a href="${GMAIL}" target="_blank" rel="noopener">${EMAIL}</a></p>
      <p><a href="${FB}" target="_blank" rel="noopener">Facebook</a> &nbsp;|&nbsp; <a href="${IG}" target="_blank" rel="noopener">Instagram</a></p></div>
  </div><div class="copy">© ${new Date().getFullYear()} AN LAWIG. Nakalaan ang lahat ng karapatan.</div>`;
}
renderFooter();
