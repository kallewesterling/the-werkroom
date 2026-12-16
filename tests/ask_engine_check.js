// The queen search (web/js/ask-engine.js): sentences become the right conditions, and the
// queens found are exactly those the data says, checked here against the rows directly.
// Run by tests/test_ask_engine.py; prints a JSON summary.
const path = require('path');
const root = path.resolve(__dirname, '..');
const A = require(path.join(root, 'web/js/ask-engine.js'));
const rows = (n) => require(path.join(root, `web/data/${n}.json`)).rows;
const recs = rows('season_records'), lipsyncs = rows('lipsyncs'), seasons = rows('seasons');
const names = new Map(recs.map((r) => [r.queen_id, r.name]));
const track = rows('track_records'), episodes = rows('episodes');
const model = rows;
const idx = A.index({ careers: [...names].map(([queen_id, name]) => ({ queen_id, name })), records: recs, lipsyncs, seasons, track, episodes,
  ratings: model('lipsync_ratings'), strongest: model('strongest_queens'), fronts: model('frontrunners'), upsets: model('upsets'), roles: model('roles') });
const ids = (q) => { const p = A.parse(q, idx); return { p, got: A.run(p.conds, idx).map((h) => h.queen.id).sort() }; };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const by = (f) => [...new Set(recs.filter(f).map((r) => r.queen_id))].sort();
const sum = (id, f, keep = () => true) => recs.filter((r) => r.queen_id === id && keep(r)).reduce((a, r) => a + (+r[f] || 0), 0);
const allQ = [...names.keys()];
const S = new Map(seasons.map((s) => [s.season_id, s]));
const lsOf = (id) => lipsyncs.filter((l) => l.queens.some((q) => q.queen_id === id));
const res = (l, id) => { const r = l.queens.find((q) => q.queen_id === id).result || ''; return /won/.test(r) ? 'won' : /lost/.test(r) ? 'lost' : null; };

