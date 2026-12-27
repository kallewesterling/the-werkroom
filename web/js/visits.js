// Visit counts (GoatCounter: no cookies, nothing about the reader kept). Only on the published
// site, so local previews and the smoke test count nothing and load nothing.
// The site is one page whose views live in the query string, so each view is counted by its
// ids (tab, queen, season…), never by what a reader typed into the search.
(() => {
  if (location.hostname !== 'westerling.nu') return;
  // GoatCounter's script, our own copy (web/vendor/goatcounter/), found from this file's address:
  // the share pages load this file from two folders down
  const here = document.currentScript && document.currentScript.src;
  if (!here) return;
  const KEEP = ['tab', 'franchise', 'season', 'episode', 'queen', 'song', 'artist', 'story'];
  const path = () => {
    const p = new URLSearchParams(location.search), q = new URLSearchParams();
    KEEP.forEach((k) => { if (p.has(k)) q.set(k, p.get(k)); });
    if (p.has('find')) q.set('find', '…');   // a question was asked; which one stays private
    return location.pathname + (q.toString() ? `?${q}` : '');
  };
  let last = null;
  const count = () => {
    const p = path();
    if (p === last || !window.goatcounter || !window.goatcounter.count) return;
    last = p;
    window.goatcounter.count({ path: p, title: document.title });
  };
  window.goatcounter = { no_onload: true };
  const s = document.createElement('script');
  s.async = true; s.src = new URL('../vendor/goatcounter/count.js', here).href;
  s.dataset.goatcounter = 'https://the-werkroom.goatcounter.com/count';
  s.onload = () => setTimeout(count, 1500);   // after the first draw has set the title
  document.head.appendChild(s);
  // a new view: links inside the site push a new address; Back and Forward pop one
  const push = history.pushState;
  history.pushState = function (...a) { const r = push.apply(this, a); setTimeout(count, 1500); return r; };
  window.addEventListener('popstate', () => setTimeout(count, 1500));
})();
