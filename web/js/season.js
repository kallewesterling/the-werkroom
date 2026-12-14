// Seasons tab: one season. Facts, the track-record grid, every queen's numbers, every lip
// sync. The frontrunner chart is drawn by models.js.

(function () {
  dash.draw('season-select', (sel) => {
    // every season, hidden ones too (marked): choosing one shows the spoiler gate
    const s = dash.raw('seasons');
    const hidden = drHidden();
    if (s.status !== 'ok' || !hidden) { sel.replaceChildren(); return; }
    const key = [...hidden].join(' ');
    if (!sel.options.length || sel._key !== key) {
      sel._key = key;
      const groups = d3.groups(s.data, (r) => r.franchise);
      sel.replaceChildren(...groups.map(([franchise, rows]) => {
        const g = document.createElement('optgroup'); g.label = franchise;
        rows.forEach((r) => {
          const note = hidden.has(r.season_id) ? ` (${r.airing ? 'airing' : 'just ended'}, hidden)` : r.airing ? ' (airing)' : '';
          g.append(new Option(r.number && (r.format === 'main' || rows.length > 1) ? `Season ${r.number}${note}` : `${franchise}${note}`, r.season_id));
        });
        return g;
      }));
      sel.onchange = () => dash.setParams({ season: sel.value, episode: null });
    }
    const p = dash.params().season;
    sel.value = p && hidden.has(p) ? p : drSeason();
  });

  const season = () => drBy('seasons', 'season_id').get(drSeason());

  dash.draw('season-caption', (el) => {
    const r = season();
    if (!r) { el.textContent = ''; return; }
    const parts = [drFranchiseLink(r.franchise_id, `All ${r.franchise} seasons`),
      ` · ${r.year} · ${r.n_queens} queens · ${r.n_episodes} episodes` + (r.airing ? ' · still airing' : '')];
    if (dash.params().tab !== 'whatif' && r.franchise_id !== 'cl') parts.push(' · ', drLink('Play this season ▶', { tab: 'whatif', season: r.season_id }));
    el.replaceChildren(...parts);
  });

  dash.draw('season-tiles', (el) => {
    const r = season();
    if (!r) { el.replaceChildren(); return; }
    const d = (x) => (x ? new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '…');
    const sameKind = (dash.data('seasons').data || []).filter((s) => s.franchise_id === r.franchise_id);
    const w = r.winner_id && (drGroup('season_records', 'season_id').get(r.season_id) || []).find((x) => x.queen_id === r.winner_id);
    const winNote = w ? `${w.wins} challenge win${w.wins === 1 ? '' : 's'}, ${w.bottoms ? `${w.bottoms} time${w.bottoms === 1 ? '' : 's'} in the bottom` : 'never in the bottom'}` : '';
    drTiles(el, [
      ['Winner', r.winner ? drQueenLink(r.winner_id, r.winner) : 'Still airing', r.winner ? 'gold' : null, winNote],
      ['Runner-up', r.runner_up || '–', r.runner_up ? 'silver' : null],
      ['Miss Congeniality', r.miss_congeniality ? drNoted(r.miss_congeniality, r.miss_congeniality_note) : '–'],
      ['Aired', `${d(r.premiere_date)} – ${d(r.finale_date)}`, null, `${r.n_episodes} episodes, ${r.n_queens} queens`],
      ['Lip syncs', `${r.n_lipsyncs}${r.n_ties ? ` (${r.n_ties} tied)` : ''}`, null,
        r.n_episodes ? `${(r.n_lipsyncs / r.n_episodes).toFixed(1)} an episode; ${drStanding(sameKind.map((s) => s.n_lipsyncs), r.n_lipsyncs, 'seasons in its franchise')}` : ''],
    ]);
  });

  dash.draw('season-missc-note', (el) => {
    const r = season();
    // emptied, not hidden: the runtime doesn't draw inside [hidden]; CSS hides it when empty
    el.textContent = r && r.miss_congeniality && r.miss_congeniality_note ? `† Miss Congeniality: ${r.miss_congeniality_note}` : '';
  });

  dash.draw('track-grid', (el) => {
    const d = dash.data('track_records');
    drMessage(el, d.status, 'The track records');
    const sid = drSeason();
    if (d.status !== 'ok' || !sid) { el.querySelectorAll('svg').forEach((n) => n.remove()); return; }
    const rows = drGroup('track_records', 'season_id').get(sid) || [];
    const groups = d3.groups(rows, (r) => r.queen_id).map(([, rs]) => ({ label: rs[0].queen, side: rs[0].final_rank == null ? '–' : String(Math.round(rs[0].final_rank)), rank: rs[0].final_rank, rs }))
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || d3.max(b.rs, (r) => +r.episode) - d3.max(a.rs, (r) => +r.episode));
    drGrid(el, groups, `Track record grid for ${drSeasonLabel(sid)}: one row per queen in final order, one column per episode, coloured by placement.`,
      { openEp: (ep) => dash.setParams({ episode: ep }), action: 'open the episode' });
  });

  dash.draw('season-queens', (table) => {
    const st = drReady('season_records');
    drMessage(table.parentElement, st, 'The queens');
    if (st !== 'ok') { table.replaceChildren(); return; }
    const rows = drGroup('season_records', 'season_id').get(drSeason()) || [];
    drTable(table, rows, [
      { key: 'final_rank', label: 'Place', num: true, cell: (r) => (r.final_rank == null ? '–' : String(Math.round(r.final_rank))) },
      { key: 'name', label: 'Queen', cell: (r) => {
        // her face (gold ring for this season's winner), then her name
        const wrap = document.createElement('span'); wrap.className = 'dr-with-face';
        const span = document.createElement('span'); span.append(drQueenLink(r.queen_id, r.name));
        wrap.append(drPortrait(r.queen_id, r.name, 'sm', { gold: !!r.is_winner }), span);
        if (r.miss_congeniality) {
          const b = document.createElement('span'); b.className = 'dr-badge';
          b.append(drNoted('Miss Congeniality', (season() || {}).miss_congeniality_note)); span.append(' ', b);
        }
        return wrap;
      } },
      { key: 'wins', label: 'Wins', num: true }, { key: 'highs', label: 'Highs', num: true },
      { key: 'safes', label: 'Safe', num: true }, { key: 'lows', label: 'Lows', num: true },
      { key: 'bottoms', label: 'Bottoms', num: true },
      { key: 'ls_won', label: 'Lip syncs', num: true, cell: (r) => `${r.ls_won}–${r.ls_lost}` },
      { key: 'age', label: 'Age', num: true },
    ], { sort: 'final_rank', dir: 1 });
  });

  // ---------- episodes: a list on the season's page, and a page for one (?episode=5)
  const epNum = () => { const e = +dash.params().episode; return Number.isFinite(e) && e > 0 ? e : null; };
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const KIND_SAY = { snatch_game: 'Snatch Game', rusical: 'Rusical', ball: 'Ball', makeover: 'Makeover', acting: 'Acting', girl_groups: 'Girl groups', design: 'Design',
    roast: 'Roast', talent_show: 'Talent show', ad: 'Advert', comedy: 'Comedy', dance: 'Dance', singing: 'Singing', finale: 'Finale', premiere: 'Premiere', reunion: 'Reunion' };
  const kindSay = (k) => (k && k !== 'other' ? KIND_SAY[k] || k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : null);
  const dateSay = (x) => (x ? new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null);
  // the episodes of a season, with each queen's placing in each, from the track records
  const episodesOf = (sid) => {
    const eps = (drGroup('episodes', 'season_id').get(sid) || []).slice().sort((a, b) => a.episode - b.episode);
    const tr = drGroup('track_records', 'season_id').get(sid) || [];
    const byEp = d3.group(tr, (r) => +r.episode);
    const nums = [...new Set([...eps.map((e) => +e.episode), ...byEp.keys()])].sort((a, b) => a - b);
    return nums.map((n) => ({ n, e: eps.find((e) => +e.episode === n) || null, rs: byEp.get(n) || [] }));
  };
  const who = (rs, pls) => rs.filter((r) => pls.includes(r.placement));
  const ORDER = ['winner', 'runner_up', 'win', 'high', 'safe', 'low', 'bottom', 'eliminated', 'quit', 'withdrew', 'disqualified', 'returned', 'returned_lost', 'other'];

  // compare with another season: opens the search's side-by-side ("US 5 vs UK 1")
  dash.draw('season-compare', (el) => {
    const sid = drSeason();
    const ss = dash.data('seasons');
    if (ss.status !== 'ok' || !sid || dash.params().episode) { el.replaceChildren(); return; }
    const label = make('label'); label.htmlFor = 'dr-season-compare'; label.textContent = 'Compare with ';
    const sel = make('select'); sel.id = 'dr-season-compare';
    sel.append(new Option('another season…', ''));
    const byF = d3.groups(ss.data.filter((s) => s.season_id !== sid), (s) => s.franchise);
    byF.forEach(([f, list]) => {
      const g = document.createElement('optgroup'); g.label = drFranchiseShort(f);
      list.forEach((s) => g.append(new Option(drSeasonTag(s.season_id), s.season_id)));
      sel.append(g);
    });
    sel.addEventListener('change', () => { if (sel.value) dash.go({ tab: 'queens', find: `${drSeasonTag(sid)} vs ${drSeasonTag(sel.value)}` }); });
    label.append(sel); el.replaceChildren(label);
  });

  dash.draw('season-episodes', (el) => {
    const st = drReady('episodes', 'track_records');
    drMessage(el, st, 'The episodes');
    const sid = drSeason();
    if (st !== 'ok' || !sid) { el.replaceChildren(); return; }
    const all = episodesOf(sid);
    el.replaceChildren(...all.map(({ n, e, rs }) => drEpisodeCard(sid, n, e, rs)));
  });
  // one episode as a card linking to its page (the season's list, and "On this day" on the Overview);
  // head: what goes above the number (the season and year, on the Overview)
  window.drEpisodeCard = (sid, n, e, rs, head) => {
    const a = drLink('', { tab: 'seasons', season: sid, episode: n }, 'dr-card dr-episode-card');
    if (head) a.append(make('span', 'dr-episode-head', head));
    a.append(make('span', 'dr-episode-num', head ? `${drSeasonTag(sid)}, episode ${n}` : `Episode ${n}`), make('span', 'dr-episode-title', e && e.title ? e.title : '–'));
    const what = [kindSay(e && e.challenge_type), e && e.main_challenge && e.main_challenge !== e.title ? e.main_challenge : null].filter(Boolean).join(' · ');
    if (what) a.append(make('span', 'dr-episode-what dr-muted', what));
    const won = who(rs, ['win', 'winner']).map((r) => r.queen); const out = who(rs, ['eliminated', 'quit', 'withdrew', 'disqualified']).map((r) => r.queen);
    if (won.length) a.append(make('span', 'dr-episode-res', `${who(rs, ['winner']).length ? 'Crowned' : 'Won'}: ${won.join(', ')}`));
    if (out.length) a.append(make('span', 'dr-episode-res dr-episode-out', `Out: ${out.join(', ')}`));
    return a;
  };
  window.drEpisodesOf = episodesOf;

  dash.draw('episode-page', (el) => {
    const n = epNum(); const sid = drSeason();
    el.closest('.dr-panel').classList.toggle('dr-ep-open', !!n);
    if (!n || !sid) { el.replaceChildren(); return; }
    const st = drReady('episodes', 'track_records', 'lipsyncs');
    if (st !== 'ok') { el.replaceChildren(make('p', 'dr-muted', st === 'error' ? 'The episode could not be loaded.' : 'Loading…')); return; }
    const all = episodesOf(sid);
    const i = all.findIndex((x) => x.n === n);
    if (i < 0) { el.replaceChildren(make('p', 'dr-muted', `${drSeasonTag(sid)} has no episode ${n} in the data.`), drLink('Back to the season', { tab: 'seasons', season: sid, episode: null })); return; }
    const { e, rs } = all[i];
    const out = [];
    // where we are: back to the season, the episodes either side
    const nav = make('nav', 'dr-episode-nav'); nav.setAttribute('aria-label', 'Episodes');
    nav.append(drLink(`← ${drSeasonTag(sid)}, all episodes`, { tab: 'seasons', season: sid, episode: null }, 'dr-episode-back'));
    const step = make('span', 'dr-episode-steps');
    if (all[i - 1]) { const a = drLink(`‹ Episode ${all[i - 1].n}`, { tab: 'seasons', season: sid, episode: all[i - 1].n }); a.rel = 'prev'; step.append(a); }
    if (all[i + 1]) { const a = drLink(`Episode ${all[i + 1].n} ›`, { tab: 'seasons', season: sid, episode: all[i + 1].n }); a.rel = 'next'; step.append(a); }
    nav.append(step); out.push(nav);
    const h = make('h2', 'dr-episode-h', `Episode ${n}${e && e.title ? `: “${e.title}”` : ''}`);
    if (e && e.title_alt) h.append(make('span', 'dr-episode-alt', ` (“${e.title_alt}”)`));
    out.push(h);
    // the kind of challenge opens the search for it ("won Snatch Game"); a judge, what they judged
    const meta = make('p', 'dr-muted dr-episode-meta');
    if (e && e.air_date) meta.append(`Aired ${dateSay(e.air_date)}`);
    const kind = kindSay(e && e.challenge_type);
    if (kind) {
      if (meta.childNodes.length) meta.append(' · ');
      const a = drLink(kind, { tab: 'queens', find: `won ${kind}`, season: null, episode: null });
      a.title = `Every queen who won a ${kind} challenge`; meta.append(a);
    }
    if (meta.childNodes.length) out.push(meta);
    if (e && e.main_challenge) { const p = make('p', 'dr-episode-challenge'); p.append(make('b', null, 'Main challenge: '), e.main_challenge); out.push(p); }
    // the mini-challenge, the runway and what happened (episode_details: loaded only here)
    const dd = dash.data('episode_details');
    const det = dd.status === 'ok' ? dd.data.find((x) => x.season_id === sid && +x.episode === n) : null;
    if (det && det.mini_challenge) { const p = make('p', 'dr-episode-challenge'); p.append(make('b', null, 'Mini-challenge: '), det.mini_challenge); out.push(p); }
    if (det && det.runway_theme) { const p = make('p', 'dr-episode-challenge'); p.append(make('b', null, 'Runway: '), det.runway_theme); out.push(p); }
    const judges = (e && e.guest_judges) || [];
    if (judges.length) {
      const p = make('p', 'dr-episode-judges'); p.append(make('b', null, `Guest judge${judges.length > 1 ? 's' : ''}: `));
      // a link only where the search knows the judge (a few one-word names it can't tell apart)
      const idx = drAskIndex();
      const known = (j) => idx && drAsk.parse(`won a challenge judged by ${j}`, idx).conds.some((c) => /judged/.test(c.text || ''));
      judges.forEach((j, i) => {
        if (i) p.append(', ');
        if (!known(j)) { p.append(j); return; }
        const a = drLink(j, { tab: 'queens', find: `won a challenge judged by ${j}`, season: null, episode: null }); a.title = `Who won a challenge ${j} judged`; p.append(a);
      });
      out.push(p);
    }
    // the characters played this episode (Snatch Game, acting parts)
    const roles = new Map();
    const rd = dash.data('roles');
    if (rd.status === 'ok') for (const r of rd.data) if (r.season_id === sid && +r.episode === n) (roles.get(r.queen_id) || roles.set(r.queen_id, []).get(r.queen_id)).push(r.role);
    // every queen's placing, best first
    const groups = d3.groups(rs, (r) => r.placement).sort((a, b) => (ORDER.indexOf(a[0]) + 99) % 99 - (ORDER.indexOf(b[0]) + 99) % 99);
    const res = make('div', 'dr-episode-results');
    for (const [pl, qs] of groups) {
      const g = make('div', 'dr-episode-group');
      const head = make('h3', 'dr-episode-pl'); const sw = make('i', 'dr-swatch'); sw.style.background = drPlacement.fill(pl);
      head.append(sw, `${drPlacement.label[pl] || pl}`); g.append(head);
      const ul = make('ul', 'dr-episode-queens');
      qs.sort((a, b) => (a.final_rank ?? 99) - (b.final_rank ?? 99)).forEach((r) => {
        const li = make('li'); li.append(drQueenFaced(r.queen_id, r.queen, 'sm'));
        if (roles.has(r.queen_id)) li.append(make('span', 'dr-muted dr-episode-role', `as ${roles.get(r.queen_id).join(' and ')}`));
        ul.append(li);
      });
      g.append(ul); res.append(g);
    }
    if (det && det.summary) {
      const box = make('div', 'dr-episode-summary');
      box.append(make('h3', 'dr-episode-sub', 'What happened'));
      det.summary.split(/\n\s*\n/).forEach((para) => box.append(make('p', null, para.trim())));
      const src = make('p', 'dr-muted dr-episode-src');
      const wl = document.createElement('a'); wl.href = 'https://creativecommons.org/licenses/by-sa/4.0/'; wl.textContent = 'CC BY-SA 4.0';
      src.append('From the episode summary on English Wikipedia, ', wl, '.');
      box.append(src);
      out.push(box);
    }
    if (groups.length) out.push(res); else out.push(make('p', 'dr-muted', 'No placings recorded for this episode.'));
    // the lip sync(s)
    const ls = (drGroup('lipsyncs', 'season_id').get(sid) || []).filter((l) => +l.episode === n).sort((a, b) => (a.seq || 0) - (b.seq || 0));
    if (ls.length) {
      out.push(make('h3', 'dr-episode-sub', ls.length > 1 ? 'Lip syncs' : 'Lip sync'));
      const ul = make('ul', 'dr-episode-ls');
      ls.forEach((l) => {
        const li = make('li'); const b = make('b'); b.append(l.song ? drSongCredit(l.song, l.artist) : 'Song not recorded'); li.append(b, ': ');
        (l.queens || []).filter((q) => q.name).forEach((q, j) => {
          if (j) li.append(' vs. ');
          li.append(drQueenLink(q.queen_id, q.name)); li.append(make('span', 'dr-muted', ` (${drLipsyncResult(q)})`));
        });
        const clip = drClip(l.lipsync_id); if (clip) li.append(clip);
        ul.append(li);
      });
      out.push(ul);
    }
    // each queen's chance of winning the season, going in and coming out (the placement model)
    const fr = dash.data('frontrunners');
    if (fr.status === 'ok') {
      const mine = fr.data.filter((r) => r.season_id === sid);
      const after = mine.filter((r) => r.episode === n).sort((a, b) => b.p_win - a.p_win);
      const prevEp = d3.max(mine.filter((r) => r.episode < n), (r) => r.episode);
      const before = new Map(mine.filter((r) => r.episode === prevEp).map((r) => [r.queen_id, r.p_win]));
      if (after.length) {
        const pc = (x) => (x == null ? '–' : x > 0 && x < 0.01 ? '<1%' : `${Math.round(100 * x)}%`);
        out.push(make('h3', 'dr-episode-sub', 'Chances, before and after'));
        const t = make('table', 'dr-table dr-ep-chances');
        t.innerHTML = `<caption class="dr-sr">Each queen's chance of winning the season before and after episode ${n}</caption>`
          + `<thead><tr><th scope="col">Queen</th><th scope="col" class="num">Before</th><th scope="col" class="num">After</th></tr></thead>`;
        const tb = make('tbody');
        after.forEach((r) => {
          const tr = make('tr'); const q = make('td'); q.append(drQueenLink(r.queen_id, r.queen));
          const b = before.get(r.queen_id);
          const d = b == null ? 0 : Math.round(100 * r.p_win) - Math.round(100 * b);
          const now = make('td', 'num', pc(r.p_win));
          if (d) now.append(make('span', 'dr-ep-move', d > 0 ? ` ▲${d}` : ` ▼${-d}`));
          tr.append(q, make('td', 'num', prevEp ? pc(b) : '–'), now); tb.append(tr);
        });
        t.append(tb);
        const wrap = make('div', 'dr-table-wrap'); wrap.append(t); out.push(wrap);
        const plain = drLink('what these chances mean', { tab: 'plain', season: null, episode: null }); plain.href += '#pm-chance';
        const note = make('p', 'dr-muted'); note.append(`Her chance of winning the season, from the track record so far: before is after ${prevEp ? `episode ${prevEp}` : 'no episodes'}, after is after this one (`, plain, ').'); out.push(note);
      }
    }
    // the episode's videos from the official channels (its lip sync's clip is linked above)
    const V = drVideos([sid]);
    const vs = V && (V.byEp.get(`${sid}:${n}`) || []);
    if (vs && vs.length) { out.push(make('h3', 'dr-episode-sub', 'Videos'), drVideoList(vs, 5)); }
    el.replaceChildren(...out);
  });

  // ---------- replay the season: the cast after each episode, still in (by record so far) above
  // those who went home (latest first); rows keep their element and slide to their new place
  const OUTS = new Set(['eliminated', 'quit', 'withdrew', 'disqualified', 'returned_lost']);
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  dash.draw('season-replay', (el) => {
    const sid = drSeason();
    const st = drReady('track_records', 'episodes', 'season_records');
    if (st !== 'ok' || !sid) { if (el._replay) { el._replay.stop(); el._replay = null; } drMessage(el, st, 'The replay'); return; }
    const rows = drGroup('track_records', 'season_id').get(sid) || [];
    const key = rows;
    if (el._replay && el._replay.key === key) return;   // drawn: the slider drives it from here
    if (el._replay) el._replay.stop();
    const eps = [...new Set(rows.map((r) => +r.episode))].sort((a, b) => a - b);
    if (!eps.length) { el.replaceChildren(make('p', 'dr-muted', 'No episode-by-episode results for this season.')); el._replay = { key, stop() {} }; return; }
    const titles = new Map((drGroup('episodes', 'season_id').get(sid) || []).map((e) => [+e.episode, e.title]));
    const names = new Map((drGroup('season_records', 'season_id').get(sid) || []).map((r) => [r.queen_id, r.name]));
    const byQ = d3.group(rows, (r) => r.queen_id);

    // controls
    const ctl = make('div', 'dr-replay-ctl');
    const play = make('button', 'dr-btn', '▶ Play'); play.type = 'button';
    const range = make('input'); range.type = 'range'; range.min = 0; range.max = eps.length; range.step = 1; range.value = eps.length;
    range.id = `dr-replay-${sid}`; range.setAttribute('aria-label', 'Episode');
    ctl.append(play, range);
    const say = make('p', 'dr-replay-say'); say.setAttribute('aria-live', 'polite');
    const board = make('ol', 'dr-replay-board');
    const rowEl = new Map();
    byQ.forEach((rs, qid) => {
      const li = make('li', 'dr-replay-row');
      const strip = make('span', 'dr-replay-strip');
      const status = make('span', 'dr-replay-status');
      li.append(drQueenFaced(qid, names.get(qid) || rs[0].queen, 'sm'), strip, status);
      rowEl.set(qid, { li, strip, status, rs: rs.slice().sort((a, b) => a.episode - b.episode) });
    });
    el.replaceChildren(ctl, say, board);

    const render = (t, animate) => {
      const upto = t ? eps[t - 1] : 0;
      range.value = t;
      range.setAttribute('aria-valuetext', t ? `After episode ${upto}` : 'Before the first episode');
      const before = animate ? new Map([...rowEl].map(([q, r]) => [q, r.li.getBoundingClientRect().top])) : null;
      const state = [...rowEl].map(([qid, r]) => {
        const mine = r.rs.filter((x) => +x.episode <= upto);
        let out = 0, end = null;
        mine.forEach((x) => { if (OUTS.has(x.placement)) out = +x.episode; if (x.placement === 'returned') out = 0; if (x.placement === 'winner' || x.placement === 'runner_up') end = x.placement; });
        const n = (p) => mine.filter((x) => x.placement === p).length;
        return { qid, r, mine, out, end, wins: n('win'), highs: n('high'), lows: n('low'), bottoms: n('bottom') + n('eliminated') };
      });
      const name = (s) => names.get(s.qid) || '';
      state.sort((a, b) => (!!a.out - !!b.out) || (a.end === 'winner' ? -1 : b.end === 'winner' ? 1 : 0)
        || (a.out ? b.out - a.out : (b.wins - a.wins) || (b.highs - a.highs) || (a.bottoms - b.bottoms) || (a.lows - b.lows)) || name(a).localeCompare(name(b)));
      state.forEach((s) => {
        const { li, strip, status } = s.r;
        strip.replaceChildren(...s.mine.map((x) => {
          const c = make('i', 'dr-replay-cell', drPlacement.letter[x.placement] || '·');
          c.style.background = drPlacement.fill(x.placement); c.style.color = drPlacement.ink(x.placement);
          c.title = `Episode ${x.episode}: ${drPlacement.label[x.placement] || x.placement}`;
          return c;
        }));
        status.textContent = s.end === 'winner' ? 'Winner' : s.end === 'runner_up' ? 'Runner-up' : s.out ? `Out, episode ${s.out}` : '';
        li.classList.toggle('dr-replay-out', !!s.out && !s.end);
        li.classList.toggle('dr-replay-win', s.end === 'winner');
        board.append(li);
      });
      // what happened in this episode
      if (!t) say.textContent = `Before the first episode: ${state.length} queens.`;
      else {
        const here = rows.filter((x) => +x.episode === upto);
        const who = (p) => here.filter((x) => (Array.isArray(p) ? p : [p]).includes(x.placement)).map((x) => names.get(x.queen_id) || x.queen);
        const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
        const crowned = who('winner'), won = who('win'), bottom = who(['bottom', 'eliminated']), gone = who([...OUTS]);
        const left = state.filter((s) => !s.out).length;
        const bits = [];
        if (crowned.length) bits.push(`${list(crowned)} won the crown`);
        if (won.length) bits.push(`${list(won)} won the challenge`);
        // the bottom, unless it's just who went home (a double elimination)
        if (bottom.length > 1 && !(bottom.length === gone.length && bottom.every((n) => gone.includes(n)))) bits.push(`${list(bottom)} were in the bottom`);
        if (gone.length) bits.push(`${list(gone)} went home`);
        say.textContent = `Episode ${upto}${titles.get(upto) ? ` (“${titles.get(upto)}”)` : ''}: ${bits.join('; ') || 'no one went home'}. ${t === eps.length ? '' : `${left} queens left.`}`;
      }
      if (before && !reducedMotion()) rowEl.forEach((r, q) => {
        const dy = before.get(q) - r.li.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) r.li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.7,.2,1)' });
      });
    };
    let timer = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } play.textContent = '▶ Play'; };
    play.addEventListener('click', () => {
      if (timer) { stop(); return; }
      let t = +range.value >= eps.length ? 0 : +range.value;
      render(t, false);
      play.textContent = '❚❚ Pause';
      timer = setInterval(() => { t += 1; render(t, true); if (t >= eps.length) stop(); }, reducedMotion() ? 1800 : 1300);
    });
    range.addEventListener('input', () => { stop(); render(+range.value, true); });
    render(eps.length, false);
    el._replay = { key, stop };
  });

  dash.draw('season-videos', (el) => {
    const sid = drSeason(); const V = sid ? drVideos([sid]) : null;
    drVideoSection(el, V && (V.bySeason.get(sid) || []), 'No video from the official channels names this season in its title.');
  });
  // ← and → step through the episodes on an episode's page
  document.addEventListener('keydown', (ev) => {
    if ((ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (drTab() !== 'seasons' || !epNum()) return;
    const a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) return;
    const link = document.querySelector(`.dr-episode-nav a[rel="${ev.key === 'ArrowLeft' ? 'prev' : 'next'}"]`);
    if (link) { ev.preventDefault(); link.click(); }
  });

  dash.draw('season-lipsyncs', (table) => {
    const st = drReady('lipsyncs');
    drMessage(table.parentElement, st, 'The lip syncs');
    if (st !== 'ok') { table.replaceChildren(); return; }
    const rows = drGroup('lipsyncs', 'season_id').get(drSeason()) || [];
    drTable(table, rows, [
      { key: 'episode', label: 'Ep.', num: true },
      { key: 'song', label: 'Song', cell: (l) => { const s = drSongCredit(l.song, l.artist, false); const c = drClip(l.lipsync_id); if (c) s.append(c); return s; } },
      { key: 'queens', label: 'Queens', nosort: true, cell: (l) => {
        const span = document.createElement('span');
        (l.queens || []).filter((q) => q.name).forEach((q, i) => {
          if (i) span.append(' vs. ');
          const a = drQueenLink(q.queen_id, q.name);
          const strong = ['won', 'tie_won'].includes(q.result);
          if (strong) { const b = document.createElement('b'); b.append(a); span.append(b); } else span.append(a);
          const r = document.createElement('span'); r.className = 'dr-muted'; r.textContent = ` (${drLipsyncResult(q)})`; span.append(r);
        });
        return span;
      } },
    ], { sort: 'episode', dir: 1, empty: 'No lip syncs recorded.' });
  });
})();

