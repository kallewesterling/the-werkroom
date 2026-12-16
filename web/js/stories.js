// Stories: short walkthroughs built from the data, a step at a time (the Stories tab,
// ?tab=stories&story=frontrunners). Every number is worked out here from the datasets the page
// has, so seasons hidden as spoilers are left out and the numbers follow each refresh. Each story
// copies as Markdown (a draft for a blog post).
(() => {
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pct = (k, n) => (n ? Math.round((100 * k) / n) : 0);
  const FORMAT = { main: 'Main seasons', all_stars: 'All Stars', versus: 'Versus seasons' };
  const seasonA = (sid) => drLink(drSeasonTag(sid), { tab: 'seasons', season: sid, story: null });
  const queenA = (id, name) => drLink(name, { tab: 'queens', queen: id, story: null });
  // a link into Models, in plain words, at one of its parts
  const plainA = (text, hash) => { const a = drLink(text, { tab: 'plain', story: null }); a.href += `#${hash}`; return a; };
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

  // a list of bars: [{ label: node or text, value, text }], bars scaled to the largest value
  const bars = (rows, { max } = {}) => {
    const ol = mk('ol', 'dr-bars');
    const top = max ?? Math.max(...rows.map((r) => r.value), 0);
    rows.forEach((r) => {
      const li = mk('li');
      const label = mk('span', 'dr-bars-label'); label.append(r.label);
      const track = mk('span', 'dr-bars-track'); track.setAttribute('aria-hidden', 'true');
      const fill = mk('span', 'dr-bars-fill'); fill.style.width = `${top ? Math.max(1.5, (100 * r.value) / top) : 0}%`; track.append(fill);
      li.append(label, track, mk('span', 'dr-bars-value', r.text));
      ol.append(li);
    });
    return ol;
  };
  const para = (...parts) => { const p = mk('p'); p.append(...parts); return p; };
  const names = (list) => { const s = mk('span'); list.forEach((x, i) => { if (i) s.append(i === list.length - 1 ? ' and ' : ', '); s.append(x); }); return s; };

  // the finished seasons: those with a winner in the data shown
  const finished = () => {
    const recs = dash.data('season_records').data;
    const by = d3.group(recs, (r) => r.season_id);
    return [...by].filter(([, rs]) => rs.some((r) => r.is_winner)).map(([sid, rs]) => ({ sid, rs, s: drBy('seasons', 'season_id').get(sid) })).filter((x) => x.s);
  };
  const byFormat = (list, ok) => Object.entries(FORMAT).map(([f, label]) => {
    const xs = list.filter((x) => x.s.format === f); const k = xs.filter(ok).length;
    return { label, value: pct(k, xs.length), text: `${k} of ${xs.length} (${pct(k, xs.length)}%)`, n: xs.length };
  }).filter((r) => r.n);

  const STORIES = [
    {
      id: 'frontrunners', title: 'Do frontrunners win?',
      lede: 'Whether the queen who leads the race is the one who takes the crown: by challenge wins, by the placement model’s favourite, and the winners nobody saw coming.',
      needs: ['season_records', 'seasons'],
      steps: () => {
        const fin = finished();
        const leads = (x) => { const m = Math.max(...x.rs.map((r) => r.wins || 0)); return m > 0 && x.rs.some((r) => r.is_winner && (r.wins || 0) === m); };
        const k = fin.filter(leads).length;
        const out = [{
          h: 'The queen with the most challenge wins',
          say: [`In ${k} of ${fin.length} finished seasons (${pct(k, fin.length)}%), the crown went to a queen with the most challenge wins, or tied for the most. The rest of the time, someone with fewer wins took it.`],
          viz: bars(byFormat(fin, leads), { max: 100 }),
          note: 'The share of seasons in each format where the winner had the most challenge wins (or tied for it).',
        }];
        const fr = dash.data('frontrunners');
        if (fr.status === 'ok') {
          const first = d3.rollups(fr.data, (v) => { const e = d3.min(v, (r) => r.episode); return v.filter((r) => r.episode === e).sort((a, b) => b.p_win - a.p_win)[0]; }, (r) => r.season_id);
          const favs = new Map(first);
          const withFav = fin.filter((x) => favs.has(x.sid));
          const favWon = (x) => x.rs.some((r) => r.is_winner && r.queen_id === favs.get(x.sid).queen_id);
          const kf = withFav.filter(favWon).length;
          out.push({
            h: 'The favourite after the first episode',
            // what picking a queen at random would give: one in the cast, on average over these seasons
            say: ['After each season’s first episode, the placement model picks a favourite from the track records so far. (A model is a recipe for an educated guess: this one learned from earlier seasons how much each win, high, low and bottom mattered in the end; ', plainA('how it works', 'pm-model'), '.) ', `That queen went on to win ${kf} of ${withFav.length} seasons (${pct(kf, withFav.length)}%). A queen picked at random would win about ${pct(d3.mean(withFav, (x) => 1 / x.rs.length), 1)}% of the time, so one episode says a good deal, but most seasons are still won by someone else.`],
            viz: bars(byFormat(withFav, favWon), { max: 100 }),
            note: 'The share of seasons in each format won by the model’s favourite after episode 1.',
          });
        }
        const up = dash.data('upsets');
        if (up.status === 'ok' && up.data.length) {
          const rows = up.data.slice().sort((a, b) => a.min_p_win - b.min_p_win).slice(0, 6);
          out.push({
            h: 'Against the odds',
            say: ['The winners the model gave the least chance at their lowest point, from the track record up to that episode. A small chance is not a verdict: of every hundred queens given 5%, about five should still win (', plainA('a chance is not a promise', 'pm-chance'), '):'],
            viz: bars(rows.map((r) => { const l = mk('span'); l.append(queenA(r.queen_id, r.name), ', ', seasonA(r.season_id)); return { label: l, value: r.min_p_win, text: `${(100 * r.min_p_win).toFixed(1)}% after episode ${r.episode}` }; })),
            note: 'The model’s chance of winning at her lowest point in the season.',
          });
        }
        return out;
      },
      ask: ['seasons where the favourite lost', 'Who won the most challenges in a single season?', 'winners who never won a challenge'],
      more: { label: 'The placement model, in full', to: { tab: 'models' } },
      plain: { label: 'How the models work, in plain words', hash: 'pm-model' },
    },
    {
      id: 'dominant', title: 'The most dominant winners',
      lede: 'The winners who won the most challenges, those who never had to lip sync for their life, and those who won the crown without winning a challenge at all.',
      needs: ['season_records', 'seasons'],
      steps: () => {
        const ws = dash.data('season_records').data.filter((r) => r.is_winner && drBy('seasons', 'season_id').has(r.season_id));
        const label = (r) => { const l = mk('span'); l.append(queenA(r.queen_id, r.name), ', ', seasonA(r.season_id)); return l; };
        const top = ws.slice().sort((a, b) => b.wins - a.wins || a.bottoms - b.bottoms || a.name.localeCompare(b.name)).slice(0, 8);
        const clean = ws.filter((r) => !r.bottoms);
        const none = ws.filter((r) => !r.wins).sort((a, b) => a.name.localeCompare(b.name));
        const best = top.filter((r) => r.wins === top[0].wins);
        const who = (r) => { const sp = mk('span'); sp.append(queenA(r.queen_id, r.name), ' (', seasonA(r.season_id), ')'); return sp; };
        const out = [{
          h: 'The most challenge wins',
          say: best.length === 1
            ? [`Of ${plural(ws.length, 'winner')}, `, who(best[0]), ` won the most challenges on the way to the crown: ${best[0].wins}.`]
            : [`Of ${plural(ws.length, 'winner')}, ${best.length} share the record of ${best[0].wins} challenge wins on the way to the crown: `, names(best.map(who)), '.'],
          viz: bars(top.map((r) => ({ label: label(r), value: r.wins, text: `${r.wins} in ${plural(r.episodes, 'episode')}` }))),
          note: 'Challenge wins in the season she won.',
        }, {
          h: 'Never in the bottom',
          say: [`${clean.length} of ${ws.length} winners (${pct(clean.length, ws.length)}%) never landed in the bottom in the season they won: `, names(clean.slice(0, 12).map((r) => { const s = mk('span'); s.append(queenA(r.queen_id, r.name), ' (', seasonA(r.season_id), ')'); return s; })), clean.length > 12 ? ` and ${clean.length - 12} more.` : '.'],
        }];
        out.push(none.length ? {
          h: 'Winning without a win',
          say: [`${plural(none.length, 'winner')} took the crown without winning a single challenge: `, names(none.map((r) => { const s = mk('span'); s.append(queenA(r.queen_id, r.name), ' (', seasonA(r.season_id), ')'); return s; })), '. The finale can outweigh the weeks before it.'],
        } : { h: 'Winning without a win', say: ['Every winner in the data won at least one challenge.'] });
        return out;
      },
      ask: ['the winner with the most challenge wins', 'never in the bottom and won', 'winners who never won a challenge'],
      more: { label: 'Every winner', to: { tab: 'overview' }, hash: 'ch-winners' },
    },
    {
      id: 'lipsyncs', title: 'Lip sync for your life',
      lede: 'The queens who won the most lip syncs, what landing in the bottom means for a winner, and the songs the show keeps coming back to.',
      needs: ['careers', 'season_records', 'seasons', 'lipsyncs'],
      steps: () => {
        const cs = dash.data('careers').data.slice().sort((a, b) => b.lipsync_wins - a.lipsync_wins || a.lipsync_losses - b.lipsync_losses || a.name.localeCompare(b.name)).slice(0, 8);
        const ws = dash.data('season_records').data.filter((r) => r.is_winner && drBy('seasons', 'season_id').has(r.season_id));
        const fought = ws.filter((r) => r.bottoms > 0);
        const most = ws.slice().sort((a, b) => b.bottoms - a.bottoms || a.name.localeCompare(b.name)).slice(0, 5);
        const ls = dash.data('lipsyncs').data.filter((l) => l.song);
        const key = (l) => (window.drSongKey ? drSongKey(l.song, l.artist) : `${l.song.trim()}|${l.artist}`);
        const songs = d3.rollups(ls, (v) => ({ song: v[0].song.trim(), artist: v[0].artist, n: v.length }), key).map(([, v]) => v).sort((a, b) => b.n - a.n || a.song.localeCompare(b.song)).slice(0, 8);
        return [{
          h: 'The most lip syncs won',
          say: (() => {
            const best = cs.filter((c) => c.lipsync_wins === cs[0].lipsync_wins);
            if (best.length === 1) return [queenA(cs[0].queen_id, cs[0].name), ` has won the most lip syncs: ${cs[0].lipsync_wins}, against ${plural(cs[0].lipsync_losses, 'loss', 'losses')}.`];
            return [`${best.length} queens share the record of ${best[0].lipsync_wins} lip syncs won: `, names(best.map((c) => queenA(c.queen_id, c.name))), `. Of them, `, queenA(best[0].queen_id, best[0].name), ` lost the fewest (${best[0].lipsync_losses}).`];
          })(),
          viz: bars(cs.map((c) => ({ label: queenA(c.queen_id, c.name), value: c.lipsync_wins, text: `${c.lipsync_wins} won, ${c.lipsync_losses} lost` }))),
          note: 'Lip syncs won across every season, any kind (for her life, for the win, for her legacy).',
        }, {
          h: 'The bottom is not the end',
          say: [`${fought.length} of ${ws.length} winners (${pct(fought.length, ws.length)}%) landed in the bottom at least once in the season they won. The most, on the way to the crown:`],
          viz: bars(most.map((r) => { const l = mk('span'); l.append(queenA(r.queen_id, r.name), ', ', seasonA(r.season_id)); return { label: l, value: r.bottoms, text: plural(r.bottoms, 'time') }; })),
          note: 'Times in the bottom in the season she won.',
        }, {
          h: 'The songs that keep coming back',
          say: [`Of ${ls.length} lip syncs with a song recorded, these songs were used most often:`],
          viz: bars(songs.map((s) => ({ label: window.drSongLink ? drSongLink(`“${s.song}”`, s.artist) : `“${s.song}”`, value: s.n, text: `${s.n} times · ${s.artist || '–'}` }))),
          note: 'Lip syncs to each song, in every franchise.',
        }];
      },
      ask: ['Who won the most lip syncs?', 'won without lip syncing', 'Who lip synced the most?'],
      more: { label: 'Is anyone a better lip syncer? (the model)', to: { tab: 'models' }, hash: 'lipsync' },
      plain: { label: 'Strength ratings, in plain words', hash: 'pm-strength' },
    },
    {
      id: 'snatch-game', title: 'Snatch Game',
      lede: 'The celebrity impersonation challenge: who gets played most, who won it, and whether winning it wins the season.',
      needs: ['episodes', 'roles', 'track_records', 'seasons', 'season_records'],
      steps: () => {
        const sg = new Set(dash.data('episodes').data.filter((e) => e.challenge_type === 'snatch_game' && drBy('seasons', 'season_id').has(e.season_id)).map((e) => `${e.season_id}:${e.episode}`));
        const roles = dash.data('roles').data.filter((r) => sg.has(`${r.season_id}:${r.episode}`));
        const played = d3.rollups(roles, (v) => v, (r) => r.role).map(([role, v]) => ({ role, v })).sort((a, b) => b.v.length - a.v.length || a.role.localeCompare(b.role));
        const top = played.slice(0, 8);
        const wins = dash.data('track_records').data.filter((t) => t.placement === 'win' && sg.has(`${t.season_id}:${t.episode}`));
        const crowned = new Set(dash.data('season_records').data.filter((r) => r.is_winner).map((r) => `${r.season_id}:${r.queen_id}`));
        const finished = new Set(dash.data('season_records').data.filter((r) => r.is_winner).map((r) => r.season_id));
        const decided = wins.filter((t) => finished.has(t.season_id));
        const k = decided.filter((t) => crowned.has(`${t.season_id}:${t.queen_id}`)).length;
        const roleOf = new Map(roles.map((r) => [`${r.season_id}:${r.episode}:${r.queen_id}`, r.role]));
        const recent = wins.filter((t) => roleOf.has(`${t.season_id}:${t.episode}:${t.queen_id}`)).sort((a, b) => ((drBy('seasons', 'season_id').get(b.season_id) || {}).premiere_date || '').localeCompare((drBy('seasons', 'season_id').get(a.season_id) || {}).premiere_date || '')).slice(0, 8);
        const out = [{
          h: 'The most impersonated',
          say: [`Across ${plural(sg.size, 'Snatch Game')}, queens played ${plural(played.length, 'different celebrity', 'different celebrities')}. These came back most often:`],
          viz: bars(top.map((p) => ({ label: p.role, value: p.v.length, text: plural(p.v.length, 'time') }))),
          note: 'Times each celebrity was played in Snatch Game, in every franchise.',
        }, {
          h: 'Does winning Snatch Game win the season?',
          say: [`${k} of ${decided.length} Snatch Game winners in finished seasons (${pct(k, decided.length)}%) went on to win the season. A queen picked at random from those casts would win about ${Math.round(100 * d3.mean([...new Set(decided.map((t) => t.season_id))], (sid) => 1 / dash.data('season_records').data.filter((r) => r.season_id === sid).length))}% of the time. But Snatch Game winners are usually strong all season. `],
          note: null,
        }, {
          h: 'Recent winners, and whom they played',  // those whose part is recorded
          say: [names(recent.map((t) => { const s = mk('span'); s.append(queenA(t.queen_id, t.queen), ` as ${roleOf.get(`${t.season_id}:${t.episode}:${t.queen_id}`)} (`, seasonA(t.season_id), ')'); return s; })), '.'],
        }];
        // beyond the record: the challenge model's estimate, in plain words
        const cc = dash.data('challenge_crown');
        if (cc.status === 'ok') {
          const r = cc.data.find((x) => x.kind === 'snatch_game');
          if (r) out[1].say.push(...(r.lo < 0 && r.hi > 0
            ? ['Compared with queens whose records were otherwise as good, winning Snatch Game adds nothing clear: the model’s range for its extra effect includes zero (', plainA('what that means', 'pm-sure'), ').']
            : ['Even compared with queens whose records were otherwise as good, Snatch Game winners win more often (', plainA('how sure', 'pm-sure'), ').']));
        }
        return out;
      },
      ask: ['won Snatch Game and won the season', 'who won the most snatch games', 'Who did Jinkx Monsoon play in Snatch Game?'],
      more: { label: 'Strength by kind of challenge (the model)', to: { tab: 'models' }, hash: 'challenges' },
    },
    {
      id: 'invited-back', title: 'Who gets invited back?',
      lede: 'Which queens come back for All Stars and the versus seasons: by how they placed, by how famous they became, and who returned to win.',
      needs: ['casting_by_placement', 'fame_by_views', 'career_seasons', 'seasons'],
      steps: () => {
        const by = dash.data('casting_by_placement').data;
        const label = { winner: 'Winners', 'top quarter': 'Top quarter', 'second quarter': 'Second quarter', 'bottom half': 'Bottom half' };
        const fame = dash.data('fame_by_views').data;
        const S = drBy('seasons', 'season_id');
        const cs = dash.data('career_seasons').data.filter((r) => r.cast && S.has(r.season_id));
        const byQ = d3.group(cs, (r) => r.queen_id);
        const back = cs.filter((r) => r.is_winner && S.get(r.season_id).format !== 'main').map((r) => {
          const before = (byQ.get(r.queen_id) || []).filter((x) => S.get(x.season_id).format === 'main' && (S.get(x.season_id).premiere_date || '') < (S.get(r.season_id).premiere_date || '') && x.final_rank != null);
          const best = before.length ? before.reduce((a, b) => (a.final_rank <= b.final_rank ? a : b)) : null;
          return { r, best };
        }).filter((x) => x.best).sort((a, b) => b.best.final_rank - a.best.final_rank);
        const winner = by.find((x) => x.placement === 'winner'), topq = by.find((x) => x.placement === 'top quarter');
        const none = fame.find((x) => x.group === 'no article then');
        const known = fame.filter((x) => x !== none);
        return [{
          h: 'The top of the cast, but not the winner',
          say: [`Of queens from main seasons that premiered at least three years ago, ${Math.round(100 * topq.share_cast)}% of those who placed in the top quarter were cast again, against ${Math.round(100 * winner.share_cast)}% of winners. A winner has already won; the near-misses are the ones the show brings back.`],
          viz: bars(by.map((x) => ({ label: label[x.placement] || x.placement, value: 100 * x.share_cast, text: `${Math.round(100 * x.share_cast)}% of ${x.n}` })), { max: 100 }),
          note: 'Share cast again in an All Stars or versus season, by placement in her first main season.',
        }, {
          h: 'Fame helps, up to a point',
          say: [`Queens with no English Wikipedia article in the year after their finale were almost never cast again (${Math.round(100 * none.share_cast)}%). Among those with one, how many people read it made little difference: ${known.map((x) => `${Math.round(100 * x.share_cast)}%`).join(', ')} from the least read third to the most. Having an article at all goes with being cast again; how many people read it doesn't.`],
          viz: bars(fame.map((x) => ({ label: x.group.replace(/^./, (c) => c.toUpperCase()), value: 100 * x.share_cast, text: `${Math.round(100 * x.share_cast)}% of ${x.n}` })), { max: 100 }),
          note: 'Share cast again, by her Wikipedia article’s views in the 12 months after her finale (from mid-2015).',
        }, {
          h: 'Coming back to win',
          say: [`${plural(back.length, 'queen')} won an All Stars or versus season after a main season. The ones who came from furthest down:`],
          viz: bars(back.slice(0, 8).map(({ r, best }) => { const l = mk('span'); l.append(queenA(r.queen_id, r.name), ', ', seasonA(r.season_id)); return { label: l, value: best.final_rank, text: `placed ${drRankText ? drRankText(best.final_rank) : best.final_rank} on ${drSeasonTag(best.season_id)}` }; })),
          note: 'Her best placement in a main season before the season she won.',
        }];
      },
      ask: ['queens who won All Stars', 'Who has competed in the most seasons?', 'returned and won'],
      more: { label: 'The casting model, in full', to: { tab: 'models' }, hash: 'casting' },
    },
    {
      id: 'song-age', title: 'New hits or classics?',
      lede: 'How old the lip sync songs are when the queens perform them, how that has changed, and the oldest and newest songs the show has used.',
      needs: ['lipsyncs', 'seasons'],
      steps: () => {
        const S = drBy('seasons', 'season_id');
        const B = window.drSongAgeBands;
        const ls = dash.data('lipsyncs').data.filter((l) => l.song_year && S.has(l.season_id) && S.get(l.season_id).year)
          .map((l) => ({ l, age: Math.max(0, S.get(l.season_id).year - l.song_year) }));
        const band = (a) => B.findIndex((b) => b.test(a));
        const n = ls.length;
        const counts = B.map((b, i) => ls.filter((x) => band(x.age) === i).length);
        const median = d3.median(ls, (x) => x.age);
        const eras = [[2009, 2014], [2015, 2018], [2019, 2022], [2023, 2026]].map(([a, b]) => {
          const xs = ls.filter((x) => S.get(x.l.season_id).year >= a && S.get(x.l.season_id).year <= b);
          return { label: `${a}–${String(b).slice(2)}`, value: d3.median(xs, (x) => x.age) || 0, n: xs.length };
        }).filter((x) => x.n);
        // traditional songs carry the year they were written (Wikidata), not the recording's: left out here
        const oldest = ls.filter((x) => x.l.song_year >= 1900).sort((a, b) => b.age - a.age || a.l.song.localeCompare(b.l.song)).slice(0, 6);
        const newest = ls.filter((x) => x.age === 0);
        const credit = (x) => { const s = mk('span'); s.append(window.drSongLink ? drSongLink(`“${x.l.song.trim()}”`, x.l.artist) : `“${x.l.song.trim()}”`, `, `, seasonA(x.l.season_id)); return s; };
        return [{
          h: 'How old is a lip sync song?',
          say: [`Measured at the moment it was performed (the season’s year minus the song’s), the typical song is ${Math.round(median)} years old. Of ${drFmt(n)} lip syncs with a known song year:`],
          viz: bars(B.map((b, i) => ({ label: b.long.replace(/^./, (c) => c.toUpperCase()), value: pct(counts[i], n), text: `${counts[i]} (${pct(counts[i], n)}%)` })), { max: 100 }),
          note: 'Share of lip syncs by the song’s age when it was performed.',
        }, {
          h: 'Has the repertoire got older?',
          say: [`The median age of the songs, by when the season aired: ${eras.map((e) => `${e.label}: ${Math.round(e.value)} years`).join('; ')}.`],
          viz: bars(eras.map((e) => ({ label: e.label, value: e.value, text: `${Math.round(e.value)} years (${e.n} lip syncs)` }))),
          note: 'Median age of the song at the lip sync, by the season’s year.',
        }, {
          h: 'The oldest songs',
          say: ['The oldest songs the queens have lip synced to, by their age at the time:'],
          viz: bars(oldest.map((x) => ({ label: credit(x), value: x.age, text: `${x.age} years (${x.l.song_year})` }))),
          note: 'Age of the song when it was lip synced to. Traditional songs, dated by when they were written rather than recorded, are left out.',
        }, {
          h: 'Straight off the radio',
          say: [`${plural(newest.length, 'lip sync')} used a song from the same year the season aired${newest.length ? ', among them ' : '.'}`, ...(newest.length ? [names(newest.slice(-5).map(credit)), '.'] : [])],
        }];
      },
      ask: ['Who lip synced to Britney Spears?', 'lip syncs to Whitney Houston', 'lip syncs to Cher'],
      more: { label: 'Every franchise and season, compared', to: { tab: 'songs' }, hash: 'song-ages' },
    },
    {
      id: 'big-city', title: 'Moving to the big city',
      lede: 'Where the queens were born, against where they were based when they competed: how many moved, where to, and how that differs between franchises and has changed over time.',
      needs: ['hometowns', 'birthplaces', 'seasons', 'careers'],
      steps: () => {
        const S = drBy('seasons', 'season_id');
        const nameOf = drBy('careers', 'queen_id');
        const qA = (id) => queenA(id, (nameOf.get(id) || {}).name || id);
        const when = (sid) => (S.get(sid) || {}).premiere_date || '';
        // each queen's hometown as billed on her first season, beside where she was born (Wikidata)
        const first = new Map();
        dash.data('hometowns').data.filter((r) => S.has(r.season_id)).sort((a, b) => when(a.season_id).localeCompare(when(b.season_id)))
          .forEach((r) => { if (!first.has(r.queen_id)) first.set(r.queen_id, r); });
        const born = new Map(dash.data('birthplaces').data.map((r) => [r.queen_id, r]));
        const KM = 50;   // closer than this counts as staying (a city and its suburbs)
        const qs = [...first.values()].filter((h) => born.has(h.queen_id)).map((h) => {
          const b = born.get(h.queen_id);
          const km = 6371 * d3.geoDistance([+b.lon, +b.lat], [+h.lon, +h.lat]);
          const s = S.get(h.season_id);
          return { id: h.queen_id, h, b, km, moved: km > KM, abroad: !!(b.country && h.country && b.country !== h.country), year: +s.year, franchise: s.franchise, us: s.franchise_id === 'us' };
        });
        if (!qs.length) return [];
        const moved = qs.filter((x) => x.moved);
        const share = (xs) => (xs.length ? Math.round((100 * xs.filter((x) => x.moved).length) / xs.length) : 0);
        const bands = [['Stayed (under 50 km)', (k) => k <= KM], ['50–500 km', (k) => k > KM && k <= 500], ['500–2,000 km', (k) => k > 500 && k <= 2000], ['Over 2,000 km', (k) => k > 2000]];
        // the magnets: where the movers were based
        const magnets = d3.rollups(moved, (v) => v.length, (x) => x.h.place).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
        const short = (p) => String(p).split(',')[0].trim();
        const placeA = (p) => drLink(p, { tab: 'queens', find: `queens from ${short(p)}`, story: null });
        // by franchise (of her first season), where there are enough queens to say
        const fr = d3.groups(qs, (x) => x.franchise).filter(([, v]) => v.length >= 15)
          .map(([f, v]) => ({ f, n: v.length, p: share(v) })).sort((a, b) => b.p - a.p || a.f.localeCompare(b.f));
        // over time: the US against the other franchises
        const eras = [[2009, 2014], [2015, 2018], [2019, 2022], [2023, 2026]].map(([a, b]) => {
          const xs = qs.filter((x) => x.year >= a && x.year <= b);
          return { label: `${a}–${String(b).slice(2)}`, all: xs, us: xs.filter((x) => x.us), rest: xs.filter((x) => !x.us) };
        }).filter((e) => e.all.length);
        const MIN = 15;   // a group smaller than this says too little to show
        const abroad = qs.filter((x) => x.abroad);   // both countries known and different
        const routes = d3.rollups(abroad, (v) => v, (x) => `${x.b.country} → ${x.h.country}`).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 6);
        const ctry = (c) => String(c).replace("People's Republic of China", 'China');
        const firstE = eras[0], lastE = eras[eras.length - 1];
        return [{
          h: 'Born here, based there',
          say: [`Of ${drFmt(qs.length)} queens whose birthplace Wikidata knows, ${drFmt(moved.length)} (${share(qs)}%) competed from somewhere more than ${KM} km from where they were born. For those who moved, the typical distance is ${drFmt(Math.round(d3.median(moved, (x) => x.km) / 100) * 100)} km.`],
          viz: bars(bands.map(([label, t]) => { const k = qs.filter((x) => t(x.km)).length; return { label, value: pct(k, qs.length), text: `${k} (${pct(k, qs.length)}%)` }; }), { max: 100 }),
          note: 'Distance from her birthplace (Wikidata) to her hometown as billed on her first season.',
        }, {
          h: 'The magnets',
          say: [`Where the movers went: ${short(magnets[0][0])} drew ${magnets[0][1]} of them, ${short(magnets[1][0])} ${magnets[1][1]} and ${short(magnets[2][0])} ${magnets[2][1]}. Drag has its capitals, and queens move to them to work.`],
          viz: bars(magnets.map(([p, k]) => ({ label: placeA(p), value: k, text: `${k} queen${k === 1 ? '' : 's'}` }))),
          note: 'Hometowns as billed of the queens who were born more than 50 km away.',
        }, {
          h: 'It depends on the franchise',
          say: [`In ${drFranchiseShort(fr[0].f)} ${fr[0].p}% of the queens had moved; in ${drFranchiseShort(fr[fr.length - 1].f)}, ${fr[fr.length - 1].p}%. In some franchises most of the cast moved to compete, in others most competed from home. Some of that may be in the billing: a franchise's Wikipedia page may give where a queen is from rather than where she lives.`],
          viz: bars(fr.map((x) => ({ label: drFranchiseShort(x.f), value: x.p, text: `${x.p}% of ${x.n}` })), { max: 100 }),
          note: 'Share who moved more than 50 km, by the franchise of her first season (franchises with at least 15 queens with a known birthplace).',
        }, {
          h: 'Has it changed?',
          say: [`Across the show, the share who had moved fell from ${share(firstE.all)}% (${firstE.label}) to ${share(lastE.all)}% (${lastE.label}). That is mostly the newer franchises: on the US show it was ${share(firstE.us)}% then and ${share(lastE.us)}% now, while the other franchises, which cast more queens from near home, were at ${share(lastE.rest)}%.`],
          viz: bars(eras.flatMap((e) => [
            ...(e.us.length >= MIN ? [{ label: `${e.label}, US`, value: share(e.us), text: `${share(e.us)}% of ${e.us.length}` }] : []),
            ...(e.rest.length >= MIN ? [{ label: `${e.label}, other franchises`, value: share(e.rest), text: `${share(e.rest)}% of ${e.rest.length}` }] : []),
          ]), { max: 100 }),
          note: `Share who moved more than 50 km, by the year of her first season (groups of at least ${MIN} queens).`,
        }, {
          h: 'Across borders',
          say: [`${plural(abroad.length, 'queen')} competed from a different country from the one they were born in. The commonest route, ${ctry(routes[0][0].split(' → ')[0])} to ${ctry(routes[0][0].split(' → ')[1])}, was taken by `, names(routes[0][1].map((x) => qA(x.id))), '.'],
          viz: bars(routes.map(([r, v]) => { const [a, b] = r.split(' → '); return { label: `${ctry(a)} → ${ctry(b)}`, value: v.length, text: `${v.length} queen${v.length === 1 ? '' : 's'}` }; })),
          note: `Countries as Wikidata gives them today. Birthplaces are known for ${drFmt(qs.length)} queens, more often the better known, so these shares are of them, not of every queen.`,
        }];
      },
      ask: ['queens born in Puerto Rico', 'queens from New York City', 'Where was Bianca Del Rio born?'],
      more: { label: 'The map: where they were born', to: { tab: 'places', where: 'born' }, hash: 'hometowns' },
    },
  ];
  window.drStories = STORIES.map((st) => ({ id: st.id, title: st.title }));   // the menu lists them
  const byId = new Map(STORIES.map((s) => [s.id, s]));

  // the story as Markdown, from what is on the page: headings, paragraphs (links kept) and lists
  const markdown = (root) => {
    const inline = (n) => [...n.childNodes].map((c) => (c.nodeType === 3 ? c.textContent : c.tagName === 'A' ? `[${c.textContent}](${c.href})` : c.classList && c.classList.contains('dr-bars-track') ? '' : c.classList && c.classList.contains('dr-bars-value') ? `: ${c.textContent}` : inline(c))).join('');
    let out = '';
    root.querySelectorAll('h2, h3, p, li').forEach((n) => {
      if (n.closest('.dr-story-tools, nav')) return;
      const li = n.tagName === 'LI';
      const line = n.tagName === 'H2' ? `# ${n.textContent}` : n.tagName === 'H3' ? `## ${n.textContent}` : li ? `- ${inline(n).trim()}` : inline(n).trim();
      // list items one to a line; everything else a paragraph of its own
      out += out ? (li && out.endsWith('\u0000') ? '\n' : '\n\n') : '';
      out = out.replace(/\u0000/g, '') + line + (li ? '\u0000' : '');
    });
    return out.replace(/\u0000/g, '');
  };

  dash.draw('stories', (el) => {
    const id = dash.params().story;
    const st = byId.get(id);
    el.replaceChildren();
    if (!st) {
      const list = mk('div', 'dr-story-list');
      STORIES.forEach((s) => {
        const a = drLink('', { tab: 'stories', story: s.id }, 'dr-card dr-story-card');
        a.append(mk('span', 'dr-story-card-h', s.title), mk('span', 'dr-muted', s.lede));
        list.append(a);
      });
      el.append(list);
      return;
    }
    const ready = drReady(...st.needs);
    const nav = mk('nav', 'dr-episode-nav'); nav.setAttribute('aria-label', 'Stories');
    nav.append(drLink('← All stories', { tab: 'stories', story: null }, 'dr-episode-back'));
    const art = mk('article', 'dr-story-article');
    art.append(mk('h2', 'dr-story-title', st.title), mk('p', 'dr-lede', st.lede));
    if (ready !== 'ok') { art.append(mk('p', 'dr-muted', ready === 'error' ? 'The data could not be loaded.' : 'Loading…')); el.append(nav, art); return; }
    st.steps().forEach((x, i) => {
      const sec = mk('section', 'dr-story-step');
      sec.append(mk('h3', null, `${i + 1}. ${x.h}`), para(...x.say));
      if (x.viz) { sec.append(x.viz); if (x.note) sec.append(mk('p', 'dr-muted dr-story-note', x.note)); }
      art.append(sec);
    });
    const next = mk('section', 'dr-story-step');
    next.append(mk('h3', null, 'Ask next'));
    const ul = mk('ul', 'dr-story-ask');
    st.ask.forEach((q) => { const li = mk('li'); li.append(drLink(q, { tab: 'queens', find: q, story: null })); ul.append(li); });
    next.append(ul);
    if (st.more) { const p = mk('p'); const a = drLink(st.more.label, { ...st.more.to, story: null }); if (st.more.hash) a.href += `#${st.more.hash}`; p.append(a); next.append(p); }
    if (st.plain) next.append(para(plainA(st.plain.label, st.plain.hash)));
    art.append(next);
    // tools: share, copy as Markdown, the next story
    const tools = mk('div', 'dr-story-tools');
    tools.append(drShareButton(location.href, st.title));
    const copy = mk('button', 'dr-btn', 'Copy as Markdown'); copy.type = 'button';
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(`${markdown(art)}\n\n_From The Werkroom: Drag Race in Data, ${location.href}_\n`); copy.textContent = 'Copied'; } catch (e) { copy.textContent = 'Could not copy'; }
      setTimeout(() => { copy.textContent = 'Copy as Markdown'; }, 1800);
    });
    tools.append(copy);
    const after = STORIES[(STORIES.indexOf(st) + 1) % STORIES.length];
    tools.append(drLink(`Next story: ${after.title} →`, { tab: 'stories', story: after.id }, 'dr-story-next'));
    el.append(nav, art, tools);
    window._drStoryMarkdown = () => markdown(art);   // for checks
  });
})();
