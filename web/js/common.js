// Shared helpers: tabs, links between tabs, lookups, tables, the track-record grid, tooltips.
// Loaded after runtime.js and before the tab scripts.

(function () {
  const fmt = d3.format(',');
  window.drFmt = fmt;
  window.drPct = d3.format('.0%');

  // ---------- pages and the menu
  // every page (the ?tab= value) and its name; the menu groups them (MENU), the brand opens the Overview
  const TABS = [['overview', 'Overview'], ['franchises', 'Franchises'], ['seasons', 'Seasons'], ['queens', 'Queens'],
    ['songs', 'Songs & artists'], ['places', 'Places'], ['records', 'Records'], ['stories', 'Stories'],
    ['models', 'Models'], ['plain', 'Models, in plain words'], ['whatif', 'What if?'], ['trends', 'The show over time'], ['connections', 'How it all connects'], ['data', 'Data']];
  // [label, [tab or {href}, name, what it is, hash?]...]; Stories lists the stories themselves (window.drStories)
  const MENU = [
    ['Explore', [
      ['franchises', 'Franchises', "Every country's Drag Race, season by season"],
      ['seasons', 'Seasons', 'Casts, episodes and track records'],
      ['queens', 'Queens', "Every queen's record, A to Z"],
      ['songs', 'Songs & artists', 'What they lip synced to, and when it came out'],
      ['places', 'Places', 'Where the queens come from, on a map'],
      ['records', 'Records', 'The most wins, lip syncs and seasons'],
    ]],
    ['Stories', 'stories'],
    ['Analysis', [
      ['models', 'Models', 'What predicts a win, and how sure we can be'],
      ['plain', 'Models, in plain words', 'What a chance, an interval and log-odds mean; no statistics needed'],
      ['whatif', 'What if?', 'Change a result and replay the season'],
      ['trends', 'The show over time', 'Growth, cast sizes, comebacks, franchise by franchise'],
      ['connections', 'How it all connects', 'Degrees of separation between any two queens'],
    ]],
    ['Data & about', [
      ['data', 'Downloads', 'Every table as CSV, Parquet, DuckDB and RDF; free to reuse'],
      ['data', 'How to cite', 'A DOI on Zenodo for every release', 'cite'],
      ['data', 'Who’s behind this', 'Kalle Westerling, a drag historian, and how the site is made', 'who'],
      ['data', 'Who came before', 'Earlier Drag Race data projects this builds on, and those alongside', 'before'],
      [{ href: 'share/index.html' }, 'Every queen and season', 'A plain page for each, quick to load'],
      [{ href: 'feed.xml' }, "What's new", 'A feed of each refresh, never spoilers'],
    ]],
  ];
  window.drTab = () => {
    const p = dash.params();
    // song and artist pages live on Songs & artists (older links said tab=overview)
    if ((p.song || p.artist) && (!p.tab || p.tab === 'overview')) return 'songs';
    if (TABS.some(([k]) => k === p.tab)) return p.tab;
    if (p.story) return 'stories';
    if (p.season) return 'seasons';
    if (p.queen) return 'queens';
    if (p.franchise) return 'franchises';
    return 'overview';
  };
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // a link from the menu: within the site (keeps the reader's other choices, like their spoiler settings), or a plain file
  const menuLink = (to, name, what, hash, tab) => {
    const a = typeof to === 'string' ? drLink('', { tab: to }) : Object.assign(mk('a'), { href: to.href });
    if (hash) a.href += `#${hash}`;
    a.className = 'dr-mm-item';
    a.append(mk('b', null, name));
    if (what) a.append(mk('span', null, what));
    if (typeof to === 'string' && to === tab && !hash) a.setAttribute('aria-current', 'page');
    return a;
  };
  const closeMenus = (nav, except) => nav.querySelectorAll('.dr-mm-top[aria-expanded="true"]').forEach((b) => { if (b !== except) b.setAttribute('aria-expanded', 'false'); });
  dash.draw('tabs', (nav) => {
    const tab = drTab();
    document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    const stories = window.drStories || [];
    nav.replaceChildren(...MENU.map(([label, items], gi) => {
      const g = mk('div', 'dr-mm-group');
      if (typeof items === 'string') {   // Stories: the stories page, then each story
        items = [[items, 'All stories', 'Guided walks through the data, step by step'],
          ...stories.map((st) => [{ story: st.id }, st.title, null])];
      }
      const here = items.some(([to]) => to === tab || (to && to.story && tab === 'stories'));
      const btn = mk('button', 'dr-mm-top', label);
      btn.type = 'button';
      btn.id = `dr-mm-b${gi}`;
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-controls', `dr-mm-p${gi}`);
      if (here) btn.classList.add('dr-mm-here');
      const panel = mk('div', 'dr-mm-panel');
      panel.id = `dr-mm-p${gi}`;
      const ul = mk('ul');
      items.forEach(([to, name, what, hash]) => {
        const li = mk('li');
        li.append(to && to.story ? (() => { const a = drLink('', { tab: 'stories', story: to.story }); a.className = 'dr-mm-item'; a.append(mk('b', null, name)); if (dash.params().story === to.story) a.setAttribute('aria-current', 'page'); return a; })()
          : menuLink(to, name, what, hash, tab));
        ul.append(li);
      });
      panel.append(ul);
      g.append(btn, panel);
      return g;
    }));
    if (!nav._wired) {
      nav._wired = true;
      nav.addEventListener('click', (e) => {
        const b = e.target.closest('.dr-mm-top');
        if (b) { const open = b.getAttribute('aria-expanded') !== 'true'; closeMenus(nav, b); b.setAttribute('aria-expanded', String(open)); return; }
        if (e.target.closest('a')) closeMenus(nav);
      });
      document.addEventListener('click', (e) => { if (!nav.contains(e.target) && !e.target.closest('.dr-menu-btn')) closeMenus(nav); });
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const open = nav.querySelector('.dr-mm-top[aria-expanded="true"]');
        if (open) { closeMenus(nav); open.focus(); }
      });
    }
    const label = TABS.find(([k]) => k === tab)[1];
    // the page's title names what it shows (a queen, a season, a song), for tabs, bookmarks and search engines
    const p = dash.params();
    const what = (() => {
      if (tab === 'queens' && p.queen) { const c = dash.peek('careers'); const q = c && c.status === 'ok' && c.data.find((r) => r.queen_id === p.queen); return q ? q.name : null; }
      if (tab === 'seasons' && p.season) { const s = dash.peek('seasons'); const r = s && s.status === 'ok' && s.data.find((x) => x.season_id === p.season); return r ? `${r.label}${p.episode ? `, episode ${p.episode}` : ''}` : null; }
      if (tab === 'queens' && p.find) return `“${p.find}”`;
      if (tab === 'songs' && (p.song || p.artist)) return (p.song || p.artist).split('--')[0].replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
      return null;
    })();
    document.title = what ? `${what} · The Werkroom` : tab === 'overview' ? 'The Werkroom: Drag Race in Data' : `${label} · The Werkroom`;
  });

  // ---------- the menu button (small screens): the groups fold into a list under the bar
  const NARROW = '(max-width: 860px)';
  dash.draw('menu-toggle', (btn) => {
    const top = btn.closest('.dr-top'), nav = document.getElementById('dr-tabs-nav');
    const label = TABS.find(([k]) => k === drTab())[1];
    btn.setAttribute('aria-label', `Menu (now: ${label})`);
    if (btn._wired) return;
    btn._wired = true;
    const set = (open) => {
      top.classList.toggle('dr-menu-open', open); btn.setAttribute('aria-expanded', String(open));
      // on a phone the menu opens with the group of the page you're on unfolded
      if (open) { const here = nav.querySelector('.dr-mm-here') || nav.querySelector('.dr-mm-top'); closeMenus(nav, here); here.setAttribute('aria-expanded', 'true'); here.focus(); }
    };
    btn.addEventListener('click', () => set(!top.classList.contains('dr-menu-open')));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && top.classList.contains('dr-menu-open')) { set(false); btn.focus(); } });
    document.addEventListener('click', (e) => { if (top.classList.contains('dr-menu-open') && !top.contains(e.target)) set(false); });
    window.matchMedia(NARROW).addEventListener('change', (m) => { if (!m.matches) set(false); });
  });

  // the top bar's height, for things that stick just under it (--dr-top-h)
  {
    const top = document.querySelector('.dr-top');
    if (top && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--dr-top-h', `${Math.round(top.getBoundingClientRect().height)}px`)).observe(top);
  }

  // ---------- links between tabs
  window.drLink = (text, params, cls) => {
    const a = document.createElement('a');
    a.href = '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString();
    a.dataset.nav = '';
    if (cls) a.className = cls;
    a.textContent = text;
    return a;
  };
  window.drQueenLink = (id, name) => (id ? drLink(name, { tab: 'queens', queen: id }) : document.createTextNode(name || '–'));
  // short: drop the franchise name where the context already gives it ("Season 2")
  window.drSeasonLink = (sid, short) => drLink(short ? drSeasonShort(sid) : drSeasonLabel(sid), { tab: 'seasons', season: sid });
  window.drFranchiseLink = (fid, name) => drLink(name, { tab: 'franchises', franchise: fid });

  // ---------- lookups (cached per loaded dataset)
  const cache = new WeakMap();
  const memo = (arr, key, make) => {
    let m = cache.get(arr); if (!m) { m = {}; cache.set(arr, m); }
    if (!(key in m)) m[key] = make();
    return m[key];
  };
  window.drBy = (id, field) => {
    const d = dash.data(id);
    return d.status === 'ok' ? memo(d.data, 'by:' + field, () => new Map(d.data.map((r) => [r[field], r]))) : new Map();
  };
  window.drGroup = (id, field) => {
    const d = dash.data(id);
    return d.status === 'ok' ? memo(d.data, 'group:' + field, () => d3.group(d.data, (r) => r[field])) : new Map();
  };
  window.drSeasonLabel = (sid) => {
    const s = drBy('seasons', 'season_id').get(sid);
    return s ? s.label : sid;
  };
  // a franchise's name, short: "RuPaul's Drag Race" -> "US", "Canada's Drag Race: Canada vs. the World" -> "Canada vs the World"
  window.drFranchiseShort = (n) => n.replace(/^RuPaul's /, '').replace(/^Canada's Drag Race: /, '').replace(/^Canada's Drag Race/, 'Canada')
    .replace(/^Drag Race: /, '').replace(/^Drag Race (Philippines|México): /, '').replace(/^Drag Race /, '').replace(/ vs\. the World$/i, ' vs the World').replace(/^Drag Race$/, 'US');
  // a season, short with its franchise: "US 6", "All Stars 4", "UK vs the World 1"
  window.drSeasonTag = (sid) => {
    const s = drBy('seasons', 'season_id').get(sid);
    if (!s) return sid;
    return `${drFranchiseShort(s.franchise)}${s.number != null ? ` ${s.number}` : ''}`;
  };
  window.drSeasonShort = (sid) => {
    const s = drBy('seasons', 'season_id').get(sid);
    if (!s) return sid;
    const rest = s.label.replace(s.franchise, '').trim();
    return rest ? rest[0].toUpperCase() + rest.slice(1) : s.label;
  };
  // the search's index (ask-engine.js) over the page's datasets, spoiler-filtered; null while
  // they load (asking for them starts the load); remade when the data or the filter change
  let askIdx = null, askKey = null;
  window.drAskIndex = () => {
    const ids = ['careers', 'season_records', 'lipsyncs', 'seasons', 'track_records', 'episodes'];
    // the models' datasets: not waited for, and only asked for when a question is being answered
    // or the search is open (the Overview's starters and the judges' links don't need them, and
    // they are 250 KB); otherwise used if already loaded. The index is remade when they come.
    const extra = ['lipsync_ratings', 'strongest_queens', 'frontrunners', 'upsets', 'roles'];
    if (drReady(...ids) !== 'ok') return null;
    const panel = document.getElementById('ask-panel');
    const want = !!dash.params().find || (panel && !panel.hidden);
    const opt = extra.map((id) => { const d = want ? dash.data(id) : dash.peek(id); return d.status === 'ok' ? d.data : undefined; });
    const key = [...ids.map((id) => dash.data(id).data), ...opt];
    if (!askIdx || key.some((d, i) => d !== askKey[i])) {
      askIdx = drAsk.index({ careers: key[0], records: key[1], lipsyncs: key[2], seasons: key[3], track: key[4], episodes: key[5],
        ratings: opt[0], strongest: opt[1], fronts: opt[2], upsets: opt[3], roles: opt[4] });
      askKey = key;
    }
    return askIdx;
  };
  window.drReady = (...ids) => {
    const st = ids.map((id) => dash.data(id).status);
    return st.includes('error') ? 'error' : st.every((s) => s === 'ok') ? 'ok' : 'loading';
  };
  window.drMessage = (el, status, what) => {
    el.querySelectorAll(':scope > .dr-error, :scope > .dr-note').forEach((n) => n.remove());
    if (status === 'error') { const p = document.createElement('p'); p.className = 'dr-error'; p.textContent = `${what} could not be loaded.`; el.append(p); }
    if (status === 'loading') { const p = document.createElement('p'); p.className = 'dr-muted dr-note'; p.textContent = 'Loading…'; el.append(p); }
  };
  window.drRankText = (rank) => {
    if (rank == null) return '–';
    const n = Math.round(+rank);
    if (n === 1) return 'Winner';
    const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  // ---------- careers and headline counts, summed from per-season rows (so seasons hidden
  // as spoilers drop out; with nothing hidden they equal careers.json and summary.json)
  dash.calc('careers', {
    inputs: ['career_seasons'],
    fn: (rows) => {
      const out = d3.groups(rows, (r) => r.queen_id).flatMap(([queen_id, all]) => {
        const rs = all.filter((r) => r.cast);   // seasons she was cast in
        if (!rs.length) return [];
        const ranks = rs.map((r) => r.final_rank).filter((v) => v != null);
        const sum = (k) => d3.sum(rs, (r) => r[k]);
        return {
          queen_id, name: rs[0].name, n_seasons: rs.length, n_franchises: new Set(rs.map((r) => r.franchise_id)).size,
          best_rank: ranks.length ? Math.min(...ranks) : null, n_titles: rs.filter((r) => r.is_winner).length,
          challenge_wins: sum('challenge_wins'), bottoms: sum('bottoms'),
          lipsync_wins: d3.sum(all, (r) => r.lipsync_wins), lipsync_losses: d3.sum(all, (r) => r.lipsync_losses),
          seasons: rs.map((r) => r.season_id).join(' '),
        };
      });
      return out.sort((a, b) => b.n_seasons - a.n_seasons || b.challenge_wins - a.challenge_wins);
    },
  });
  dash.calc('summary', {
    inputs: ['seasons', 'careers'],
    fn: (seasons, careers) => {
      const years = seasons.map((s) => +String(s.premiere_date).slice(0, 4));
      return [{
        seasons: seasons.length, franchises: new Set(seasons.map((s) => s.franchise_id)).size, queens: careers.length,
        episodes: d3.sum(seasons, (s) => s.n_episodes), lipsyncs: d3.sum(seasons, (s) => s.n_lipsyncs),
        first_year: d3.min(years), last_year: d3.max(years),
        multi_franchise_queens: careers.filter((c) => c.n_franchises > 1).length,
      }];
    },
  });

  // ---------- current choices (from the URL, with defaults)
  window.drSeason = () => {
    const s = dash.data('seasons');
    if (s.status !== 'ok') return null;
    const p = dash.params().season;
    if (p && s.data.some((r) => r.season_id === p)) return p;
    const done = s.data.filter((r) => r.franchise_id === 'us' && r.winner);
    return (done[done.length - 1] || s.data[0]).season_id;
  };
  window.drFranchise = () => {
    const s = dash.data('seasons');
    if (s.status !== 'ok') return null;
    const p = dash.params().franchise;
    return p && s.data.some((r) => r.franchise_id === p) ? p : 'us';
  };
  // an old address (an id that changed: share/moved.json, kept by hand) opens the new one; only
  // asked for when the address names a queen, song or artist, once per page load
  (() => {
    const p = new URLSearchParams(location.search);
    const asks = [['queen', 'q'], ['song', 'song'], ['artist', 'artist']].filter(([k]) => p.get(k));
    if (!asks.length) return;
    fetch('share/moved.json').then((r) => (r.ok ? r.json() : {})).then((moved) => {
      const next = {};
      for (const [k, dir] of asks) {
        const to = moved[`${dir}/${p.get(k)}.html`];
        if (to) next[k] = to.slice(dir.length + 1, -5);
      }
      if (Object.keys(next).length) dash.setParams(next);
    }).catch(() => {});
  })();
  window.drQueen = () => {
    const c = dash.data('careers');
    if (c.status !== 'ok') return null;
    const p = dash.params().queen;
    if (p && c.data.some((r) => r.queen_id === p)) return p;
    return null;   // no queen asked for: the Queens tab shows its index (queen-index in queen.js)
  };
  // a random queen, among those with a photo (the index's "A random queen")
  window.drRandomQueen = () => {
    const c = dash.data('careers'); if (c.status !== 'ok' || !c.data.length) return null;
    const f = dash.data('queen_images');
    const faces = f.status === 'ok' ? new Set(f.data.map((r) => r.queen_id)) : null;
    const pool = c.data.filter((r) => !faces || faces.has(r.queen_id));
    const from = pool.length ? pool : c.data;
    return from[Math.floor(Math.random() * from.length)].queen_id;
  };

  // ---------- songs and artists: a page for each on the Overview tab (?song=… or ?artist=…),
  // keyed by a slug of the song and its artist ("toxic--britney-spears") or of the artist
  window.drSlug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // by the lead artist, so "RuPaul" and "RuPaul ft. Myah Marie" are one "Adrenaline"
  window.drSongKey = (song, artist) => `${drSlug(song)}--${drSlug((drArtists(artist)[0]) || '')}`;
  // the artists in a credit: "Lady Gaga & Beyoncé" -> both; "Cher" -> Cher
  window.drArtists = (artist) => {
    const a = String(artist || '').trim(); if (!a) return [];
    return [...new Set(a.split(/\s*(?:,|&| and | ft\.? | feat\.? | featuring | x | with | vs\.? )\s*/i).map((x) => x.trim()).filter(Boolean))];
  };
  window.drSongLink = (song, artist) => drLink(String(song).trim(), { tab: 'songs', song: drSongKey(song, artist), artist: null });
  // the song in words, linked: “Toxic” by Britney Spears (each artist linked too)
  window.drSongCredit = (song, artist, quotes = true) => {
    const span = document.createElement('span');
    if (!song) { span.textContent = '–'; return span; }
    const t = String(song).trim(); const a = drSongLink(quotes ? `“${t}”` : t, artist); span.append(a);
    if (artist) span.append(' by ', drArtistCredit(artist));
    return span;
  };
  // a credit as written, each artist's name in it a link to her page
  window.drArtistCredit = (artist) => {
    const span = document.createElement('span');
    if (!artist) { span.textContent = '–'; return span; }
    let rest = artist;
    for (const n of drArtists(artist)) {
      const i = rest.indexOf(n); if (i < 0) continue;
      if (i) span.append(rest.slice(0, i));
      span.append(drLink(n, { tab: 'songs', artist: drSlug(n), song: null })); rest = rest.slice(i + n.length);
    }
    if (rest) span.append(rest);
    return span;
  };

  // ---------- official YouTube videos (data/videos/, tools/youtube/videos.py): linked, never
  // embedded, so a page doesn't load YouTube until the reader chooses to watch
  // one file per season (data/videos/<season_id>.json), loaded when a page needs it, and an index
  // of the seasons whose videos name each queen (data/videos/index.json)
  const vidIdx = new Map();   // season -> {rows, idx}
  const seasonIdx = (sid) => {
    const d = dash.data(`videos/${sid}`);
    if (d.status === 'loading') return undefined;
    if (d.status !== 'ok') return null;
    const c = vidIdx.get(sid);
    if (c && c.rows === d.data) return c.idx;
    const ch = (d.meta && d.meta.channels) || [];
    const add = (m, k, v) => { if (k == null) return; const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
    const byQueen = new Map(), bySeason = new Map(), byEp = new Map(), byLs = new Map();
    d.data.forEach((r) => {
      const v = { id: r.v, title: r.t, channel: ch[r.c] || '', date: r.d, season_id: r.season_id, episode: r.e ?? null, lipsync_id: r.l || null };
      (r.q || []).forEach((q) => add(byQueen, q, v));
      if (r.s) add(bySeason, r.season_id, v);
      if (r.s && r.e != null) add(byEp, `${r.season_id}:${r.e}`, v);
      if (r.l) add(byLs, r.l, v);
    });
    const idx = { byQueen, bySeason, byEp, byLs };
    vidIdx.set(sid, { rows: d.data, idx });
    return idx;
  };
  // the videos of some seasons, merged: {byQueen, bySeason, byEp, byLs}; null while any is loading.
  // A season with no file (no video names it) or a hidden one simply adds nothing.
  window.drVideos = (sids) => {
    // only the seasons that have a file (the index lists them), so none is asked for in vain
    const ix = dash.data('videos/index');
    if (ix.status === 'loading') return null;
    const have = new Set((ix.meta && ix.meta.seasons) || []);
    const parts = [...new Set(sids || [])].filter((s) => have.has(s)).map(seasonIdx);
    if (parts.some((x) => x === undefined)) return null;
    const out = { byQueen: new Map(), bySeason: new Map(), byEp: new Map(), byLs: new Map() };
    parts.filter(Boolean).forEach((p) => Object.keys(out).forEach((k) => p[k].forEach((v, key) => out[k].set(key, [...(out[k].get(key) || []), ...v]))));
    // newest first, as each file is (merging seasons would otherwise order them by season)
    Object.values(out).forEach((m) => m.forEach((vs) => vs.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))));
    return out;
  };
  // the seasons whose videos name a queen; null while the index loads
  window.drVideoSeasons = (qid) => {
    const d = dash.data('videos/index');
    if (d.status === 'loading') return null;
    if (d.status !== 'ok') return [];
    const r = d.data.find((x) => x.queen_id === qid);
    return r ? r.seasons.split(' ').filter(Boolean) : [];
  };
  // a lip sync's season, from its id (us-05-e03-04 → us-05)
  const lsSeason = (id) => String(id).replace(/-e\d+-\d+$/, '');
  const ytUrl = (id) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
  // ▶ Watch: the lip sync's clip, if an official channel has one
  window.drClip = (lipsyncId) => {
    const V = drVideos([lsSeason(lipsyncId)]); const vs = V && V.byLs.get(lipsyncId);
    if (!vs) return null;
    const a = document.createElement('a'); a.className = 'dr-clip'; a.href = ytUrl(vs[vs.length - 1].id); a.target = '_blank'; a.rel = 'noopener';
    a.textContent = '▶ Watch'; a.title = `${vs[vs.length - 1].title} (${vs[vs.length - 1].channel}, on YouTube)`;
    a.setAttribute('aria-label', `Watch the lip sync on YouTube: ${vs[vs.length - 1].title}`);
    const s = document.createElement('span'); s.className = 'dr-clip-wrap'; s.append(' ', a); return s;
  };
  // a list of videos, newest first, the first few shown and a button for the rest
  window.drVideoList = (vs, first = 6) => {
    const wrap = document.createElement('div'); wrap.className = 'dr-videos';
    const ul = document.createElement('ul'); ul.className = 'dr-video-list';
    const fmt = (x) => new Date(x).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    const item = (v) => {
      const li = document.createElement('li');
      const a = document.createElement('a'); a.href = ytUrl(v.id); a.target = '_blank'; a.rel = 'noopener'; a.textContent = v.title;
      const m = document.createElement('span'); m.className = 'dr-muted'; m.textContent = ` ${v.channel} · ${fmt(v.date)}${v.lipsync_id ? ' · lip sync' : ''}`;
      li.append(a, m); return li;
    };
    const seen = new Set(); const list = vs.filter((v) => !seen.has(v.id) && seen.add(v.id));
    list.slice(0, first).forEach((v) => ul.append(item(v)));
    wrap.append(ul);
    if (list.length > first) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'dr-btn'; b.textContent = `Show all ${list.length}`;
      b.addEventListener('click', () => { list.slice(first).forEach((v) => ul.append(item(v))); b.remove(); });
      wrap.append(b);
    }
    return wrap;
  };
  // a section's videos: the list, or a line saying there are none
  // vs: the videos, or null while they load
  window.drVideoSection = (el, vs, none) => {
    const st = vs === null ? 'loading' : 'ok';
    if (st !== 'ok') { el.replaceChildren(); const p = document.createElement('p'); p.className = 'dr-muted'; p.textContent = st === 'error' ? 'The videos could not be loaded.' : 'Loading videos…'; el.append(p); return; }
    if (!vs || !vs.length) { const p = document.createElement('p'); p.className = 'dr-muted'; p.textContent = none; el.replaceChildren(p); return; }
    el.replaceChildren(drVideoList(vs));
  };

  // ---------- sharing: a button that shares a link (the phone's share sheet where there is
  // one, else copies it). A queen or a season shares its own small page (web/share/, made by
  // tools/share-card/pages.py), which previews with her or its card and sends readers on.
  window.drShareUrl = (kind, id) => {
    const base = location.origin + location.pathname.replace(/[^/]*$/, '');
    return kind && id ? `${base}share/${({ queen: 'q', season: 's', pair: 'c' })[kind]}/${encodeURIComponent(id)}.html` : location.href;
  };
  // Elsewhere: a queen's or a season's pages on other sites (Wikipedia, Wikidata, Fandom, IMDb,
  // social accounts; data/elsewhere.json, from external_links), as one row of links
  const AT = new Set(['Instagram', 'TikTok', 'X', 'YouTube']);
  window.drElsewhere = (el, subject, id) => {
    const d = dash.data('elsewhere');
    const rows = d.status === 'ok' && id ? d.data.filter((r) => r.s === subject && r.id === id) : [];
    if (!rows.length) { el.replaceChildren(); return; }
    const list = document.createElement('ul');
    rows.forEach((r) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = r.url; a.rel = 'noopener';
      a.append(r.site);
      if (r.handle) {
        const h = document.createElement('span'); h.className = 'dr-elsewhere-handle';
        h.textContent = ` ${AT.has(r.site) ? '@' : ''}${r.handle}`;
        a.append(h);
      }
      li.append(a); list.append(li);
    });
    const label = document.createElement('span'); label.className = 'dr-elsewhere-label'; label.textContent = 'Elsewhere';
    el.replaceChildren(label, list);
  };
  dash.draw('queen-elsewhere', (el) => drElsewhere(el, 'queen', drQueen()));
  dash.draw('season-elsewhere', (el) => drElsewhere(el, 'season', drSeason()));

  window.drShareButton = (url, title, label = 'Share') => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dr-btn dr-share';
    const say = (t) => { b.textContent = t; };
    say(label); b.setAttribute('aria-label', `${label}: ${title}`);
    const live = document.createElement('span'); live.className = 'dr-sr'; live.setAttribute('aria-live', 'polite');
    b.onclick = async () => {
      const coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      if (navigator.share && coarse) {
        try { await navigator.share({ title: `${title} · The Werkroom`, url }); } catch (e) { /* closed */ }
        return;
      }
      try { await navigator.clipboard.writeText(url); say('Link copied'); live.textContent = 'Link copied'; }
      catch (e) { window.prompt('Copy this link:', url); }
      setTimeout(() => { say(label); live.textContent = ''; }, 2000);
    };
    const wrap = document.createElement('span'); wrap.className = 'dr-share-wrap'; wrap.append(b, live);
    return wrap;
  };
  dash.draw('share', (el) => {
    const kind = el.dataset.share;
    if (kind === 'queen') {
      const q = drQueen() && drBy('careers', 'queen_id').get(drQueen());
      el.replaceChildren(...(q ? [drShareButton(drShareUrl('queen', q.queen_id), q.name)] : []));
    } else if (kind === 'season') {
      const sid = drSeason(); const ep = dash.params().episode;
      if (!sid) { el.replaceChildren(); return; }
      // an episode has no card of its own: its link, as it is
      el.replaceChildren(ep ? drShareButton(location.href, `${drSeasonLabel(sid)}, episode ${ep}`, 'Share this episode') : drShareButton(drShareUrl('season', sid), drSeasonLabel(sid)));
    }
  });

  // ---------- tables: drTable(tableEl, rows, cols, {sort, dir, limit, empty})
  // cols: [{key, label, num, cell(r) -> string | Node, sortValue(r)}]; click a header to sort.
  window.drTable = (table, rows, cols, opts = {}) => {
    const state = table._sort || { key: opts.sort, dir: opts.dir || -1 };
    const col = cols.find((c) => c.key === state.key);
    let sorted = rows;
    if (col) {
      const v = col.sortValue || ((r) => r[col.key]);
      sorted = [...rows].sort((a, b) => {
        const x = v(a), y = v(b);
        if (x == null && y == null) return 0;
        if (x == null) return 1;
        if (y == null) return -1;
        return (typeof x === 'string' ? x.localeCompare(y) : x - y) * state.dir;
      });
    }
    if (opts.limit) sorted = sorted.slice(0, opts.limit);
    const thead = document.createElement('thead'); const hr = document.createElement('tr');
    cols.forEach((c) => {
      const th = document.createElement('th'); th.scope = 'col';
      if (c.num) th.className = 'num';
      if (c.nosort) { th.textContent = c.label; } else {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'dr-sort';
        b.textContent = c.label + (state.key === c.key ? (state.dir > 0 ? ' ↑' : ' ↓') : '');
        th.setAttribute('aria-sort', state.key === c.key ? (state.dir > 0 ? 'ascending' : 'descending') : 'none');
        b.onclick = () => {
          table._sort = { key: c.key, dir: state.key === c.key ? -state.dir : (c.num ? -1 : 1) };
          dash.setParams({});
        };
        th.append(b);
      }
      hr.append(th);
    });
    thead.append(hr);
    const tb = document.createElement('tbody');
    if (!sorted.length && opts.empty) {
      const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols.length;
      td.className = 'dr-muted'; td.textContent = opts.empty; tr.append(td); tb.append(tr);
    }
    sorted.forEach((r) => {
      const tr = document.createElement('tr');
      cols.forEach((c) => {
        const td = document.createElement('td'); if (c.num) td.className = 'num';
        const v = c.cell ? c.cell(r) : r[c.key];
        if (v instanceof Node) td.append(v); else td.textContent = v == null || v === '' ? '–' : (typeof v === 'number' ? fmt(v) : v);
        tr.append(td);
      });
      tb.append(tr);
    });
    table.replaceChildren(thead, tb);
  };

  // ---------- settings: a dialog from the top bar (theme here; spoilers in spoilers.js).
  // The theme choice itself lives in index.html's <head>.
  const THEMES = [['auto', 'Auto', 'follows your device'], ['light', 'Light', ''], ['dark', 'Dark', '']];
  const settings = () => document.getElementById('dr-settings');
  dash.draw('settings-open', (btn) => {
    const d = settings();
    if (!d || typeof d.showModal !== 'function') { btn.hidden = true; return; }
    btn.onclick = () => { d.showModal(); btn.setAttribute('aria-expanded', 'true'); };
    if (!d._wired) {
      d._wired = true;
      d.addEventListener('close', () => { btn.setAttribute('aria-expanded', 'false'); btn.focus(); });
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });   // a click on the backdrop
    }
  });
  dash.draw('settings-theme', (box) => {
    if (!window.drTheme) { box.replaceChildren(); return; }
    const c = drTheme.choice();
    const h = document.createElement('h3'); h.textContent = 'Colour theme';
    const fs = document.createElement('fieldset'); fs.className = 'dr-set-radios dr-set-row';
    const lg = document.createElement('legend'); lg.className = 'dr-sr'; lg.textContent = 'Colour theme'; fs.append(lg);
    THEMES.forEach(([v, t, says]) => {
      const l = document.createElement('label'); const i = document.createElement('input');
      i.type = 'radio'; i.name = 'dr-set-theme'; i.value = v; i.checked = c === v; i.onchange = () => drTheme.set(v);
      l.append(i, ` ${t}`); if (says) l.append(Object.assign(document.createElement('span'), { className: 'dr-muted', textContent: ` (${says})` }));
      fs.append(l);
    });
    box.replaceChildren(h, fs);
  });
  document.addEventListener('dr-themechoice', () => dash.setParams({}));   // redraw the dialog

  // ---------- portraits: her picture from Wikimedia Commons (via Wikidata) in a circle, or
  // her initials; a ring of shimmering gold if she has won a season. The credit the
  // licence asks for is on her page (drPhotoCredit), and in each picture's tooltip.
  window.drFace = (qid) => {
    const d = dash.data('queen_images');
    return d.status === 'ok' ? drBy('queen_images', 'queen_id').get(qid) || null : null;
  };
  window.drInitials = (name) => (name || '?').replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  // a shimmer's own start and speed, from a hash of a key (a queen, a tile's label): neighbours start
  // out of step and drift further apart, and the same thing keeps its phase when the page redraws
  window.drSheen = (el, key, base = 4.5) => {
    let h = 2166136261;
    for (const ch of String(key)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
    h >>>= 0;
    const dur = base * (0.85 + ((h & 1023) / 1023) * 0.4);   // 85% to 125% of the base
    el.style.setProperty('--sheen-dur', `${dur.toFixed(2)}s`);
    el.style.setProperty('--sheen-delay', `-${((((h >>> 10) & 1023) / 1023) * dur).toFixed(2)}s`);
    return el;
  };
  // opts.gold: whether to give the gold ring (default: she has won any season)
  window.drPortrait = (qid, name, size = 'sm', opts = {}) => {
    const face = drFace(qid);
    const c = (dash.data('careers').data || []).find((r) => r.queen_id === qid);
    const gold = opts.gold ?? !!(c && c.n_titles);
    const el = document.createElement('span');
    el.className = `dr-face dr-face-${size}` + (gold ? ' dr-face-gold' : '');
    if (gold) drSheen(el, qid);
    if (face && face.thumb_url) {
      const img = document.createElement('img');
      img.src = face.thumb_url; img.loading = 'lazy'; img.decoding = 'async';
      img.alt = size === 'lg' ? `Photo of ${name}` : '';
      img.title = `${name} · photo: ${(face.author || 'see Wikimedia Commons').replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '')}, ${face.license || ''}`;
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.remove(); el.dataset.initials = drInitials(name); };
      el.append(img);
    } else {
      el.dataset.initials = drInitials(name);
      el.setAttribute('aria-hidden', 'true');
    }
    return el;
  };
  // a face and her linked name, side by side (tables and lists); returns the wrapper, whose
  // second child is the span holding the link (for anything added after the name)
  window.drQueenFaced = (qid, name, size = 'sm', opts = {}) => {
    const wrap = document.createElement('span'); wrap.className = 'dr-with-face';
    const span = document.createElement('span'); span.append(drQueenLink(qid, name));
    wrap.append(drPortrait(qid, name, size, opts), span);
    return wrap;
  };
  window.drPhotoCredit = (qid) => {
    const face = drFace(qid);
    if (!face) return null;
    const frag = document.createDocumentFragment();
    const a = (href, text) => { if (!/^https?:\/\//.test(href || '')) return document.createTextNode(text);   // never another scheme (javascript:)
      const l = document.createElement('a'); l.href = href; l.textContent = text; l.rel = 'noopener'; return l; };
    // an author given only as a web address (a Flickr profile): the user name, linked
    const url = /^https?:\/\//.test(face.author || '') ? face.author : null;
    const who = url ? a(url, (url.replace(/\/+$/, '').split('/').pop() || url) + (/flickr\.com/.test(url) ? ' on Flickr' : '')) : face.author || 'unknown author';
    frag.append('Photo: ', who, ', ', a(face.license_url, face.license || 'licence on Commons'), ', via ', a(face.file_page_url, 'Wikimedia Commons'), '.');
    return frag;
  };

  // ---------- tiles: drTiles(el, [[label, value | Node], ...])
  // a value with a footnote: the text, then a "†" that carries the note for screen readers and hover
  window.drNoted = (text, note) => {
    const span = document.createElement('span'); span.append(text);
    if (note) {
      const m = document.createElement('sup'); m.className = 'dr-fn'; m.textContent = '†';
      m.title = note; m.setAttribute('aria-label', `Note: ${note}`); span.append(m);
    }
    return span;
  };

  // a third item, 'gold' | 'silver' | 'bronze', dresses the tile as a medal (a shimmering strip)
  window.drMetal = (rank) => ({ 1: 'gold', 2: 'silver', 3: 'bronze' })[Math.round(+rank)] || null;
  // a fourth item is a line of context under the number: how it compares, or what it is made of
  window.drTiles = (el, items) => {
    el.replaceChildren(...items.map(([label, value, metal, note]) => {
      const card = document.createElement('div'); card.className = 'dr-card' + (metal ? ` dr-medal dr-medal-${metal}` : '');
      if (metal) drSheen(card, label);
      const l = document.createElement('div'); l.className = 'dr-tile-label'; l.textContent = label;
      const v = document.createElement('div'); v.className = 'dr-tile-value' + (typeof value === 'string' && value.length > 8 ? ' dr-tile-text' : '');
      if (value instanceof Node) { v.classList.add('dr-tile-text'); v.append(value); } else v.textContent = value == null ? '–' : (typeof value === 'number' ? fmt(value) : value);
      card.append(l, v);
      if (note) { const n = document.createElement('div'); n.className = 'dr-tile-note'; n.textContent = note; card.append(n); }
      return card;
    }));
  };
  const ordinal = (n) => n + ((n % 100 >= 11 && n % 100 <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] || 'th');
  window.drOrdinal = ordinal;
  // where a value stands among others: "the most of 22 franchises", "joint 8th of 779 queens"
  // near the top, "as for 58% of queens" at the bottom (often 0), else "median 2 across 779 queens"
  window.drStanding = (values, v, noun) => {
    const xs = values.filter((x) => x != null && !Number.isNaN(+x)).map(Number);
    if (v == null || !xs.length) return '';
    const n = xs.length, above = xs.filter((x) => x > v).length, same = xs.filter((x) => x === v).length, below = n - above - same;
    const of = `of ${fmt(n)} ${noun}`;
    if (!above) return same > 1 ? `joint most ${of}` : `the most ${of}`;
    if (!below) return `as for ${drPct(same / n)} of ${noun}`;
    if (above < Math.max(10, n * 0.05)) return `${same > 1 ? 'joint ' : ''}${ordinal(above + 1)} ${of}`;
    return `median ${fmt(d3.median(xs))} across ${fmt(n)} ${noun}`;
  };

  // ---------- tooltips
  // Tooltips. With a mouse: shown on hover. On a touchscreen there is no hover, so a tap
  // shows the tip (and it stays until a tap elsewhere), and a mark that opens something
  // (tip.go) opens on the second tap, so the first one can say what it is.
  // a fixed tip would stay put while the page scrolls under it: hide them all on scroll
  // and on a tap or click outside any chart, or a move to another page of the site
  const hideTips = () => document.querySelectorAll('body > .dr-tip:not([hidden])').forEach((t) => { t.hidden = true; });
  window.addEventListener('scroll', hideTips, { passive: true, capture: true });
  window.addEventListener('popstate', hideTips);
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest || !e.target.closest('.dr-tip-host')) hideTips(); }, { capture: true });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('a[href], button')) setTimeout(hideTips); }, { capture: true });
  window.drTip = (host) => {
    // the tip lives on <body>, fixed to the window: inside the host, a scrolling box or a card
    // with overflow hidden (the track-record grid, tables, tiles) would cut it off
    let tip = host._drTipEl;
    if (!tip) { tip = document.createElement('div'); tip.className = 'dr-tip'; tip.hidden = true; document.body.appendChild(tip); host._drTipEl = tip; host.classList.add('dr-tip-host'); }
    if (!host._drTouch) {
      host._drTouch = { touch: false, target: null };
      host.addEventListener('pointerdown', (e) => {
        host._drTouch.touch = e.pointerType === 'touch';
        if (!host._drTouch.touch) return;
        const before = host._drTouch.target;
        if (e.target !== before) { tip.hidden = true; host._drTouch.target = null; }
        // a tap doesn't move: show the tip as if the finger had hovered
        e.target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerType: 'touch' }));
        host._drTouch.armed = before === e.target;   // second tap on the same mark
      }, { capture: true });
    }
    const st = host._drTouch;
    return {
      show(event, lines, opts = {}) {
        const all = lines.filter(Boolean);
        if (st.touch && opts.action) all.push(`Tap again to ${opts.action}`);
        // a line is text, or an element (a row with a swatch)
        tip.replaceChildren(...all.map((l, i) => { const e = document.createElement(i ? 'div' : 'b'); if (l instanceof Node) e.append(l); else e.textContent = l; return e; }));
        tip.hidden = false;
        if (st.touch) st.target = event.target;
        // beside the pointer, kept inside the window; above it when there's no room below
        const W = document.documentElement.clientWidth, H = window.innerHeight;
        const w = tip.offsetWidth, h = tip.offsetHeight;
        tip.style.left = Math.max(4, Math.min(event.clientX + 12, W - w - 4)) + 'px';
        tip.style.top = (event.clientY + 14 + h > H - 4 ? Math.max(4, event.clientY - h - 10) : event.clientY + 14) + 'px';
      },
      // on touch the finger "leaves" as it lifts: keep the tip until the next tap
      hide() { if (!st.touch) tip.hidden = true; },
      // open something from a mark: at once with a mouse, on the second tap on touch
      go(event, fn) { if (!st.touch || st.armed) fn(); },
    };
  };

  // ---------- placements: fills, ink and labels shared by every track-record view
  window.drPlacement = {
    order: ['win', 'high', 'safe', 'low', 'bottom', 'eliminated'],
    label: { win: 'Won the challenge', high: 'High', safe: 'Safe', low: 'Low', bottom: 'Bottom', eliminated: 'Eliminated',
             winner: 'Winner', runner_up: 'Runner-up', quit: 'Quit', withdrew: 'Withdrew', disqualified: 'Disqualified',
             returned: 'Returned', returned_lost: 'Lost the return', other: 'Other' },
    letter: { win: 'W', high: 'H', safe: 'S', low: 'L', bottom: 'B', eliminated: 'E', winner: '★', runner_up: 'R' },
    fill(p) {
      const blue = dash.colors[0], red = 'var(--cds-chart-status-critical)', bg = 'var(--color-bg)';
      return ({
        win: blue, winner: blue,
        high: `color-mix(in oklab, ${blue} 40%, ${bg})`,
        runner_up: `color-mix(in oklab, ${blue} 70%, ${bg})`,
        safe: 'var(--cds-chart-muted)',
        low: `color-mix(in oklab, ${red} 35%, ${bg})`,
        bottom: `color-mix(in oklab, ${red} 70%, ${bg})`,
        eliminated: red,
      })[p] || 'var(--color-border-line)';
    },
    ink(p) { return ['win', 'winner', 'eliminated', 'bottom', 'runner_up'].includes(p) ? '#ffffff' : 'var(--color-fg)'; },
  };
  dash.draw('placement-legend', (el) => {
    const items = ['win', 'high', 'safe', 'low', 'bottom', 'eliminated', 'winner', 'runner_up'];
    el.replaceChildren(...items.map((p) => {
      const s = document.createElement('span'); const sw = document.createElement('i');
      sw.className = 'dr-swatch'; sw.style.background = drPlacement.fill(p); sw.style.color = drPlacement.ink(p); sw.textContent = drPlacement.letter[p];
      s.append(sw, document.createTextNode(drPlacement.label[p])); return s;
    }));
  });

  // ---------- track-record grid: one row per group (a queen, or one of a queen's seasons)
  // groups: [{label, side, rs: [{episode, placement, letter}]}]
  // opts.openEp(episode): a column's number, and its cells, open that episode
  window.drGrid = (el, groups, aria, opts = {}) => {
    el.querySelectorAll('svg').forEach((n) => n.remove());
    if (!groups.length) return;
    const eps = [...new Set(groups.flatMap((g) => g.rs.map((r) => +r.episode)))].sort((a, b) => a - b);
    // label widths from a canvas in the labels' font: getComputedTextLength() gives 0 when the grid
    // is drawn while hidden (as on the way from the Queens index), and the names then ran under the cells
    const probe = d3.select(el).append('svg').attr('width', 0).attr('height', 0);
    const cs = getComputedStyle(probe.append('text').attr('class', 'dr-axis-label').node());
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;   // read before the probe goes (the style is live)
    probe.remove();
    const ctx = (drGrid._ctx = drGrid._ctx || document.createElement('canvas').getContext('2d'));
    ctx.font = font;
    const nameW = d3.max(groups, (g) => ctx.measureText(g.label || '').width) || 80;
    const sideW = d3.max(groups, (g) => ctx.measureText(g.side || '').width) || 0;
    const cell = Math.max(el.clientWidth < 560 ? 17 : 20, Math.min(30, (el.clientWidth - nameW - sideW - 24) / Math.max(1, eps.length)));
    const m = { t: 22, l: nameW + sideW + 20 };
    const W = m.l + eps.length * cell + 4, H = m.t + groups.length * cell + 4;
    const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H)
      .style('width', W + 'px').attr('role', opts.openEp ? 'group' : 'img').attr('aria-label', aria);   // a group when its episode numbers are links
    const heads = svg.append('g').selectAll('text').data(eps).join('text').attr('class', 'dr-axis-label' + (opts.openEp ? ' dr-grid-ep' : ''))
      .attr('x', (e, i) => m.l + i * cell + cell / 2).attr('y', 14).attr('text-anchor', 'middle')
      .style('font-size', cell < 20 ? '10px' : null).text((e) => e);
    if (opts.openEp) {
      // (no <title> hover text: it would join the visible number in the name, "1Open episode 1")
      heads.attr('tabindex', 0).attr('role', 'link').attr('aria-label', (e) => `Episode ${e}`)
        .on('click', (event, e) => opts.openEp(e))
        .on('keydown', (event, e) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); opts.openEp(e); } });
    }
    svg.append('g').selectAll('text').data(groups).join('text').attr('class', 'dr-axis-label')
      .attr('x', 0).attr('y', (g, i) => m.t + i * cell + cell / 2 + 4).text((g) => g.label);
    svg.append('g').selectAll('text').data(groups).join('text').attr('class', 'dr-axis-label')
      .attr('x', m.l - 8).attr('text-anchor', 'end').attr('y', (g, i) => m.t + i * cell + cell / 2 + 4).text((g) => g.side || '');
    const tip = drTip(el);
    groups.forEach((g, i) => {
      const row = svg.append('g');
      row.selectAll('rect').data(g.rs).join('rect')
        .attr('x', (r) => m.l + eps.indexOf(+r.episode) * cell + 1).attr('y', m.t + i * cell + 1)
        .attr('width', cell - 2).attr('height', cell - 2).attr('rx', 3)
        .style('fill', (r) => drPlacement.fill(r.placement))
        .on('pointermove', (event, r) => tip.show(event, [g.label, `Episode ${r.episode}: ${drPlacement.label[r.placement] || r.placement}`], opts.openEp ? { action: opts.action || 'open the episode' } : {}))
        .on('pointerleave', () => tip.hide())
        .on('click', (event, r) => { if (opts.openEp) tip.go(event, () => opts.openEp(+r.episode)); })
        .style('cursor', opts.openEp ? 'pointer' : null);
      row.selectAll('text').data(g.rs).join('text')
        .attr('x', (r) => m.l + eps.indexOf(+r.episode) * cell + cell / 2).attr('y', m.t + i * cell + cell / 2 + 4)
        .attr('text-anchor', 'middle').attr('pointer-events', 'none')
        .style('font-size', '10px').style('font-weight', 600).style('fill', (r) => drPlacement.ink(r.placement)).text((r) => r.letter);
    });
  };

  // ---------- lip sync results in words
  window.drLipsyncResult = (q) => ({
    won: 'won', lost: q.eliminated ? 'eliminated' : 'lost', tie_won: 'tie, both stay',
    tie_lost: q.eliminated ? 'tie, both out' : 'tie', no_result: 'performed',
  })[q.result] || q.result || '';

  // ---------- footer: when the data were built
  dash.draw('built-at', (el) => {
    const d = dash.raw('seasons');
    const at = d.status === 'ok' && d.meta && d.meta.data_built;
    el.textContent = at ? String(at).slice(0, 10) : '';
  });
})();

