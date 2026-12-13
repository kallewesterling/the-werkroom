// Models, in plain words (?tab=plain): what a model, a chance, an interval and log-odds mean,
// with no statistics needed. The text is in index.html; this draws the live examples (each from
// the same dataset the Models page uses, so seasons hidden as spoilers stay hidden) and the
// twenty-queens dice.
(() => {
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const pc = (p) => `${p < 0.01 ? (100 * p).toFixed(1) : Math.round(100 * p)}%`;
  // "On this site:" then the example; nothing while loading, a note if the data failed
  const eg = (el, id, fn) => {
    const d = dash.data(id);
    if (d.status === 'error') { el.replaceChildren(mk('span', 'dr-muted', 'The example could not be loaded.')); return; }
    if (d.status !== 'ok' || !d.data.length) { el.replaceChildren(); return; }
    const parts = fn(d.data);
    el.replaceChildren(...(parts ? [mk('b', null, 'On this site: '), ...parts] : []));
  };

  // twenty queens with the same chance: play their seasons and count the crowns
  const CHANCES = [10, 25, 50, 80];
  const dice = (el, focus) => {
    const st = el._st || (el._st = { chance: 25, wins: null });
    const row = mk('div', 'dr-plain-dice-ctl');
    const grp = mk('div', 'dr-seg'); grp.setAttribute('role', 'group'); grp.setAttribute('aria-label', 'Each queen’s chance of winning');
    CHANCES.forEach((c) => {
      const b = mk('button', null, `${c}%`); b.type = 'button'; b.dataset.k = `c${c}`;
      b.setAttribute('aria-pressed', String(c === st.chance));
      b.addEventListener('click', () => { st.chance = c; st.wins = null; dice(el, b.dataset.k); });
      grp.append(b);
    });
    const play = mk('button', 'dr-btn dr-btn-primary', st.wins ? 'Play again' : 'Play 20 seasons'); play.type = 'button'; play.dataset.k = 'play';
    play.addEventListener('click', () => { st.wins = Array.from({ length: 20 }, () => Math.random() < st.chance / 100); dice(el, 'play'); });
    row.append(grp, play);
    const grid = mk('div', 'dr-plain-dice'); grid.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 20; i += 1) {
      const won = st.wins ? st.wins[i] : null;
      const c = mk('span', `dr-plain-die${won ? ' is-won' : ''}`, won ? '♛' : '');
      if (won) c.style.background = dash.colors[0];
      grid.append(c);
    }
    const out = mk('p', 'dr-plain-dice-out'); out.setAttribute('aria-live', 'polite');
    const k = st.wins ? st.wins.filter(Boolean).length : 0;
    const expect = (20 * st.chance) / 100;
    out.textContent = st.wins
      ? `${k} of the 20 won this time; on average it would be ${expect}. Play again: it is rarely exactly ${expect}, and the ${20 - k} who lost had the same chance as the ${k === 1 ? 'one' : k} who won.`
      : `Each of the 20 queens has a ${st.chance}% chance of winning her season. How many win?`;
    el.replaceChildren(row, grid, out);
    if (focus) el.querySelector(`[data-k="${focus}"]`).focus();
  };
  dash.draw('plain-dice', (el) => dice(el));

  dash.draw('plain-upset', (el) => eg(el, 'upsets', (rows) => {
    const r = rows.slice().sort((a, b) => a.min_p_win - b.min_p_win)[0];
    return [drLink(r.name, { tab: 'queens', queen: r.queen_id }), ' won ', drLink(drSeasonTag(r.season_id), { tab: 'seasons', season: r.season_id }),
      ` even though, after episode ${r.episode}, the model gave her a ${pc(r.min_p_win)} chance of winning it. Across this many seasons, unlikely things are bound to happen now and then.`];
  }));

  dash.draw('plain-calibration', (el) => eg(el, 'calibration', (rows) => {
    const bin = (from) => rows.find((r) => r.family === 'main' && r.version === 'calibrated' && Math.abs(r.from - from) < 1e-9);
    const lo = bin(0.2), hi = bin(0.7);
    if (!lo || !hi) return null;
    const say = (r) => `between ${pc(r.from)} and ${pc(r.to)} (${drFmt(r.n)} times), ${pc(r.actual)} of those queens won`;
    return [`when the model gave a queen in a main season a chance ${say(lo)}. When it gave ${say(hi)}. Small groups wobble more, and there were far fewer of the high chances.`];
  }));

  dash.draw('plain-baseline', (el) => eg(el, 'season_sim_cv', (rows) => {
    const r = rows.find((x) => x.family === 'main' && x.measure === 'win');
    if (!r) return null;
    return [`for who wins a main season, the model scores ${r.model.toFixed(2)} and equal chances score ${r.baseline.toFixed(2)}, over ${drFmt(r.n)} predictions. ${r.model < r.baseline ? 'Lower is better, so the model does better than guessing, though no model makes Drag Race certain.' : 'Lower is better: here the model does no better than guessing.'}`];
  }));

  dash.draw('plain-intervals', (el) => eg(el, 'lipsync_ratings', (rows) => {
    const m = rows.filter((r) => r.lo < 0 && r.hi > 0).length;
    const all = m === rows.length;
    return [`the lip sync model rates ${drFmt(rows.length)} queens, and ${all ? 'every one' : `${drFmt(m)}`} of their 95% intervals include${all ? 's' : ''} zero, the average queen. ${all ? 'On what Wikipedia records, no queen is clearly a better lip syncer than the rest, however good her record looks.' : ''}`];
  }));

  dash.draw('plain-odds', (el) => eg(el, 'placement_coefficients', (rows) => {
    const r = rows.find((x) => x.name === 'win_rate');
    if (!r) return null;
    return [`each extra tenth of her episodes that a queen wins adds ${r.estimate >= 0 ? '+' : '−'}${Math.abs(r.estimate).toFixed(2)} to the log-odds of her finishing above a rival in the final order. That multiplies her odds by about ${Math.exp(r.estimate).toFixed(1)}.`];
  }));
})();
