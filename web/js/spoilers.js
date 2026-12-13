// Spoilers: results of seasons still airing, or whose finale aired in the last two weeks,
// are hidden by default, everywhere on the page (counts, records, charts, careers, models'
// curves). A reader can show them all, or one season at a time; the choice is kept in this
// browser (localStorage), not in the URL, so a shared link never spoils anyone.
//
// Works as a filter on every dataset (dash.setFilter): rows with a season_id of a hidden
// season are dropped; rows listing seasons (lip sync ratings) lose those seasons. Careers
// and the headline counts are computed in common.js from the filtered rows.
// Loaded after runtime.js and before common.js.

(function () {
  const RECENT_DAYS = 14;
  const KEY = 'dr-spoilers';
  const DAY = 864e5;

  const load = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return { all: !!(v && v.all), seasons: (v && v.seasons) || [] }; }
    catch (e) { return { all: false, seasons: [] }; }
  };
  let choice = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch (e) { /* private mode */ } };

  // seasons whose results count as spoilers today (airing, or finale in the last RECENT_DAYS)
  const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const sensitive = (rows) => rows.filter((s) => s.airing ||
    (s.finale_date && today() - Date.parse(s.finale_date) >= 0 && today() - Date.parse(s.finale_date) < RECENT_DAYS * DAY));

  // seasons hidden right now: sensitive, and not shown by the reader (null until seasons load)
  window.drHidden = () => {
    const s = dash.raw('seasons');
    if (s.status !== 'ok') return null;
    if (choice.all) return new Set();
    return new Set(sensitive(s.data).map((r) => r.season_id).filter((id) => !choice.seasons.includes(id)));
  };
  window.drSensitive = () => { const s = dash.raw('seasons'); return s.status === 'ok' ? sensitive(s.data) : []; };

  const setChoice = (next) => { choice = next; save(); dash.setFilter(filter); };

  // the banner can be put away ("Got it") for BANNER_DAYS, or until the seasons it is about change
  // (another season starts airing, or one leaves the two weeks); kept in this browser
  const BANNER_KEY = 'dr-spoiler-banner', BANNER_DAYS = 30;
  const loadBanner = () => { try { return JSON.parse(localStorage.getItem(BANNER_KEY)) || null; } catch (e) { return null; } };
  let banner = loadBanner();
  const ids = () => drSensitive().map((s) => s.season_id).sort().join(' ');
  const bannerAway = () => !!(banner && banner.until > Date.now() && banner.seasons === ids());
  const setBanner = (v) => { banner = v; try { if (v) localStorage.setItem(BANNER_KEY, JSON.stringify(v)); else localStorage.removeItem(BANNER_KEY); } catch (e) { /* private mode */ } dash.setParams({}); };

  window.drSpoilers = {
    showAll: () => setChoice({ all: true, seasons: [] }),
    hideAll: () => setChoice({ all: false, seasons: [] }),
    show: (sid) => setChoice({ all: choice.all, seasons: [...new Set([...choice.seasons, sid])] }),
    hide: (sid) => setChoice({ all: false, seasons: choice.seasons.filter((s) => s !== sid) }),
    choice: () => ({ all: choice.all, seasons: choice.seasons.slice() }),
    bannerAway,
    bannerUntil: () => (bannerAway() ? banner.until : null),
    dismissBanner: () => setBanner({ until: Date.now() + BANNER_DAYS * DAY, seasons: ids() }),
    restoreBanner: () => setBanner(null),
  };

  // never filtered: no seasons in them, or the full downloads (the Data tab says so)
  const UNFILTERED = new Set(['downloads']);
  function filter(id, rows) {
    if (UNFILTERED.has(id)) return rows;
    const hidden = drHidden();
    if (hidden == null) return id === 'seasons' ? rows : null;
    if (!hidden.size || !rows.length) return rows;
    const first = rows[0];
    if ('season_id' in first) return rows.filter((r) => !hidden.has(r.season_id));
    if (typeof first.seasons === 'string') {
      return rows.flatMap((r) => {
        const keep = r.seasons.split(' ').filter((s) => !hidden.has(s));
        return keep.length ? [{ ...r, seasons: keep.join(' ') }] : [];
      });
    }
    return rows;
  }
  dash.setFilter(filter);

  const button = (label, fn) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dr-linkbtn'; b.textContent = label; b.onclick = fn; return b;
  };
  const label = (s) => s.label;

  const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const why = (ss) => {
    const a = ss.some((s) => s.airing), e = ss.some((s) => !s.airing);
    return a && e ? 'still airing or just ended' : a ? 'still airing' : 'just ended';
  };
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const pill = (label, fn, cls) => { const b = el('button', cls || 'dr-btn', label); b.type = 'button'; b.onclick = fn; return b; };

  // ---------- the banner at the top of every page
  dash.draw('spoiler-bar', (box) => {
    const all = drSensitive();
    const hidden = drHidden();
    if (!all.length || hidden == null || bannerAway()) { box.replaceChildren(); box.classList.remove('dr-spoiler-open'); return; }
    const shut = all.filter((s) => hidden.has(s.season_id));
    const open = all.filter((s) => !hidden.has(s.season_id));
    const card = el('div', 'dr-spoiler-card');
    const text = el('div', 'dr-spoiler-text');
    const acts = el('div', 'dr-spoiler-acts');
    if (shut.length) {
      text.append(el('p', 'dr-spoiler-title', 'Spoiler alert'),
        el('p', null, `${list(shut.map(label))} ${shut.length > 1 ? 'are' : 'is'} ${why(shut)}, so ${shut.length > 1 ? 'their' : 'its'} results are left out of every page: counts, records, charts and the queens' pages.${open.length ? ` You chose to show ${list(open.map(label))}.` : ''}`));
      acts.append(pill('Show them', drSpoilers.showAll));
    } else {
      text.append(el('p', 'dr-spoiler-title', 'Spoilers shown'),
        el('p', null, `You're seeing the results of ${list(open.map(label))}, which ${open.length > 1 ? 'are' : 'is'} ${why(open)}.`));
      acts.append(pill('Hide them again', drSpoilers.hideAll));
    }
    const ok = pill('Got it', drSpoilers.dismissBanner, 'dr-btn dr-btn-quiet');
    ok.setAttribute('aria-label', `Got it: hide this banner for ${BANNER_DAYS} days`);
    acts.append(ok);
    text.append(el('p', 'dr-spoiler-note', `“Got it” puts this away for ${BANNER_DAYS} days, or until another season starts airing. Spoilers stay ${shut.length ? 'hidden' : 'shown'}; change that any time in ⚙ Settings.`));
    card.append(text, acts);
    box.replaceChildren(card);
    box.classList.add('dr-spoiler-open');
  });

  // ---------- the spoiler part of the settings dialog
  dash.draw('settings-spoilers', (box) => {
    const all = drSensitive();
    const hidden = drHidden();
    const out = [el('h3', null, 'Spoilers')];
    if (hidden == null) { out.push(el('p', 'dr-muted', 'Loading the seasons…')); box.replaceChildren(...out); return; }
    out.push(el('p', 'dr-muted', `Results of seasons still airing, or whose finale was in the last ${RECENT_DAYS} days, are hidden unless you choose to see them. ${all.length ? `Right now that's ${list(all.map(label))}.` : 'Right now no season is airing or just ended, so nothing is hidden.'}`));
    const fs = el('fieldset', 'dr-set-radios');
    fs.append(el('legend', 'dr-sr', 'Spoilers'));
    const some = !choice.all && choice.seasons.length;
    [['hide', 'Hide them (recommended)', !choice.all], ['show', 'Show everything', choice.all]].forEach(([v, t, on]) => {
      const l = el('label'); const i = el('input'); i.type = 'radio'; i.name = 'dr-set-spoil'; i.value = v; i.checked = on;
      i.onchange = () => (v === 'show' ? drSpoilers.showAll() : drSpoilers.hideAll());
      l.append(i, ` ${t}`); fs.append(l);
    });
    out.push(fs);
    if (some) {
      const bySid = new Map(all.map((s) => [s.season_id, s]));
      const shown = choice.seasons.filter((sid) => bySid.has(sid));
      if (shown.length) {
        const p = el('p', 'dr-set-note'); p.append(`Shown one at a time: `);
        shown.forEach((sid, i) => { if (i) p.append(', '); p.append(`${label(bySid.get(sid))} (`, button('hide again', () => drSpoilers.hide(sid)), ')'); });
        out.push(p);
      }
    }
    // the banner
    const bl = el('label', 'dr-set-check');
    const cb = el('input'); cb.type = 'checkbox'; cb.checked = !bannerAway();
    cb.onchange = () => (cb.checked ? drSpoilers.restoreBanner() : drSpoilers.dismissBanner());
    bl.append(cb, ' Show the spoiler banner at the top of the page');
    out.push(bl);
    const until = drSpoilers.bannerUntil();
    out.push(el('p', 'dr-muted dr-set-note', until
      ? `Put away until ${new Date(until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}; it comes back sooner if another season starts airing.`
      : all.length ? 'Shown while any season is hidden or just shown.' : 'It appears when a season is airing or has just ended.'));
    out.push(el('p', 'dr-muted dr-set-note', 'These choices are kept in this browser only. A link you share never spoils anyone: they get their own settings.'));
    box.replaceChildren(...out);
  });

  // ---------- a gate over a page about a hidden season or a queen known only from one
  // data-scope="season": the chosen season; "queen": the chosen queen
  dash.draw('spoiler-gate', (el) => {
    const panel = el.closest('[data-panel]');
    const block = (on) => { if (panel) panel.toggleAttribute('data-blocked', on); };
    const hidden = drHidden();
    const p = dash.params();
    el.replaceChildren();
    if (!hidden || !hidden.size) { block(false); return; }
    const sBy = new Map(dash.raw('seasons').data.map((s) => [s.season_id, s]));
    let seasons = [], blocked = false, who = '';
    if (el.dataset.scope === 'season') {
      if (p.season && hidden.has(p.season)) { seasons = [p.season]; blocked = true; }
    } else if (el.dataset.scope === 'queen' && p.queen) {
      const cs = dash.raw('career_seasons');
      if (cs.status !== 'ok') { block(false); return; }
      const mine = cs.data.filter((r) => r.queen_id === p.queen && r.cast);
      seasons = mine.map((r) => r.season_id).filter((sid) => hidden.has(sid));
      blocked = mine.length > 0 && seasons.length === mine.length;
      who = mine.length ? mine[0].name : '';
    }
    block(blocked);
    if (!seasons.length) return;
    const card = document.createElement('div'); card.className = blocked ? 'dr-gate' : 'dr-gate dr-gate-small';
    const names = seasons.map((sid) => (sBy.get(sid) || { label: sid }).label);
    const t = document.createElement('p');
    const airing = seasons.some((sid) => sBy.get(sid) && sBy.get(sid).airing);
    const when = airing ? 'is still airing' : 'ended in the last two weeks';
    if (el.dataset.scope === 'season') t.textContent = `Spoiler alert: ${names[0]} ${when}, so its results are hidden.`;
    else if (blocked) t.textContent = `Spoiler alert: ${who} has only been on ${names.join(', ')}, which ${when}, so her results are hidden.`;
    else t.textContent = `${names.join(', ')} ${seasons.length > 1 ? 'are' : 'is'} hidden here (spoilers): ${who}'s record below leaves ${seasons.length > 1 ? 'them' : 'it'} out.`;
    const row = document.createElement('p'); row.className = 'dr-gate-actions';
    seasons.forEach((sid, i) => row.append(button(`Show ${names[i]}`, () => drSpoilers.show(sid)), ' · '));
    row.append(button('Show every season', drSpoilers.showAll));
    card.append(t, row);
    el.append(card);
  });
})();