// which chance the frontrunners chart (models.js) and the what-if bars (whatif.js) show: ?chance=
(function () {
  // [param, field, in a sentence, on the switch]
  const CHANCES = [['win', 'p_win', 'winning', 'win'], ['finale', 'p_finale', 'reaching the finale', 'reach the finale'], ['out', 'p_out_next', 'going home next', 'go home next']];
  window.drChance = () => CHANCES.find(([k]) => k === dash.params().chance) || CHANCES[0];
  window.drChanceSwitch = (label) => {
    const wrap = document.createElement('div'); wrap.className = 'dr-controls';
    const l = document.createElement('span'); l.className = 'dr-muted'; l.textContent = label;
    const seg = document.createElement('span'); seg.className = 'dr-seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', label);
    const [cur] = drChance();
    CHANCES.forEach(([k, , , text]) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(k === cur));
      b.onclick = () => dash.setParams({ chance: k === 'win' ? null : k }); seg.append(b);
    });
    wrap.append(l, seg); return wrap;
  };
})();

// ---------- on phones: a link in a table or records list opens a summary sheet first,
// with a clear button to the page (a tap in a dense table is easy to make by mistake)
(function () {
  const touch = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const rows = (name) => { const d = dash.data(name); return d.status === 'ok' ? d.data : null; };
  const fmtDate = (x) => (x ? new Date(x).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '…');

  const facts = (params) => {
    if (params.season) {
      const s = (rows('seasons') || []).find((r) => r.season_id === params.season);
      if (!s) return null;
      return { title: s.label, open: 'Open the season', items: [
        ['Aired', `${fmtDate(s.premiere_date)} – ${fmtDate(s.finale_date)}`],
        ['Winner', s.winner || (s.airing ? 'Still airing' : '–')],
        ['Runner-up', s.runner_up || '–'],
        ['Miss Congeniality', s.miss_congeniality ? s.miss_congeniality + (s.miss_congeniality_note ? ' †' : '') : '–'],
        ['Queens · episodes', `${s.n_queens} · ${s.n_episodes}`],
        ['Lip syncs', String(s.n_lipsyncs)],
      ], note: s.miss_congeniality_note ? `† ${s.miss_congeniality_note}` : null };
    }
    if (params.queen) {
      const c = (rows('careers') || []).find((r) => r.queen_id === params.queen);
      if (!c) return null;
      const seasons = c.seasons.split(' ').map((sid) => drSeasonLabel(sid)).join(', ');
      return { title: c.name, queen: c.queen_id, open: 'Open her page', items: [
        ['Seasons', `${c.n_seasons}: ${seasons}`],
        ['Best placing', c.n_titles ? `Won ${c.n_titles === 1 ? 'once' : `${c.n_titles} times`}` : c.best_rank ? drRankText(c.best_rank) : '–'],
        ['Challenge wins', String(c.challenge_wins)],
        ['Lip syncs', `${c.lipsync_wins} won, ${c.lipsync_losses} lost`],
      ] };
    }
    if (params.franchise) {
      const ss = (rows('seasons') || []).filter((r) => r.franchise_id === params.franchise);
      if (!ss.length) return null;
      const years = ss.map((r) => +r.year);
      return { title: ss[0].franchise, open: 'Open the franchise', items: [
        ['Seasons', `${ss.length} (${Math.min(...years)}${Math.max(...years) > Math.min(...years) ? `–${Math.max(...years)}` : ''})`],
        ['Queens', String(d3.sum(ss, (r) => r.n_queens))],
        ['Latest winner', (ss.filter((r) => r.winner).pop() || {}).winner || '–'],
      ] };
    }
    return null;
  };

  window.drFacts = facts;
  let dlg;
  const sheet = (a, f) => {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'dr-sheet';
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });   // tap outside
      document.body.append(dlg);
    }
    const h = document.createElement('h3'); h.textContent = f.title;
    if (f.queen) { h.classList.add('dr-sheet-queen'); h.prepend(drPortrait(f.queen, f.title, 'md')); }
    const dl = document.createElement('dl');
    f.items.forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); });
    const go = document.createElement('a'); go.className = 'dr-sheet-go'; go.href = a.href; go.textContent = f.open + ' →';
    go.addEventListener('click', (e) => { e.preventDefault(); dlg.close(); dash.go(Object.fromEntries(new URL(a.href, location.href).searchParams)); });
    const close = document.createElement('button'); close.type = 'button'; close.className = 'dr-sheet-close'; close.textContent = 'Close';
    close.onclick = () => dlg.close();
    const parts = [h, dl];
    if (f.note) { const n = document.createElement('p'); n.className = 'dr-muted'; n.textContent = f.note; parts.push(n); }
    const actions = document.createElement('div'); actions.className = 'dr-sheet-actions'; actions.append(go, close);
    dlg.replaceChildren(...parts, actions);
    dlg.showModal();
    go.focus();
  };

  // capture phase: runs before the runtime's own link handling
  document.addEventListener('click', (e) => {
    if (!touch() || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    const a = e.target.closest && e.target.closest('.dr-table a[data-nav], .dr-card ol a[data-nav]');
    if (!a || (dlg && dlg.contains(a))) return;
    const f = facts(Object.fromEntries(new URL(a.href, location.href).searchParams));
    if (!f) return;   // nothing to summarise: follow the link
    e.preventDefault(); e.stopPropagation();
    sheet(a, f);
  }, true);
})();

