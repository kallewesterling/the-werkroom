// Queens tab: find a queen; her seasons, track records and lip syncs; the queens with the
// most seasons.

(function () {
  const f2 = d3.format('+.2f');

  // ---------- describe a queen, find her (ask-engine.js): conditions as chips, the matches as cards
  const EP_SAY = { win: 'won', winner: 'won the season', high: 'high', safe: 'safe', low: 'low', bottom: 'bottom', eliminated: 'went home',
    runner_up: 'runner-up', quit: 'quit', withdrew: 'withdrew', disqualified: 'disqualified', returned: 'came back', returned_lost: 'tried to come back' };
  const off = { find: null, ids: new Set() };   // the chips switched off, for the question shown
  const askIndex = () => drAskIndex();
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const tableIn = (el, label) => {
    const wrap = make('div', 'dr-table-wrap dr-find-table'); const t = make('table', 'dr-table');
    t.setAttribute('aria-label', label); wrap.append(t); el.append(wrap); return t;
  };

  // ---------- a question about seasons: the seasons it picks, as a table, its measure first
  const SCOL = { queens: 'Queens', episodes: 'Episodes', lipsyncs: 'Lip syncs', ties: 'Ties', returning: 'Returning queens', age: 'Average age', threeway: '3+ queen lip syncs', winnerWins: 'Winner’s wins' };
  function seasonTable(el, spec, idx) {
    const rows = drAsk.seasonRows(spec, idx);
    if (!rows.length) return;
    const data = rows.map((r, i) => ({ ...r.s, n: i + 1, year: new Date(r.s.date).getFullYear() }));
    const cols = [
      { key: 'date', label: 'Season', cell: (r) => drLink(drSeasonTag(r.sid), { tab: 'seasons', season: r.sid, find: null }) },
      { key: 'year', label: 'Year', num: true, cell: (r) => String(r.year) },
    ];
    if (spec.ranked && SCOL[spec.field] && !['queens', 'episodes', 'lipsyncs', 'ties'].includes(spec.field)) cols.push({ key: spec.field, label: SCOL[spec.field], num: true });
    cols.push({ key: 'queens', label: 'Queens', num: true }, { key: 'episodes', label: 'Episodes', num: true }, { key: 'lipsyncs', label: 'Lip syncs', num: true }, { key: 'ties', label: 'Ties', num: true },
      { key: 'winner', label: 'Winner', cell: (r) => (r.winner ? drQueenLink(r.winner, idx.Q.get(r.winner).name) : (r.airing ? 'airing' : '–')), sortValue: (r) => (r.winner ? idx.Q.get(r.winner).name : '') });
    if (spec.filters.some((x) => /favourite/.test(x.say))) cols.push({ key: 'fav', label: 'Favourite after episode 1', cell: (r) => (r.fav ? drQueenLink(r.fav, idx.Q.get(r.fav).name) : '–'), sortValue: (r) => (r.fav ? idx.Q.get(r.fav).name : '') });
    const sortKey = spec.ranked ? spec.field : 'date';
    drTable(tableIn(el, 'The seasons the question picks'), data, cols, { sort: sortKey, dir: spec.ranked ? spec.dir : 1 });
  }

  // ---------- two queens side by side: their numbers, the better one marked
  // two seasons side by side ("US 5 vs UK 1"): facts, not better or worse
  function compareSeasons(el, ids, idx) {
    const S = drBy('seasons', 'season_id');
    const [A, B] = ids.map((sid) => ({ s: S.get(sid), x: idx.SS.get(sid) }));
    if (!A.s || !B.s) return;
    const who = (id) => { const q = id && idx.Q.get(id); return q ? drQueenLink(q.id, q.name) : '–'; };
    const lines = [
      ['Year', (v) => String(v.s.year ?? '–')],
      ['Queens', (v) => drFmt(v.x.queens)],
      ['Episodes', (v) => (v.x.episodes == null ? '–' : drFmt(v.x.episodes))],
      ['Lip syncs', (v) => (v.x.lipsyncs == null ? '–' : drFmt(v.x.lipsyncs))],
      ['Tied lip syncs', (v) => drFmt(v.x.ties)],
      ['Lip syncs with 3 or more queens', (v) => drFmt(v.x.threeway)],
      ['Queens back from an earlier season', (v) => drFmt(v.x.returning)],
      ['Average age', (v) => (v.x.age == null ? '–' : String(v.x.age))],
      ['Winner', (v) => who(v.x.winner)],
      ['Her challenge wins', (v) => (v.x.winnerWins == null ? '–' : drFmt(v.x.winnerWins))],
      ['Her times in the bottom', (v) => (v.x.winnerBottoms == null ? '–' : drFmt(v.x.winnerBottoms))],
      ['Most wins by another queen', (v) => { if (!v.x.rival) return '–'; const sp = make('span'); sp.append(who(v.x.rival.q.id), ` (${v.x.rival.r.wins})`); return sp; }],
      ['Queens who won a challenge', (v) => drFmt(v.x.winners)],
      ['Favourite after episode 1', (v) => { if (!v.x.fav) return '–'; const sp = make('span'); sp.append(who(v.x.fav), v.x.favLost == null ? '' : v.x.favLost ? ' (did not win)' : ' (won)'); return sp; }],
      ['Miss Congeniality', (v) => v.s.miss_congeniality || '–'],
    ];
    const t = make('table', 'dr-table dr-compare'); t.setAttribute('aria-label', `${drSeasonTag(A.s.season_id)} and ${drSeasonTag(B.s.season_id)} side by side`);
    const head = make('tr'); const corner = make('th'); corner.scope = 'col'; corner.append(make('span', 'dr-sr', 'Measure')); head.append(corner);
    [A, B].forEach((v) => { const th = make('th'); th.scope = 'col'; const a = drLink(drSeasonTag(v.s.season_id), { tab: 'seasons', season: v.s.season_id, find: null }); a.title = v.s.label; th.append(a); head.append(th); });
    const thead = make('thead'); thead.append(head);
    const tbody = make('tbody');
    for (const [label, show] of lines) {
      const tr = make('tr'); const th = make('th', null, label); th.scope = 'row'; tr.append(th);
      [A, B].forEach((v) => { const td = make('td'); const c = show(v); td.append(c); tr.append(td); });
      tbody.append(tr);
    }
    t.append(thead, tbody);
    const wrap = make('div', 'dr-table-wrap dr-find-table'); wrap.append(t); el.append(wrap);
  }

  function compare(el, ids, idx) {
    const C = drBy('careers', 'queen_id');
    const [A, B] = ids.map((id) => ({ c: C.get(id), q: idx.Q.get(id) }));
    if (!A.c || !B.c) return;
    const sum = (x, k) => x.q.recs.reduce((a, r) => a + (r[k] || 0), 0);
    const roles = (x) => (x.q.roles || []).filter((r) => (idx.E.get(`${r.season_id}:${r.episode}`) || {}).type === 'snatch_game').map((r) => r.role);
    // [label, value A, value B, which is better: 1 more, -1 less, 0 neither]
    const lines = [
      ['Seasons', A.c.n_seasons, B.c.n_seasons, 0, (x) => x.q.recs.map((r) => drSeasonTag(r.season_id)).join(', ')],
      ['Titles', A.c.n_titles, B.c.n_titles, 1],
      ['Best placement', A.c.best_rank, B.c.best_rank, -1, (x) => drRankText(x.c.best_rank)],
      ['Challenge wins', A.c.challenge_wins, B.c.challenge_wins, 1],
      ['Highs', sum(A, 'highs'), sum(B, 'highs'), 1],
      ['Safe', sum(A, 'safes'), sum(B, 'safes'), 0],
      ['Lows', sum(A, 'lows'), sum(B, 'lows'), -1],
      ['Times in the bottom', sum(A, 'bottoms'), sum(B, 'bottoms'), -1],
      ['Lip syncs won–lost', A.c.lipsync_wins - A.c.lipsync_losses, B.c.lipsync_wins - B.c.lipsync_losses, 1, (x) => `${x.c.lipsync_wins}–${x.c.lipsync_losses}`],
      ['Snatch Game', null, null, 0, (x) => roles(x).join(', ') || '–'],
      ['Age, first season', null, null, 0, (x) => { const r = x.q.recs.slice().sort((a, b) => (a.date || 0) - (b.date || 0))[0]; return r && r.age != null ? String(r.age) : '–'; }],
    ];
    const t = make('table', 'dr-table dr-compare'); t.setAttribute('aria-label', `${A.c.name} and ${B.c.name} side by side`);
    const head = make('tr'); const corner = make('th'); corner.scope = 'col'; corner.append(make('span', 'dr-sr', 'Measure')); head.append(corner);
    [A, B].forEach((x) => { const th = make('th'); th.scope = 'col'; th.append(drQueenFaced(x.c.queen_id, x.c.name, 'md')); head.append(th); });
    const thead = make('thead'); thead.append(head);
    const tbody = make('tbody');
    for (const [label, a, b, better, show] of lines) {
      const tr = make('tr'); const th = make('th', null, label); th.scope = 'row'; tr.append(th);
      [[A, a, b], [B, b, a]].forEach(([x, v, o]) => {
        const td = make('td', null, show ? show(x) : (v == null ? '–' : drFmt(v)));
        if (better && v != null && o != null && (better > 0 ? v > o : v < o)) { td.classList.add('dr-better'); td.title = 'the better of the two'; }
        tr.append(td);
      });
      tbody.append(tr);
    }
    t.append(thead, tbody);
    const wrap = make('div', 'dr-table-wrap dr-find-table'); wrap.append(t); el.append(wrap);
    const links = make('p', 'dr-find-more');
    links.append(drLink(`${A.c.name}’s page`, { tab: 'queens', queen: A.c.queen_id, find: null }), ' · ', drLink(`${B.c.name}’s page`, { tab: 'queens', queen: B.c.queen_id, find: null }));
    el.append(links);
  }

  // ---------- the queens a question finds, as a table
  function queenTable(el, hits, q) {
    const unit = q.sort ? q.sort.text.replace(/^the (most|fewest|oldest|youngest|most recent|first) ?/, '') : '';
    const C = drBy('careers', 'queen_id');
    const rows = hits.map((h, i) => { const c = C.get(h.queen.id) || {}; return { ...c, id: h.queen.id, name: h.queen.name, n: i + 1, value: h.value, recs: h.recs }; });
    const cols = [];
    if (q.sort) cols.push({ key: 'n', label: '#', num: true });
    cols.push({ key: 'name', label: 'Queen', cell: (r) => drQueenLink(r.id, r.name) });
    if (q.sort && q.sort.f !== 'date' && q.sort.f !== 'rating') cols.push({ key: 'value', label: q.sort.f === 'age' ? 'Age' : unit.replace(/^./, (c) => c.toUpperCase()) || 'Value', num: true });
    cols.push(
      { key: 'seasons', label: 'Seasons', cell: (r) => r.recs.map((x) => `${drSeasonTag(x.season_id)}: ${drRankText(x.rank)}`).join(' · '), sortValue: (r) => r.n_seasons },
      { key: 'best_rank', label: 'Best', num: true, cell: (r) => drRankText(r.best_rank), sortValue: (r) => -(r.best_rank ?? 99) },
      { key: 'challenge_wins', label: 'Wins', num: true }, { key: 'bottoms', label: 'Bottoms', num: true },
      { key: 'lipsync_wins', label: 'Lip syncs', num: true, cell: (r) => `${r.lipsync_wins ?? 0}–${r.lipsync_losses ?? 0}` },
    );
    drTable(tableIn(el, 'The queens the question finds'), rows, cols, { sort: q.sort ? 'n' : 'name', dir: 1 });
  }

  dash.draw('queen-find', (el) => {
    const f = (dash.params().find || '').trim();
    el.replaceChildren();
    el.closest('.dr-panel').classList.toggle('dr-searching', !!f);   // the results replace the queen's page
    if (!f) return;   // her page: the search lives in the menu bar
    // what was asked, apart from the answer, with a way back into the search
    const asked = make('div', 'dr-find-asked');
    const ed = make('button', 'dr-btn dr-find-edit', 'Edit'); ed.type = 'button'; ed.onclick = () => drAskOpen(f);
    const clear = drLink('Clear', { tab: 'queens', find: null }, 'dr-find-clear');
    // the page's main heading while the answer replaces her page (her name is hidden then)
    const h1 = make('h1', 'dr-sr', `Answer to: ${f}`);
    const share = drShareButton(location.href, `“${f}”`);
    asked.append(h1, make('span', 'dr-find-asked-label', 'You asked'), make('q', 'dr-find-asked-q', f), ed, share, clear);
    el.append(asked);
    const idx = askIndex();
    if (!idx) { el.append(make('p', 'dr-muted', 'Loading…')); return; }
    if (off.find !== f) { off.find = f; off.ids = new Set(); }
    const q = drAsk.parse(f, idx);
    // the answer in words, queens named as links
    const say = (parts) => {
      if (!parts.length) return;
      const p = make('p', 'dr-find-answer');
      parts.forEach((x) => p.append(typeof x === 'string' ? x : drQueenLink(x.queen.id, x.queen.name)));
      el.append(p);
    };
    const note = () => el.append(make('p', 'dr-muted dr-find-note', 'Answered by fixed rules from the data, not by AI.'));
    const card = (id, name) => { const c = make('div', 'dr-find-card'); c.append(drQueenFaced(id, name, 'md')); return c; };
    if (q.fixed.length) {
      const p = make('p', 'dr-find-unknown');
      p.append('Read ', ...q.fixed.flatMap((x, i) => [i ? ', ' : '', make('q', null, x.from), ` as ${x.to}`]), '.');
      el.append(p);
    }
    if (q.about && q.about.ask === 'seasons') { say(drAsk.answer(q, [], idx)); seasonTable(el, q.about.spec, idx); note(); return; }
    if (q.about && q.about.ask === 'compareSeasons') { say(drAsk.answer(q, [], idx)); compareSeasons(el, q.about.ids, idx); note(); return; }
    if (q.about && q.about.ask === 'compare') {
      say(drAsk.answer(q, [], idx)); compare(el, q.about.ids, idx); note();
      // queens who lip synced against each other have a card of their own: share that, if it's there
      const C = drBy('careers', 'queen_id'), ids = q.about.ids.slice().sort();
      const url = drShareUrl('pair', ids.join('--'));
      if (ids.length === 2 && ids.every((id) => C.get(id))) {
        fetch(url, { method: 'HEAD' }).then((r) => {
          if (r.ok && share.isConnected) share.replaceWith(drShareButton(url, `${C.get(q.about.ids[0]).name} vs ${C.get(q.about.ids[1]).name}`));
        }).catch(() => {});
      }
      return;
    }
    if (q.about && !q.about.id) { say(drAsk.answer(q, [], idx)); return; }   // about no one queen ("the most played characters")
    if (q.about) {   // a question about one queen: the answer, her card, her page
      say(drAsk.answer(q, [], idx));
      const me = idx.Q.get(q.about.id); const c = card(me.id, me.name);
      c.querySelector('.dr-with-face > span:last-child').append(make('div', 'dr-find-why dr-muted', me.recs.map((r) => `${drSeasonTag(r.season_id)}: ${drRankText(r.rank)}`).join(' · ')));
      const list = make('div', 'dr-find-list'); list.append(c); el.append(list);
      el.append(drLink('Open her page', { tab: 'queens', queen: q.about.id }, 'dr-find-more'));
      return;
    }
    if (q.names.length) {
      el.append(make('p', 'dr-find-head', q.names.length === 1 ? 'One queen by that name:' : `${q.names.length} queens by that name:`));
      const list = make('div', 'dr-find-list');
      q.names.slice(0, 30).forEach((n) => list.append(card(n.id, n.name)));
      el.append(list);
      if (q.names.length === 2) el.append(drLink(`Compare ${q.names[0].name} and ${q.names[1].name}`, { tab: 'queens', find: `${q.names[0].name} vs ${q.names[1].name}` }, 'dr-find-more'));
      return;
    }
    const hits = q.conds.length || q.sort ? drAsk.run(q.conds, idx, { off: off.ids, sort: q.sort }) : [];
    if (q.conds.length || q.sort) say(drAsk.answer(q, hits, idx, { off: off.ids }));
    if (q.conds.length || q.sort) {
      const chips = make('div', 'dr-find-chips');
      chips.append(make('span', 'dr-muted', 'Read as: queens who'));
      q.conds.forEach((c) => {
        const b = make('button', 'dr-chip' + (off.ids.has(c.id) ? ' dr-chip-off' : ''));
        b.type = 'button'; b.setAttribute('aria-pressed', String(!off.ids.has(c.id)));
        b.append(make('span', null, c.text), make('span', 'dr-chip-x', off.ids.has(c.id) ? '+' : '×'));
        b.title = off.ids.has(c.id) ? 'Use this condition again' : 'Leave this condition out';
        b.onclick = () => { off.ids.has(c.id) ? off.ids.delete(c.id) : off.ids.add(c.id); dash.setParams({}); };
        chips.append(b);
      });
      if (q.sort) chips.append(make('span', 'dr-chip dr-chip-sort', `ranked by ${q.sort.text}`));
      el.append(chips);
    }
    if (q.unknown.length) {
      const p = make('p', 'dr-find-unknown');
      p.append('Not understood, so left out: ', make('q', null, q.unknown.join(' ')));
      el.append(p);
    }
    if (!q.conds.length && !q.sort) {
      el.append(make('p', 'dr-muted', 'No queen by that name, and nothing I can search for. Try a name, or a question like “who won the most challenges on UK?”'));
      return;
    }
    // the matches as cards or as a table (?fview=table), the choice kept in the URL
    const asTable = dash.params().fview === 'table';
    const sw = make('div', 'dr-seg dr-find-view'); sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Show the queens as');
    [['cards', 'Cards'], ['table', 'Table']].forEach(([k, label]) => {
      const b = make('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(asTable === (k === 'table')));
      b.onclick = () => dash.setParams({ fview: k === 'table' ? 'table' : null }); sw.append(b);
    });
    if (hits.length > 1) el.append(sw);
    if (asTable && hits.length) {
      queenTable(el, hits, q);
      el.append(make('p', 'dr-muted dr-find-note', 'Answered by fixed rules from the data, not by AI. Click a column to sort by it.'));
      return;
    }
    const all = el._all === f;
    const unit = q.sort ? q.sort.text.replace(/^the (most|fewest|oldest|youngest|most recent|first) ?/, '') : '';
    const list = make('div', 'dr-find-list');
    let place = 0;   // tied queens share a place: #2, #2, #2, #5
    hits.slice(0, all ? hits.length : 24).forEach((h, i) => {
      if (!i || h.value !== hits[i - 1].value) place = i + 1;
      const c = card(h.queen.id, h.queen.name);
      const body = c.querySelector('.dr-with-face > span:last-child');
      if (q.sort && q.sort.f !== 'date') {
        body.append(make('div', 'dr-find-value', q.sort.f === 'age' ? `#${place} · aged ${h.value}`
          : q.sort.f === 'rating' && h.queen.rating ? `#${place} · ${h.queen.rating.won}–${h.queen.rating.lost}${h.queen.rating.ties ? `–${h.queen.rating.ties}` : ''} in lip syncs`   // a record, not the sort key
          : `#${place} · ${drFmt(h.value)} ${unit}`));
      }
      const why = make('div', 'dr-find-why dr-muted');
      why.textContent = h.recs.map((r) => `${drSeasonTag(r.season_id)}: ${drRankText(r.rank)}`).join(' · ');
      body.append(why);
      if (h.eps && h.eps.length) {   // the episodes that matched: "“Snatch Game” (US 5, ep 5): won"
        const ep = make('div', 'dr-find-why dr-muted');
        ep.textContent = h.eps.slice(0, 3).map((e) => `${e.ep && e.ep.title ? `“${e.ep.title}” ` : ''}(${drSeasonTag(e.season_id)}, ep ${e.episode}): ${EP_SAY[e.pl] || e.pl}`).join(' · ') + (h.eps.length > 3 ? ` +${h.eps.length - 3}` : '');
        body.append(ep);
      }
      if (h.hits.length) {
        const ls = make('div', 'dr-find-why dr-muted');
        ls.textContent = h.hits.slice(0, 3).map((l) => `“${l.song}” (${drSeasonTag(l.season_id)}, ${l.result || 'no result'})`).join(' · ') + (h.hits.length > 3 ? ` +${h.hits.length - 3}` : '');
        body.append(ls);
      }
      list.append(c);
    });
    el.append(list);
    if (hits.length > 24) {
      const b = make('button', 'dash-select dr-find-more', all ? 'Show fewer' : `Show all ${drFmt(hits.length)}`);
      b.type = 'button'; b.onclick = () => { el._all = all ? null : f; dash.setParams({}); };
      el.append(b);
    }
    el.append(make('p', 'dr-muted dr-find-note', 'Answered by fixed rules from the data, not by AI: the chips show how the question was read, and you can switch any of them off. Counts add up the seasons named (or all of them); a plain number means exactly that many.' +
      (q.conds.some((c) => c.spec && c.spec.type) || (q.sort && q.sort.f.startsWith('ep:')) ? ' Kinds of challenge (Snatch Game, Rusical, ball…) are read from each challenge’s description by keywords, so a few may be off: the episode titles on the cards show which were counted.' : '')));
  });

  const queen = () => drBy('careers', 'queen_id').get(drQueen());
  const records = () => drGroup('season_records', 'queen_id').get(drQueen()) || [];

  // ---------- previous / next queen: A to Z through every queen, or through her latest season's
  // cast in finishing order (?qorder=season); the arrow keys step too, when not typing
  const order = () => (dash.params().qorder === 'season' ? 'season' : 'az');
  const neighbours = () => {
    const c = dash.data('careers'); const q = queen();
    if (c.status !== 'ok' || !q) return null;
    if (order() === 'season') {
      // the season stepped through: the one in the URL if she was on it, else her latest
      const S = drBy('seasons', 'season_id'); const when = (sid) => String((S.get(sid) || {}).premiere_date || '');
      const mine = records().slice().sort((a, b) => when(b.season_id).localeCompare(when(a.season_id)));
      const want = dash.params().qseason;
      const sid = mine.some((r) => r.season_id === want) ? want : (mine.find((r) => r.final_rank != null) || mine[0] || {}).season_id;
      const cast = (drGroup('season_records', 'season_id').get(sid) || []).slice()
        .sort((a, b) => (a.final_rank ?? 99) - (b.final_rank ?? 99) || a.name.localeCompare(b.name));
      const i = cast.findIndex((r) => r.queen_id === q.queen_id);
      const at = (r) => r && { id: r.queen_id, name: r.name, note: drRankText(r.final_rank) };
      return { prev: at(cast[i - 1]), next: at(cast[i + 1]), where: `${i + 1} of ${cast.length} on ${drSeasonTag(sid)}`, season: sid };
    }
    const all = c.data.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
    const i = all.findIndex((r) => r.queen_id === q.queen_id);
    const at = (r) => r && { id: r.queen_id, name: r.name };
    return { prev: at(all[i - 1] || all[all.length - 1]), next: at(all[i + 1] || all[0]), where: `${drFmt(i + 1)} of ${drFmt(all.length)}, A–Z` };
  };
  dash.draw('queen-nav', (el) => {
    const n = neighbours();
    if (!n) { el.replaceChildren(); return; }
    const step = (x, dir) => {
      if (!x) { const s = make('span', `dr-qnav-step dr-qnav-${dir} dr-qnav-none`); s.setAttribute('aria-hidden', 'true'); return s; }
      const a = drLink('', { tab: 'queens', queen: x.id, qorder: order() === 'season' ? 'season' : null, qseason: order() === 'season' ? n.season : null }, `dr-qnav-step dr-qnav-${dir}`);
      a.rel = dir;   // named by its own text ("← Previous Jimbo"), which voice control can match
      const text = make('span', 'dr-qnav-text');
      text.append(make('span', 'dr-qnav-dir', dir === 'prev' ? '← Previous' : 'Next →'), make('span', 'dr-qnav-name', x.name));
      if (x.note) text.append(make('span', 'dr-qnav-note', x.note));
      a.append(...(dir === 'prev' ? [drPortrait(x.id, x.name, 'sm'), text] : [text, drPortrait(x.id, x.name, 'sm')]));
      return a;
    };
    const mid = make('div', 'dr-qnav-mid');
    const seg = make('span', 'dr-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Order');
    [['az', 'A–Z'], ['season', 'Her season']].forEach(([k, label]) => {
      const b = make('button', null, label); b.type = 'button'; b.setAttribute('aria-pressed', String(order() === k));
      b.onclick = () => dash.setParams({ qorder: k === 'az' ? null : k, qseason: null });
      seg.append(b);
    });
    mid.append(drLink('All queens', { tab: 'queens', queen: null, qorder: null, qseason: null }, 'dr-qnav-all'), seg, make('span', 'dr-qnav-where', n.where));
    el.replaceChildren(step(n.prev, 'prev'), mid, step(n.next, 'next'));
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (drTab() !== 'queens' || dash.params().find) return;
    const a = document.activeElement;
    if (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable || a.closest('.dr-mm, [role="tablist"], .dr-table-wrap'))) return;
    const link = document.querySelector(`.dr-queen-nav a[rel="${e.key === 'ArrowLeft' ? 'prev' : 'next'}"]`);
    if (link) { e.preventDefault(); link.click(); }
  });

  dash.draw('queen-name', (el) => {
    const q = queen();
    el.textContent = q ? q.name : '';
    // the page title too (the menu's draw runs before the queens have loaded)
    if (q && drTab() === 'queens' && !dash.params().find) document.title = `${q.name} · The Werkroom`;
  });

  dash.draw('queen-portrait', (el) => {
    const q = queen();
    if (!q) { el.replaceChildren(); return; }
    el.replaceChildren(drPortrait(q.queen_id, q.name, 'lg'));
  });

  dash.draw('queen-photo-credit', (el) => {
    const q = queen();
    const c = q && drPhotoCredit(q.queen_id);
    if (c) el.replaceChildren(c); else el.replaceChildren();
  });

  dash.draw('queen-caption', (el) => {
    const q = queen();
    if (!q || dash.data('season_records').status !== 'ok') { el.textContent = ''; return; }
    const sBy = drBy('seasons', 'season_id');
    const fr = [...new Map(records().map((r) => sBy.get(r.season_id)).filter(Boolean).map((s) => [s.franchise_id, s])).values()];
    el.replaceChildren(`${q.n_seasons} season${q.n_seasons > 1 ? 's' : ''} in `);
    fr.forEach((s, i) => { if (i) el.append(i === fr.length - 1 ? ' and ' : ', '); el.append(drFranchiseLink(s.franchise_id, s.franchise)); });
    // where she was born (Wikidata), linked to the others born there
    const b = (records().find((r) => r.birthplace) || {}).birthplace;
    if (b) {
      const a = drLink(b, { tab: 'queens', queen: null, find: `queens born in ${b.split(',')[0].trim()}` }); a.title = `Every queen born in ${b.split(',')[0].trim()}`;
      el.append(' · born in ', a);
    }
  });

  // a draw about the chosen queen: nothing (and nothing loaded) without one, as on the index
  const perQueen = (fn) => (el) => { if (!drQueen()) { el.replaceChildren(); return; } fn(el); };

  dash.draw('queen-tiles', perQueen((el) => {
    const q = queen();
    if (!q) { el.replaceChildren(); return; }
    const rs = records();
    const all = dash.data('careers').data || [];
    const among = (k, v = q[k]) => drStanding(all.map((c) => c[k]), v, 'queens');
    const S = drBy('seasons', 'season_id');
    const best = rs.filter((r) => r.final_rank != null && r.final_rank === q.best_rank);
    const bestNote = best.length ? `${best.length > 1 ? `${best.length} times, first ` : ''}on ${drSeasonTag(best[0].season_id)}, of ${(S.get(best[0].season_id) || {}).n_queens ?? '?'} queens` : '';
    const lsN = q.lipsync_wins + q.lipsync_losses;
    const bottoms = d3.sum(rs, (r) => r.bottoms);
    const winners = all.filter((c) => c.n_titles).length;
    drTiles(el, [
      ['Seasons', q.n_seasons, null, among('n_seasons')],
      ['Titles', q.n_titles, q.n_titles ? 'gold' : null, q.n_titles ? among('n_titles') : `${drFmt(winners)} of ${drFmt(all.length)} queens have one`],
      ['Best placement', drRankText(q.best_rank), drMetal(q.best_rank), bestNote],
      ['Challenge wins', q.challenge_wins, null, among('challenge_wins')],
      ['Times in the bottom', bottoms, null, among('bottoms', bottoms)],
      ['Lip syncs won–lost', `${q.lipsync_wins}–${q.lipsync_losses}`, null, lsN ? `won ${drPct(q.lipsync_wins / lsN)} of ${lsN}` : 'never had to lip sync for her life'],
    ]);
  }));

  dash.draw('queen-seasons', perQueen((table) => {
    const st = drReady('season_records', 'seasons');
    drMessage(table.parentElement, st, 'Her seasons');
    if (st !== 'ok') { table.replaceChildren(); return; }
    const sBy = drBy('seasons', 'season_id');
    drTable(table, records(), [
      { key: 'season_id', label: 'Season', cell: (r) => drSeasonLink(r.season_id), sortValue: (r) => sBy.get(r.season_id).premiere_date },
      { key: 'final_rank', label: 'Placed', num: true, cell: (r) => drRankText(r.final_rank) },
      { key: 'wins', label: 'Wins', num: true }, { key: 'highs', label: 'Highs', num: true },
      { key: 'safes', label: 'Safe', num: true }, { key: 'lows', label: 'Lows', num: true },
      { key: 'bottoms', label: 'Bottoms', num: true },
      { key: 'ls_won', label: 'Lip syncs', num: true, cell: (r) => `${r.ls_won}–${r.ls_lost}` },
      { key: 'age', label: 'Age', num: true },
    ], { sort: 'season_id', dir: 1 });
  }));

  dash.draw('queen-grid', perQueen((el) => {
    const st = drReady('track_records', 'season_records');
    drMessage(el, st, 'Her track records');
    if (st !== 'ok') { el.querySelectorAll('svg').forEach((n) => n.remove()); return; }
    const mine = (drGroup('track_records', 'queen_id').get(drQueen()) || []);
    const groups = records().map((r) => ({ label: drSeasonLabel(r.season_id), side: r.final_rank == null ? '–' : String(Math.round(r.final_rank)),
      rs: mine.filter((t) => t.season_id === r.season_id) })).filter((g) => g.rs.length);
    drGrid(el, groups, `Track records of ${(queen() || {}).name}: one row per season, one column per episode, coloured by placement.`);
  }));

  // ---------- her story: seasons in airing order, the gaps between them, the moments in each
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const longAgo = (a, b) => {   // the time between two dates, in words
    const m = (new Date(b) - new Date(a)) / (864e5 * 30.44);
    if (m < 1) return 'Weeks later';
    if (m < 12) return `${Math.round(m)} month${Math.round(m) === 1 ? '' : 's'} later`;
    const y = Math.floor(m / 12), r = Math.round(m - y * 12);
    return `${y} year${y === 1 ? '' : 's'}${r >= 1 && r < 12 ? ` and ${r} month${r === 1 ? '' : 's'}` : ''} later`;
  };
  const OUT = { eliminated: 'Eliminated', quit: 'Quit the competition', withdrew: 'Withdrew', disqualified: 'Disqualified' };
  dash.draw('queen-story', perQueen((el) => {
    const st = drReady('season_records', 'track_records', 'lipsyncs', 'episodes', 'seasons');
    drMessage(el, st, 'Her story');
    el.replaceChildren();
    if (st !== 'ok') return;
    const qid = drQueen();
    const sBy = drBy('seasons', 'season_id');
    const epsBy = drGroup('episodes', 'season_id');
    const mine = drGroup('track_records', 'queen_id').get(qid) || [];
    const ls = dash.data('lipsyncs').data.filter((l) => (l.queens || []).some((q) => q.queen_id === qid));
    const dateOf = (sid, n) => ((epsBy.get(sid) || []).find((e) => +e.episode === +n) || {}).air_date || null;
    const seasons = records().map((r) => {
      const tr = mine.filter((t) => t.season_id === r.season_id).sort((a, b) => a.episode - b.episode);
      const dates = tr.map((t) => dateOf(r.season_id, t.episode)).filter(Boolean).sort();
      const s = sBy.get(r.season_id) || {};
      return { r, tr, first: dates[0] || s.premiere_date || null, last: dates[dates.length - 1] || s.premiere_date || null };
    }).sort((a, b) => String(a.first).localeCompare(String(b.first)));
    const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : null);
    seasons.forEach((x, i) => {
      if (i && x.first && seasons[i - 1].last) el.append(mk('li', 'dr-story-gap', x.first <= seasons[i - 1].last ? 'At the same time' : longAgo(seasons[i - 1].last, x.first)));
      const { r, tr } = x; const sid = r.season_id;
      const li = mk('li', 'dr-story-season' + (r.is_winner ? ' dr-story-won' : ''));
      const h = mk('h3', 'dr-story-h'); h.append(drSeasonLink(sid));
      const span = [fmt(x.first), fmt(x.last)].filter(Boolean); const when = span[0] === span[1] ? span[0] : span.join(' – ');
      const end = r.is_winner ? 'Winner' : r.final_rank != null ? `${drOrdinal(Math.round(r.final_rank))} place` : null;
      li.append(h, mk('p', 'dr-muted dr-story-meta', [when, end].filter(Boolean).join(' · ')));
      // a strip of squares, one per episode, coloured as in the grid
      if (tr.length) {
        const strip = mk('div', 'dr-story-strip'); strip.setAttribute('aria-hidden', 'true');
        tr.forEach((t) => { const c = mk('i'); c.style.background = drPlacement.fill(t.placement); c.title = `Episode ${t.episode}: ${drPlacement.label[t.placement] || t.placement}`; strip.append(c); });
        li.append(strip);
      }
      const ev = [];   // [episode, node]
      const epLink = (n) => drLink(`Episode ${n}`, { tab: 'seasons', season: sid, episode: n });
      const epTitle = (n) => { const e = (epsBy.get(sid) || []).find((y) => +y.episode === +n); return e && e.title ? ` (“${e.title}”)` : ''; };
      const lsHere = ls.filter((l) => l.season_id === sid);
      const outBySync = new Set(lsHere.filter((l) => (l.queens.find((q) => q.queen_id === qid) || {}).eliminated).map((l) => +l.episode));
      // back after going home: the episode she is next in, when it doesn't say so itself
      let wasOut = false;
      tr.forEach((t) => {
        const n = +t.episode;
        if (wasOut && t.placement !== 'returned' && !OUT[t.placement]) { const b = mk('li', 'dr-story-ev dr-story-returned'); b.append(epLink(n), ': back in the competition.'); ev.push([n, -1, b]); }
        wasOut = !!OUT[t.placement] || (t.placement === 'returned_lost');
        if (t.placement === 'returned') wasOut = false;
        const p = mk('li', `dr-story-ev dr-story-${t.placement}`);
        if (t.placement === 'win') p.append(epLink(n), `: won the challenge${epTitle(n)}.`);
        else if (t.placement === 'winner') p.append(epLink(n), ': crowned the winner.');
        else if (t.placement === 'runner_up') p.append(epLink(n), ': runner-up.');
        else if (t.placement === 'returned') p.append(epLink(n), ': came back into the competition.');
        else if (OUT[t.placement] && !outBySync.has(n)) p.append(epLink(n), `: ${OUT[t.placement].toLowerCase()}.`);
        else return;
        ev.push([n, 0, p]);
      });
      lsHere.forEach((l) => {
        const me = l.queens.find((q) => q.queen_id === qid); const others = l.queens.filter((q) => q.queen_id !== qid && q.name);
        const p = mk('li', `dr-story-ev dr-story-ls dr-story-ls-${['won', 'tie_won'].includes(me.result) ? 'won' : me.eliminated ? 'out' : 'other'}`);
        p.append(epLink(l.episode), ': lip synced');
        if (l.song) p.append(' to ', drSongCredit(l.song, l.artist));
        if (others.length) { p.append(' against '); others.forEach((q, j) => { if (j) p.append(j === others.length - 1 ? ' and ' : ', '); p.append(drQueenLink(q.queen_id, q.name)); }); }
        p.append(': ', mk('b', null, me.eliminated ? (me.result === 'tie_lost' ? 'tie, both went home' : 'lost and went home') : drLipsyncResult(me)), '.');
        const clip = drClip(l.lipsync_id); if (clip) p.append(clip);
        ev.push([+l.episode, 1, p]);
      });
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (ev.length) { const ol = mk('ol', 'dr-story-evs'); ol.append(...ev.map((e) => e[2])); li.append(ol); }
      else li.append(mk('p', 'dr-muted', 'No wins or lip syncs recorded that season.'));
      el.append(li);
    });
  }));

  // ---------- queens with a record like hers: each queen's run as rates (per episode: wins, highs,
  // lows, bottoms; how far she got for her cast's size; share of lip syncs won), each scaled by
  // its spread across queens; the nearest by plain distance. From the (spoiler-filtered) rows.
  const profiles = () => {
    const recs = dash.data('season_records').data, S = drBy('seasons', 'season_id');
    const key = recs;
    if (profiles._key === key) return profiles._v;
    const by = d3.group(recs, (r) => r.queen_id);
    const ps = [];
    by.forEach((rs, qid) => {
      const ep = d3.sum(rs, (r) => +r.episodes || 0);
      if (ep < 3) return;
      const sum = (k) => d3.sum(rs, (r) => +r[k] || 0);
      const finish = d3.mean(rs.filter((r) => r.final_rank != null && S.get(r.season_id)), (r) => {
        const n = +S.get(r.season_id).n_queens || 0; return n > 1 ? 1 - (r.final_rank - 1) / (n - 1) : 1;
      });
      const lsw = sum('ls_won'), lsl = sum('ls_lost');
      const best = rs.filter((r) => r.final_rank != null).sort((a, b) => a.final_rank - b.final_rank)[0];
      ps.push({ qid, name: rs[0].name, ep, wins: sum('wins'), bottoms: sum('bottoms'), lsw, lsl, best, titles: rs.filter((r) => r.is_winner === true || r.is_winner === 'true').length,
        x: [sum('wins') / ep, sum('highs') / ep, sum('lows') / ep, sum('bottoms') / ep, finish ?? 0.5, (lsw + 1) / (lsw + lsl + 2)] });
    });
    const sd = ps[0] ? ps[0].x.map((_, i) => d3.deviation(ps, (p) => p.x[i]) || 1) : [];
    ps.forEach((p) => { p.z = p.x.map((v, i) => v / sd[i]); });
    profiles._key = key; profiles._v = ps;
    return ps;
  };
  const MEASURES = ['wins', 'highs', 'lows', 'bottoms', 'how far she got', 'lip syncs'];
  dash.draw('queen-similar', (el) => {
    if (!drQueen()) { el.replaceChildren(); return; }
    const st = drReady('season_records', 'seasons');
    if (st !== 'ok') { drMessage(el, st, 'The records'); return; }
    const ps = profiles(), me = ps.find((p) => p.qid === drQueen());
    if (!me) { el.replaceChildren(make('li', 'dr-muted', 'Too few episodes (fewer than three) to compare her record.')); return; }
    const near = ps.filter((p) => p !== me).map((p) => ({ p, d: Math.hypot(...p.z.map((v, i) => v - me.z[i])) }))
      .sort((a, b) => a.d - b.d || a.p.name.localeCompare(b.p.name)).slice(0, 6);
    el.replaceChildren(...near.map(({ p }) => {
      const li = make('li', 'dr-similar-item');
      li.append(drQueenFaced(p.qid, p.name, 'sm'));
      const best = p.titles > 1 ? `${p.titles} titles` : p.best && +p.best.final_rank === 1 ? `won ${drSeasonTag(p.best.season_id)}`
        : p.best ? `best ${drRankText(p.best.final_rank)} on ${drSeasonTag(p.best.season_id)}` : '';
      const line = [`${p.wins} win${p.wins === 1 ? '' : 's'}, ${p.bottoms} bottom${p.bottoms === 1 ? '' : 's'} in ${p.ep} episodes`, best,
        p.lsw + p.lsl ? `lip syncs ${p.lsw}–${p.lsl}` : 'never lip synced'].filter(Boolean).join(' · ');
      // the measure they are closest on, and the one they differ most on
      const diffs = p.z.map((v, i) => Math.abs(v - me.z[i]));
      const close = MEASURES[diffs.indexOf(Math.min(...diffs))], far = MEASURES[diffs.indexOf(Math.max(...diffs))];
      li.append(make('span', 'dr-muted dr-similar-line', line), make('span', 'dr-muted dr-similar-why', `Closest on ${close}; furthest on ${far}.`));
      return li;
    }));
  });

  dash.draw('queen-videos', (el) => {
    const q = drQueen();
    if (!q) { el.replaceChildren(); return; }   // (the index: no queen, nothing to load)
    const sids = drVideoSeasons(q);
    const V = sids && drVideos(sids);
    // her lip syncs first, then the rest, newest first
    const vs = V && (V.byQueen.get(q) || []);
    const ordered = vs && [...vs.filter((v) => v.lipsync_id), ...vs.filter((v) => !v.lipsync_id)];
    drVideoSection(el, ordered, 'No video from the official channels names her in its title.');
  });

  dash.draw('queen-lipsyncs', perQueen((table) => {
    const st = drReady('lipsyncs');
    drMessage(table.parentElement, st, 'Her lip syncs');
    if (st !== 'ok') { table.replaceChildren(); return; }
    const qid = drQueen();
    const sBy = drBy('seasons', 'season_id');
    const rows = dash.data('lipsyncs').data.filter((l) => (l.queens || []).some((q) => q.queen_id === qid)).map((l) => ({
      ...l, me: l.queens.find((q) => q.queen_id === qid), others: l.queens.filter((q) => q.queen_id !== qid && q.name), date: (sBy.get(l.season_id) || {}).premiere_date,
    }));
    drTable(table, rows, [
      { key: 'date', label: 'Season', cell: (l) => drSeasonLink(l.season_id) },
      { key: 'episode', label: 'Ep.', num: true },
      { key: 'song', label: 'Song', cell: (l) => { const s = drSongCredit(l.song, l.artist, false); const c = drClip(l.lipsync_id); if (c) s.append(c); return s; } },
      { key: 'others', label: 'Against', nosort: true, cell: (l) => {
        const span = document.createElement('span');
        l.others.forEach((q, i) => { if (i) span.append(', '); span.append(drQueenLink(q.queen_id, q.name)); });
        if (!l.others.length) span.textContent = '–';
        return span;
      } },
      { key: 'result', label: 'Result', sortValue: (l) => l.me.result, cell: (l) => drLipsyncResult(l.me) },
    ], { sort: 'date', dir: 1, empty: 'She never lip synced.' });
  }));

  dash.draw('queen-strength', perQueen((el) => {
    const r = drBy('lipsync_ratings', 'queen_id').get(drQueen());
    if (!r || !(r.ranked === true || r.ranked === 'true')) {
      el.textContent = r ? 'Too few decided lip syncs (fewer than four) for a strength estimate.' : '';
      return;
    }
    const plain = drLink('in plain words', { tab: 'plain', queen: null }); plain.href += '#pm-strength';
    const models = drLink('the lip sync model', { tab: 'models', queen: null }); models.href += '#lipsync';
    el.replaceChildren(`Lip syncs: ${r.wins} won, ${r.losses} lost${r.ties ? `, ${r.ties} tied` : ''}. `,
      'Does that make her a better lip syncer? Not on the evidence: ', models, ' (', plain, ') finds no lasting difference in talent between queens: '
      + 'a lip sync turns on the night, and on her track record that season (the queen with the better record usually survives), not on who she is.');
  }));

  // ---------- the index: the Queens tab with no queen chosen (and no question asked)
  const queenNames = () => {   // a datalist of every queen's name, for the compare boxes
    let dl = document.getElementById('dr-queen-names');
    const c = dash.data('careers');
    if (!dl) { dl = document.createElement('datalist'); dl.id = 'dr-queen-names'; document.body.append(dl); }
    if (c.status === 'ok' && dl._key !== c.data) {
      dl._key = c.data;
      dl.replaceChildren(...c.data.slice().sort((a, b) => a.name.localeCompare(b.name)).map((r) => { const o = document.createElement('option'); o.value = r.name; return o; }));
    }
    return dl.id;
  };
  const byName = (s) => { const n = String(s || '').trim().toLowerCase(); return n ? dash.data('careers').data.find((r) => r.name.toLowerCase() === n) : null; };
  // two boxes and a button: opens the search's side-by-side ("Jinkx Monsoon vs Alaska")
  const compareForm = (first) => {
    const form = make('form', 'dr-qcompare');
    const box = (id, label, value) => {
      const l = make('label', 'dr-qcompare-field'); l.htmlFor = id; l.append(make('span', null, label));
      const i = make('input'); i.id = id; i.type = 'text'; i.autocomplete = 'off'; i.setAttribute('list', queenNames()); i.placeholder = 'Type a name'; if (value) i.value = value;
      l.append(i); return [l, i];
    };
    const uid = first ? 'q' : 'i';
    const [la, a] = box(`dr-cmp-a-${uid}`, first ? 'Her' : 'First queen', first ? first.name : '');
    const [lb, b] = box(`dr-cmp-b-${uid}`, first ? 'Compare with' : 'Second queen');
    if (first) la.hidden = true;
    const go = make('button', 'dr-btn', 'Compare'); go.type = 'submit';
    const msg = make('p', 'dr-muted dr-qcompare-msg'); msg.setAttribute('aria-live', 'polite');
    form.append(la, lb, go, msg);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const A = byName(a.value), B = byName(b.value);
      if (!A || !B) { msg.textContent = `No queen called “${(!A ? a : b).value.trim() || '…'}”. Pick a name from the list as you type.`; return; }
      if (A.queen_id === B.queen_id) { msg.textContent = 'Pick two different queens.'; return; }
      dash.go({ tab: 'queens', find: `${A.name} vs ${B.name}`, queen: null });
    });
    return form;
  };

  // three pairs to try: queens who lip synced against each other, picked at random once per visit
  // ("Show others" picks again); preferring queens with a photo, no queen twice
  let pairs = null;
  const tryPairs = () => {
    if (pairs) return pairs;
    const ls = dash.data('lipsyncs'), f = dash.data('queen_images');
    if (ls.status !== 'ok' || f.status === 'loading') return [];
    const known = new Set(dash.data('careers').data.map((r) => r.queen_id));
    const faces = f.status === 'ok' ? new Set(f.data.map((r) => r.queen_id)) : null;
    const two = ls.data.filter((r) => r.queens.length === 2 && r.queens.every((q) => known.has(q.queen_id)));
    const withFaces = faces ? two.filter((r) => r.queens.every((q) => faces.has(q.queen_id))) : two;
    const pool = d3.shuffle((withFaces.length >= 6 ? withFaces : two).slice());
    const used = new Set(), out = [];
    for (const r of pool) {
      if (out.length === 3) break;
      if (r.queens.some((q) => used.has(q.queen_id))) continue;
      r.queens.forEach((q) => used.add(q.queen_id));
      out.push(r.queens.map((q) => q.name));
    }
    return (pairs = out);
  };

  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
  const letterOf = (name) => { const c = String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^the /i, '').charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : '#'; };
  // ---------- guess the queen: clues from hardest to easiest, a wrong guess shows the next one.
  // From the spoiler-filtered rows, so a hidden season gives nothing away. One node, kept across
  // the index's redraws, so a game survives a click on a letter.
  const G = { started: false, fr: localStorage.getItem('dr-guess-f') || '', q: null };
  const guessNode = make('section', 'dr-qindex-sec dr-guess');
  const fold = (x) => String(x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const tally = () => { try { return JSON.parse(localStorage.getItem('dr-guess')) || { played: 0, won: 0, points: 0 }; } catch { return { played: 0, won: 0, points: 0 }; } };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const newRound = () => {
    const S = drBy('seasons', 'season_id');
    const inF = (c) => !G.fr || String(c.seasons || '').split(' ').some((sid) => (S.get(sid) || {}).franchise_id === G.fr);
    const pool = dash.data('careers').data.filter((c) => inF(c) && c.seasons);
    if (!pool.length) { G.q = null; return; }
    const c = pool[Math.floor(Math.random() * pool.length)];
    const sids = String(c.seasons).split(' ').filter((sid) => S.has(sid))
      .sort((a, b) => String(S.get(a).premiere_date || '').localeCompare(String(S.get(b).premiere_date || '')));
    const first = S.get(sids[0]) || {};
    const home = (dash.data('hometowns').data || []).find((h) => h.queen_id === c.queen_id);
    const roles = (dash.data('roles').data || []).filter((r) => r.queen_id === c.queen_id);
    const role = roles.length ? roles[Math.floor(Math.random() * roles.length)].role : null;
    const initials = c.name.split(/\s+/).filter((w) => /\p{L}/u.test(w)).map((w) => w.match(/\p{L}/u)[0].toUpperCase() + '.').join(' ');
    const clues = [
      `She first competed in ${first.year || String(first.premiere_date || '').slice(0, 4) || 'an unknown year'}` + (sids.length > 1 ? `, and has been on ${sids.length} seasons.` : ', on one season only.'),
      home && home.country ? `She is from ${/^(United|Netherlands|Philippines|Czech Republic|Dominican Republic)/.test(home.country) ? 'the ' : ''}${home.country.replace("People's Republic of China", 'China')}.` : null,
      `Her record: ${plural(+c.challenge_wins || 0, 'challenge win')} and ${plural(+c.bottoms || 0, 'time')} in the bottom; lip syncs ${+c.lipsync_wins || 0}–${+c.lipsync_losses || 0}.`,
      +c.n_titles ? `She has won ${+c.n_titles === 1 ? 'a crown' : `${c.n_titles} crowns`}.` : c.best_rank != null ? `Her best finish: ${drRankText(c.best_rank)}.` : null,
      role ? `In one episode she played ${role}.` : null,
      home && home.place ? `Her hometown: ${home.place}.` : null,
      `Her season${sids.length > 1 ? 's' : ''}: ${sids.map((sid) => drSeasonTag(sid)).join(', ')}.`,
      `Her initials: ${initials}`,
    ].filter(Boolean);
    G.q = { id: c.queen_id, name: c.name, clues, shown: 1, wrong: [], done: null };
  };
  const finish = (won) => {
    const t = tally(); t.played += 1;
    if (won) { t.won += 1; t.points += G.q.clues.length - G.q.shown + 1; }
    localStorage.setItem('dr-guess', JSON.stringify(t));
    G.q.done = won ? 'won' : 'lost';
  };
  const renderGuess = (focus) => {
    const head = [make('h2', null, 'Guess the queen'),
      make('p', 'dr-muted', 'Clues from her record, one at a time, from hard to easy. Each wrong guess (or a click on "Another clue") shows the next. The fewer clues you need, the more points.')];
    const ctl = make('div', 'dr-controls');
    const fl = make('label'); fl.htmlFor = 'dr-guess-f'; fl.append('Queens from ');
    const sel = make('select'); sel.id = 'dr-guess-f'; sel.append(new Option('every franchise', ''));
    d3.groups(dash.data('seasons').data, (x) => x.franchise_id).forEach(([f, ss]) => sel.append(new Option(drFranchiseShort(ss[0].franchise), f)));
    sel.value = G.fr;
    sel.addEventListener('change', () => { G.fr = sel.value; localStorage.setItem('dr-guess-f', G.fr); newRound(); renderGuess(); });
    fl.append(sel); ctl.append(fl);
    const q = G.q;
    if (!q) { guessNode.replaceChildren(...head, ctl, make('p', 'dr-muted', 'No queens to guess from here.')); return; }
    const ol = make('ol', 'dr-guess-clues');
    q.clues.slice(0, q.done ? q.clues.length : q.shown).forEach((c, i) => {
      const li = make('li', i >= q.shown ? 'dr-guess-late' : null, c); ol.append(li);
    });
    const body = [ol];
    if (q.wrong.length) body.push(make('p', 'dr-muted dr-guess-wrong', `Not ${q.wrong.join(', not ')}.`));
    const t = tally();
    if (!q.done) {
      const form = make('form', 'dr-guess-form');
      const lab = make('label', 'dr-sr', 'Your guess'); lab.htmlFor = 'dr-guess-in';
      const inp = make('input'); inp.id = 'dr-guess-in'; inp.type = 'text'; inp.autocomplete = 'off'; inp.setAttribute('list', 'dr-guess-names');
      inp.placeholder = 'Her name…';
      const dl = make('datalist'); dl.id = 'dr-guess-names';
      dash.data('careers').data.map((c) => c.name).sort((a, b) => a.localeCompare(b)).forEach((n) => dl.append(new Option(n)));
      const go = make('button', 'dr-btn', 'Guess'); go.type = 'submit';
      const more = make('button', 'dr-btn', 'Another clue'); more.type = 'button'; more.disabled = q.shown >= q.clues.length;
      const quit = make('button', 'dr-linkbtn', 'Give up'); quit.type = 'button';
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const g = inp.value.trim(); if (!g) return;
        if (fold(g) === fold(q.name)) finish(true);
        else { q.wrong.push(g); if (q.shown < q.clues.length) q.shown += 1; else finish(false); }
        renderGuess(true);
      });
      more.addEventListener('click', () => { q.shown = Math.min(q.clues.length, q.shown + 1); renderGuess(true); });
      quit.addEventListener('click', () => { finish(false); renderGuess(); });
      form.append(lab, inp, dl, go, more, quit);
      body.push(form, make('p', 'dr-muted dr-guess-count', `Clue ${q.shown} of ${q.clues.length}.`));
    } else {
      const res = make('div', 'dr-guess-result'); res.setAttribute('role', 'status');
      const pts = q.clues.length - q.shown + 1;
      res.append(make('strong', null, q.done === 'won' ? `Yes! ${plural(pts, 'point')}, after ${plural(q.shown, 'clue')}.` : 'It was:'), ' ', drQueenFaced(q.id, q.name, 'sm'));
      const next = make('button', 'dr-btn', 'Another queen'); next.type = 'button';
      next.addEventListener('click', () => { newRound(); renderGuess(true); });
      body.push(res, next);
    }
    body.push(make('p', 'dr-muted dr-guess-tally', t.played ? `You've guessed ${t.won} of ${t.played} (${plural(t.points, 'point')}). Kept in this browser.` : ''));
    guessNode.replaceChildren(...head, ctl, ...body);
    if (focus) (guessNode.querySelector('#dr-guess-in') || guessNode.querySelector('.dr-guess-result + .dr-btn'))?.focus();
  };
  const guessSection = () => {
    if (!G.started) {
      const b = make('button', 'dr-btn', 'Play'); b.type = 'button';
      b.addEventListener('click', () => { G.started = true; dash.setParams({}); });
      guessNode.replaceChildren(make('h2', null, 'Guess the queen'),
        make('p', 'dr-muted', 'A queen picked at random, and clues from her record one at a time. How few do you need?'), b);
      return guessNode;
    }
    const st = drReady('careers', 'seasons', 'roles', 'hometowns');
    if (st !== 'ok') { guessNode.replaceChildren(make('h2', null, 'Guess the queen'), make('p', 'dr-muted', st === 'error' ? 'The clues could not be loaded.' : 'Picking a queen…')); return guessNode; }
    if (!G.q) { newRound(); renderGuess(true); }
    else if (!guessNode.querySelector('.dr-guess-clues')) renderGuess();
    return guessNode;
  };

  dash.draw('queen-index', (el) => {
    const p = dash.params();
    const on = !p.queen && !p.find;
    el.closest('.dr-panel').classList.toggle('dr-index', on);
    if (!on) { el.replaceChildren(); return; }
    const st = drReady('careers', 'seasons');
    if (st !== 'ok') { el.replaceChildren(make('p', 'dr-muted', st === 'error' ? 'The queens could not be loaded.' : 'Loading the queens…')); return; }
    const cs = dash.data('careers').data;
    const S = drBy('seasons', 'season_id');
    const out = [];
    out.push(make('h1', null, 'Queens'));
    const nf = new Set(dash.data('seasons').data.map((s) => s.franchise_id)).size;
    out.push(make('p', 'dr-lede', `${drFmt(cs.length)} queens from ${nf} franchises. Find one below, ask a question about them, or let chance decide.`));
    const row = make('div', 'dr-controls');
    const rnd = make('button', 'dr-btn', 'A random queen'); rnd.type = 'button';
    rnd.addEventListener('click', () => { const id = drRandomQueen(); if (id) dash.go({ tab: 'queens', queen: id }); });
    const ask = make('button', 'dr-btn', 'Ask about the queens'); ask.type = 'button'; ask.setAttribute('data-ask-open', '');
    row.append(rnd, ask); out.push(row);

    // compare two queens
    const cmp = make('section', 'dr-qindex-sec');
    cmp.append(make('h2', null, 'Compare two queens'), make('p', 'dr-muted', 'Their seasons side by side, whether they met, and their lip syncs against each other.'), compareForm(null));
    const tries = tryPairs();
    if (tries.length) {
      const t = make('p', 'dr-qcompare-try'); t.append('Or try: ');
      tries.forEach(([a, b], i) => { if (i) t.append(' · '); t.append(drLink(`${a} vs ${b}`, { tab: 'queens', find: `${a} vs ${b}` })); });
      const again = make('button', 'dr-linkbtn dr-qcompare-again', 'Show others'); again.type = 'button';
      again.addEventListener('click', () => { pairs = null; dash.setParams({}); });
      t.append(' ', again);
      cmp.append(t);
    }
    out.push(cmp);
    out.push(guessSection());

    // every queen, A to Z (one letter at a time), in one franchise or all
    const az = make('section', 'dr-qindex-sec');
    az.append(make('h2', null, 'Every queen, A to Z'));
    const fr = p.qf || '';
    const inF = (r) => !fr || r.seasons && String(r.seasons).split(' ').some((sid) => (S.get(sid) || {}).franchise_id === fr);
    const list = cs.filter(inF).sort((a, b) => a.name.localeCompare(b.name));
    const have = new Set(list.map((r) => letterOf(r.name)));
    const letter = LETTERS.includes(p.letter) && have.has(p.letter) ? p.letter : LETTERS.find((l) => have.has(l));
    const ctl = make('div', 'dr-controls dr-qindex-ctl');
    const fl = make('label'); fl.htmlFor = 'dr-qindex-f'; fl.append('Franchise ');
    const sel = make('select'); sel.id = 'dr-qindex-f';
    sel.append(new Option('All franchises', ''));
    d3.groups(dash.data('seasons').data, (s) => s.franchise_id).forEach(([f, ss]) => sel.append(new Option(drFranchiseShort(ss[0].franchise), f)));
    sel.value = fr;
    sel.addEventListener('change', () => dash.setParams({ qf: sel.value || null, letter: null }));
    fl.append(sel); ctl.append(fl);
    const bar = make('div', 'dr-letters'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'First letter');
    LETTERS.forEach((l) => {
      const b = make('button', null, l); b.type = 'button'; b.disabled = !have.has(l); b.setAttribute('aria-pressed', String(l === letter));
      if (l === '#') b.setAttribute('aria-label', 'Other (numbers and symbols)');
      b.addEventListener('click', () => dash.setParams({ letter: l }));
      bar.append(b);
    });
    az.append(ctl, bar);
    const mine = list.filter((r) => letterOf(r.name) === letter);
    az.append(make('p', 'dr-muted', `${mine.length} queen${mine.length === 1 ? '' : 's'} under ${letter === '#' ? 'other characters' : letter}${fr ? ` on ${sel.options[sel.selectedIndex].text}` : ''}${fr ? '' : ''}; ${drFmt(list.length)} in all.`));
    const grid = make('ul', 'dr-qindex-grid');
    mine.forEach((r) => {
      const li = make('li'); li.append(drQueenFaced(r.queen_id, r.name, 'sm'));
      const tags = String(r.seasons || '').split(' ').filter((sid) => S.has(sid)).map((sid) => drSeasonTag(sid));
      if (tags.length) li.append(make('span', 'dr-muted dr-qindex-seasons', tags.join(', ')));
      grid.append(li);
    });
    az.append(grid);
    out.push(az);
    el.replaceChildren(...out);
  });

  // compare with another queen, from her page
  dash.draw('queen-compare', (el) => {
    const q = queen();
    if (!q || dash.params().find) { el.replaceChildren(); return; }
    const det = make('details', 'dr-qcompare-wrap');
    const sum = make('summary', null, `Compare ${q.name} with another queen`);
    det.append(sum, compareForm(q));
    el.replaceChildren(det);
  });

  dash.draw('careers-body', (table) => {
    const st = drReady('careers');
    drMessage(table.parentElement, st, 'The careers');
    if (st !== 'ok') { table.replaceChildren(); return; }
    drTable(table, dash.data('careers').data.filter((r) => r.n_seasons > 1), [
      { key: 'name', label: 'Queen', cell: (r) => drQueenFaced(r.queen_id, r.name) },
      { key: 'n_seasons', label: 'Seasons', num: true }, { key: 'n_franchises', label: 'Franchises', num: true },
      { key: 'n_titles', label: 'Titles', num: true },
      { key: 'best_rank', label: 'Best', num: true, cell: (r) => drRankText(r.best_rank) },
      { key: 'challenge_wins', label: 'Wins', num: true },
      { key: 'lipsync_wins', label: 'Lip syncs won', num: true }, { key: 'lipsync_losses', label: 'Lost', num: true },
    ], { sort: 'n_seasons', dir: -1, limit: 50 });
  });
})();
