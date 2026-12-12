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

  // the hometowns of the queens in view: [{ qid, name, lat, lon, country, queens: Map(id -> name) }]
  const places = (scope) => {
    const d = dash.data('hometowns'); const c = dash.data('careers');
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

  dash.draw('hometown-region', (el) => {
    const key = dash.params().region || 'world';
    const seg = make('div', 'dr-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Zoom to');
    REGIONS.forEach(([k, label]) => {
      const b = make('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(k === key));
      b.onclick = () => dash.setParams({ region: k === 'world' ? null : k }); seg.append(b);
    });
    el.replaceChildren(seg);
  });

  dash.draw('hometown-map', (el) => {
    el.querySelectorAll('svg, .dr-map-msg').forEach((n) => n.remove());
    const ps = places(el.dataset.scope);
    drMessage(el, drReady('hometowns', 'careers'), 'The hometowns');
    if (!ps) return;
    if (!world) { loadWorld(); return; }
    const W = el.clientWidth; if (!W) return;
    const key = dash.params().region || 'world';
    const box = (REGIONS.find((r) => r[0] === key) || REGIONS[0])[2];
    const shown = box ? ps.filter((p) => p.lon >= box[0] && p.lon <= box[2] && p.lat >= box[1] && p.lat <= box[3]) : ps;
    const H = Math.round(Math.min(560, Math.max(260, W * (box ? 0.62 : 0.52))));
    const proj = d3.geoNaturalEarth1();
    // fit the world, or the hometowns shown in the region (with a margin)
    if (!box || !shown.length) proj.fitExtent([[4, 4], [W - 4, H - 4]], { type: 'Sphere' });
    else {
      const xs = shown.map((p) => p.lon), ys = shown.map((p) => p.lat), pad = 3;
      const bb = { type: 'MultiPoint', coordinates: [[Math.min(...xs) - pad, Math.min(...ys) - pad], [Math.max(...xs) + pad, Math.max(...ys) + pad]] };
      proj.fitExtent([[16, 16], [W - 16, H - 16]], bb);
    }
    const path = d3.geoPath(proj);
    const n = d3.sum(ps, (p) => p.queens.size);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H).attr('class', 'dr-map')
      .attr('role', 'img').attr('aria-label', `Map: the queens' hometowns, ${ps.length} places; the largest dots are ${ps.slice(0, 3).map((p) => `${short(p.name)} (${p.queens.size})`).join(', ')}. The same places are listed below the map.`);
    svg.append('path').attr('class', 'dr-map-sphere').attr('d', path({ type: 'Sphere' }));
    svg.append('g').selectAll('path').data(world.features).join('path').attr('class', 'dr-map-land').attr('d', path);
    const max = d3.max(ps, (p) => p.queens.size) || 1;
    const r = d3.scaleSqrt().domain([1, max]).range([W < 560 ? 2.5 : 3.5, W < 560 ? 14 : 22]);
    const tip = drTip(el);
    svg.append('g').selectAll('circle').data(shown.slice().sort((a, b) => b.queens.size - a.queens.size)).join('circle')
      .attr('class', 'dr-map-dot').attr('cx', (p) => proj([p.lon, p.lat])[0]).attr('cy', (p) => proj([p.lon, p.lat])[1]).attr('r', (p) => r(p.queens.size))
      .attr('tabindex', 0).attr('role', 'button').attr('aria-label', (p) => `${p.name}: ${p.queens.size} queen${p.queens.size === 1 ? '' : 's'}`)
      .on('pointermove', (event, p) => {
        const qs = [...p.queens.values()].sort();
        tip.show(event, [`${p.name}${p.country && !p.name.includes(p.country) ? `, ${p.country}` : ''}`, `${p.queens.size} queen${p.queens.size === 1 ? '' : 's'}: ${qs.slice(0, 8).join(', ')}${qs.length > 8 ? ` and ${qs.length - 8} more` : ''}`], { action: 'list them' });
      })
      .on('pointerleave', () => tip.hide())
      .on('click', (event, p) => tip.go(event, () => dash.go({ tab: 'queens', find: `queens from ${short(p.name)}` })))
      .on('keydown', (event, p) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); dash.go({ tab: 'queens', find: `queens from ${short(p.name)}` }); } });
    if (world.failed) el.append(make('p', 'dr-muted dr-map-msg', 'The world outline could not be loaded; the dots are still in place.'));
    el.dataset.n = n;
  });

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
      col('The commonest hometowns', ps.slice(0, 10).map((p) => [p.name, p.queens.size, `queens from ${short(p.name)}`])),
      col('By country', countries.slice(0, 10).map(([c, k]) => [c, k, null])),
    );
  });
})();