// ---------- hover cards (desktop): what a linked queen, season or franchise is (the facts the
// phone sheet shows), or what a tile counts ([data-hint]); after a short pause, off on leaving
(function () {
  const hover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let card = null; let timer = null; let cur = null;
  const hide = () => {
    clearTimeout(timer);
    if (cur && cur.getAttribute('aria-describedby') === 'dr-hovercard') cur.removeAttribute('aria-describedby');
    cur = null; if (card) card.classList.remove('dr-on');
  };
  const place = (el) => {
    const r = el.getBoundingClientRect(); const w = card.offsetWidth; const h = card.offsetHeight;
    const x = Math.min(Math.max(8, r.left), innerWidth - w - 8); let y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 8);
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  const show = (el) => {
    let parts = null;
    if (el.dataset.hint) { const p = document.createElement('p'); p.textContent = el.dataset.hint; parts = [p]; }
    else {
      const f = window.drFacts && drFacts(Object.fromEntries(new URL(el.href, location.href).searchParams));
      if (!f) return;
      const h = document.createElement('h4'); h.textContent = f.title;
      if (f.queen) h.prepend(drPortrait(f.queen, f.title, 'sm'));
      const dl = document.createElement('dl');
      f.items.forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); });
      parts = [h, dl];
    }
    if (!card) { card = document.createElement('div'); card.className = 'dr-hovercard'; card.id = 'dr-hovercard'; card.setAttribute('role', 'tooltip'); document.body.append(card); }
    card.replaceChildren(...parts); place(el); card.classList.add('dr-on');
    if (!el.hasAttribute('aria-describedby')) el.setAttribute('aria-describedby', 'dr-hovercard');
  };
  const SEL = '.dr-card a[data-nav], a.dr-gallery-item[data-nav], [data-hint]';
  document.addEventListener('pointerover', (e) => {
    if (!hover()) return;
    const el = e.target.closest && e.target.closest(SEL);
    if (el === cur) return;
    hide(); if (!el) return;
    cur = el; timer = setTimeout(() => { if (cur === el && el.matches(':hover')) show(el); }, 280);
  });
  // scrolling hides a card showing (it would float off its link); a card due shows only if the
  // pointer is still on its link
  document.addEventListener('scroll', () => { if (card && card.classList.contains('dr-on')) hide(); }, { passive: true, capture: true });
  document.addEventListener('pointerdown', hide);
  // the keyboard: a card for the link or tile in focus (focus-visible: not after a click);
  // Escape puts it away
  document.addEventListener('focusin', (e) => {
    const el = e.target.closest && e.target.closest(SEL);
    if (!el || el === cur || !el.matches(':focus-visible')) return;
    hide(); cur = el; timer = setTimeout(() => { if (cur === el && document.activeElement === el) show(el); }, 280);
  });
  document.addEventListener('focusout', (e) => { if (cur && e.target === cur) hide(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && card && card.classList.contains('dr-on')) hide(); });
})();

