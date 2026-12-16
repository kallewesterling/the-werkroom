// Where the queens come from: each hometown a dot on a world map, sized by its queens.
// One draw for the Overview (every queen) and the Franchises tab (data-scope="franchise").
// Hometowns are placed from Wikidata (data/hometowns.json); the world outline is Natural
// Earth's, loaded only when the map is first drawn.

(function () {
  let world = null; let asked = false;
  const loadWorld = () => {
    if (asked) return; asked = true;
    fetch('vendor/world-atlas/countries-110m.geojson').then((r) => r.json())
      .then((g) => { world = g; dash.setParams({}); })
      .catch(() => { world = { type: 'FeatureCollection', features: [], failed: true }; dash.setParams({}); });
  };
  // the regions to zoom to: [key, label, [west, south, east, north]]
  const REGIONS = [
    ['world', 'World', null],
    ['americas', 'Americas', [-170, -56, -30, 72]],
    ['europe', 'Europe', [-25, 34, 45, 71]],
    ['asia', 'Asia and Oceania', [60, -48, 180, 50]],
  ];
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // hometowns (where she was based when she competed) or, on the Places page only (no data-scope),
  // birthplaces (?where=born, from Wikidata): the same shape, so the map draws either
  const born = (scope) => !scope && dash.params().where === 'born';
  const DS = (scope) => (born(scope) ? 'birthplaces' : 'hometowns');
  // the places of the queens in view: [{ qid, name, lat, lon, country, queens: Map(id -> name) }]
  const places = (scope) => {
    const d = dash.data(DS(scope)); const c = dash.data('careers');
    if (d.status !== 'ok' || c.status !== 'ok') return null;
    let rows = d.data;
    if (scope === 'franchise') {
      const f = drFranchise(); const S = drBy('seasons', 'season_id');
      rows = rows.filter((r) => (S.get(r.season_id) || {}).franchise_id === f);
    }
    const names = drBy('careers', 'queen_id');
    const by = new Map();
    for (const r of rows) {
      const p = by.get(r.place_qid) || by.set(r.place_qid, { qid: r.place_qid, name: r.place, lat: +r.lat, lon: +r.lon, country: r.country, queens: new Map() }).get(r.place_qid);
      p.queens.set(r.queen_id, (names.get(r.queen_id) || {}).name || r.queen_id);
    }
    return [...by.values()].sort((a, b) => b.queens.size - a.queens.size || a.name.localeCompare(b.name));
  };
  const short = (name) => String(name).split(',')[0].trim();

  // the switch between the two (Places page), with what each means
  dash.draw('hometown-where', (el) => {
    const b = born();
    const seg = make('div', 'dr-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Show');
    [['home', 'Where they were based'], ['born', 'Where they were born']].forEach(([k, label]) => {
      const x = make('button', null, label); x.type = 'button'; x.setAttribute('aria-pressed', String((k === 'born') === b));
      x.onclick = () => dash.setParams({ where: k === 'born' ? 'born' : null }); seg.append(x);
    });
    const note = make('p', 'dr-muted');
    if (b) {
      const a = document.createElement('a'); a.href = 'https://github.com/svmiller/dragracer'; a.textContent = 'dragracer';
      const d = dash.data('birthplaces'), c = dash.data('careers');
      const n = d.status === 'ok' ? new Set(d.data.map((r) => r.queen_id)).size : null;
      note.append(`Where each queen was born, from her Wikidata item${n != null && c.status === 'ok' ? ` (${drFmt(n)} of ${drFmt(c.data.length)} queens; the rest aren't on the map)` : ''}. Often not the town she was billed from: Bianca Del Rio, billed from New York City, was born in New Orleans. Thanks to Steve Miller's `, a, ' R package, whose US data first set the two apart. The story: ', drLink('Moving to the big city', { tab: 'stories', story: 'big-city', where: null, region: null }), '.');
    } else note.append('Each queen\u2019s hometown as billed on her season: usually where she was based when she competed.');
    el.replaceChildren(seg, note);
  });

  dash.draw('hometown-region', (el) => {
    const key = dash.params().region || 'world';
    const seg = make('div', 'dr-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Zoom to');
    REGIONS.forEach(([k, label]) => {
      const b = make('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(k === key));
      b.onclick = () => dash.setParams({ region: k === 'world' ? null : k }); seg.append(b);
    });
    el.replaceChildren(seg);
  });

  // ---------- the map: drawn once per size and data, then zoomed and stepped through time in place
  // (no redraw of the page), so a region change can animate and the slider can play smoothly
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const mIndex = (iso) => { const y = +iso.slice(0, 4), m = +iso.slice(5, 7); return y * 12 + m - 1; };
  const mSay = (i) => `${MONTHS[i % 12]} ${Math.floor(i / 12)}`;

  dash.draw('hometown-map', (el) => {
    const ps = places(el.dataset.scope);
    const ds = DS(el.dataset.scope); const what = ds === 'birthplaces' ? 'The birthplaces' : 'The hometowns';
    const st = drReady(ds, 'careers', 'seasons');
    if (st !== 'ok' || !ps) { el.querySelectorAll('.dr-map-box, .dr-map-time, .dr-map-msg').forEach((n) => n.remove()); el._map = null; drMessage(el, st, what); return; }
    drMessage(el, 'ok', what);
    if (!world) { loadWorld(); return; }
    const W = el.clientWidth; if (!W) return;
    const key = dash.params().region || 'world';
    const S = drBy('seasons', 'season_id');
    const dataKey = [W, ds, dash.data(ds).data, el.dataset.scope === 'franchise' ? drFranchise() : ''].join('|');
    let m = el._map;
    if (!m || m.dataKey !== dataKey) { if (m && m.stop) m.stop(); m = el._map = build(el, ps, W, S, dataKey, ds); }
    zoomTo(m, key, !m.region || reduced() ? 0 : 900);
  });

  function build(el, ps, W, S, dataKey, ds) {
    const isBorn = ds === 'birthplaces';
    const findFor = (name) => (isBorn ? `queens born in ${short(name)}` : `queens from ${short(name)}`);
    el.querySelectorAll('.dr-map-box, .dr-map-time, .dr-map-msg').forEach((n) => n.remove());
    const H = Math.round(Math.min(560, Math.max(260, W * 0.56)));
    const proj = d3.geoNaturalEarth1().fitExtent([[4, 4], [W - 4, H - 4]], { type: 'Sphere' });
    const path = d3.geoPath(proj);
    // each place: its queens with the month her first season there premiered
    const rows = d3.group(dash.data(ds).data.filter((r) => S.has(r.season_id)), (r) => r.place_qid);
    const pts = ps.map((p) => {
      const first = new Map();
      for (const r of rows.get(p.qid) || []) {
        if (!p.queens.has(r.queen_id)) continue;
        const d = (S.get(r.season_id) || {}).premiere_date; if (!d) continue;
        const i = mIndex(d); if (!first.has(r.queen_id) || i < first.get(r.queen_id)) first.set(r.queen_id, i);
      }
      const xy = proj([p.lon, p.lat]);
      return { ...p, x: xy[0], y: xy[1], when: [...first.values()].sort((a, b) => a - b) };
    }).filter((p) => p.when.length);
    const t0 = d3.min(pts, (p) => p.when[0]), t1 = Math.max(d3.max(pts, (p) => p.when[p.when.length - 1]), t0);
    // the franchises by the month they began, for the caption
    const fr = d3.rollups([...S.values()].filter((s) => s.premiere_date), (v) => d3.min(v, (s) => mIndex(s.premiere_date)), (s) => s.franchise)
      .sort((a, b) => a[1] - b[1]);

    const box = make('div', 'dr-map-box');
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('class', 'dr-map').attr('role', 'img');
    const g = svg.append('g');
    g.append('path').attr('class', 'dr-map-sphere').attr('d', path({ type: 'Sphere' }));
    g.append('g').selectAll('path').data(world.features).join('path').attr('class', 'dr-map-land').attr('d', path);
    const max = d3.max(pts, (p) => p.when.length) || 1;
    const r = d3.scaleSqrt().domain([1, max]).range([W < 560 ? 2.5 : 3.5, W < 560 ? 14 : 22]);
    const tip = drTip(el);
    const dots = g.append('g').selectAll('circle').data(pts.slice().sort((a, b) => b.when.length - a.when.length)).join('circle')
      .attr('class', 'dr-map-dot').attr('cx', (p) => p.x).attr('cy', (p) => p.y)
      .on('pointermove', (event, p) => {
        const n = p.when.filter((w) => w <= m.t).length;
        const qs = [...p.queens.values()].sort();
        tip.show(event, [`${p.name}${p.country && !p.name.includes(p.country) ? `, ${p.country}` : ''}`, `${n} queen${n === 1 ? '' : 's'}${m.t < t1 ? ` by ${mSay(m.t)}` : ''}: ${qs.slice(0, 8).join(', ')}${qs.length > 8 ? ` and ${qs.length - 8} more` : ''}`], { action: 'list them' });
      })
      .on('pointerleave', () => tip.hide())
      // not focusable (hundreds of dots in the tab order): the lists below are the keyboard's way in
      .on('click', (event, p) => tip.go(event, () => dash.go({ tab: 'queens', find: findFor(p.name) })));

    // the time slider: the map as of a month, from the first season to now
    const time = make('div', 'dr-map-time');
    const play = make('button', 'dr-btn dr-map-play', '▶ Play'); play.type = 'button';
    const range = make('input'); range.type = 'range'; range.min = t0; range.max = t1; range.step = 1; range.value = t1;
    range.id = `dr-map-when-${el.dataset.scope || 'all'}`; range.setAttribute('aria-label', 'Show the map as of');
    const say = make('p', 'dr-map-when'); say.setAttribute('aria-live', 'polite');
    time.append(play, range);
    // zoom buttons, and a hint shown when someone scrolls over the map without Ctrl/⌘
    const zb = make('div', 'dr-map-zoom'); zb.setAttribute('role', 'group'); zb.setAttribute('aria-label', 'Zoom the map');
    const zbtn = (text, label) => { const b = make('button', 'dr-map-zbtn', text); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; zb.append(b); return b; };
    const zin = zbtn('+', 'Zoom in'), zout = zbtn('−', 'Zoom out'), zreset = zbtn('⟲', 'Reset the view');
    const hint = make('div', 'dr-map-hint', /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? 'Hold ⌘ and scroll to zoom' : 'Hold Ctrl and scroll to zoom');
    hint.setAttribute('aria-hidden', 'true');
    box.append(zb, hint);
    el.append(time, say, box);
    if (world.failed) el.append(make('p', 'dr-muted dr-map-msg', 'The world outline could not be loaded; the dots are still in place.'));

    const m = { dataKey, W, H, proj, g, dots, r, k: 1, x: 0, y: 0, region: null, t: t1, pts, svg };
    const count = (p) => p.when.filter((w) => w <= m.t).length;
    // dots keep their size on screen at any zoom
    m.sizeDots = () => dots.attr('r', (p) => { const c = count(p); return c ? r(c) / m.k : 0; });

    // zooming and panning: d3.zoom holds the one transform; region buttons animate it too (zoomTo)
    const KMAX = 24;
    const zoom = d3.zoom().scaleExtent([1, KMAX]).translateExtent([[0, 0], [W, H]]).extent([[0, 0], [W, H]])
      // a wheel notch (with Ctrl/⌘) zooms by about 1.3×; a trackpad pinch (small deltas) keeps d3's speed
      .wheelDelta((e) => -e.deltaY * (e.deltaMode === 1 ? 0.05 : e.deltaMode ? 1 : 0.002) * (Math.abs(e.deltaY) < 40 ? 10 : 2))
      .filter((e) => {
        if (e.type === 'wheel') {
          if (e.ctrlKey || e.metaKey) return true;
          hint.classList.add('dr-on'); clearTimeout(hint._t); hint._t = setTimeout(() => hint.classList.remove('dr-on'), 1400);
          return false;   // a plain scroll scrolls the page
        }
        // touch: two fingers pinch; one finger pans only once zoomed in, so the page still scrolls past the map
        if (e.type === 'touchstart') return e.touches.length > 1 || m.k > 1.01;
        return !e.button;
      })
      .on('zoom', (e) => {
        const t = e.transform; m.k = t.k; m.x = t.x; m.y = t.y;
        g.attr('transform', t.toString());
        m.sizeDots();
        svg.style('touch-action', m.k > 1.01 ? 'none' : 'pan-x pan-y');
        zout.disabled = m.k <= 1.001; zin.disabled = m.k >= KMAX - 0.01;
        box.classList.toggle('dr-map-zoomed', m.k > 1.01);
      });
    svg.call(zoom).style('touch-action', 'pan-x pan-y');
    m.zoom = zoom;
    const step = (f) => svg.transition().duration(reduced() ? 0 : 320).call(zoom.scaleBy, f);
    zin.addEventListener('click', () => step(2));
    zout.addEventListener('click', () => step(0.5));
    zreset.addEventListener('click', () => { const k = m.region; m.region = null; zoomTo(m, k, reduced() ? 0 : 700); });

    const setTime = (t, animate) => {
      m.t = t; range.value = t; range.setAttribute('aria-valuetext', mSay(t));
      const n = count;
      (animate ? dots.transition().duration(180) : dots).attr('r', (p) => (n(p) ? r(n(p)) / m.k : 0));
      dots.classed('dr-map-dot-off', (p) => !n(p));
      const queens = d3.sum(pts, n), placesN = pts.filter((p) => n(p)).length;
      const countries = new Set(pts.filter((p) => n(p)).map((p) => p.country)).size;
      const begun = fr.filter((f) => f[1] <= t);
      const newest = begun[begun.length - 1];
      say.textContent = t >= t1
        ? `Now: ${drFmt(queens)} queens ${isBorn ? 'born in' : 'from'} ${drFmt(placesN)} places in ${countries} countries.`
        : `${mSay(t)}: ${drFmt(queens)} queen${queens === 1 ? '' : 's'} ${isBorn ? 'born in' : 'from'} ${drFmt(placesN)} place${placesN === 1 ? '' : 's'} in ${countries} countr${countries === 1 ? 'y' : 'ies'}; ${begun.length} franchise${begun.length === 1 ? '' : 's'} so far${newest ? `, the newest ${newest[0]} (${mSay(newest[1])})` : ''}.`;
      svg.attr('aria-label', `Map: the queens' ${isBorn ? 'birthplaces' : 'hometowns'} ${t >= t1 ? 'now' : `as of ${mSay(t)}`}, ${placesN} places; the same places are listed below the map.`);
    };
    m.setTime = setTime;
    range.addEventListener('input', () => { stop(); setTime(+range.value, false); });
    let timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; play.textContent = '▶ Play'; } };
    play.addEventListener('click', () => {
      if (timer) { stop(); return; }
      let t = m.t >= t1 ? t0 : m.t;
      play.textContent = '❚❚ Pause';
      setTime(t, false);
      // about 12 seconds from the first season to now, whatever the span
      const step = Math.max(1, Math.round((t1 - t0) / 160));
      timer = setInterval(() => { t = Math.min(t1, t + step); setTime(t, !reduced()); if (t >= t1) stop(); }, 75);
    });
    m.stop = stop;
    setTime(t1, false);
    return m;
  }

  // zoom to a region: to the hometowns inside it (with a margin), moving the view in an arc
  // (out and back in, d3.interpolateZoom); dots and borders keep their size on screen
  function zoomTo(m, key, duration) {
    if (m.region === key) return;
    const reg = (REGIONS.find((r) => r[0] === key) || REGIONS[0])[2];
    let view = [m.W / 2, m.H / 2, m.W];
    if (reg) {
      const inside = m.pts.filter((p) => p.lon >= reg[0] && p.lon <= reg[2] && p.lat >= reg[1] && p.lat <= reg[3]);
      const corners = inside.length ? inside.map((p) => [p.x, p.y]) : [m.proj([reg[0], reg[1]]), m.proj([reg[2], reg[3]])];
      const xs = corners.map((c) => c[0]), ys = corners.map((c) => c[1]);
      const pad = 24;
      const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
      const w = Math.max(x1 - x0, (y1 - y0) * (m.W / m.H));   // the view keeps the box's shape
      view = [(x0 + x1) / 2, (y0 + y1) / 2, Math.min(m.W, w)];
    }
    const cur = [(m.W / 2 - m.x) / m.k, (m.H / 2 - m.y) / m.k, m.W / m.k];
    // the view [cx, cy, width] as the zoom's transform; d3.zoom moves there (by d3.interpolateZoom,
    // its default) and keeps it inside the map
    const k = m.W / view[2];
    const to = d3.zoomIdentity.translate(m.W / 2 - view[0] * k, m.H / 2 - view[1] * k).scale(k);
    m.region = key;
    m.svg.interrupt();
    if (!duration) { m.svg.call(m.zoom.transform, to); return; }
    const ms = Math.min(1400, Math.max(500, d3.interpolateZoom(cur, view).duration * 0.7));
    m.svg.transition().duration(ms).ease(d3.easeCubicInOut).call(m.zoom.transform, to);
  }

  // the same places in words: the commonest hometowns and countries
  dash.draw('hometown-list', (el) => {
    const ps = places(el.dataset.scope);
    if (!ps || !ps.length) { el.replaceChildren(); return; }
    const countries = d3.rollups(ps, (v) => new Set(v.flatMap((p) => [...p.queens.keys()])).size, (p) => p.country || 'Unknown').sort((a, b) => b[1] - a[1]);
    const col = (title, items) => {
      const d = make('div', 'dr-map-col'); d.append(make('h3', null, title));
      const ol = make('ol'); items.forEach(([label, count, find]) => {
        const li = make('li'); li.append(find ? drLink(label, { tab: 'queens', find }) : label, make('span', 'dr-muted', ` ${drFmt(count)}`)); ol.append(li);
      });
      d.append(ol); return d;
    };
    el.replaceChildren(
      born(el.dataset.scope)
        ? col('The commonest birthplaces', ps.slice(0, 10).map((p) => [p.name, p.queens.size, `queens born in ${short(p.name)}`]))
        : col('The commonest hometowns', ps.slice(0, 10).map((p) => [p.name, p.queens.size, `queens from ${short(p.name)}`])),
      col('By country', countries.slice(0, 10).map(([c, k]) => [c, k, null])),
    );
  });
})();
