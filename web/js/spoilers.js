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
    // all: show the seasons airing or just ended; seasons: those shown one at a time;
    // behind: seasons the reader hasn't seen yet, hidden whatever their dates
    try { const v = JSON.parse(localStorage.getItem(KEY)); return { all: !!(v && v.all), seasons: (v && v.seasons) || [], behind: (v && v.behind) || [] }; }
    catch (e) { return { all: false, seasons: [], behind: [] }; }
  };
  let choice = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch (e) { /* private mode */ } };

  // seasons whose results count as spoilers today (airing, or finale in the last RECENT_DAYS)
  const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const sensitive = (rows) => rows.filter((s) => s.airing ||
    (s.finale_date && today() - Date.parse(s.finale_date) >= 0 && today() - Date.parse(s.finale_date) < RECENT_DAYS * DAY));

  // seasons hidden right now: sensitive and not shown by the reader, and those she hasn't seen
  // yet (null until seasons load)
  window.drHidden = () => {
    const s = dash.raw('seasons');
    if (s.status !== 'ok') return null;
    const known = new Set(s.data.map((r) => r.season_id));
    const out = new Set(choice.behind.filter((id) => known.has(id)));
    if (!choice.all) sensitive(s.data).forEach((r) => { if (!choice.seasons.includes(r.season_id)) out.add(r.season_id); });
    return out;
  };
  window.drBehind = () => choice.behind.slice();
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
    // the seasons airing or just ended (the "haven't seen" list stays)
    showAll: () => setChoice({ ...choice, all: true, seasons: [] }),
    hideAll: () => setChoice({ ...choice, all: false, seasons: [] }),
    // everything, the list too
    showEverything: () => setChoice({ all: true, seasons: [], behind: [] }),
    show: (sid) => setChoice({ ...choice, seasons: [...new Set([...choice.seasons, sid])], behind: choice.behind.filter((s) => s !== sid) }),
    hide: (sid) => setChoice({ ...choice, all: false, seasons: choice.seasons.filter((s) => s !== sid) }),
    behindAdd: (sids) => setChoice({ ...choice, behind: [...new Set([...choice.behind, ...sids])] }),
    behindRemove: (sid) => setChoice({ ...choice, behind: choice.behind.filter((s) => s !== sid) }),
    behindClear: () => setChoice({ ...choice, behind: [] }),
    choice: () => ({ all: choice.all, seasons: choice.seasons.slice(), behind: choice.behind.slice() }),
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
    const mineHidden = choice.behind.map((sid) => (dash.raw('seasons').data.find((r) => r.season_id === sid) || {}).label).filter(Boolean);
    if (mineHidden.length) text.append(el('p', 'dr-spoiler-note', `Also hidden, as you asked (seasons you haven't seen): ${list(mineHidden)}.`));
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
    [['hide', 'Hide them (recommended)', !choice.all], ['show', 'Show them', choice.all]].forEach(([v, t, on]) => {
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
    // seasons the reader hasn't seen yet: hidden whatever their dates
    out.push(el('h3', 'dr-set-sub', "Seasons you haven't seen yet"));
    out.push(el('p', 'dr-muted', 'Behind on a season, or saving one for later? Add it here and its results are hidden everywhere, like a season still airing.'));
    const S = dash.raw('seasons').data;
    const pick = el('div', 'dr-set-behind');
    const sel = el('select', 'dash-select'); sel.id = 'dr-set-behind-season'; sel.setAttribute('aria-label', 'A season you haven\'t seen');
    sel.append(new Option('Choose a season…', ''));
    d3.groups(S, (r) => r.franchise).forEach(([f, rows]) => {
      const g = document.createElement('optgroup'); g.label = f;
      rows.filter((r) => !choice.behind.includes(r.season_id)).forEach((r) => g.append(new Option(r.label, r.season_id)));
      if (g.children.length) sel.append(g);
    });
    const later = el('label', 'dr-set-check dr-set-later');
    const lcb = el('input'); lcb.type = 'checkbox'; lcb.checked = true; later.append(lcb, ' and the later seasons of that series');
    const add = pill('Hide it', () => {
      const sid = sel.value; if (!sid) { sel.focus(); return; }
      const me = S.find((r) => r.season_id === sid);
      // "later": the same franchise and kind of season (main, All Stars…), premiered on or after it
      const kind = (id) => id.replace(/-\d+$/, '');
      const ids = lcb.checked && me.premiere_date
        ? S.filter((r) => kind(r.season_id) === kind(sid) && r.premiere_date && r.premiere_date >= me.premiere_date).map((r) => r.season_id)
        : [sid];
      drSpoilers.behindAdd(ids);
    });
    pick.append(sel, add);
    out.push(pick, later);
    if (choice.behind.length) {
      const ul = el('ul', 'dr-set-chips'); ul.setAttribute('aria-label', "Seasons you haven't seen");
      choice.behind.map((sid) => S.find((r) => r.season_id === sid)).filter(Boolean)
        .sort((a, b) => (a.franchise + a.premiere_date < b.franchise + b.premiere_date ? -1 : 1))
        .forEach((r) => {
          const li = el('li', 'dr-chip'); li.append(r.label);
          const x = el('button', 'dr-chip-x', '×'); x.type = 'button'; x.setAttribute('aria-label', `Show ${r.label} again`); x.title = 'Show it again';
          x.onclick = () => drSpoilers.behindRemove(r.season_id);
          li.append(x); ul.append(li);
        });
      out.push(ul);
      const clr = el('p', 'dr-set-note'); clr.append(button('Clear the list', drSpoilers.behindClear)); out.push(clr);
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
    const mine = seasons.every((sid) => choice.behind.includes(sid));
    const when = mine ? (seasons.length > 1 ? "are on your list of seasons you haven't seen" : "is on your list of seasons you haven't seen") : airing ? 'is still airing' : 'ended in the last two weeks';
    if (el.dataset.scope === 'season') t.textContent = `Spoiler alert: ${names[0]} ${when}, so its results are hidden.`;
    else if (blocked) t.textContent = `Spoiler alert: ${who} has only been on ${names.join(', ')}, which ${when}, so her results are hidden.`;
    else t.textContent = `${names.join(', ')} ${seasons.length > 1 ? 'are' : 'is'} hidden here (spoilers): ${who}'s record below leaves ${seasons.length > 1 ? 'them' : 'it'} out.`;
    const row = document.createElement('p'); row.className = 'dr-gate-actions';
    seasons.forEach((sid, i) => row.append(button(`Show ${names[i]}`, () => drSpoilers.show(sid)), ' · '));
    row.append(button('Show every season', drSpoilers.showEverything));
    card.append(t, row);
    el.append(card);
  });
})();