// ---------- a box that scrolls sideways (a wide table or track record on a phone) can be
// reached and scrolled by keyboard: focusable, and named after its section, while it overflows
// and holds nothing else to focus
(function () {
  const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';
  const mark = () => {
    const used = new Map();   // a second box with the same name gets a number
    document.querySelectorAll('.dr-table-wrap, .dr-gridwrap').forEach((el) => {
      const own = el.dataset.drScroll === '1';
      const over = el.scrollWidth > el.clientWidth + 1;
      const inside = [...el.querySelectorAll(FOCUSABLE)].some((x) => x !== el);
      if (over && !inside) {
        const h = el.closest('section, .dr-section')?.querySelector('h2, h3');
        const t = el.querySelector('table[aria-label], svg[aria-label]');
        let name = (t && t.getAttribute('aria-label')) || (h ? h.textContent.trim() : 'Table');
        const k = (used.get(name) || 0) + 1; used.set(name, k);
        if (k > 1) name += ` (${k})`;
        const label = `${name}, scrolls sideways`;
        if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
        if (!own) { el.tabIndex = 0; el.setAttribute('role', 'region'); el.dataset.drScroll = '1'; }
      } else if (own) {
        el.removeAttribute('tabindex'); el.removeAttribute('role'); el.removeAttribute('aria-label'); delete el.dataset.drScroll;
      }
    });
  };
  let t = null; const later = () => { clearTimeout(t); t = setTimeout(mark, 200); };
  new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
  window.addEventListener('resize', later);
})();