const EP = new Map(episodes.map((e) => [`${e.season_id}:${e.episode}`, e]));
const tr = (f) => [...new Set(track.filter(f).map((t) => t.queen_id))].sort();
const runOf = (q, pl) => { let best = 0, cur = 0, last = null; for (const t of track.filter((x) => x.queen_id === q).sort((a, b) => a.season_id.localeCompare(b.season_id) || a.episode - b.episode)) { if (t.season_id !== last) { cur = 0; last = t.season_id; } cur = pl.includes(t.placement) ? cur + 1 : 0; best = Math.max(best, cur); } return best; };
const firstEp = (q, sid) => Math.min(...track.filter((t) => t.queen_id === q && t.season_id === sid).map((t) => t.episode));
// the favourite after each episode (the highest chance to win), and going into the finale
const lead = new Map(); for (const r of model('frontrunners')) { const k = `${r.season_id}:${r.episode}`; const b = lead.get(k); if (!b || +r.p_win > b.p) lead.set(k, { id: r.queen_id, p: +r.p_win, sid: r.season_id, ep: +r.episode }); }
const lastEp = new Map(); for (const b of lead.values()) lastEp.set(b.sid, Math.max(lastEp.get(b.sid) || 0, b.ep));
const favIds = [...new Set([...lead.values()].map((b) => b.id))].sort();
const favFinal = [...lead.values()].filter((b) => b.ep === lastEp.get(b.sid));
const cases = [
  ['won UK 2', by((r) => r.season_id === 'uk-02' && +r.final_rank === 1)],
  ['who played Cher', [...new Set(model('roles').filter((r) => r.role === 'Cher').map((r) => r.queen_id))].sort()],
  ['Who impersonated Cardi B in Snatch Game?', [...new Set(model('roles').filter((r) => r.role === 'Cardi B' && (EP.get(`${r.season_id}:${r.episode}`) || {}).challenge_type === 'snatch_game').map((r) => r.queen_id))].sort()],
  ['Who left first on Drag Race Espana Season 1?', by((r) => r.season_id === 'es-01' && +r.final_rank === Math.max(...recs.filter((x) => x.season_id === 'es-01').map((x) => +x.final_rank)))],
  ['who left second on UK 2', by((r) => r.season_id === 'uk-02' && +r.final_rank === [...new Set(recs.filter((x) => x.season_id === 'uk-02').map((x) => +x.final_rank))].sort((a, b) => b - a)[1])],
  // a place by its Wikidata item: "New York, New York" counts as New York City; "Paris" is also a song and a queen's name
  ['queens from New York City', by((r) => r.hometown_qid && r.hometown_qid === (recs.find((x) => /^New York City/.test(x.hometown || '')) || {}).hometown_qid)],
  ['queens from Paris', by((r) => String(r.hometown || '').split(',').map((x) => x.trim()).includes('Paris'))],   // Paris, France and Paris, Texas: the name
  // "born in" is the birthplace (Wikidata), "from" the hometown as billed
  ['queens born in New Orleans', by((r) => r.birthplace_qid && r.birthplace_qid === (recs.find((x) => /^New Orleans/.test(x.birthplace || '')) || {}).birthplace_qid)],
  ['queens born in Brisbane', by((r) => r.birthplace_qid && r.birthplace_qid === (recs.find((x) => /^Brisbane/.test(x.birthplace || '')) || {}).birthplace_qid)],
  ['queens with 2 titles', [...new Set(recs.map((r) => r.queen_id))].filter((q) => recs.filter((r) => r.queen_id === q && +r.final_rank === 1).length === 2).sort()],
  ['comeback winners', [...new Set(model('upsets').map((u) => u.queen_id))].sort()],
  ['a 3-way lip sync', [...new Set(lipsyncs.filter((l) => l.queens.length === 3).flatMap((l) => l.queens.map((q) => q.queen_id)))].filter((q) => names.has(q)).sort()],
  ['tied a lip sync', [...new Set(lipsyncs.flatMap((l) => l.queens.filter((q) => /^tie_/.test(q.result || '')).map((q) => q.queen_id)))].filter((q) => names.has(q)).sort()],
  ['was the favourite', favIds.filter((q) => names.has(q))],
  ['the favourite going into the finale who did not win', [...new Set(favFinal.filter((b) => !recs.some((r) => r.queen_id === b.id && r.season_id === b.sid && +r.final_rank === 1)).map((b) => b.id))].filter((q) => !recs.some((r) => r.queen_id === q && +r.final_rank === 1)).sort()],
  ['runner-up on US 6', by((r) => r.season_id === 'us-06' && +r.final_rank === 2)],
  ['first out on UK 1', by((r) => r.season_id === 'uk-01' && +r.final_rank === Math.max(...recs.filter((x) => x.season_id === 'uk-01').map((x) => +x.final_rank)))],
  ['never in the bottom on season 6', by((r) => r.season_id === 'us-06' && +r.bottoms === 0)],
  ['won at least 6 challenges', allQ.filter((q) => sum(q, 'wins') >= 6).sort()],
  ['won exactly 4 challenges on all stars', allQ.filter((q) => recs.some((r) => r.queen_id === q && S.get(r.season_id).franchise_id === 'us-as') && sum(q, 'wins', (r) => S.get(r.season_id).franchise_id === 'us-as') === 4).sort()],
  ['Miss Congeniality who came back', allQ.filter((q) => recs.filter((r) => r.queen_id === q).length >= 2 && recs.some((r) => r.queen_id === q && [true, 'True', 'true'].includes(r.miss_congeniality))).sort()],
  ['competed in 3 franchises', allQ.filter((q) => new Set(recs.filter((r) => r.queen_id === q).map((r) => S.get(r.season_id).franchise_id)).size === 3).sort()],
  ['won a lip sync to Whitney Houston', allQ.filter((q) => lsOf(q).some((l) => /Whitney Houston/.test(l.artist || '') && res(l, q) === 'won')).sort()],
  ['lip synced to Toxic', allQ.filter((q) => lsOf(q).some((l) => (l.song || '').trim() === 'Toxic')).sort()],
  ['lost a lip sync to Bianca Del Rio', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'lost' && l.queens.some((o) => o.queen_id === 'bianca-del-rio'))).sort()],
  ['won a lip sync against Alyssa', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'won' && l.queens.some((o) => o.queen_id !== q && ['alyssa-edwards', 'alyssa-hunter'].includes(o.queen_id)))).sort()],
  ['won a lip sync against a winner', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'won' && l.queens.some((o) => o.queen_id !== q && recs.some((r) => r.queen_id === o.queen_id && +r.final_rank === 1)))).sort()],
  ['beat Monét X Change in a lip sync on All Stars', allQ.filter((q) => lsOf(q).some((l) => S.get(l.season_id).franchise_id === 'us-as' && res(l, q) === 'won' && l.queens.some((o) => o.queen_id !== q && o.queen_id === 'monet-x-change'))).sort()],
  ['won the lip sync against jinkx', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'won' && l.queens.some((o) => o.queen_id !== q && o.queen_id === 'jinkx-monsoon'))).sort()],
  ['lost a lip sync', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'lost')).sort()],
  ['beat the winner of UK 1 in a lip sync', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'won' && l.queens.some((o) => o.queen_id !== q && recs.some((r) => r.queen_id === o.queen_id && r.season_id === 'uk-01' && +r.final_rank === 1)))).sort()],
  ['queens who never won their season', allQ.filter((q) => recs.some((r) => r.queen_id === q) && !recs.some((r) => r.queen_id === q && +r.final_rank === 1)).sort()],
  ['has anyone won twice?', allQ.filter((q) => recs.filter((r) => r.queen_id === q && +r.final_rank === 1).length === 2).sort()],
  ['who did Bob send home?', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'lost' && l.queens.find((o) => o.queen_id === q).eliminated && l.queens.some((o) => o.queen_id === 'bob-the-drag-queen'))).sort()],
  ['queens over 40', by((r) => +r.age > 40)],
  ['won a lip sync against jinx monsoon', allQ.filter((q) => lsOf(q).some((l) => res(l, q) === 'won' && l.queens.some((o) => o.queen_id !== q && o.queen_id === 'jinkx-monsoon'))).sort()],
  ['won Snatch Game', tr((t) => t.placement === 'win' && (EP.get(`${t.season_id}:${t.episode}`) || {}).challenge_type === 'snatch_game')],
  ['who went home in episode 3 of UK 2?', tr((t) => t.season_id === 'uk-02' && t.episode === 3 && t.placement === 'eliminated')],
  ['won 3 challenges in a row', allQ.filter((q) => runOf(q, ['win']) >= 3).sort()],
  ['won a challenge in her first episode', tr((t) => t.placement === 'win' && t.episode === firstEp(t.queen_id, t.season_id))],
  ['queens from Texas', by((r) => String(r.hometown || '').split(',').some((x) => x.trim() === 'Texas'))],
  ['double shantay', allQ.filter((q) => lsOf(q).some((l) => l.queens.find((o) => o.queen_id === q).result === 'tie_won')).sort()],
  ['went home in a Rusical', tr((t) => t.placement === 'eliminated' && (EP.get(`${t.season_id}:${t.episode}`) || {}).challenge_type === 'rusical')],
  ['won a main season', by((r) => S.get(r.season_id).format === 'main' && +r.final_rank === 1)],
  ['who was 21 and won', by((r) => +r.age === 21).filter((q) => recs.some((r) => r.queen_id === q && +r.final_rank === 1)).sort()],
];
const failed = [];
for (const [q, want] of cases) {
  const { p, got } = ids(q);
  if (p.unknown.length || !same(got, want)) failed.push({ q, unknown: p.unknown, conds: p.conds.map((c) => c.text), got: got.length, want: want.length, extra: got.filter((x) => !want.includes(x)).slice(0, 5), missing: want.filter((x) => !got.includes(x)).slice(0, 5) });
}
// what it must not do: guess at what it doesn't know, or turn plain words into names
const pizza = A.parse('won 3 challenges and likes pizza', idx);
const name = A.parse('bianca', idx);
const usPronoun = A.parse('tell us who won', idx);
// superlatives and questions about one queen, against the rows
const top = (q) => { const p = A.parse(q, idx); const h = A.run(p.conds, idx, { sort: p.sort }); return h.filter((x) => x.value === h[0].value).map((x) => x.queen.id).sort(); };
const winsOf = (q) => sum(q, 'wins');
const mostWins = Math.max(...allQ.map(winsOf));
const winAges = recs.filter((r) => +r.final_rank === 1 && r.age != null && r.age !== '').map((r) => +r.age);
const say = (q) => { const p = A.parse(q, idx); return A.answer(p, A.run(p.conds, idx, { sort: p.sort }), idx).map((x) => (typeof x === 'string' ? x : x.queen.name)).join(''); };
const supers = {
  most_challenges: same(top('Who won the most challenges?'), allQ.filter((q) => winsOf(q) === mostWins).sort()),
  youngest_winner: same(top('the youngest winner'), [...new Set(recs.filter((r) => +r.final_rank === 1 && +r.age === Math.min(...winAges)).map((r) => r.queen_id))].sort()),
  fact_wins: say('how many challenges did Jinkx win?').startsWith(`Jinkx Monsoon won ${winsOf('jinkx-monsoon')} challenges`),
  fact_ls: say('How many lip syncs did Jujubee win?') === `Jujubee won ${sum('jujubee', 'ls_won')} lip syncs and lost ${sum('jujubee', 'ls_lost')}.`,
  typo_read: A.parse('jinx monsoon', idx).fixed.some((x) => x.to === 'Jinkx Monsoon'),
  wins_list: say('which challenges did Jinkx win?').startsWith(`Jinkx Monsoon won ${track.filter((t) => t.queen_id === 'jinkx-monsoon' && t.placement === 'win').length} challenges`),
  snatch_most: same(top('who won the most snatch games'), (() => { const c = new Map(); for (const t of track) if (t.placement === 'win' && (EP.get(`${t.season_id}:${t.episode}`) || {}).challenge_type === 'snatch_game') c.set(t.queen_id, (c.get(t.queen_id) || 0) + 1); const m = Math.max(...c.values()); return [...c].filter(([, v]) => v === m).map(([k]) => k).sort(); })()),
  // the models and the newer questions, against the rows
  most_titles: same(top('Who has the most titles?'), (() => { const c = new Map(); for (const r of recs) if (+r.final_rank === 1) c.set(r.queen_id, (c.get(r.queen_id) || 0) + 1); const m = Math.max(...c.values()); return [...c].filter(([, v]) => v === m).map(([k]) => k).sort(); })()),
  won_most_seasons: same(top('Who won the most seasons?'), top('Who has the most titles?')),
  scoped_most: same(top('Who won the most challenges on UK 2?'), (() => { const r = recs.filter((x) => x.season_id === 'uk-02'); const m = Math.max(...r.map((x) => +x.wins)); return r.filter((x) => +x.wins === m).map((x) => x.queen_id).sort(); })()),
  // the best lip sync record: share won (ties as halves), then the number, then whom she beat (the wide-prior rating)
  best_lipsyncer: same(top('the best lip syncer'), [model('lipsync_ratings').filter((r) => r.ranked === true || r.ranked === 'true')
    .map((r) => { const n = +r.wins + +r.losses + +r.ties; return { id: r.queen_id, v: (+r.wins + +r.ties / 2) / n, n, beat: +r.rating_prior_sd_0_5 }; })
    .sort((a, b) => b.v - a.v || b.n - a.n || b.beat - a.beat)[0].id]),
  strongest: same(top('the strongest queen'), [model('strongest_queens').slice().sort((a, b) => b.general - a.general)[0].queen_id]),
  biggest_comeback: same(top('the biggest comeback'), [model('upsets').slice().sort((a, b) => a.min_p_win - b.min_p_win)[0].queen_id]),
  fact_titles: say('How many titles does Jinkx Monsoon have?') === `Jinkx Monsoon has ${by((r) => r.queen_id === 'jinkx-monsoon' && +r.final_rank === 1).length ? recs.filter((r) => r.queen_id === 'jinkx-monsoon' && +r.final_rank === 1).length : 0} titles: US 5 and All Stars 7.`,
  fact_roles: say('Who did Jinkx Monsoon play in Snatch Game?').startsWith('Jinkx Monsoon played Little Edie in Snatch Game on US 5'),
  roles_not_ls: A.parse('Who did Alyssa Edwards lip sync against?', idx).conds.every((c) => c.kind === 'ls'),
  // questions about seasons: ranked by a season's own numbers, or picked by them
  season_ties: (() => { const top = Math.max(...seasons.map((x) => +x.n_ties || 0)); const p = A.parse('Which season had the most ties?', idx); const r = A.seasonRows(p.about.spec, idx); return p.about.ask === 'seasons' && r[0].v === top && say('Which season had the most ties?').includes(`the most tied lip syncs: ${top} ties`); })(),
  season_cast_scoped: (() => { const p = A.parse('the smallest cast on UK', idx); const r = A.seasonRows(p.about.spec, idx); const min = Math.min(...seasons.filter((x) => x.franchise_id === 'uk').map((x) => +x.n_queens)); return r.every((x) => S.get(x.s.sid).franchise_id === 'uk') && r[0].v === min; })(),
  season_filter: (() => { const p = A.parse('seasons with a tie', idx); return A.seasonRows(p.about.spec, idx).length === seasons.filter((x) => +x.n_ties > 0).length; })(),
  season_not_for_queens: !A.parse('Who won the most challenges in a single season?', idx).about,
  compare: (() => { const p = A.parse('Jinkx Monsoon vs Alaska', idx); return p.about && p.about.ask === 'compare' && say('Jinkx Monsoon vs Alaska').includes('competed together on US 5'); })(),
  compare_names_only: A.parse('Jinkx Monsoon and Alaska', idx).names.length === 2,
  // two seasons side by side; a queen and a season is not a comparison
  compare_seasons: (() => { const p = A.parse('US 5 vs UK 1', idx); return p.about && p.about.ask === 'compareSeasons' && p.about.ids.join() === 'us-05,uk-01' && /^US 5 \(2013\) had \d+ queens/.test(say('US 5 vs UK 1')); })(),
  compare_season_queen: !((A.parse('UK 1 vs Jinkx Monsoon', idx).about || {}).ask || '').startsWith('compare'),
  how_many: say('how many queens won UK?').startsWith(`${by((r) => S.get(r.season_id).franchise_id === 'uk' && +r.final_rank === 1).length} queens won UK`),
};
// suggestions: every question offered is read in full, and its count is what the search finds
const SUGGEST_INPUTS = ['cher', 'cardi b', 'little edie', 'jin', 'jinkx', 'who won', 'snatch', 'uk 2', 'texas', 'britney', 'the you', 'lady gaga', 'most', 'dou', 'all stars 7', 'won a lip sync aga', 'won snatch game', 'ginger', 'beat jujubee', 'uk'];
const suggestBad = [];
for (const [x, seed] of [...SUGGEST_INPUTS.map((x) => [x, 0]), ...[1, 42, 999, 123456789, 2024].map((n) => ['', n])]) {
  const sug = A.suggest(x, idx, { seed });
  if (!sug.length) suggestBad.push({ x, why: 'none' });
  for (const g of sug.filter((y) => y.kind === 'ask')) {
    const p = A.parse(g.text, idx);
    const n = A.run(p.conds, idx, { sort: p.sort }).length;
    if (p.unknown.length || (g.n != null && g.n !== n)) suggestBad.push({ x, text: g.text, unknown: p.unknown, n: g.n, got: n });
  }
}
// the Overview's random questions: six, none two of one template with a different name in it
const qNames = [...idx.Q.values()].map((q) => q.name).sort((a, b) => b.length - a.length);
const overviewBad = [];
for (let seed = 1; seed <= 60; seed++) {
  const qs = A.suggest('', idx, { seed, fixed: false, limit: 6 }).map((x) => x.text);
  const tpl = qs.map((t) => qNames.reduce((u, n) => u.split(n).join('X'), t));
  if (qs.length !== 6 || new Set(tpl).size !== tpl.length) overviewBad.push({ seed, qs });
}
const checks = {
  overview_variety: !overviewBad.length,
  suggestions: !suggestBad.length && A.suggest('jinkx', idx)[0].kind === 'queen' && A.suggest('jinkx', idx)[0].queen.id === 'jinkx-monsoon',
  superlatives: Object.values(supers).every(Boolean),
  unknown_reported: pizza.unknown.join(' ') === 'likes pizza' && pizza.conds.length === 1,
  name_search: name.conds.length === 0 && name.names.some((n) => n.id === 'bianca-del-rio'),
  us_pronoun: usPronoun.conds.length === 1 && usPronoun.conds[0].kind === 'rank',
  short_song_needs_context: A.parse('if she won', idx).conds.every((c) => c.kind !== 'ls'),
  nonempty_cases: cases.every(([, w]) => w.length > 0),
};
console.log(JSON.stringify({ cases: cases.length, failed, checks, supers, suggestBad, overviewBad }));
