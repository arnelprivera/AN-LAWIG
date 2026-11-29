'use strict';
/* Search and filtering (articles.html and category pages) */
const matches = (a, q, cat) => {
  const hay = [a.title, a.kicker, a.event, a.summary, a.author, ...(a.body || []), t(a.category)].join(' ').toLowerCase();
  return (!cat || a.category === cat) && q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
};