// ---------- This week: for a season still airing, where things stand after its latest episode
// (who won, who went home, each queen's chances and how they moved). Drawn from the filtered
// datasets, so a season hidden as a spoiler shows nothing until the reader chooses to see it.
(function () {
  const pts = (x) => Math.round(100 * x);
  const pct = (x) => (x == null ? '–' : x < 0.01 && x > 0 ? '<1%' : `${pts(x)}%`);
  const move = (now, before) => {
    if (before == null || now == null) return '';
    const d = pts(now) - pts(before);
    return d === 0 ? '' : d > 0 ? ` ▲${d}` : ` ▼${-d}`;
  };
  const when = (iso) => (iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '');

  // the latest episode the model has chances for, with the episode before it
  window.drSeasonWeek = (sid) => {
    const fr = dash.data('frontrunners'), tr = dash.data('track_records'), ep = dash.data('episodes');
    if ([fr, tr, ep].some((d) => d.status !== 'ok')) return null;
    const rows = fr.data.filter((r) => r.season_id === sid);
    if (!rows.length) return { none: true };
    const last = d3.max(rows, (r) => r.episode);
    const prevEp = d3.max(rows.filter((r) => r.episode < last), (r) => r.episode);
    const before = new Map(rows.filter((r) => r.episode === prevEp).map((r) => [r.queen_id, r]));
    const now = rows.filter((r) => r.episode === last).sort((a, b) => b.p_win - a.p_win);
    const placed = tr.data.filter((r) => r.season_id === sid && r.episode === last);
    const e = ep.data.find((r) => r.season_id === sid && r.episode === last) || {};
    return { last, prevEp, before, now, e,
      won: placed.filter((r) => r.placement === 'win'), out: placed.filter((r) => ['eliminated', 'quit', 'withdrew', 'disqualified'].includes(r.placement)) };
  };

  dash.draw('season-week', (el) => {
    const s = drBy('seasons', 'season_id').get(drSeason());
    const sec = el.closest('section');
    // a class, not [hidden]: the runtime doesn't draw inside hidden elements
    const off = () => { el.replaceChildren(); if (sec) sec.classList.add('is-off'); };
    if (!s || !s.airing) return off();
    const w = drSeasonWeek(s.season_id);
    if (!w || w.none) return off();
    if (sec) sec.classList.remove('is-off');
    const mk = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
    const names = (rs) => { const sp = mk('span'); rs.forEach((r, i) => { if (i) sp.append(i === rs.length - 1 ? ' and ' : ', '); sp.append(drQueenLink(r.queen_id, r.queen)); }); return sp; };
    const head = mk('p', 'dr-week-head');
    const title = w.e.title ? `: “${w.e.title}”${w.e.title_alt ? ` (“${w.e.title_alt}”)` : ''}` : '';
    head.append(mk('b', null, `After episode ${w.last}`), w.e.air_date ? ` (aired ${when(w.e.air_date)})` : '', title, '. ');
    if (w.won.length) head.append(w.won.length > 1 ? 'Won the challenge: ' : 'Won the challenge: ', names(w.won), '. ');
    if (w.out.length) head.append('Went home: ', names(w.out), '.');
    // the biggest moves in the chance of winning, since the episode before
    const moves = w.now.filter((r) => w.before.has(r.queen_id)).map((r) => ({ r, d: pts(r.p_win) - pts(w.before.get(r.queen_id).p_win) }));
    const up = moves.slice().sort((a, b) => b.d - a.d)[0], down = moves.slice().sort((a, b) => a.d - b.d)[0];
    const say = mk('p');
    const fav = w.now[0];
    say.append('The favourite now: ', drQueenLink(fav.queen_id, fav.queen), `, with a ${pct(fav.p_win)} chance of winning the season.`);
    if (up && up.d > 0) say.append(' Biggest rise: ', drQueenLink(up.r.queen_id, up.r.queen), ` (${pct(w.before.get(up.r.queen_id).p_win)} → ${pct(up.r.p_win)}).`);
    if (down && down.d < 0) say.append(' Biggest fall: ', drQueenLink(down.r.queen_id, down.r.queen), ` (${pct(w.before.get(down.r.queen_id).p_win)} → ${pct(down.r.p_win)}).`);
    const t = mk('table', 'dr-table dr-week-table');
    // a column only when it says something: not when every queen is sure of the finale, or no one can go home next
    const cols = [['p_win', 'Win the season'], ['p_finale', 'Reach the finale'], ['p_out_next', 'Go home next']]
      .filter(([k]) => k === 'p_win' || w.now.some((r) => r[k] != null && r[k] < 0.995 && r[k] > 0));
    t.innerHTML = '<caption class="dr-sr">Each queen still in: her chances after this episode, and the change in points since the one before</caption>'
      + `<thead><tr><th scope="col">Queen</th>${cols.map(([, h]) => `<th scope="col" class="num">${h}</th>`).join('')}</tr></thead>`;
    const tb = mk('tbody');
    w.now.forEach((r) => {
      const b = w.before.get(r.queen_id) || {};
      const tr = mk('tr');
      const q = mk('td'); q.append(drQueenLink(r.queen_id, r.queen));
      const cell = (now, was) => { const td = mk('td', 'num', pct(now)); const m = move(now, was); if (m) td.append(mk('span', `dr-week-move ${m.includes('▲') ? 'is-up' : 'is-down'}`, m)); return td; };
      tr.append(q, ...cols.map(([k]) => cell(r[k], b[k])));
      tb.append(tr);
    });
    t.append(tb);
    const wrap = mk('div', 'dr-table-wrap'); wrap.append(t);
    const plain = drLink('what these chances mean', { tab: 'plain' }); plain.href += '#pm-chance';
    const note = mk('p', 'dr-muted');
    note.append(`Chances from the track records so far, with the rest of the season played out 4,000 times; ▲▼ is the change in points since episode ${w.prevEp ?? '–'}. A chance is not a promise (`, plain, '). Updated with each refresh, after Wikipedia records the episode.');
    el.replaceChildren(head, say, wrap, note);
  });
})();
