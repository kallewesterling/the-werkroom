// Overview tab: the whole show. Headline numbers, seasons per year, the show over time,
// franchises compared, where returning queens come from, records, and songs.
// The records and songs draws are shared with the Franchises tab (scoped by data-scope).

(function () {
  const pct = drPct;
  const f1 = d3.format('.1f');
  const formats = [['main', 'Main seasons'], ['all_stars', 'All Stars'], ['versus', 'Versus (several franchises)']];
  const formatLabel = Object.fromEntries(formats);
  window.drFormats = formats;

  // ---------- headline numbers
  const one = (field) => (el) => {
    const d = dash.data('summary');
    el.classList.toggle('dash-skeleton', d.status === 'loading');
    if (d.status !== 'ok' || !d.data.length) { el.textContent = d.status === 'error' ? '—' : ''; return; }
    el.textContent = field.endsWith('year') ? String(d.data[0][field]) : drFmt(+d.data[0][field]);
  };
  [['n-seasons', 'seasons'], ['n-franchises', 'franchises'], ['first-year', 'first_year'], ['last-year', 'last_year'],
   ['n-queens', 'queens'], ['n-lipsyncs2', 'lipsyncs'], ['n-multi', 'multi_franchise_queens'],
   ['t-seasons', 'seasons'], ['t-franchises', 'franchises'], ['t-queens', 'queens'], ['t-episodes', 'episodes'],
   ['t-lipsyncs', 'lipsyncs']].forEach(([name, field]) => dash.draw(name, one(field)));

  // a line of context under each headline number
  const note = (fn) => (el) => {
    const d = dash.data('summary'), ss = dash.data('seasons');
    el.textContent = d.status === 'ok' && ss.status === 'ok' && d.data.length ? fn(d.data[0], ss.data) : '';
  };
  const perYear = (s) => d3.rollup(s, (v) => v.length, (r) => String(r.premiere_date).slice(0, 4));
  dash.draw('tn-seasons', note((x, s) => { const y = perYear(s); const [by, bn] = [...y].sort((a, b) => b[1] - a[1])[0]; return `${x.first_year}–${x.last_year}; the most in a year: ${bn}, in ${by}`; }));
  dash.draw('tn-franchises', note((x, s) => `in ${new Set(s.map((r) => r.country).filter(Boolean)).size} countries`));
  dash.draw('tn-queens', note((x) => { const c = dash.data('careers').data || []; return `${drFmt(c.filter((q) => q.n_seasons > 1).length)} came back for another season`; }));
  dash.draw('tn-episodes', note((x) => `about ${Math.round(x.episodes / x.seasons)} a season`));
  dash.draw('tn-lipsyncs', note((x, s) => { const t = d3.sum(s, (r) => r.n_ties); return `${drFmt(t)} ended in a tie (${drPct(t / x.lipsyncs)})`; }));

  const legend = (el) => el.replaceChildren(...formats.map(([, label], i) => {
    const s = document.createElement('span'); const sw = document.createElement('i');
    sw.className = 'dr-swatch'; sw.style.background = dash.colors[i];
    s.append(sw, document.createTextNode(label)); return s;
  }));
  dash.draw('growth-legend', legend);

  // ---------- seasons per year, by format
  dash.calc('seasons_by_year', {
    inputs: ['seasons'],
    fn: (seasons) => {
      const counts = d3.rollup(seasons, (v) => v.length, (r) => +r.year, (r) => r.format);
      const rows = [];
      for (const [year, byFormat] of counts) for (const [format] of formats) rows.push({ year, format, n: byFormat.get(format) || 0 });
      return rows.sort((a, b) => a.year - b.year);
    },
  });

  dash.draw('growth', (el) => {
    const d = dash.data('seasons_by_year');
    el.querySelectorAll('svg').forEach((n) => n.remove());
    drMessage(el, d.status, 'The seasons');
    if (d.status !== 'ok') return;
    const rows = d.data, years = [...new Set(rows.map((r) => r.year))];
    const keys = formats.map(([k]) => k);
    const wide = years.map((y) => Object.fromEntries([['year', y], ...keys.map((k) => [k, (rows.find((r) => r.year === y && r.format === k) || {}).n || 0])]));
    const stack = d3.stack().keys(keys)(wide);
    const W = el.clientWidth, H = 220, m = { t: 8, r: 8, b: 24, l: 28 };
    const x = d3.scaleBand().domain(years).range([m.l, W - m.r]).padding(0.25);
    const y = d3.scaleLinear().domain([0, d3.max(wide, (r) => keys.reduce((s, k) => s + r[k], 0))]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H)
      .attr('role', 'img').attr('aria-label', 'Stacked bars: number of seasons premiered each year, split into main, All Stars and versus seasons.');
    svg.append('g').attr('class', 'dr-grid').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
    const every = Math.ceil(years.length / Math.max(2, Math.floor((W - m.l) / 44)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues(years.filter((_, i) => i % every === 0)).tickFormat(d3.format('d')).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    const tip = drTip(el);
    stack.forEach((layer, i) => {
      svg.append('g').selectAll('rect').data(layer.filter((s) => s[1] > s[0])).join('rect')
        .attr('x', (s) => x(s.data.year)).attr('width', x.bandwidth())
        .attr('y', (s) => y(s[1]) + 1).attr('height', (s) => Math.max(0, y(s[0]) - y(s[1]) - 2))
        .attr('rx', 2).style('fill', dash.colors[i])
        .on('pointermove', (event, s) => tip.show(event, [String(s.data.year), ...formats.map(([k, label]) => `${label}: ${s.data[k]}`)]))
        .on('pointerleave', () => tip.hide());
    });
  });

  // ---------- per-season measures, used by the trend chart and the franchise tab
  dash.calc('season_stats', {
    inputs: ['seasons', 'season_records', 'winner_favourite_from'],
    fn: (seasons, records, fav) => {
      const bySeason = d3.group(records, (r) => r.season_id);
      const favBy = new Map(fav.map((r) => [r.season_id, r]));
      return seasons.map((s) => {
        const rs = bySeason.get(s.season_id) || [];
        const w = rs.find((r) => r.is_winner);
        const ages = rs.map((r) => r.age).filter((a) => a != null);
        const f = favBy.get(s.season_id);
        return {
          ...s,
          date: new Date(s.premiere_date),
          lipsyncs_per_episode: s.n_episodes ? s.n_lipsyncs / s.n_episodes : null,
          tie_share: s.n_lipsyncs ? s.n_ties / s.n_lipsyncs : null,
          winner_wins: w ? w.wins : null,
          winner_bottoms: w ? w.bottoms : null,
          winner_age: w ? w.age : null,
          mean_age: ages.length >= rs.length / 2 && ages.length ? d3.mean(ages) : null,
          favourite_from: f ? f.episode : undefined,
          favourite_share: f ? f.share_of_season : undefined,
        };
      });
    },
  });

  const METRICS = [
    ['n_queens', 'Queens in the cast', drFmt],
    ['n_episodes', 'Episodes', drFmt],
    ['lipsyncs_per_episode', 'Lip syncs per episode', f1],
    ['tie_share', 'Share of lip syncs ending in a tie', pct],
    ['winner_wins', "Winner's challenge wins", drFmt],
    ['winner_bottoms', 'Times the winner was in the bottom', drFmt],
    ['winner_age', "Winner's age", drFmt],
    ['mean_age', 'Average age of the cast', f1],
  ];
  const metric = () => METRICS.find(([k]) => k === dash.params().metric) || METRICS[0];

  dash.draw('trend-select', (sel) => {
    if (!sel.options.length) {
      METRICS.forEach(([k, label]) => sel.append(new Option(label, k)));
      sel.onchange = () => dash.setParams({ metric: sel.value });
    }
    sel.value = metric()[0];
  });

  // filters: formats shown (tf, default all), one franchise (tfr), lines (tl: trend, avg)
  const shownFormats = () => {
    const v = dash.params().tf;
    return v ? v.split(',').filter((k) => formatLabel[k]) : formats.map(([k]) => k);
  };
  const lines = () => (dash.params().tl ?? 'trend').split(',').filter(Boolean);
  const toggle = (list, k) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  const colorOf = (format) => dash.colors[Math.max(0, formats.findIndex(([k]) => k === format))];

  dash.draw('trend-franchise', (sel) => {
    const d = dash.data('season_stats');
    if (d.status !== 'ok') return;
    const fr = d3.groups(d.data, (r) => r.franchise_id).map(([id, ss]) => [id, ss[0].franchise, ss.length])
      .filter(([, , n]) => n >= 2).sort((x, y) => d3.ascending(x[1], y[1]));
    if (sel.options.length !== fr.length + 1) {
      sel.replaceChildren(new Option('All franchises', ''), ...fr.map(([id, name, n]) => new Option(`${name} (${n})`, id)));
      sel.onchange = () => dash.setParams({ tfr: sel.value || null });
    }
    sel.value = dash.params().tfr || '';
  });

  dash.draw('trend-filters', (el) => {
    const shown = shownFormats(), ls = lines();
    const fseg = document.createElement('span'); fseg.className = 'dr-seg dr-toggles'; fseg.setAttribute('role', 'group'); fseg.setAttribute('aria-label', 'Formats shown');
    const short = { main: 'Main', all_stars: 'All Stars', versus: 'Versus' };
    formats.forEach(([k, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', String(shown.includes(k)));
      const sw = document.createElement('i'); sw.className = 'dr-swatch'; sw.style.background = colorOf(k);
      b.append(sw, document.createTextNode(short[k])); b.title = label;
      b.onclick = () => {
        const next = toggle(shown, k);
        dash.setParams({ tf: next.length === formats.length ? null : (next.join(',') || 'none') });
      };
      fseg.append(b);
    });
    const lseg = document.createElement('span'); lseg.className = 'dr-seg'; lseg.setAttribute('role', 'group'); lseg.setAttribute('aria-label', 'Lines');
    [['trend', 'Trend lines'], ['avg', 'Yearly average']].forEach(([k, label]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.setAttribute('aria-pressed', String(ls.includes(k)));
      b.onclick = () => { const next = toggle(ls, k).join(','); dash.setParams({ tl: next === 'trend' ? null : next }); };
      lseg.append(b);
    });
    const l1 = document.createElement('span'); l1.className = 'dr-muted'; l1.textContent = 'Show';
    const l2 = document.createElement('span'); l2.className = 'dr-muted'; l2.textContent = 'Lines';
    el.replaceChildren(l1, fseg, l2, lseg);
  });

  // straight-line fit of y on time (in years), with the 95% band of the fitted line
  const fitLine = (pts) => {
    const n = pts.length;
    if (n < 4) return null;
    const mx = d3.mean(pts, (p) => p.t), my = d3.mean(pts, (p) => p.y);
    const sxx = d3.sum(pts, (p) => (p.t - mx) ** 2);
    if (sxx < 4) return null;   // under ~2 years of spread: no meaningful trend
    const b = d3.sum(pts, (p) => (p.t - mx) * (p.y - my)) / sxx, a = my - b * mx;
    const s2 = d3.sum(pts, (p) => (p.y - a - b * p.t) ** 2) / (n - 2);
    const tq = n - 2 >= 30 ? 1.96 : [12.71, 4.30, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.20, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.10, 2.09, 2.09, 2.08, 2.07, 2.07, 2.06, 2.06, 2.06, 2.05, 2.05, 2.05][n - 3];
    const t0 = d3.min(pts, (p) => p.t), t1 = d3.max(pts, (p) => p.t);
    const grid = d3.range(0, 41).map((i) => t0 + ((t1 - t0) * i) / 40);
    const band = grid.map((t) => {
      const se = Math.sqrt(s2 * (1 / n + (t - mx) ** 2 / sxx)); const v = a + b * t;
      return { t, v, lo: v - tq * se, hi: v + tq * se };
    });
    const seB = Math.sqrt(s2 / sxx);
    return { a, b, band, n, t0, t1, sure: Math.abs(b) > tq * seB };
  };
  const yearOf = (date) => date.getFullYear() + (date - new Date(date.getFullYear(), 0, 1)) / 31557600000;

  const trendRows = () => {
    const d = dash.data('season_stats');
    if (d.status !== 'ok') return null;
    const [key] = metric(), shown = shownFormats(), fr = dash.params().tfr;
    return d.data.filter((r) => r[key] != null && !Number.isNaN(r[key]) && shown.includes(r.format) && (!fr || r.franchise_id === fr));
  };

  dash.draw('trend', (el) => {
    const d = dash.data('season_stats');
    el.querySelectorAll('svg, .dr-note').forEach((n) => n.remove());
    drMessage(el, d.status, 'The season measures');
    if (d.status !== 'ok') return;
    const [key, label, f] = metric();
    const rows = trendRows();
    if (!rows.length) {
      const p = document.createElement('p'); p.className = 'dr-muted dr-note'; p.textContent = 'No seasons match these filters.'; el.append(p); return;
    }
    const ls = lines();
    const fits = ls.includes('trend')
      ? d3.groups(rows, (r) => r.format).map(([fmt, rs]) => [fmt, fitLine(rs.map((r) => ({ t: yearOf(r.date), y: r[key] })))]).filter(([, ft]) => ft)
      : [];
    const W = el.clientWidth, H = 260, m = { t: 10, r: 12, b: 26, l: 40 };
    const x = d3.scaleTime().domain(d3.extent(rows, (r) => r.date)).nice().range([m.l, W - m.r]);
    const lo = d3.min([d3.min(rows, (r) => r[key]), ...fits.map(([, ft]) => d3.min(ft.band, (p) => p.lo))]);
    const hi = d3.max([d3.max(rows, (r) => r[key]), ...fits.map(([, ft]) => d3.max(ft.band, (p) => p.hi))]);
    const y = d3.scaleLinear().domain([Math.min(0, lo), hi]).nice().range([H - m.b, m.t]);
    const tx = (t) => x(new Date((t - 1970) * 31557600000));
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
      .attr('aria-label', `Dots: ${label} for every season shown, by premiere date, coloured by format`
        + (fits.length ? '; straight trend lines per format with 95% bands' : '') + (ls.includes('avg') ? '; a grey line for the yearly average' : '') + '.');
    svg.append('g').attr('class', 'dr-grid').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 80))).tickSizeOuter(0));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(f).tickSizeOuter(0)).call((g) => g.select('.domain').remove());
    if (ls.includes('avg')) {
      const byYear = d3.rollups(rows, (v) => d3.mean(v, (r) => r[key]), (r) => +r.year).sort((a, b) => a[0] - b[0]);
      svg.append('path').datum(byYear).attr('fill', 'none').style('stroke', 'var(--cds-chart-reference)').attr('stroke-width', 2)
        .attr('d', d3.line().x(([yr]) => x(new Date(yr, 6, 1))).y(([, v]) => y(v)));
    }
    for (const [fmt, ft] of fits) {
      svg.append('path').datum(ft.band).style('fill', colorOf(fmt)).attr('opacity', 0.12)
        .attr('d', d3.area().x((p) => tx(p.t)).y0((p) => y(p.lo)).y1((p) => y(p.hi)));
      svg.append('path').datum(ft.band).attr('fill', 'none').style('stroke', colorOf(fmt)).attr('stroke-width', 2)
        .attr('stroke-dasharray', ft.sure ? null : '5 4')
        .attr('d', d3.line().x((p) => tx(p.t)).y((p) => y(p.v)));
    }
    const tip = drTip(el);
    svg.append('g').style('pointer-events', 'none').selectAll('circle').data(rows).join('circle')
      .attr('cx', (r) => x(r.date)).attr('cy', (r) => y(r[key])).attr('r', 4.5)
      .style('fill', (r) => colorOf(r.format)).style('stroke', 'var(--color-bg)').attr('stroke-width', 1.5);
    // invisible, finger-sized hit areas over the dots
    svg.append('g').selectAll('circle').data(rows).join('circle')
      .attr('cx', (r) => x(r.date)).attr('cy', (r) => y(r[key])).attr('r', 11).attr('fill', 'transparent')
      .style('cursor', 'pointer')
      .on('pointermove', (event, r) => tip.show(event, [r.label, `${label}: ${f(r[key])}`, `${formatLabel[r.format]}, ${r.year}`], { action: 'open the season' }))
      .on('pointerleave', () => tip.hide())
      .on('click', (event, r) => tip.go(event, () => dash.go({ tab: 'seasons', season: r.season_id })));
  });

  // the trend lines in words: start and end of each fitted line
  dash.draw('trend-summary', (el) => {
    const rows = trendRows();
    if (!rows || !rows.length || !lines().includes('trend')) { el.replaceChildren(); return; }
    const [key, , fm] = metric();
    const f = fm === drFmt ? d3.format('.1f') : fm;   // a fitted line has fractions
    const parts = [];
    for (const [fmt] of formats) {
      const rs = rows.filter((r) => r.format === fmt);
      if (!rs.length) continue;
      const ft = fitLine(rs.map((r) => ({ t: yearOf(r.date), y: r[key] })));
      const p = document.createElement('p');
      if (!ft) p.textContent = `${formatLabel[fmt]}: too few seasons for a trend (${rs.length}).`;
      else {
        const y0 = Math.floor(ft.t0), y1 = Math.floor(ft.t1), v0 = ft.a + ft.b * ft.t0, v1 = ft.a + ft.b * ft.t1;
        p.textContent = `${formatLabel[fmt]} (${ft.n} seasons): from ${f(v0)} in ${y0} to ${f(v1)} in ${y1}`
          + (ft.sure ? '.' : ', but a flat line fits about as well (dashed).');
      }
      parts.push(p);
    }
    el.replaceChildren(...parts);
  });

  // ---------- franchises compared
  dash.draw('franchise-table', (table) => {
    const st = drReady('season_stats');
    drMessage(table.parentElement, st, 'The franchises');
    if (st !== 'ok') { table.replaceChildren(); return; }
    const rows = d3.groups(dash.data('season_stats').data, (r) => r.franchise_id).map(([fid, ss]) => {
      const done = ss.filter((s) => s.favourite_from !== undefined);
      return {
        franchise_id: fid, name: ss[0].franchise, format: ss[0].format, seasons: ss.length,
        first: d3.min(ss, (s) => s.year), latest: d3.max(ss, (s) => s.year),
        queens: d3.sum(ss, (s) => s.n_queens), episodes: d3.sum(ss, (s) => s.n_episodes),
        lipsyncs: d3.sum(ss, (s) => s.n_lipsyncs),
        tie_share: d3.sum(ss, (s) => s.n_lipsyncs) ? d3.sum(ss, (s) => s.n_ties) / d3.sum(ss, (s) => s.n_lipsyncs) : null,
        favoured: done.length ? done.filter((s) => s.favourite_from != null).length / done.length : null,
      };
    });
    drTable(table, rows, [
      { key: 'name', label: 'Franchise', cell: (r) => drFranchiseLink(r.franchise_id, r.name) },
      { key: 'format', label: 'Kind', cell: (r) => ({ main: 'Main', all_stars: 'All Stars', versus: 'Versus' })[r.format] },
      { key: 'seasons', label: 'Seasons', num: true },
      { key: 'first', label: 'Since', num: true, cell: (r) => String(r.first) },
      { key: 'queens', label: 'Queens', num: true },
      { key: 'episodes', label: 'Episodes', num: true },
      { key: 'lipsyncs', label: 'Lip syncs', num: true },
      { key: 'tie_share', label: 'Ties', num: true, cell: (r) => (r.tie_share == null ? '–' : pct(r.tie_share)) },
      { key: 'favoured', label: 'Winner was favourite', num: true, cell: (r) => (r.favoured == null ? '–' : pct(r.favoured)) },
    ], { sort: 'seasons', dir: -1 });
  });

  // ---------- where returning queens come from
  dash.calc('returns', {
    inputs: ['season_records', 'seasons'],
    fn: (records, seasons) => {
      const sBy = new Map(seasons.map((s) => [s.season_id, s]));
      const byQueen = d3.group(records, (r) => r.queen_id);
      const out = new Map();
      for (const [, rs] of byQueen) {
        const main = rs.find((r) => sBy.get(r.season_id).format === 'main');
        if (!main) continue;
        const origin = sBy.get(main.season_id);
        const later = rs.map((r) => sBy.get(r.season_id).format);
        const as = later.includes('all_stars'), vs = later.includes('versus');
        const o = out.get(origin.franchise_id) || { franchise_id: origin.franchise_id, name: origin.franchise, queens: 0, as_only: 0, vs_only: 0, both: 0 };
        o.queens += 1;
        if (as && vs) o.both += 1; else if (as) o.as_only += 1; else if (vs) o.vs_only += 1;
        out.set(origin.franchise_id, o);
      }
      return [...out.values()].map((o) => ({ ...o, returned: o.as_only + o.vs_only + o.both }))
        .filter((o) => o.returned > 0).sort((a, b) => b.returned - a.returned);
    },
  });
  const returnKeys = [['as_only', 'All Stars only'], ['both', 'All Stars and versus'], ['vs_only', 'Versus only']];
  dash.draw('returns-legend', (el) => el.replaceChildren(...returnKeys.map(([, label], i) => {
    const s = document.createElement('span'); const sw = document.createElement('i');
    sw.className = 'dr-swatch'; sw.style.background = dash.colors[[1, 5, 2][i]];
    s.append(sw, document.createTextNode(label)); return s;
  })));
  dash.draw('returns', (el) => {
    const d = dash.data('returns');
    el.querySelectorAll('svg').forEach((n) => n.remove());
    drMessage(el, d.status, 'The returning queens');
    if (d.status !== 'ok') return;
    const rows = d.data;
    const probe = d3.select(el).append('svg').attr('width', 0).attr('height', 0);
    const lw = d3.max(rows, (r) => probe.append('text').attr('class', 'dr-axis-label').text(r.name).node().getComputedTextLength()) || 80;
    probe.remove();
    const W = el.clientWidth, narrow = W < 560; // on phones the names go above the bars
    const row = narrow ? 40 : 26, top = narrow ? 18 : 4, m = { t: 4, r: 70, b: 24, l: narrow ? 0 : lw + 12 }, H = m.t + rows.length * row + m.b;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.returned)]).nice().range([m.l, W - m.r]);
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
      .attr('aria-label', 'Stacked bars: for each franchise, how many of its queens were later cast in All Stars, versus seasons, or both.');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.floor(W / 90))).tickSizeOuter(0));
    const tip = drTip(el);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r, i) => `translate(0,${m.t + i * row})`);
    g.append('text').attr('class', 'dr-axis-label').attr('x', narrow ? 0 : m.l - 8).attr('y', narrow ? 13 : row / 2 + 4)
      .attr('text-anchor', narrow ? 'start' : 'end').text((r) => r.name);
    g.each(function (r) {
      let x0 = 0;
      returnKeys.forEach(([k], i) => {
        if (!r[k]) return;
        d3.select(this).append('rect').attr('x', x(x0) + (x0 ? 1 : 0)).attr('y', top).attr('height', row - top - 4)
          .attr('width', Math.max(1, x(x0 + r[k]) - x(x0) - (x0 ? 1 : 0))).attr('rx', 2).style('fill', dash.colors[[1, 5, 2][i]]);
        x0 += r[k];
      });
    });
    g.append('text').attr('class', 'dr-axis-label').attr('x', (r) => x(r.returned) + 6).attr('y', (top + row - 4) / 2 + 4)
      .text((r) => `${r.returned} (${pct(r.returned / r.queens)})`);
    g.append('rect').attr('x', 0).attr('width', W).attr('height', row).attr('fill', 'transparent')
      .on('pointermove', (event, r) => tip.show(event, [r.name, `${r.returned} of ${r.queens} queens came back (${pct(r.returned / r.queens)})`,
        ...returnKeys.map(([k, label]) => `${label}: ${r[k]}`)]))
      .on('pointerleave', () => tip.hide());
  });

  // ---------- records (whole show, or one franchise: data-scope="franchise")
  const scopeSeasons = (el) => {
    if (el.dataset.scope !== 'franchise') return null;
    const fid = drFranchise();
    return new Set(dash.data('seasons').data.filter((s) => s.franchise_id === fid).map((s) => s.season_id));
  };
  dash.draw('records', (el) => {
    const st = drReady('season_records', 'seasons');
    drMessage(el, st, 'The records');
    if (st !== 'ok') { el.querySelectorAll('.dr-card').forEach((n) => n.remove()); return; }
    const only = scopeSeasons(el);
    // The Switch (Chile) runs on duels, so its win and lip sync counts aren't comparable: kept
    // out of the show-wide records, as from the models, and shown on its own franchise page.
    const sBy = drBy('seasons', 'season_id');
    const recs = dash.data('season_records').data.filter((r) => (only ? only.has(r.season_id) : sBy.get(r.season_id).franchise_id !== 'cl'));
    const winners = recs.filter((r) => r.is_winner);
    const careers = d3.rollups(recs, (v) => ({ name: v[0].name, queen_id: v[0].queen_id, seasons: v.length,
      ls: d3.sum(v, (r) => r.ls_won + r.ls_lost), ls_won: d3.sum(v, (r) => r.ls_won), wins: d3.sum(v, (r) => r.wins) }), (r) => r.queen_id).map(([, v]) => v);
    const top = (rows, value, dir = -1, n = 5) => [...rows].filter((r) => value(r) != null).sort((a, b) => (value(a) - value(b)) * dir).slice(0, n);
    const cards = [
      ['Most challenge wins in one season', top(recs, (r) => r.wins), (r) => `${r.wins}`, true],
      ['Most lip syncs won in one season', top(recs, (r) => r.ls_won), (r) => `${r.ls_won}`, true],
      ['Winners who were in the bottom most', top(winners.filter((r) => r.bottoms > 0), (r) => r.bottoms), (r) => `${r.bottoms}×`, true],
      ['Winners with the fewest challenge wins', top(winners, (r) => r.wins, 1), (r) => `${r.wins}`, true],
      ['Most challenge wins, across seasons', top(careers.filter((r) => r.wins > 0), (r) => r.wins), (r) => `${r.wins}`, false],
      ['Most lip syncs, across seasons', top(careers.filter((r) => r.ls > 0), (r) => r.ls), (r) => `${r.ls} (${r.ls_won} won)`, false],
    ];
    el.querySelectorAll('.dr-card').forEach((n) => n.remove());
    el.append(...cards.map(([title, rows, value, withSeason]) => {
      const card = document.createElement('div'); card.className = 'dr-card dr-record';
      const h = document.createElement('b'); h.textContent = title;
      const ol = document.createElement('ol');
      rows.forEach((r) => {
        const li = document.createElement('li'); const row = document.createElement('div'); row.className = 'dr-record-row';
        const who = drQueenFaced(r.queen_id, r.name, 'xs');
        if (withSeason) { const s = document.createElement('span'); s.className = 'dr-muted'; s.append(' · ', drSeasonLink(r.season_id, !!only)); who.lastChild.append(s); }
        const v = document.createElement('span'); v.className = 'dr-record-value'; v.textContent = value(r);
        row.append(who, v); li.append(row); ol.append(li);
      });
      card.append(h, ol); return card;
    }));
  });

  // ---------- songs and artists (whole show, or one franchise)
  const songTable = (by) => (table) => {
    const st = drReady('lipsyncs', 'seasons');
    drMessage(table.parentElement, st, 'The lip syncs');
    if (st !== 'ok') { table.replaceChildren(); return; }
    const only = scopeSeasons(table);
    const sBy = drBy('seasons', 'season_id');
    const ls = dash.data('lipsyncs').data.filter((l) => l.song && (!only || only.has(l.season_id)));
    const nFranchises = (v) => new Set(v.map((l) => (sBy.get(l.season_id) || {}).franchise_id)).size;
    if (by === 'song') {
      const rows = d3.rollups(ls, (v) => ({ song: v[0].song, artist: v[0].artist || '–', n: v.length, last: v[v.length - 1].season_id }),
        (l) => drSongKey(l.song, l.artist)).map(([, v]) => v).filter((r) => r.n > 1);
      drTable(table, rows, [
        { key: 'song', label: 'Song', cell: (r) => drSongLink(r.song, r.artist === '–' ? '' : r.artist) }, { key: 'artist', label: 'Artist', cell: (r) => drArtistCredit(r.artist === '–' ? '' : r.artist) }, { key: 'n', label: 'Times', num: true },
        { key: 'last', label: 'Last used', cell: (r) => drSeasonLink(r.last, !!only), nosort: true },
      ], { sort: 'n', dir: -1, limit: 12, empty: 'No song was used twice.' });
    } else {
      const rows = d3.rollups(ls.filter((l) => l.artist), (v) => ({ artist: v[0].artist, n: v.length, franchises: nFranchises(v) }),
        (l) => l.artist).map(([, v]) => v);
      drTable(table, rows, [
        { key: 'artist', label: 'Artist', cell: (r) => drArtistCredit(r.artist) }, { key: 'n', label: 'Lip syncs', num: true }, { key: 'franchises', label: 'Franchises', num: true },
      ], { sort: 'n', dir: -1, limit: 12, empty: 'No artists recorded.' });
    }
  };
  dash.draw('songs', songTable('song'));

  // ---------- a song's page, or an artist's (?song=toxic--britney-spears, ?artist=britney-spears)
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const lsTable = (rows, withSong) => {
    const wrap = mk('div', 'dr-table-wrap'); const t = mk('table', 'dr-table'); t.setAttribute('aria-label', 'The lip syncs'); wrap.append(t);
    const sBy = drBy('seasons', 'season_id');
    const cols = [
      { key: 'date', label: 'Season', cell: (l) => drSeasonLink(l.season_id) },
      { key: 'episode', label: 'Episode', num: true, cell: (l) => drLink(String(l.episode), { tab: 'seasons', season: l.season_id, episode: l.episode, song: null, artist: null }) },
    ];
    if (withSong) cols.push({ key: 'song', label: 'Song', cell: (l) => drSongLink(l.song, l.artist) });
    cols.push({ key: 'clip', label: 'Clip', nosort: true, cell: (l) => drClip(l.lipsync_id) || '–' });
    cols.push({ key: 'queens', label: 'Queens', nosort: true, cell: (l) => {
      const span = mk('span');
      (l.queens || []).filter((q) => q.name).forEach((q, i) => {
        if (i) span.append(' vs. ');
        const a = drQueenLink(q.queen_id, q.name);
        if (['won', 'tie_won'].includes(q.result)) { const b = mk('b'); b.append(a); span.append(b); } else span.append(a);
        span.append(mk('span', 'dr-muted', ` (${drLipsyncResult(q)})`));
      });
      return span;
    } });
    drTable(t, rows.map((l) => ({ ...l, date: (sBy.get(l.season_id) || {}).premiere_date })), cols, { sort: 'date', dir: 1 });
    return wrap;
  };
  // a song's or artist's release year, genres and links (Wikidata, MusicBrainz), when known
  const outLinks = (p, links) => links.filter(([, u]) => u).forEach(([t, u], i) => {
    p.append(i || p.childNodes.length ? ' · ' : '');
    const a = mk('a', null, t); a.href = u; a.rel = 'noopener'; p.append(a);
  });
  const songFacts = (rows) => {
    const qid = (rows.find((l) => l.song_qid) || {}).song_qid;
    const d = qid && dash.data('songs');
    if (qid && (!d || d.status !== 'ok')) return null;
    const s = (qid && d.data.find((x) => x.song_qid === qid)) || {};
    // the year: Wikidata's, else the lip syncs' (MusicBrainz, or checked by hand)
    const dated = rows.find((l) => l.song_year != null);
    const year = s.year || (dated && dated.song_year);
    const how = !s.year && dated ? ({ musicbrainz: ' (MusicBrainz)', reviewed: ' (checked by hand)' })[dated.song_year_source] || '' : '';
    if (!year && !qid) return null;
    const p = mk('p', 'dr-muted dr-songpage-facts');
    const bits = [year ? `Released ${year}${how}` : null, (s.genres || []).length ? s.genres.join(', ') : null].filter(Boolean);
    if (bits.length) p.append(bits.join(' · '));
    outLinks(p, [['Wikidata', qid ? `https://www.wikidata.org/wiki/${qid}` : null],
      ['MusicBrainz', s.musicbrainz_work ? `https://musicbrainz.org/work/${s.musicbrainz_work}` : s.musicbrainz_release_group ? `https://musicbrainz.org/release-group/${s.musicbrainz_release_group}` : null]]);
    return p;
  };
  const artistFacts = (rows, name) => {
    // the item of a lip sync credited to this artist alone
    const one = rows.find((l) => (l.artist_qids || []).length === 1 && drArtists(l.artist).length === 1 && drSlug(drArtists(l.artist)[0]) === drSlug(name));
    const qid = one && one.artist_qids[0];
    const d = qid && dash.data('artists');
    if (!d || d.status !== 'ok') return null;
    const a = d.data.find((x) => x.artist_qid === qid); if (!a) return null;
    const p = mk('p', 'dr-muted dr-songpage-facts');
    if ((a.genres || []).length) p.append(a.genres.join(', '));
    outLinks(p, [['Wikidata', `https://www.wikidata.org/wiki/${qid}`], ['MusicBrainz', a.musicbrainz_artist ? `https://musicbrainz.org/artist/${a.musicbrainz_artist}` : null]]);
    return p;
  };
  dash.draw('song-page', (el) => {
    const p = dash.params(); const open = !!(p.song || p.artist);
    el.closest('.dr-panel').classList.toggle('dr-song-open', open);
    if (!open) { el.replaceChildren(); return; }
    const st = drReady('lipsyncs', 'seasons');
    if (st !== 'ok') { el.replaceChildren(mk('p', 'dr-muted', st === 'error' ? 'The lip syncs could not be loaded.' : 'Loading…')); return; }
    const sBy = drBy('seasons', 'season_id');
    const all = dash.data('lipsyncs').data.filter((l) => l.song);
    const nav = mk('nav', 'dr-episode-nav'); nav.setAttribute('aria-label', 'Songs');
    nav.append(drLink('← All songs and artists', { tab: 'songs', song: null, artist: null }, 'dr-episode-back'));
    const out = [nav];
    const when = (l) => (sBy.get(l.season_id) || {}).premiere_date || '';
    const span = (rows) => { const s = rows.slice().sort((a, b) => when(a).localeCompare(when(b))); return [s[0], s[s.length - 1]]; };
    const franchises = (rows) => new Set(rows.map((l) => (sBy.get(l.season_id) || {}).franchise_id)).size;
    // who won with it: a lip sync won (or a tie that kept both) with this song
    const winners = (rows) => { const m = new Map(); rows.forEach((l) => (l.queens || []).forEach((q) => { if (['won', 'tie_won'].includes(q.result) && q.name) m.set(q.queen_id, q.name); })); return m; };
    const sayWinners = (rows, what) => {
      const w = winners(rows); if (!w.size) return null;
      const pEl = mk('p', 'dr-songpage-won'); pEl.append(mk('b', null, `${what}${w.size > 8 ? ` (${w.size} queens)` : ''}: `));
      [...w].slice(0, 12).forEach(([id, n], i) => { if (i) pEl.append(', '); pEl.append(drQueenLink(id, n)); });
      if (w.size > 12) pEl.append(` and ${w.size - 12} more`);
      return pEl;
    };
    if (p.song) {
      const rows = all.filter((l) => drSongKey(l.song, l.artist) === p.song);
      if (!rows.length) { out.push(mk('p', 'dr-muted', 'No lip sync to that song in the data shown.')); el.replaceChildren(...out); return; }
      const h = mk('h1', 'dr-episode-h'); h.append(drSongCredit(rows[0].song, rows[0].artist)); out.push(h);
      const [a, b] = span(rows);
      out.push(mk('p', 'dr-muted dr-episode-meta', `Lip synced ${rows.length === 1 ? 'once' : `${rows.length} times`}${franchises(rows) > 1 ? `, in ${franchises(rows)} franchises` : ''}: ${rows.length === 1 ? `on ${drSeasonTag(a.season_id)}` : `first on ${drSeasonTag(a.season_id)}, last on ${drSeasonTag(b.season_id)}`}.`));
      const facts = songFacts(rows); if (facts) out.push(facts);
      const w = sayWinners(rows, 'Won with it'); if (w) out.push(w);
      out.push(lsTable(rows, false));
    } else {
      const rows = all.filter((l) => drArtists(l.artist).some((n) => drSlug(n) === p.artist));
      if (!rows.length) { out.push(mk('p', 'dr-muted', 'No lip sync to that artist in the data shown.')); el.replaceChildren(...out); return; }
      const name = drArtists(rows[0].artist).find((n) => drSlug(n) === p.artist);
      out.push(mk('h1', 'dr-episode-h', name));
      const afacts = artistFacts(rows, name); if (afacts) out.push(afacts);
      const songs = d3.rollups(rows, (v) => ({ song: v[0].song, artist: v[0].artist, n: v.length }), (l) => drSongKey(l.song, l.artist)).map(([, v]) => v).sort((x, y) => y.n - x.n || x.song.trim().localeCompare(y.song.trim()));
      const [a, b] = span(rows);
      out.push(mk('p', 'dr-muted dr-episode-meta', `${rows.length} lip sync${rows.length === 1 ? '' : 's'} to ${songs.length} song${songs.length === 1 ? '' : 's'}${franchises(rows) > 1 ? `, in ${franchises(rows)} franchises` : ''}; ${rows.length === 1 ? `on ${drSeasonTag(a.season_id)}` : `first on ${drSeasonTag(a.season_id)}, last on ${drSeasonTag(b.season_id)}`}.`));
      const ul = mk('ul', 'dr-songpage-songs');
      songs.forEach((s) => { const li = mk('li'); li.append(drSongLink(`“${s.song.trim()}”`, s.artist), mk('span', 'dr-muted', ` ${s.n === 1 ? 'once' : `${s.n} times`}`)); ul.append(li); });
      out.push(mk('h3', 'dr-episode-sub', 'Songs'), ul);
      const w = sayWinners(rows, `Won a lip sync to ${name}`); if (w) out.push(w);
      out.push(mk('h3', 'dr-episode-sub', 'Every lip sync'), lsTable(rows, true));
    }
    el.replaceChildren(...out);
  });
  dash.draw('artists', songTable('artist'));

  // ---------- when the songs came out: lip syncs by the decade of their song's release (Wikidata)
  const decades = () => {
    const st = drReady('lipsyncs', 'songs', 'seasons');
    if (st !== 'ok') return { st };
    const sBy = drBy('seasons', 'season_id');
    const ls = dash.data('lipsyncs').data.filter((l) => l.song);
    // each lip sync's song year: Wikidata's, else MusicBrainz's, else one given in review (song_year_source)
    const dated = ls.filter((l) => l.song_year != null).map((l) => ({ ...l, year: +l.song_year, aired: +(sBy.get(l.season_id) || {}).year || null }));
    return { st, ls, dated };
  };
  dash.draw('song-decades', (el) => {
    el.querySelectorAll('svg').forEach((n) => n.remove());
    const { st, dated } = decades();
    drMessage(el, st, 'The songs');
    if (st !== 'ok' || !dated.length) return;
    // decades from the 1950s on; anything older in one "earlier" bar
    const key = (y) => (y < 1950 ? 1940 : Math.floor(y / 10) * 10);
    const last = key(d3.max(dated, (d) => d.year));
    const keys = d3.range(1940, last + 10, 10);
    const groups = d3.group(dated, (d) => key(d.year));
    const rows = keys.map((k) => ({ k, label: k === 1940 ? 'earlier' : `${String(k).slice(2)}s`, long: k === 1940 ? 'before 1950' : `the ${k}s`, v: groups.get(k) || [] }));
    const W = el.clientWidth, H = 220, m = { t: 22, r: 8, b: 26, l: 8 };
    const x = d3.scaleBand().domain(keys).range([m.l, W - m.r]).paddingInner(0.18);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.v.length)]).nice().range([H - m.b, m.t]);
    const total = dated.length, top = rows.slice().sort((a, b) => b.v.length - a.v.length)[0];
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'img')
      .attr('aria-label', `Bars: lip syncs by the decade their song came out. ${rows.map((r) => `${r.long}: ${r.v.length}`).join('; ')}.`);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickFormat((k) => rows.find((r) => r.k === k).label).tickSizeOuter(0));
    const bw = x.bandwidth(), r4 = Math.min(4, bw / 2);
    // bars with rounded tops anchored to the baseline
    const bar = (r) => { const x0 = x(r.k), y0 = y(r.v.length), y1 = y(0); if (y1 - y0 < 1) return ''; const rr = Math.min(r4, y1 - y0);
      return `M${x0},${y1}V${y0 + rr}Q${x0},${y0} ${x0 + rr},${y0}H${x0 + bw - rr}Q${x0 + bw},${y0} ${x0 + bw},${y0 + rr}V${y1}Z`; };
    svg.append('g').selectAll('path').data(rows).join('path').attr('d', bar).style('fill', dash.colors[0]);
    svg.append('g').selectAll('text').data(rows.filter((r) => r.v.length)).join('text').attr('class', 'dr-axis-label')
      .attr('x', (r) => x(r.k) + bw / 2).attr('y', (r) => y(r.v.length) - 5).attr('text-anchor', 'middle').text((r) => r.v.length);
    const tip = drTip(el);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.k) - (x.step() - bw) / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('pointermove', (event, r) => {
        const songs = d3.rollups(r.v, (v) => v.length, (l) => `${l.song.trim()} (${l.artist || '?'}, ${l.year})`).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
        tip.show(event, [`Songs from ${r.long}`, `${r.v.length} lip syncs (${drPct(r.v.length / total)})`, ...songs.map(([s, n]) => `${s}${n > 1 ? ` ×${n}` : ''}`)]);
      })
      .on('pointerleave', () => tip.hide());
    el.dataset.top = top.long;
  });
  dash.draw('song-decades-note', (el) => {
    const { st, ls, dated } = decades();
    if (st !== 'ok' || !dated.length) { el.textContent = ''; return; }
    const ages = dated.filter((d) => d.aired).map((d) => d.aired - d.year).sort(d3.ascending);
    const oldest = d3.least(dated, (d) => d.year);
    const tunes = new Map(dash.data('songs').data.map((s) => [s.song_qid, s]));
    const genres = d3.rollups(ls.flatMap((l) => (tunes.get(l.song_qid) || {}).genres || []), (v) => v.length, (g) => g).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const from = d3.rollup(dated, (v) => v.length, (d) => d.song_year_source);
    el.textContent = `${drFmt(dated.length)} of ${drFmt(ls.length)} lip syncs have a song with a release year (${[['wikidata', 'Wikidata'], ['musicbrainz', 'MusicBrainz'], ['reviewed', 'checked by hand']].filter(([k]) => from.get(k)).map(([k, n]) => `${drFmt(from.get(k))} from ${n}`).join(', ')}).`
      + ` Half the songs were at least ${d3.median(ages)} years old when the queens lip synced to them; the oldest is “${oldest.song.trim()}” (${oldest.year}${oldest.song_year_source === 'wikidata' ? ', as Wikidata dates it' : ''}).`
      + (genres.length ? ` The genres Wikidata gives most often: ${genres.map(([g, n]) => `${g} (${n})`).join(', ')}.` : '');
  });

  // ---------- how new or old the songs were when the queens lip synced to them, by franchise or season.
  // Age = the year the season aired minus the year the song came out, so a 1990s song counts as
  // new in a 1990s season and as a classic in a 2020s one. data-scope: (none) every franchise;
  // "franchise" the seasons of the franchise shown; "season" this season next to its franchise and the show.
  const AGES = [
    { key: 'new', label: 'New', long: 'new (out within 2 years)', test: (a) => a <= 2 },
    { key: 'recent', label: 'Recent', long: 'recent (3–10 years old)', test: (a) => a > 2 && a <= 10 },
    { key: 'older', label: 'Older', long: 'older (11–25 years old)', test: (a) => a > 10 && a <= 25 },
    { key: 'classic', label: 'Classic', long: 'classic (over 25 years old)', test: (a) => a > 25 },
  ];
  window.drSongAgeBands = AGES;   // the stories use the same bands
  const MIN_AGES = 8;   // a franchise or season with fewer dated lip syncs is left out: too few to say
  // a sequential ramp in one hue, light (new) to dark (classic)
  const ageFill = (i) => `color-mix(in srgb, ${dash.colors[0]} ${[28, 52, 76, 100][i]}%, var(--color-bg))`;
  const songAges = (scope) => {
    const { st, dated } = decades();
    if (st !== 'ok') return { st };
    const sBy = drBy('seasons', 'season_id');
    const aged = dated.filter((d) => d.aired).map((d) => ({ ...d, age: Math.max(0, d.aired - d.year), s: sBy.get(d.season_id) }));
    const row = (id, label, v, opts = {}) => {
      const n = v.length;
      return { id, label, n, v, median: n ? d3.median(v, (d) => d.age) : null, parts: AGES.map((b) => v.filter((d) => b.test(d.age))), ...opts };
    };
    const whole = row('all', 'The whole show', aged, { whole: true });
    let rows;
    if (scope === 'season') {
      const sid = drSeason(); const s = sBy.get(sid); if (!s) return { st: 'ok', rows: [] };
      const fr = aged.filter((d) => d.s && d.s.franchise_id === s.franchise_id);
      rows = [row(sid, 'This season', aged.filter((d) => d.season_id === sid), { here: true }),
        row(s.franchise_id, `All of ${drFranchiseShort(s.franchise)}`, fr), whole];
    } else if (scope === 'franchise') {
      const fid = drFranchise();
      const g = d3.groups(aged.filter((d) => d.s && d.s.franchise_id === fid), (d) => d.season_id)
        .sort((a, b) => (sBy.get(a[0]).premiere_date || '').localeCompare(sBy.get(b[0]).premiere_date || ''));
      const fr = g.flatMap(([, v]) => v);
      rows = [whole, row(fid, `All of ${fr.length ? drFranchiseShort(fr[0].s.franchise) : ''}`, fr), ...g.map(([sid, v]) => row(sid, drSeasonShort(sid), v, { season: sid }))];
    } else {
      const g = d3.groups(aged.filter((d) => d.s), (d) => d.s.franchise_id).map(([fid, v]) => row(fid, drFranchiseShort(v[0].s.franchise), v, { franchise: fid }));
      rows = [whole, ...g.sort((a, b) => a.median - b.median || b.n - a.n || a.label.localeCompare(b.label))];
    }
    const kept = rows.filter((r) => r.whole || r.n >= MIN_AGES);
    return { st: 'ok', rows: kept, dropped: rows.length - kept.length, whole };
  };
  dash.draw('song-ages-legend', (el) => {
    el.replaceChildren(...AGES.map((b, i) => { const s = document.createElement('span'); const k = document.createElement('i');
      k.className = 'dr-swatch'; k.style.background = ageFill(i); s.append(k, b.long); return s; }));
  });
  dash.draw('song-ages', (el) => {
    el.querySelectorAll('svg').forEach((n) => n.remove());
    const scope = el.dataset.scope || 'all';
    const { st, rows, dropped } = songAges(scope);
    drMessage(el, st, 'The songs');
    if (st !== 'ok') return;
    const note = el.parentElement.querySelector('[data-role="song-ages-note"]');
    const lim = +el.dataset.limit;
    if (lim && scope === 'all' && rows.length > 2 * lim + 1) rows.splice(lim + 1, rows.length - 2 * lim - 1);
    if (!rows || rows.length < 2 || (scope === 'season' && !rows[0].n)) { if (note) note.textContent = 'Too few of this season’s songs have a release year to say.'; return; }
    const narrow = el.clientWidth < 560;
    rows.forEach((r) => { if (r.median != null) r.median = Math.round(r.median); if (narrow && r.whole) r.label = 'Whole show'; });
    const W = el.clientWidth, rowH = 26, gap = 8, valW = narrow ? 42 : 104;
    const top = 4, H = top + rows.length * (rowH + gap) + (rows.length > 2 ? 6 : 0);
    // a group, not an image: its labels link to the franchises and seasons
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('role', 'group');
    // the label column fits the longest label, as drawn (bold for the whole show and this season)
    const probe = svg.append('text').attr('class', 'dr-axis-label');
    const fits = d3.max(rows, (r) => { probe.style('font-weight', r.whole || r.here ? 700 : null).text(narrow && r.label.length > 15 ? r.label.slice(0, 14) + '…' : r.label); return probe.node().getComputedTextLength(); });
    probe.remove();
    const labW = Math.min(W * 0.45, Math.ceil(fits) + 14);
    const x = d3.scaleLinear().domain([0, 1]).range([labW, W - valW]);
    svg
      .attr('aria-label', `Bars: how old the lip sync songs were when lip synced, as shares new, recent, older and classic. ${rows.map((r) => `${r.label}: ${r.parts.map((p, i) => `${AGES[i].label.toLowerCase()} ${drPct(r.n ? p.length / r.n : 0)}`).join(', ')}; median ${r.median} years`).join('. ')}.`);
    const tip = drTip(el);
    rows.forEach((r, ri) => {
      const y = top + ri * (rowH + gap) + (ri > 0 && rows[0].whole ? 6 : 0);
      const g = svg.append('g');
      const lab = g.append('text').attr('class', 'dr-axis-label').style('font-weight', r.whole || r.here ? 700 : null).attr('x', labW - 8).attr('y', y + rowH / 2).attr('dy', '0.35em').attr('text-anchor', 'end');
      const name = narrow && r.label.length > 15 ? r.label.slice(0, 14) + '…' : r.label;
      if (r.franchise || r.season) {
        const a = lab.append('a').attr('href', drLink('', r.season ? { tab: 'seasons', season: r.season } : { tab: 'franchises', franchise: r.franchise }).getAttribute('href')).attr('data-nav', '');
        a.append('tspan').text(name);
      } else lab.text(name);
      let acc = 0;
      r.parts.forEach((p, i) => {
        const w = r.n ? p.length / r.n : 0; if (!w) return;
        const x0 = x(acc), x1 = x(acc + w); acc += w;
        const rect = g.append('rect').attr('x', x0 + (i ? 1 : 0)).attr('width', Math.max(0, x1 - x0 - (i ? 1 : 0) - 1)).attr('y', y).attr('height', rowH)
          .attr('rx', 3).style('fill', ageFill(i));
        rect.on('pointermove', (event) => {
          const songs = d3.rollups(p, (v) => v.length, (d) => `${d.song.trim()} (${d.artist || '?'}, ${d.year})`).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
          tip.show(event, [`${r.label}: ${AGES[i].long}`, `${p.length} of ${r.n} lip syncs (${drPct(w)})`, ...songs.map(([s, n]) => `${s}${n > 1 ? ` ×${n}` : ''}`)]);
        }).on('pointerleave', () => tip.hide());
      });
      g.append('text').attr('class', 'dr-axis-label').attr('x', W - valW + 8).attr('y', y + rowH / 2).attr('dy', '0.35em')
        .text(narrow ? `${r.median} y` : `median ${r.median} yrs`);
    });
    if (note) {
      const [w, ...rest] = rows.filter((r) => !r.whole);
      const whole = rows.find((r) => r.whole);
      const pc = (r, k) => drPct(r.parts[k].length / r.n);
      if (scope === 'all') {
        const old = rest.length ? rows.filter((r) => !r.whole).reduce((a, b) => (b.median > a.median ? b : a)) : null;
        note.textContent = `Across the show, half the songs were at least ${whole.median} years old when lip synced to; ${pc(whole, 3)} were classics and ${pc(whole, 0)} brand new. `
          + `${w.label} picks the newest songs (median ${w.median} years)${old && old !== w ? `, ${old.label} the oldest (median ${old.median})` : ''}.`
          + (dropped ? ` ${dropped} franchise${dropped > 1 ? 's' : ''} with fewer than ${MIN_AGES} dated lip syncs left out.` : '');
      } else if (scope === 'franchise') {
        note.textContent = `Seasons in airing order. Half of ${w.label.replace(/^All of /, '')}'s songs were at least ${w.median} years old when lip synced to, against ${whole.median} for the whole show.`
          + (dropped ? ` ${dropped} season${dropped > 1 ? 's' : ''} with fewer than ${MIN_AGES} dated lip syncs left out.` : '');
      } else {
        const here = rows[0];
        note.textContent = `Half of this season's songs were at least ${here.median} years old when lip synced to: ${here.median < whole.median ? 'newer' : here.median > whole.median ? 'older' : 'the same'} than the whole show (${whole.median}).`;
      }
    }
  });

  // ---------- the Overview's chapters: a sentence or two for each, worked out from the data in the
  // page (so current, and spoiler-safe: hidden seasons are already filtered out of every dataset)
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const say = (n) => (n < words.length ? words[n] : drFmt(n));
  const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const SAYS = {
    'ch-growth': () => {
      if (drReady('seasons') !== 'ok') return null;
      const ss = dash.data('seasons').data.filter((r) => r.premiere_date);
      const firsts = d3.rollups(ss.filter((r) => r.format === 'main'), (v) => d3.min(v, (r) => r.premiere_date), (r) => r.franchise_id)
        .map(([fid, d]) => ({ fid, d, name: drFranchiseShort(ss.find((r) => r.franchise_id === fid).franchise) })).sort((a, b) => a.d.localeCompare(b.d));
      if (firsts.length < 2) return null;
      const y0 = +firsts[0].d.slice(0, 4), next = firsts.slice(1, 4);
      const per = [...d3.rollup(ss, (v) => v.length, (r) => r.premiere_date.slice(0, 4))].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return `For ${say(+next[0].d.slice(0, 4) - y0)} years, Drag Race was one American show. Then came ${list(next.map((f) => `${f.name} (${f.d.slice(0, 4)})`))}; now there are ${say(firsts.length)} national versions, and in ${per[0]} alone ${say(per[1])} seasons premiered.`;
    },
    'ch-winners': () => {
      if (drReady('season_records', 'careers') !== 'ok') return null;
      const bySeason = d3.groups(dash.data('season_records').data, (r) => r.season_id).filter(([, v]) => v.some((r) => r.is_winner));
      const most = bySeason.filter(([, v]) => { const w = v.find((r) => r.is_winner); return +w.wins >= d3.max(v, (r) => +r.wins || 0); }).length;
      const twice = dash.data('careers').data.filter((q) => q.n_titles > 1).length;
      return `${drFmt(bySeason.length)} seasons have crowned a winner${twice ? `, and ${say(twice)} queen${twice > 1 ? 's have' : ' has'} won twice` : ''}. In ${drFmt(most)} of them the winner had won the most challenges, or tied for it, so a strong record helps, but it isn't everything. The models measure how much it tells you.`;
    },
    'ch-songs': () => {
      const { st, rows } = songAges('all');
      if (st !== 'ok' || !rows || rows.length < 3) return null;
      const whole = rows[0], fs = rows.slice(1);
      const newest = fs[0], oldest = fs.reduce((a, b) => (b.median > a.median ? b : a));
      return `When two queens lip sync for their lives, the song is usually older than the season: half were at least ${Math.round(whole.median)} years old, and ${drPct(whole.parts[3].length / whole.n)} were over 25. But it depends where you watch: ${newest.label} picks the newest songs, ${oldest.label} the oldest.`;
    },
    'ch-returns': () => {
      if (drReady('careers') !== 'ok') return null;
      const c = dash.data('careers').data, back = c.filter((q) => q.n_seasons > 1).length, multi = c.filter((q) => q.n_franchises > 1).length;
      return `${drFmt(back)} of ${drFmt(c.length)} queens (${drPct(back / c.length)}) came back for another season, most of them on All Stars; ${drFmt(multi)} competed in more than one franchise. Where a queen started makes a big difference to her chances of a second go.`;
    },
    'ch-connect': () => {
      const d = dash.data('franchise_links');
      if (d.status !== 'ok' || !d.data.length || drReady('careers') !== 'ok') return null;
      const { nodes, links } = d.data[0];
      const fmt = new Map(nodes.map((n) => [n.id, n.format]));
      // the versus seasons bring queens from several franchises together: which one joined the most?
      const reach = nodes.filter((n) => n.format === 'versus').map((n) => ({ n, k: new Set(links.filter((l) => l.source === n.id || l.target === n.id)
        .map((l) => (l.source === n.id ? l.target : l.source)).filter((f) => fmt.get(f) === 'main')).size })).sort((a, b) => b.k - a.k);
      const multi = dash.data('careers').data.filter((q) => q.n_franchises > 1).length;
      return `${drFmt(multi)} queens have competed in more than one franchise.${reach.length ? ` The versus seasons are the bridges: ${drFranchiseShort(reach[0].n.name)} alone brought together queens from ${say(reach[0].k)} national franchises.` : ''} So any two queens are usually only a few shared seasons apart.`;
    },
    'ch-places': () => {
      if (drReady('hometowns') !== 'ok') return null;
      const h = dash.data('hometowns').data.filter((r) => r.place);
      const places = d3.rollups(h, (v) => [v[0].place, new Set(v.map((r) => r.queen_id)).size], (r) => r.place_qid || r.place).map(([, x]) => x).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const countries = new Set(h.map((r) => r.country).filter(Boolean)).size;
      return `The queens come from ${drFmt(places.length)} places in ${say(countries)} countries, as billed on their seasons. ${places[0][0].split(',')[0]} has sent the most, ${say(places[0][1])}. Press Play to watch the map fill in, season by season.`;
    },
  };
  dash.draw('ch-says', (el) => {
    const f = SAYS[el.dataset.chapter];
    const t = f && f();
    el.textContent = t || '';
    el.classList.toggle('dash-skeleton', !t);
  });
  dash.draw('random-queen', (a) => {
    if (a._wired) return; a._wired = true;
    a.addEventListener('click', (e) => { const id = drRandomQueen(); if (!id) return; e.preventDefault(); e.stopPropagation(); dash.go({ tab: 'queens', queen: id }); });
  });

  // ---------- on this day: the episodes that aired on today's date in earlier years (or, if
  // none did, within three days of it), newest first; ?day=MM-DD shows another day
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const otd = () => {
    const st = drReady('episodes', 'track_records', 'seasons');
    if (st !== 'ok') return { st };
    const now = new Date();
    const m = /^(\d\d)-(\d\d)$/.exec(dash.params().day || '');
    const month = m ? +m[1] : now.getMonth() + 1, day = m ? +m[2] : now.getDate();
    const year = now.getFullYear();
    const sBy = drBy('seasons', 'season_id');
    const eps = dash.data('episodes').data.filter((e) => e.air_date && sBy.has(e.season_id) && +e.air_date.slice(0, 4) < year);
    // days apart, on the calendar, ignoring the year
    const off = (d) => { const a = Date.UTC(2000, +d.slice(5, 7) - 1, +d.slice(8, 10)), b = Date.UTC(2000, month - 1, day); const x = Math.round((a - b) / 864e5); return Math.min(Math.abs(x), 366 - Math.abs(x)); };
    let span = 0, hits = eps.filter((e) => off(e.air_date) === 0);
    if (!hits.length) { span = 3; hits = eps.filter((e) => off(e.air_date) <= 3); }
    hits.sort((a, b) => b.air_date.localeCompare(a.air_date) || a.season_id.localeCompare(b.season_id));
    return { st, hits, span, month, day, year };
  };
  dash.draw('otd-title', (el) => { const o = otd(); el.textContent = o.st === 'ok' ? `On this day, ${o.day} ${MONTHS[o.month - 1]}` : 'On this day'; });
  dash.draw('otd-note', (el) => {
    const o = otd(); if (o.st !== 'ok') { el.textContent = ''; return; }
    const n = o.hits.length;
    el.textContent = !n ? 'No episode aired within three days of today in any year.'
      : o.span ? `No episode aired on this date, so here is this week: ${n} episode${n === 1 ? '' : 's'} within three days of it, in earlier years.`
      : `${n} episode${n === 1 ? '' : 's'} aired on this date in earlier years. Open one for its challenge, judges and lip sync.`;
  });
  const OTD_FIRST = 6;
  let otdAll = false;
  dash.draw('on-this-day', (el) => {
    const o = otd();
    drMessage(el, o.st, 'On this day');
    el.replaceChildren();
    if (o.st !== 'ok' || !o.hits.length) return;
    const ago = (e) => { const y = o.year - +e.air_date.slice(0, 4); return y === 1 ? 'a year ago' : `${y} years ago`; };
    const when = (e) => (o.span ? new Date(e.air_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : e.air_date.slice(0, 4));
    const shown = otdAll ? o.hits : o.hits.slice(0, OTD_FIRST);
    shown.forEach((e) => {
      const rs = (drEpisodesOf(e.season_id).find((x) => x.n === +e.episode) || {}).rs || [];
      el.append(drEpisodeCard(e.season_id, +e.episode, e, rs, `${when(e)} · ${ago(e)}`));
    });
    if (o.hits.length > OTD_FIRST) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dr-btn dr-otd-more';
      b.textContent = otdAll ? 'Show fewer' : `Show all ${o.hits.length}`;
      b.addEventListener('click', () => { otdAll = !otdAll; dash.setParams({}); });
      el.append(b);
    }
  });

  // ---------- every winner: a gallery of faces in gold rings, in broadcast order
  const winners = () => {
    const recs = dash.data('season_records'), ss = dash.data('seasons');
    if (recs.status !== 'ok' || ss.status !== 'ok') return null;
    const sBy = drBy('seasons', 'season_id');
    return recs.data.filter((r) => r.is_winner && sBy.has(r.season_id))
      .map((r) => ({ ...r, s: sBy.get(r.season_id) }))
      .sort((a, b) => d3.descending(a.s.premiere_date, b.s.premiere_date) || d3.ascending(a.season_id, b.season_id) || d3.ascending(a.name, b.name));
  };
  const GALLERY_FIRST = 18;   // the newest; a button shows the rest
  let galleryAll = false;
  dash.draw('winners-gallery', (el) => {
    const ws = winners();
    drMessage(el, ws ? 'ok' : drReady('season_records', 'seasons'), 'The winners');
    el.querySelectorAll('a, .dr-gallery-more').forEach((n) => n.remove());
    if (!ws) return;
    const shown = galleryAll ? ws : ws.slice(0, GALLERY_FIRST);
    el.append(...shown.map((w) => {
      const a = drLink('', { tab: 'seasons', season: w.season_id }, 'dr-gallery-item');
      a.replaceChildren();
      const name = document.createElement('span'); name.className = 'dr-gallery-name'; name.textContent = w.name;
      const where = document.createElement('span'); where.className = 'dr-gallery-season'; where.textContent = `${drSeasonTag(w.season_id)} · ${w.s.year}`;
      // the name a screen reader hears starts with what is on screen (voice control: "click Katana")
      const sr = document.createElement('span'); sr.className = 'dr-sr'; sr.textContent = `: winner of ${drSeasonLabel(w.season_id)}`;
      a.append(drPortrait(w.queen_id, w.name, 'md', { gold: true }), name, where, sr);
      return a;
    }));
    if (ws.length > GALLERY_FIRST) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dr-button dr-gallery-more';
      b.textContent = galleryAll ? 'Show only the newest' : `Show all ${ws.length} winners`;
      b.setAttribute('aria-expanded', String(galleryAll));
      b.onclick = () => { galleryAll = !galleryAll; dash.setParams({}); if (!galleryAll) el.scrollIntoView({ block: 'start' }); };
      el.append(b);
    }
  });
  dash.draw('winners-gallery-note', (el) => {
    const ws = winners();
    if (!ws) { el.textContent = ''; return; }
    const multi = d3.rollups(ws, (v) => v.length, (w) => w.queen_id).filter(([, n]) => n > 1);
    const named = multi.map(([id, n]) => `${ws.find((w) => w.queen_id === id).name} (${n})`);
    const ties = d3.rollups(ws, (v) => v.length, (w) => w.season_id).filter(([, n]) => n > 1).map(([sid]) => drSeasonLabel(sid));
    el.textContent = `${ws.length} crowns.` + (named.length ? ` Won more than one: ${named.join(', ')}.` : '')
      + (ties.length ? ` Shared crowns: ${ties.join(', ')}.` : '') + ' Photos: Wikimedia Commons; credits on each queen\'s page.';
  });

  // ---------- ask about the queens: random questions the search answers, and a box to ask one
  let askSeed = Math.floor(Math.random() * 2 ** 31);
  dash.draw('ask-shuffle', (b) => {
    if (b._wired) return;
    b._wired = true;
    b.addEventListener('click', () => { askSeed = Math.floor(Math.random() * 2 ** 31); askCards(document.querySelector('[data-draw="ask-cards"]')); });
  });
  dash.draw('ask-cards', (el) => askCards(el));
  function askCards(el) {
    const idx = drAskIndex();
    if (!idx) {
      el.replaceChildren(...Array.from({ length: 6 }, () => { const d = document.createElement('div'); d.className = 'dr-card dr-ask-card dash-skeleton'; return d; }));
      return;
    }
    const qs = drAsk.suggest('', idx, { seed: askSeed, fixed: false, limit: 6 });
    el.replaceChildren(...qs.map((x) => {
      const p = drAsk.parse(x.text, idx);
      const hits = p.about ? [] : drAsk.run(p.conds, idx, { sort: p.sort });
      const said = drAsk.answer(p, hits, idx).map((y) => (typeof y === 'string' ? y : y.queen.name)).join('');
      const a = drLink('', { tab: 'queens', find: x.text }, 'dr-card dr-ask-card');
      a.textContent = '';
      const q = document.createElement('span'); q.className = 'dr-ask-q'; q.textContent = x.text.replace(/^./, (c) => c.toUpperCase());
      const ans = document.createElement('span'); ans.className = 'dr-ask-a'; ans.textContent = said;
      const more = document.createElement('span'); more.className = 'dr-ask-more';
      more.textContent = x.ranked ? 'See the ranking →' : x.n == null ? 'See the answer →' : `See ${x.n === 1 ? 'her' : `all ${drFmt(x.n)}`} →`;
      a.append(q, ans, more);
      return a;
    }));
  }
})();

