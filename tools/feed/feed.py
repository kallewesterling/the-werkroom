"""What's new: an Atom feed of what each data refresh added (web/feed.xml).

Compares the data in web/data/ with the last commit (git HEAD) and, when something was added,
records an entry in web/feed/entries.json (the newest 60 kept) and rewrites web/feed.xml.
Run by scripts/refresh.sh after the export and the videos, before the commit.

Spoiler-safe by design: a feed reader can't apply anyone's spoiler settings, so an entry says
what was added (an episode, its lip syncs, a season's finale, new videos), never who won,
placed or went home. The links lead to the site, which hides results as each reader chose.

    uv run python tools/feed/feed.py            # add an entry if anything was added, rewrite the feed
    uv run python tools/feed/feed.py --dry-run  # print what the entry would say
    uv run python tools/feed/feed.py --dry-run --base <commit>   # against an older commit
"""

import argparse
import datetime as dt
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "web"
DATA = WEB / "data"
ENTRIES = WEB / "feed" / "entries.json"
FEED = WEB / "feed.xml"
SITE = "https://westerling.nu/the-werkroom/"
KEEP = 60


def now_rows(name):
    p = DATA / f"{name}.json"
    return json.loads(p.read_text())["rows"] if p.exists() else []


BASE = "HEAD"   # the commit compared with (--base, for testing against an older one)


def head_rows(name):
    r = subprocess.run(["git", "show", f"{BASE}:web/data/{name}.json"], cwd=ROOT, capture_output=True, text=True)
    return json.loads(r.stdout)["rows"] if r.returncode == 0 else []


def head_videos():
    """The committed videos: one file per season (web/data/videos/), or the older single file."""
    r = subprocess.run(["git", "ls-tree", "--name-only", BASE, "web/data/videos/"], cwd=ROOT, capture_output=True, text=True)
    names = [Path(n).stem for n in r.stdout.split() if n.endswith(".json") and not n.endswith("index.json")]
    if names:
        return [v for n in names for v in head_rows(f"videos/{n}")]
    return head_rows("videos")


def now_videos():
    d = DATA / "videos"
    if d.exists():
        return [v for p in sorted(d.glob("*.json")) if p.stem != "index" for v in json.loads(p.read_text())["rows"]]
    return now_rows("videos")


def link(**params):
    return SITE + "?" + "&".join(f"{k}={v}" for k, v in params.items())


def changes():
    """What was added since the last commit: a list of (text, link) lines, none naming a result."""
    S_new = {s["season_id"]: s for s in now_rows("seasons")}
    S_old = {s["season_id"]: s for s in head_rows("seasons")}
    label = lambda sid: (S_new.get(sid) or S_old.get(sid) or {}).get("label", sid)
    lines = []

    for sid in sorted(S_new.keys() - S_old.keys()):
        s = S_new[sid]
        lines.append((f"New season: {s['label']}" + (f", premiering {s['premiere_date']}" if s.get("premiere_date") else "") + ".",
                      link(tab="seasons", season=sid)))

    # episodes: new ones, by season (titles only)
    ep_old = {(e["season_id"], e["episode"]) for e in head_rows("episodes")}
    new_eps = defaultdict(list)
    for e in now_rows("episodes"):
        if (e["season_id"], e["episode"]) not in ep_old:
            new_eps[e["season_id"]].append(e)
    ls_old = {l["lipsync_id"] for l in head_rows("lipsyncs")}
    new_ls = Counter(l["season_id"] for l in now_rows("lipsyncs") if l["lipsync_id"] not in ls_old)
    for sid in sorted(set(new_eps) | set(new_ls)):
        eps = sorted(new_eps.get(sid, []), key=lambda e: e["episode"])
        if eps:
            what = ", ".join(f"episode {e['episode']}" + (f" (“{e['title']}”)" if e.get("title") else "") for e in eps)
            extra = f", with {new_ls[sid]} lip sync{'s' if new_ls[sid] != 1 else ''}" if new_ls.get(sid) else ""
            lines.append((f"{label(sid)}: {what}{extra}.", link(tab="seasons", season=sid, episode=eps[-1]["episode"])))
        else:
            lines.append((f"{label(sid)}: {new_ls[sid]} more lip sync{'s' if new_ls[sid] != 1 else ''}.", link(tab="seasons", season=sid)))

    # a season's results complete (a winner named): said without the name
    for sid, s in sorted(S_new.items()):
        if s.get("winner") and sid in S_old and not S_old[sid].get("winner"):
            lines.append((f"{s['label']}: the finale's results are in (open the season to see them, if you're caught up).",
                          link(tab="seasons", season=sid)))

    # videos from the official channels, by season
    v_old = {v["v"] for v in head_videos()}
    nv = Counter(v["season_id"] for v in now_videos() if v["v"] not in v_old)
    if nv:
        top = "; ".join(f"{label(sid)}: {n}" for sid, n in nv.most_common(4))
        more = f"; and {len(nv) - 4} more season{'s' if len(nv) - 4 != 1 else ''}" if len(nv) > 4 else ""
        lines.append((f"{sum(nv.values())} new video{'s' if sum(nv.values()) != 1 else ''} from the official channels ({top}{more}).", None))
    return lines