// ---------- the search in the menu bar ("Who was the queen who…"): a panel under the bar with a
// box and a list that suggests queens and questions as you type (drAsk.suggest). A queen opens
// her page; a question opens its answer on the Queens tab (?find=). "/" opens it anywhere.
(function () {
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let panel, input, list, opener;
  const isOpen = () => panel && !panel.hidden;
  const close = () => { if (!isOpen()) return; panel.hidden = true; opener && opener.setAttribute('aria-expanded', 'false'); };
  window.drAskOpen = (text = '') => {
    if (!panel) wire(document.getElementById('ask-input'));   // set up on first open (it starts hidden)
    if (!panel) return;
    panel.hidden = false; opener && opener.setAttribute('aria-expanded', 'true');
    input.value = text; input.focus(); if (text) input.select();
    input.dispatchEvent(new Event('focus'));
  };
  dash.draw('ask-open', (btn) => {
    if (btn._wired) return; btn._wired = true; opener = btn;
    btn.addEventListener('click', () => (isOpen() ? close() : drAskOpen()));
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ask-open]');
    if (b) { e.preventDefault(); drAskOpen(); return; }
    if (isOpen() && !panel.contains(e.target) && !(opener && opener.contains(e.target))) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !isOpen() && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.activeElement.isContentEditable) { e.preventDefault(); drAskOpen(); }
    else if (e.key === 'Escape' && isOpen() && !list.children.length) { close(); opener && opener.focus(); }
  });
  function wire(el) {
    if (!el || el._wired) return; el._wired = true;
    input = el; panel = document.getElementById('ask-panel'); list = document.getElementById('ask-suggest');
    let items = []; let active = -1; let timer = null; let head = null; let seed = 0;
    const careers = () => { const d = dash.data('careers'); return d.status === 'ok' ? d.data : []; };
    const done = () => { active = -1; renderList([]); close(); input.blur(); };
    const ask = (v) => { v = v.trim(); if (!v) return; done(); dash.go({ tab: 'queens', find: v }); };
    const queen = (id) => { done(); dash.go({ tab: 'queens', queen: id }); };
    const renderList = (xs) => {
      items = xs;
      const h = head && items.length ? [make('li', 'dr-suggest-head', head)] : [];
      h.forEach((x) => x.setAttribute('role', 'presentation'));
      list.replaceChildren(...h, ...items.map((x, i) => {
        const li = make('li', 'dr-suggest-item'); li.id = `ask-suggest-${i}`; li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === active));
        if (x.kind === 'queen') li.append(drPortrait(x.queen.id, x.queen.name, 'sm'), make('span', 'dr-suggest-text', x.queen.name), make('span', 'dr-suggest-hint', 'her page'));
        else li.append(make('span', 'dr-suggest-ask', '?'), make('span', 'dr-suggest-text', x.text), make('span', 'dr-suggest-hint', x.ranked ? 'ranked' : x.n == null ? 'answer' : `${drFmt(x.n)} ${x.n === 1 ? 'queen' : 'queens'}`));
        li.addEventListener('mousedown', (e) => e.preventDefault());   // keep the focus in the box
        li.addEventListener('click', () => choose(i));
        return li;
      }));
      list.hidden = !items.length;
      input.setAttribute('aria-expanded', String(!!items.length));
      if (active >= 0) { input.setAttribute('aria-activedescendant', `ask-suggest-${active}`); document.getElementById(`ask-suggest-${active}`).scrollIntoView({ block: 'nearest' }); }
      else input.removeAttribute('aria-activedescendant');
    };
    const update = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.activeElement !== input) return;
        const idx = drAskIndex();
        if (!idx) { update(); return; }   // the datasets are still loading (drAskIndex asked for them)
        head = input.value.trim() ? null : 'Try asking';
        active = -1; renderList(drAsk.suggest(input.value, idx, { seed }));
      }, 120);
    };
    const choose = (i) => { const x = items[i]; if (!x) return; if (x.kind === 'queen') queen(x.queen.id); else ask(x.text); };
    const fresh = () => { if (!input.value.trim()) seed = Math.floor(Math.random() * 2 ** 31); };   // new starters each time
    input.addEventListener('input', () => { fresh(); update(); });
    input.addEventListener('focus', () => { fresh(); update(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!items.length) { update(); return; }
        e.preventDefault();
        active = e.key === 'ArrowDown' ? (active + 1) % items.length : (active <= 0 ? items.length - 1 : active - 1);
        renderList(items);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (active >= 0) { choose(active); return; }
        const hit = careers().find((r) => r.name.toLowerCase() === input.value.trim().toLowerCase());
        if (hit) queen(hit.queen_id); else ask(input.value);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (items.length) { active = -1; renderList([]); } else { close(); opener && opener.focus(); }
      }
    });
  }
})();