// ---------- Airing now (the Overview): each season still airing, linked to its This week section.
// Names and episode counts only, never a result, so it is safe whatever the spoiler settings.
(function () {
  dash.draw('airing-now', (el) => {
    const s = dash.raw('seasons'), e = dash.raw('episodes');
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    if (e.status !== 'ok') dash.data('episodes');   // load it; the redraw comes when it arrives
    const airing = s.data.filter((r) => r.airing);
    if (!airing.length) { el.replaceChildren(); return; }
    const hidden = drHidden() || new Set();
    const today = new Date().toISOString().slice(0, 10);
    const mk = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
    const label = mk('span', 'dr-airing-label', 'Airing now');
    const list = mk('ul');
    airing.forEach((r) => {
      const aired = e.status === 'ok' ? e.data.filter((x) => x.season_id === r.season_id && x.air_date && x.air_date <= today).length : null;
      const a = drLink('', { tab: 'seasons', season: r.season_id });
      a.href += '#this-week';
      a.append(mk('b', null, r.label), mk('span', null, `${aired ? `${aired} episode${aired > 1 ? 's' : ''} in · ` : ''}${hidden.has(r.season_id) ? 'this week’s chances, behind a spoiler warning' : 'this week’s chances'} →`));
      const li = mk('li'); li.append(a); list.append(li);
    });
    el.replaceChildren(label, list);
  });
})();