def atom(entries):
    updated = entries[0]["updated"] if entries else dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    out = ['<?xml version="1.0" encoding="utf-8"?>',
           '<feed xmlns="http://www.w3.org/2005/Atom">',
           "  <title>The Werkroom: what's new</title>",
           "  <subtitle>What each data refresh added: episodes, lip syncs, seasons and videos. Never results, so it is safe while you're catching up.</subtitle>",
           f'  <link href="{SITE}"/>',
           f'  <link rel="self" href="{SITE}feed.xml"/>',
           f"  <id>{SITE}feed.xml</id>",
           f"  <updated>{updated}</updated>",
           "  <author><name>The Werkroom</name></author>",
           "  <rights>Data from English Wikipedia, CC BY-SA 4.0</rights>"]
    for e in entries:
        items = "".join(f'<li>{"<a href=" + chr(34) + escape(l) + chr(34) + ">" if l else ""}{escape(t)}{"</a>" if l else ""}</li>' for t, l in e["lines"])
        out += ["  <entry>",
                f"    <title>{escape(e['title'])}</title>",
                f"    <id>{SITE}feed.xml#{e['id']}</id>",
                f"    <updated>{e['updated']}</updated>",
                f'    <link href="{escape(e["lines"][0][1] or SITE)}"/>',
                f'    <content type="html">{escape("<ul>" + items + "</ul>")}</content>',
                "  </entry>"]
    out.append("</feed>")
    return "\n".join(out) + "\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--base", default="HEAD", help="compare with this commit (default: the last one)")
    args = ap.parse_args()
    global BASE
    BASE = args.base
    lines = changes()
    entries = json.loads(ENTRIES.read_text()) if ENTRIES.exists() else []
    if args.dry_run:
        print("\n".join(f"- {t}  {l or ''}" for t, l in lines) or "nothing added")
        return
    if lines:
        stamp = dt.datetime.now(dt.timezone.utc)
        n = len(lines)
        entries.insert(0, {"id": stamp.strftime("%Y%m%dT%H%M%SZ"), "updated": stamp.isoformat(timespec="seconds"),
                           "title": f"{stamp:%-d %B %Y}: {lines[0][0].rstrip('.')}" + (f", and {n - 1} more" if n > 1 else ""),
                           "lines": lines})
        entries = entries[:KEEP]
        ENTRIES.parent.mkdir(exist_ok=True)
        ENTRIES.write_text(json.dumps(entries, ensure_ascii=False, indent=1) + "\n")
    if lines or not FEED.exists():
        FEED.write_text(atom(entries))
    print(f"feed: {len(lines)} new line(s); {len(entries)} entries", file=sys.stderr)


if __name__ == "__main__":
    main()
