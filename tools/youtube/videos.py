"""Official YouTube videos of the show, linked to queens, seasons, episodes and lip syncs.

    uv run python tools/youtube/videos.py            # fetch new uploads (at most weekly), then match
    uv run python tools/youtube/videos.py --match    # match only, from the cached uploads

Fetch: every upload of the show's official channels (CHANNELS) through the YouTube Data API,
into cache/youtube/uploads.json (git-ignored). A channel's uploads come newest first, so a
refetch stops at the first page it has already seen: a few units a week. The API key is read
from ~/.config/werkroom/youtube.key (or $WERKROOM_YOUTUBE_KEY); without one, only the match runs.

Match (from web/data/, so run after dashboard/export.py): each video's title is read for queen
names, a season ("All Stars 7", "UK Season 2", "#AllStars8"), an episode and a lip sync (its song
and its queens). Writes web/data/videos/<season_id>.json (and videos/index.json): one row per video that names at least one queen or
a season. Videos are linked, never embedded, and only from official channels: fan uploads get
taken down and are not ours to send readers to.

Spoilers: every row has a season_id, so the page's spoiler filter hides it with its season. A
video that names a queen but no season gets the season she was on when it was published (or her
next one, for a video from before it aired), so "Meet the queens" for a season still hidden is
hidden too; `on_season` says whether the season is certain enough to list the video on the
season's page.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web" / "data"
CACHE = ROOT / "cache" / "youtube" / "uploads.json"
KEYFILE = Path.home() / ".config" / "werkroom" / "youtube.key"
REFETCH_DAYS = 7

# official channels: (id, name, needs "drag" in the title or description: the networks' own
# channels carry other shows too)
CHANNELS = [
    ("UC0sEIyXXalzD1lbwm3D2xpA", "RuPaul's Drag Race", False),
    ("UCUUUpaMp8DV6KUOfQwoIiLg", "WOWPresents", False),
    ("UCzZuLt6jxCzc8mhrVbRbh1g", "Drag Race On Crave", False),
    ("UChiazushxob4o36fCnJxDrg", "Drag Race España", False),
    ("UCvn-HVrAGYEKsVx6gW3MeNQ", "VH1", True),
    ("UCxAICW_LdkfFYwTqTHHE0vg", "MTV", True),
]


# ---------- fetch
def key() -> str | None:
    k = os.environ.get("WERKROOM_YOUTUBE_KEY") or (KEYFILE.read_text().strip() if KEYFILE.exists() else "")
    return k or None


def api(k: str, path: str, **p) -> dict:
    p["key"] = k
    url = f"https://www.googleapis.com/youtube/v3/{path}?{urllib.parse.urlencode(p)}"
    for attempt in range(3):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                return json.load(r)
        except Exception as e:   # never print the key
            msg = str(e).replace(k, "***")
            if attempt == 2:
                raise RuntimeError(f"YouTube API {path}: {msg}") from None
            time.sleep(2 + attempt * 3)
    return {}


def fetch(k: str, cache: dict) -> tuple[dict, int]:
    """New uploads of each channel, added to the cache; returns the cache and the units used."""
    videos = cache.setdefault("videos", {})
    units = 0
    for cid, name, _ in CHANNELS:
        tok, new = None, 0
        while True:
            p = dict(part="snippet", playlistId="UU" + cid[2:], maxResults=50)
            if tok:
                p["pageToken"] = tok
            j = api(k, "playlistItems", **p)
            units += 1
            seen_all = True
            for it in j.get("items", []):
                s = it["snippet"]
                vid = s["resourceId"]["videoId"]
                if s.get("title") in ("Private video", "Deleted video"):
                    continue
                if vid not in videos:
                    seen_all = False
                    new += 1
                videos[vid] = {"id": vid, "channel": name, "channel_id": cid, "title": s["title"],
                               "published": s["publishedAt"][:10], "desc": (s.get("description") or "")[:500]}
            tok = j.get("nextPageToken")
            # newest first: a page with nothing new means the rest is known (unless the cache is new)
            if not tok or (seen_all and cache.get("fetched")):
                break
        print(f"  {name}: {new} new", file=sys.stderr)
    cache["fetched"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return cache, units


# ---------- match
def norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s or "")
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    s = s.replace("’", "'").replace("&", " and ")
    s = re.sub(r"'s\b", "", s)   # "Suzie Toot's" is Suzie Toot
    return " " + re.sub(r"[^a-z0-9#]+", " ", s).strip() + " "


def rows(name: str) -> list[dict]:
    return json.loads((DATA / f"{name}.json").read_text())["rows"]


def main_match() -> None:
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {"videos": {}}
    seasons = rows("seasons")
    S = {s["season_id"]: s for s in seasons}
    recs = rows("season_records")
    lips = rows("lipsyncs")
    need_drag = {cid for cid, _, d in CHANNELS if d}
    channel_ok = {cid for cid, _, _ in CHANNELS}

    # queens by every name they competed under; a name two queens share is left out
    by_name: dict[str, set[str]] = defaultdict(set)
    q_seasons: dict[str, set[str]] = defaultdict(set)
    for r in recs:
        by_name[norm(r["name"])].add(r["queen_id"])
        q_seasons[r["queen_id"]].add(r["season_id"])
    names = sorted(((n, next(iter(ids))) for n, ids in by_name.items() if len(ids) == 1 and len(n.strip()) >= 3),
                   key=lambda x: -len(x[0]))
    # one-word names that are everyday words match only as written with a capital in the title
    # ("Pearl" the queen, not "pearl" the colour); the rest match anywhere
    word_names = {n for n, _ in names if " " not in n.strip()}

    # season windows: from a month before the premiere to two months after the finale
    def d(x):
        return date.fromisoformat(x) if x else None
    win = {}
    for s in seasons:
        a, b = d(s.get("premiere_date")), d(s.get("finale_date")) or (d(s.get("premiere_date")) + timedelta(days=120) if s.get("premiere_date") else None)
        if a:
            win[s["season_id"]] = (a - timedelta(days=31), b + timedelta(days=62))

    # franchises by the words a title uses for them
    fr_words: list[tuple[str, str]] = []
    for s in seasons:
        f = s["franchise"]
        full = norm(f)
        for w in {full, norm(re.sub(r"^RuPaul's ", "", f)), norm(re.sub(r"^RuPaul's Drag Race ", "", f)) if f.startswith("RuPaul's Drag Race ") else None,
                  norm(re.sub(r"^Drag Race ", "", f)) if f.startswith("Drag Race ") and len(f.split()) > 2 else None}:
            if w and len(w.strip()) > 3:
                fr_words.append((w, s["franchise_id"]))
    fr_words += [(" allstars ", "us-as"), (" all stars ", "us-as"), (" as ", "us-as"), (" rpdr ", "us"), (" uk vs the world ", "uk-vtw"), (" canada vs the world ", "ca-vtw")]
    # "RuPaul's Drag Race" is in nearly every title (the channel's branding), so the US show's words
    # come last: any other franchise a title names wins over them. Then longest first, and ties in
    # a fixed order (set order changes between runs, and the matches with it)
    fr_words = sorted(set(fr_words), key=lambda x: (x[1] == "us", -len(x[0]), x[0], x[1]))
    by_fn = {(s["franchise_id"], s.get("number")): s["season_id"] for s in seasons}
    fr_seasons = defaultdict(list)
    for s in seasons:
        fr_seasons[s["franchise_id"]].append(s["season_id"])

    def season_of(t: str) -> str | None:
        fid = None
        for w, f in fr_words:
            if w in t:
                fid = f
                break
        m = re.search(r" (?:season|series|temporada|saison|s) ?(\d{1,2}) ", t) or re.search(r" (?:all ?stars|as) ?(\d{1,2}) ", t)
        num = int(m[1]) if m else None
        if fid is None and num is not None and (" drag race " in t or " rupauls " in t):
            fid = "us"
        if fid and num is not None and (fid, num) in by_fn:
            return by_fn[(fid, num)]
        if fid and num is None and len(fr_seasons[fid]) == 1:
            return fr_seasons[fid][0]
        return None

    def episode_of(t: str) -> int | None:
        m = re.search(r" (?:episode|ep|e|episodio|episode) ?(\d{1,2}) ", t) or re.search(r" s ?\d{1,2} ?e ?(\d{1,2}) ", t)
        return int(m[1]) if m else None

    songs = [(norm(re.sub(r"\s*\(.*?\)\s*", " ", l["song"])), norm(re.split(r" ft\.? | feat\.? | featuring |,| & | and ", l.get("artist") or "")[0]), l)
             for l in lips if l.get("song")]
    out = []
    for v in cache["videos"].values():
        if v.get("channel_id") not in channel_ok:
            continue
        raw = v["title"]
        t = norm(raw)
        plain = unicodedata.normalize("NFD", raw).encode("ascii", "ignore").decode().replace("’", "'")
        if v["channel_id"] in need_drag and "drag" not in (raw + " " + v.get("desc", "")).lower():
            continue
        qs: list[str] = []
        rest = t
        for n, qid in names:
            if n in rest:
                # a one-word name only as a name: capitalised, not in capitals, not before a number
                # ("Jan" the queen, not "FRIDAY JAN 8" or "Jan 27")
                if n in word_names and not re.search(r"(?<![\w])" + re.escape(n.strip().title()) + r"(?![\w])(?! ?\d)", plain):
                    continue
                if qid not in qs:
                    qs.append(qid)
                rest = rest.replace(n, " | ")
        sid = season_of(t)
        ep = episode_of(t) if sid else None
        pub = date.fromisoformat(v["published"])
        # a lip sync: its song in the title and one of its queens, or two of its queens and "lip sync"/"vs"
        lid = None
        cands = []
        # "Living for the Lipsync" is a commentary series, not the show's lip syncs
        # "vs" alone is a lip sync only with its song ("Reading Battles: Eureka! vs Cheryl" is not)
        is_ls = bool(re.search(r" (lip ?sync\w*|lipsync\w*) ", t)) and " living for the " not in t
        is_vs = bool(re.search(r" vs ", t))
        # songs and artists are looked for where the title doesn't name a queen ("Cheryl" the queen
        # is not Cheryl the singer), and the show's name is not the artist RuPaul
        t_song = rest
        t_art = re.sub(r" rupaul (?:drag race|secret celebrity)", " ", rest)
        for sn, an, l in songs:
            if sid and l["season_id"] != sid:
                continue
            lq = {q["queen_id"] for q in l.get("queens") or [] if q.get("queen_id")}
            hit = len(lq & set(qs))
            song = len(sn.strip()) >= 3 and sn in t_song
            artist = len(an.strip()) >= 3 and an in t_art
            if not (is_ls or (is_vs and song)) and not song:
                continue
            # its song and one of its queens; its artist or two of its queens in a lip sync title;
            # or its song in the right season and episode ("Top 3's Make Me Feel Lip Sync | S5 E8")
            # the best evidence wins: song and queens, artist and queens, then queens alone
            if song and hit >= 1:
                cands.append((3, l))
            elif is_ls and artist and hit >= 1:
                cands.append((2, l))
            elif song and sid and l["season_id"] == sid and (ep is None or l["episode"] == ep) and is_ls:
                cands.append((2, l))
            elif is_ls and hit >= 2:
                cands.append((1, l))
        if cands:
            best = max(sc for sc, _ in cands)
            top = [l for sc, l in cands if sc == best]
            if ep is not None and len(top) > 1:
                top = [l for l in top if l["episode"] == ep] or top
            if len(top) > 1 and best == 1 and re.search(r" (for the crown|finale) ", t):   # the last lip sync of the season
                last = max(l["episode"] for l in top)
                top = [l for l in top if l["episode"] == last]
            if len({l["lipsync_id"] for l in top}) == 1:
                lid = top[0]["lipsync_id"]
                sid, ep = top[0]["season_id"], top[0]["episode"]
        if not qs and not sid:
            continue
        on_season = bool(sid)
        if not sid:
            # the queens' season together, or the one she was on when it was published
            common = set.intersection(*(q_seasons[q] for q in qs)) if qs else set()
            pool = common or set().union(*(q_seasons[q] for q in qs))
            inside = [x for x in pool if x in win and win[x][0] <= pub <= win[x][1]]
            if len(common) == 1:
                sid, on_season = next(iter(common)), bool(inside)
            elif inside:
                sid, on_season = sorted(inside, key=lambda x: win[x][0])[-1], len(qs) > 1 and bool(common)
            else:
                after = sorted((x for x in pool if x in win and win[x][0] > pub), key=lambda x: win[x][0])
                before = sorted((x for x in pool if x in win and win[x][0] <= pub), key=lambda x: win[x][0])
                sid = (after[:1] or before[-1:] or [None])[0]
        # short keys, empty ones left out (the file is read by queen, season and episode pages):
        # v video id, t title, c channel (index into meta.channels), d published, season_id,
        # s listed on the season's page, e episode, q queens, l lip sync
        row = {"v": v["id"], "t": raw, "c": [n for _, n, _ in CHANNELS].index(v["channel"]), "d": v["published"], "season_id": sid}
        if on_season:
            row["s"] = 1
        if ep is not None:
            row["e"] = ep
        if qs:
            row["q"] = qs
        if lid:
            row["l"] = lid
        out.append(row)
    out.sort(key=lambda r: (r["d"], r["v"]), reverse=True)
    meta = {"source": "YouTube Data API: uploads of the show's official channels (" + ", ".join(n for _, n, _ in CHANNELS) + ")",
            "made_by": "https://github.com/kallewesterling/the-werkroom/blob/main/tools/youtube/videos.py",
            "uploads_fetched": cache.get("fetched"), "channels": [n for _, n, _ in CHANNELS],
            "license": "Titles and links only; the videos are the channels' own, watched on YouTube"}
    # one file per season (a queen's or season's page loads only the seasons it needs) and an
    # index: the seasons whose videos name each queen (hosts and judges are named outside their
    # own seasons). Each file is rewritten only when its rows change.
    vdir = DATA / "videos"
    vdir.mkdir(exist_ok=True)
    def write(path, items, m):
        old = json.loads(path.read_text()) if path.exists() else None
        if not old or old.get("rows") != items:
            path.write_text(json.dumps({"meta": m, "rows": items}, ensure_ascii=False, separators=(",", ":")))
    by_season = {}
    for r in out:
        by_season.setdefault(r["season_id"], []).append(r)
    for sid, vids in by_season.items():
        write(vdir / f"{sid}.json", vids, meta)
    for stale in vdir.glob("*.json"):
        if stale.stem != "index" and stale.stem not in by_season:
            stale.unlink()
    named = {}
    for r in out:
        for q in r.get("q", []):
            named.setdefault(q, set()).add(r["season_id"])
    index = [{"queen_id": q, "seasons": " ".join(sorted(ss))} for q, ss in sorted(named.items())]
    write(vdir / "index.json", index, {**meta, "about": "for each queen, the seasons whose videos name her (videos/<season_id>.json)",
                                       "seasons": sorted(by_season)})
    (DATA / "videos.json").unlink(missing_ok=True)
    new = json.dumps({"meta": meta, "rows": out}, ensure_ascii=False, separators=(",", ":"))
    n_l = sum(1 for r in out if r.get("l"))
    print(f"videos: {len(out)} linked of {len(cache['videos'])} uploads; {sum(1 for r in out if r.get('q'))} name a queen, "
          f"{n_l} are a lip sync ({len({r['l'] for r in out if r.get('l')})} of {len(lips)} lip syncs); "
          f"{len(new) / 1e6:.2f} MB", file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--match", action="store_true", help="match only, from the cached uploads")
    ap.add_argument("--force", action="store_true", help="fetch even if fetched in the last week")
    ap.add_argument("--quiet", action="store_true", help="only errors (for the scheduled refresh)")
    a = ap.parse_args()
    if a.quiet:
        sys.stderr = open(os.devnull, "w")
    if not a.match:
        k = key()
        cache = json.loads(CACHE.read_text()) if CACHE.exists() else {"videos": {}}
        last = cache.get("fetched")
        fresh = last and datetime.now(timezone.utc) - datetime.fromisoformat(last) < timedelta(days=REFETCH_DAYS)
        if not k:
            print("videos: no YouTube API key; matching the cached uploads only", file=sys.stderr)
        elif fresh and not a.force:
            print(f"videos: uploads fetched {last[:10]}, less than {REFETCH_DAYS} days ago", file=sys.stderr)
        else:
            cache, units = fetch(k, cache)
            CACHE.parent.mkdir(parents=True, exist_ok=True)
            CACHE.write_text(json.dumps(cache, ensure_ascii=False))
            print(f"videos: {len(cache['videos'])} uploads cached ({units} API units)", file=sys.stderr)
    main_match()


if __name__ == "__main__":
    main()
