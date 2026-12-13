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
    const h = make('h2', 'dr-episode-h', `Episode ${n}${e && e.title ? `: “${e.title}”` : ''}`); out.push(h);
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
    // the episode's videos from the official channels (its lip sync's clip is linked above)
    const V = drVideos([sid]);
    const vs = V && (V.byEp.get(`${sid}:${n}`) || []);
    if (vs && vs.length) { out.push(make('h3', 'dr-episode-sub', 'Videos'), drVideoList(vs, 5)); }
    el.replaceChildren(...out);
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
