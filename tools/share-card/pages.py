"""Share pages and cards for every queen and season: web/share/{q,s}/<id>.{html,png}.

    uv run --with pillow --with fonttools python tools/share-card/pages.py

Link previews (messaging apps, social sites) don't run JavaScript, and every view of the site
is the same index.html with a query string, so a link to a queen's page would preview as the
whole site. Each queen and season gets a small page of its own instead: its own title,
description and a 1200x630 card, and it sends the reader on to the real page at once.

Read from web/data/ (run after dashboard/export.py). Results of seasons still airing, or whose
finale aired in the last 14 days, are left out (as on the site: spoilers.js), so the refresh
redraws a card when a season's results become public. A file is written only when its content
changes, so unchanged cards don't churn in git. Cards have no photos (they would need credits).
"""

from __future__ import annotations

import csv
import html
import io
import json
import re
from collections import defaultdict
from itertools import combinations
from datetime import date
from pathlib import Path
from urllib.parse import urlencode
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import static  # noqa: E402

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web" / "data"
OUT = ROOT / "web" / "share"
FONTS = Path(__file__).resolve().parent / "fonts"
SITE = "https://westerling.nu/the-werkroom/"
W, H = 1200, 630
RECENT_DAYS = static.RECENT_DAYS

SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
SANS_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
# which characters each Abril file has (Pillow can't fall back from one file to another)
CMAPS = [set(TTFont(str(FONTS / f)).getBestCmap()) for f in ("abril-fatface-latin.ttf", "abril-fatface-latin-ext.ttf")]
try:
    SANS_CMAP = set(TTFont(SANS_BOLD).getBestCmap()) | set(TTFont(SANS).getBestCmap())
except OSError:
    SANS_CMAP = set()
# cards that may not read well, for a look in the review app (review/share_flags.json)
FLAGS = ROOT / "review" / "share_flags.json"
ISSUES: list[str] = []   # filled while one card is drawn

BG, INK, MUTED, PINK, VIOLET, GOLD = "#120b15", "#f6eef6", "#cdbbd1", "#ff5fa8", "#b48cff", "#e8b830"
PRIDE = ["#e5197e", "#f0661c", "#e0a400", "#2f9a45", "#3b87e6", "#6d33d9"]


def rows(name: str) -> list[dict]:
    return json.loads((DATA / f"{name}.json").read_text())["rows"]


hidden = static.hidden

# ---------- drawing
def sans(size: int, bold: bool = False):
    try:
        return ImageFont.truetype(SANS_BOLD if bold else SANS, size)
    except OSError:   # no DejaVu: the display face for everything
        return ImageFont.truetype(str(FONTS / "abril-fatface-latin.ttf"), size)


def display_runs(text: str, size: int):
    """The text in runs of one font each: Abril's Latin file, its Latin Extended file, or a
    sans for anything neither has."""
    fonts = [ImageFont.truetype(str(FONTS / f), size) for f in ("abril-fatface-latin.ttf", "abril-fatface-latin-ext.ttf")]
    runs: list[list] = []
    for ch in text:
        i = 0 if ord(ch) in CMAPS[0] else 1 if ord(ch) in CMAPS[1] else 2
        f = fonts[i] if i < 2 else sans(int(size * 0.8), True)
        if runs and runs[-1][1] is f:
            runs[-1][0] += ch
        else:
            runs.append([ch, f])
    return runs


def runs_width(d: ImageDraw.ImageDraw, runs) -> float:
    return sum(d.textlength(t, font=f) for t, f in runs)


def draw_display(d: ImageDraw.ImageDraw, xy, text: str, size: int, max_w: int, fill=INK, min_size: int = 56, what: str = "") -> int:
    """The display face, shrunk to fit max_w; returns the size used."""
    while size > min_size and runs_width(d, display_runs(text, size)) > max_w:
        size -= 4
    if what:
        if runs_width(d, display_runs(text, size)) > max_w:
            ISSUES.append(f"{what} runs past the edge even at the smallest size")
        odd = sorted({ch for ch in text if ord(ch) not in CMAPS[0] and ord(ch) not in CMAPS[1] and not ch.isspace()})
        missing = [ch for ch in odd if ord(ch) not in SANS_CMAP]
        if missing:
            ISSUES.append(f"{what}: no font has {' '.join(missing)} (drawn as boxes)")
        elif odd:
            ISSUES.append(f"{what}: {' '.join(odd)} in the plain face (the display face lacks it)")
    x, y = xy
    for t, f in display_runs(text, size):
        d.text((x, y), t, font=f, fill=fill)
        x += d.textlength(t, font=f)
    return size


def draw_fit(d: ImageDraw.ImageDraw, xy, text: str, size: int, max_w: int, one_min: int, two_min: int,
             what: str, fill=INK, two_start: int | None = None, two_dy: int = 0) -> int:
    """The display face on one line, shrunk no smaller than one_min; if it still doesn't fit, on
    two lines split where the longer line is shortest, shrunk no smaller than two_min. Returns
    the y below the text. Two lines start at two_start (a size) and two_dy higher."""
    x, y = xy
    w = lambda t, sz: runs_width(d, display_runs(t, sz))
    sz = size
    while sz > one_min and w(text, sz) > max_w:
        sz -= 4
    words = text.split()
    if w(text, sz) <= max_w or len(words) < 2:
        draw_display(d, (x, y), text, sz, max_w, fill=fill, min_size=sz, what=what)
        return y + int(sz * 1.2)
    splits = [(" ".join(words[:i]), " ".join(words[i:])) for i in range(1, len(words))]
    sz = two_start or min(size, one_min)
    y -= two_dy
    while True:
        best = min(splits, key=lambda ab: max(w(ab[0], sz), w(ab[1], sz)))
        if max(w(best[0], sz), w(best[1], sz)) <= max_w or sz <= two_min:
            break
        sz -= 2
    lh = int(sz * 1.12)
    for i, part in enumerate(best):
        draw_display(d, (x, y + i * lh), part, sz, max_w, fill=fill, min_size=sz, what=what)
    return y + 2 * lh


def wrap(d: ImageDraw.ImageDraw, text: str, font, max_w: int, max_lines: int = 2) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = f"{cur} {w}".strip()
        if d.textlength(t, font=font) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    if len(lines) > max_lines:
        ISSUES.append("the line under the name is cut short (…)")
        lines = lines[:max_lines]
        lines[-1] = lines[-1].rstrip(" ,·") + "…"
    return lines


def card(title: str, line: str | list[str], stats: list[tuple[str, str]], kicker: str, gold: bool = False) -> bytes:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    # a soft glow in the corners, in flat bands (flat colours keep the file small)
    for r, col in ((520, "#2a1127"), (380, "#3a1433")):
        d.ellipse((W - r, -r, W + r, r), fill=col)
    for r, col in ((480, "#1d1233"), (330, "#251743")):
        d.ellipse((-r, H - r * 0.6, r, H + r * 1.4), fill=col)
    for i, c in enumerate(PRIDE):
        d.rectangle((i * W / 6, H - 12, (i + 1) * W / 6, H), fill=c)
    x = 80
    d.text((x, 58), "✦", font=sans(30, True), fill=GOLD)
    draw_display(d, (x + 40, 52), "The Werkroom", 40, 600, fill=PINK, min_size=40)
    d.text((x, 128), kicker.upper(), font=sans(24, True), fill=GOLD if gold else VIOLET)
    below = draw_fit(d, (x, 160), title, 104, W - 2 * x, one_min=56, two_min=44, what="the name", two_start=58)
    f = sans(32)
    ly = max(300, below + 14)
    n_lines = 2 if ly + 84 <= 408 else 1
    if isinstance(line, list):   # the first that fits without being cut short
        line = next((l for l in line if len(wrap(d, l, f, W - 2 * x, max_lines=99)) <= n_lines), line[-1])
    for i, l in enumerate(wrap(d, line, f, W - 2 * x, max_lines=n_lines)):
        d.text((x, ly + i * 44), l, font=f, fill=MUTED)
    # the numbers, in a row of boxes
    if stats:
        gap = 20
        bw = (W - 2 * x - gap * (len(stats) - 1)) / len(stats)
        for i, (label, value) in enumerate(stats):
            bx = x + i * (bw + gap)
            d.rounded_rectangle((bx, 410, bx + bw, 540), radius=16, fill="#1f1424", outline="#3a2a40", width=2)
            d.rectangle((bx + 16, 410, bx + bw - 16, 414), fill=PINK if i % 2 == 0 else VIOLET)
            d.text((bx + 22, 428), label, font=sans(22), fill=MUTED)
            draw_fit(d, (bx + 22, 458), value, 56, int(bw - 40), one_min=28, two_min=22, what=f"“{label}”", two_start=30, two_dy=6)
    d.text((W - x, 578), "westerling.nu/the-werkroom", font=sans(22), fill=MUTED, anchor="ra")
    # a palette of 64 colours: the cards are flat, so this keeps each to a few tens of KB
    buf = io.BytesIO()
    img.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(buf, "PNG", optimize=True)
    return buf.getvalue()


# ---------- what each card says
def rank_text(r) -> str:
    if r is None:
        return "–"
    r = int(round(float(r)))
    return {1: "Winner", 2: "Runner-up"}.get(r, f"{r}{'th' if 11 <= r % 100 <= 13 else {1: 'st', 2: 'nd', 3: 'rd'}.get(r % 10, 'th')}")


def franchise_short(n: str) -> str:
    """As the site says it (drFranchiseShort in common.js): "US", "All Stars", "UK", "Canada"."""
    for a, b in ((r"^RuPaul's ", ""), (r"^Canada's Drag Race: ", ""), (r"^Canada's Drag Race", "Canada"), (r"^Drag Race: ", ""),
                 (r"^Drag Race (Philippines|México): ", ""), (r"^Drag Race ", ""), (r"(?i) vs\. the World$", " vs the World"), (r"^Drag Race$", "US")):
        n = re.sub(a, b, n)
    return n


def long(s: dict) -> str:
    """A season in full: "RuPaul's Drag Race US, season 1", "Drag Race España, season 2"."""
    f = s["franchise"] + (" US" if s["franchise"] == "RuPaul's Drag Race" else "")
    return f"{f}, season {s['number']}" if s.get("number") is not None else f


def short(s: dict) -> str:
    f = franchise_short(s["franchise"])
    return f"{f} {s['number']}" if s.get("number") is not None else f


def page(title: str, desc: str, image: str, target: str, alt: str, ld: dict | None = None) -> str:
    """ld: a schema.org description of what the page is about (JSON-LD), for crawlers: these
    pages are plain HTML, unlike the site, which draws everything with JavaScript."""
    e = lambda x: html.escape(x, quote=True)
    url = SITE + target
    ld_block = ""
    if ld:
        doc = {"@context": "https://schema.org/", "@type": "WebPage", "url": url, "name": title, "description": desc,
               "image": SITE + image, "isPartOf": {"@type": "Dataset", "@id": SITE, "name": "The Werkroom: Drag Race in Data"},
               "license": "https://creativecommons.org/licenses/by-sa/4.0/", "about": ld}
        ld_block = ('<script type="application/ld+json">' + json.dumps(doc, ensure_ascii=False).replace("</", "<\\/") + "</script>\n")
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>{e(title)} · The Werkroom</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="The Werkroom: Drag Race in Data">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{e(SITE + image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{e(alt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
{ld_block}<meta http-equiv="refresh" content="0; url=../../{e(target)}">
<script>location.replace("../../{target}" + location.hash)</script>
</head><body><p><a href="../../{e(target)}">{e(title)} on The Werkroom</a></p></body></html>
"""


def static_page(title: str, desc: str, image: str, path: str, ld: dict, body: str) -> str:
    """A queen's or season's own page (tools/share-card/static.py): text, not a redirect, and its
    own canonical address."""
    url = SITE + path
    doc = {"@context": "https://schema.org/", "@type": "WebPage", "url": url, "name": title, "description": desc,
           "image": SITE + image, "isPartOf": {"@type": "Dataset", "@id": SITE, "name": "The Werkroom: Drag Race in Data"},
           "license": "https://creativecommons.org/licenses/by-sa/4.0/", "about": ld}
    ld_block = '<script type="application/ld+json">' + json.dumps(doc, ensure_ascii=False).replace("</", "<\\/") + "</script>\n"
    return static.head(title, desc, url, SITE + image, ld_block) + body + static.FOOT


def csv_map(table: str, key: str, col: str) -> dict[str, str]:
    """id -> a column, from the exported CSV (web/downloads/csv/), if it is there."""
    p = ROOT / "web" / "downloads" / "csv" / f"{table}.csv"
    if not p.exists():
        return {}
    with p.open(newline="", encoding="utf-8") as f:
        return {r[key]: r[col] for r in csv.DictReader(f) if r.get(col)}


def wikidata_ids(table: str, key: str) -> dict[str, str]:
    """id -> Wikidata item, from the exported CSV (web/downloads/csv/), if it is there."""
    return csv_map(table, key, "wikidata_qid")


def person(qid: str, name: str, wd: dict[str, str], elsewhere: dict | None = None) -> dict:
    d = {"@type": "Person", "@id": SITE + "?" + urlencode({"tab": "queens", "queen": qid}), "name": name}
    same = same_as(wd.get(qid), (elsewhere or {}).get(("queen", qid)))
    if same:
        d["sameAs"] = same
    return d


def same_as(qid: str | None, links: list[dict] | None) -> str | list[str] | None:
    """schema.org sameAs: the Wikidata entity, then her (or its) other pages (external_links)."""
    urls = (["http://www.wikidata.org/entity/" + qid] if qid else []) + [x["url"] for x in links or [] if x["site"] != "Wikidata"]
    return (urls[0] if len(urls) == 1 else urls) or None


def write(path: Path, data: bytes | str) -> bool:
    b = data.encode() if isinstance(data, str) else data
    if path.exists() and path.read_bytes() == b:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b)
    return True


PAGES_ONLY = False


def main() -> None:
    global PAGES_ONLY
    PAGES_ONLY = "--pages-only" in sys.argv[1:]   # rewrite the pages, keep the cards as they are
    seasons = rows("seasons")
    S = {s["season_id"]: s for s in seasons}
    off = hidden(seasons, date.today())
    recs = [r for r in rows("season_records") if r["season_id"] in S]
    by_queen = defaultdict(list)
    for r in recs:
        by_queen[r["queen_id"]].append(r)
    ls = defaultdict(lambda: [0, 0])
    for l in rows("lipsyncs"):
        if l["season_id"] in off:
            continue
        for q in l.get("queens") or []:
            if q.get("result") in ("won", "tie_won"):
                ls[q["queen_id"]][0] += 1
            elif q.get("result") in ("lost", "tie_lost"):
                ls[q["queen_id"]][1] += 1
    order = {s["season_id"]: s.get("premiere_date") or "" for s in seasons}
    wd_queen, wd_season = wikidata_ids("queens", "queen_id"), wikidata_ids("seasons", "season_id")
    elsewhere = defaultdict(list)   # (subject, id) -> its pages on other sites, in order
    for r in rows("elsewhere"):
        elsewhere[(r["s"], r["id"])].append(r)
    # songs and artists with a page: lip syncs outside the spoiler window, by the site's own keys
    all_ls_rows = rows("lipsyncs")
    seen_ls = sorted((l for l in all_ls_rows if l.get("song") and l["song"].strip() not in ("", "TBA") and l["season_id"] in S and l["season_id"] not in off),
                     key=lambda l: (order[l["season_id"]], l["season_id"], l["episode"], l.get("seq") or 0))
    by_song = defaultdict(list)
    for l in seen_ls:
        by_song[static.song_key(l["song"].strip(), l.get("artist"))].append(l)
    static.SONG_PAGES.clear()
    static.SONG_PAGES.update(by_song)
    all_ls = rows("lipsyncs")
    ls_of_season = defaultdict(list)
    for l in all_ls:
        ls_of_season[l["season_id"]].append(l)
    eps_of_season = defaultdict(list)
    for ep in rows("episodes"):
        eps_of_season[ep["season_id"]].append(ep)
    faces = {r["queen_id"]: r for r in rows("queen_images")}
    wanted, changed, flags = set(), 0, []

    for qid, rs in by_queen.items():
        rs = sorted(rs, key=lambda r: order[r["season_id"]])
        name = rs[-1]["name"]
        shown = [r for r in rs if r["season_id"] not in off]
        ranks = [float(r["final_rank"]) for r in shown if r.get("final_rank") is not None]
        titles = sum(1 for r in shown if r.get("is_winner"))
        wins = sum(int(r.get("wins") or 0) for r in shown)
        parts = [f"{short(S[r['season_id']])}: {rank_text(r['final_rank']) if r['season_id'] not in off else 'results hidden'}" for r in rs]
        line = [" · ".join(f"{long(S[r['season_id']])}: {rank_text(r['final_rank']) if r['season_id'] not in off else 'results hidden'}" for r in rs),
                " · ".join(parts)]
        w_, l_ = ls[qid]
        stats = [("Seasons", str(len(rs))), ("Best placement", rank_text(min(ranks)) if ranks else "–"),
                 ("Challenge wins", str(wins)), ("Lip syncs won–lost", f"{w_}–{l_}")]
        kicker = f"{titles} title{'s' if titles > 1 else ''}" if titles else "Queen"
        ISSUES.clear()
        png = None if PAGES_ONLY else card(name, line, stats, kicker, gold=bool(titles))
        if ISSUES:
            flags.append({"kind": "q", "id": qid, "title": name, "issues": list(dict.fromkeys(ISSUES))})
        desc = f"{name}: " + "; ".join(parts) + f". {wins} challenge win{'s' if wins != 1 else ''}, lip syncs {w_}–{l_}."
        target = "?" + urlencode({"tab": "queens", "queen": qid})
        for path, data in ((OUT / "q" / f"{qid}.png", png),
                           (OUT / "q" / f"{qid}.html", static_page(name, desc, f"share/q/{qid}.png", f"share/q/{qid}.html", person(qid, name, wd_queen, elsewhere),
                               static.queen_body(qid, name, rs, S, off, all_ls, faces.get(qid), elsewhere.get(("queen", qid), []),
                                                 desc, rank_text, short, long)))):
            wanted.add(path)
            if data is not None:
                changed += write(path, data)

    cast = defaultdict(list)
    for r in recs:
        cast[r["season_id"]].append(r)
    # the season before and after in the same franchise, for the season pages' navigation
    by_fr = defaultdict(list)
    for s in sorted(seasons, key=lambda s: (s.get("premiere_date") or "", s["season_id"])):
        by_fr[s["franchise_id"]].append(s)
    def neighbours(sid):
        ss = by_fr[S[sid]["franchise_id"]]
        i = next(i for i, s in enumerate(ss) if s["season_id"] == sid)
        at = lambda j: (ss[j]["season_id"], ss[j]["label"]) if 0 <= j < len(ss) else None
        return (at(i - 1), at(i + 1))
    for sid, s in S.items():
        label = s["label"]
        secret = sid in off
        if secret:
            line = f"{s.get('year')} · {s.get('n_queens')} queens · still airing or just ended: results on the site, behind a spoiler warning"
            stats = [("Queens", str(s.get("n_queens") or "–")), ("Episodes", str(s.get("n_episodes") or "–"))]
            desc = f"{label}: {s.get('n_queens')} queens. Results hidden as spoilers."
        else:
            line = f"{s.get('year')} · {s.get('n_queens')} queens · {s.get('n_episodes')} episodes" + (f" · Miss Congeniality: {s['miss_congeniality']}" if s.get("miss_congeniality") else "")
            stats = [("Winner", s.get("winner") or "–"), ("Runner-up", (s.get("runner_up") or "–").split(",")[0]),
                     ("Lip syncs", str(s.get("n_lipsyncs") or 0))]
            desc = f"{label} ({s.get('year')}): won by {s.get('winner') or 'nobody yet'}" + (f", runner-up {s['runner_up']}" if s.get("runner_up") else "") + f". {s.get('n_queens')} queens, {s.get('n_episodes')} episodes, {s.get('n_lipsyncs')} lip syncs."
        ISSUES.clear()
        png = None if PAGES_ONLY else card(label, line, stats, f"{short(s)} · {s.get('year')}")
        if ISSUES:
            flags.append({"kind": "s", "id": sid, "title": label, "issues": list(dict.fromkeys(ISSUES))})
        target = "?" + urlencode({"tab": "seasons", "season": sid})
        for path, data in ((OUT / "s" / f"{sid}.png", png),
                           (OUT / "s" / f"{sid}.html", static_page(label, desc, f"share/s/{sid}.png", f"share/s/{sid}.html", {
                               "@type": "TVSeason", "@id": SITE + target, "name": label, "seasonNumber": s.get("number"),
                               "startDate": s.get("premiere_date"), "partOfSeries": {"@type": "TVSeries", "name": s.get("franchise")},
                               **({"sameAs": x} if (x := same_as(wd_season.get(sid), elsewhere.get(("season", sid)))) else {})},
                               static.season_body(sid, s, cast[sid], sorted(eps_of_season[sid], key=lambda x: x["episode"]), ls_of_season[sid],
                                                  secret, desc, neighbours(sid), elsewhere.get(("season", sid), []), rank_text, short)))):
            wanted.add(path)
            if data is not None:
                changed += write(path, data)

    # pairs who lip synced against each other: a card for "A vs B" (the comparison on the Queens tab).
    # Only lip syncs and records outside the spoiler window count; ids in alphabetical order.
    stat = {}
    for qid, rs in by_queen.items():
        shown = [r for r in rs if r["season_id"] not in off]
        ranks = [float(r["final_rank"]) for r in shown if r.get("final_rank") is not None]
        stat[qid] = {"name": sorted(rs, key=lambda r: order[r["season_id"]])[-1]["name"],
                     "titles": sum(1 for r in shown if r.get("is_winner")), "wins": sum(int(r.get("wins") or 0) for r in shown),
                     "best": min(ranks) if ranks else None,
                     "seasons": [short(S[r["season_id"]]) for r in sorted(shown, key=lambda r: order[r["season_id"]])]}
    h2h = defaultdict(lambda: [0, 0, 0])   # (a, b) -> [a won, b won, times met]
    for l in rows("lipsyncs"):
        if l["season_id"] in off:
            continue
        qs = [q for q in l.get("queens") or [] if q["queen_id"] in stat]
        for x, y in combinations(sorted(qs, key=lambda q: q["queen_id"]), 2):
            k = h2h[(x["queen_id"], y["queen_id"])]
            k[2] += 1
            wx, wy = x.get("result") in ("won", "tie_won"), y.get("result") in ("won", "tie_won")
            if wx and not wy:
                k[0] += 1
            elif wy and not wx:
                k[1] += 1
    for (a, b), (wa, wb, met) in h2h.items():
        A, B = stat[a], stat[b]
        title = f"{A['name']} vs {B['name']}"
        times = "once" if met == 1 else "twice" if met == 2 else f"{met} times"
        line = [f"{A['name']}: {', '.join(A['seasons'])} · {B['name']}: {', '.join(B['seasons'])}",
                f"They lip synced against each other {times}."]
        vs = lambda x, y: f"{x} – {y}"
        stats = [("Seasons", vs(len(A["seasons"]), len(B["seasons"]))), ("Titles", vs(A["titles"], B["titles"])),
                 ("Challenge wins", vs(A["wins"], B["wins"])), ("Lip syncs won", vs(ls[a][0], ls[b][0]))]
        kicker = (f"Head to head in lip syncs: {wa}–{wb}" if wa + wb
                  else f"Lip synced against each other {times}, neither beating the other")
        ISSUES.clear()
        png = None if PAGES_ONLY else card(title, line, stats, kicker)
        if ISSUES:
            flags.append({"kind": "c", "id": f"{a}--{b}", "title": title, "issues": list(dict.fromkeys(ISSUES))})
        desc = (f"{A['name']} and {B['name']} side by side: titles {A['titles']}–{B['titles']}, challenge wins {A['wins']}–{B['wins']}, "
                f"lip syncs won {ls[a][0]}–{ls[b][0]}. They lip synced against each other {times} ({wa}–{wb}).")
        target = "?" + urlencode({"tab": "queens", "find": f"{A['name']} vs {B['name']}"})
        for path, data in ((OUT / "c" / f"{a}--{b}.png", png),
                           (OUT / "c" / f"{a}--{b}.html", page(title, desc, f"share/c/{a}--{b}.png", target, desc,
                                ld=[person(a, A["name"], wd_queen), person(b, B["name"], wd_queen)]))):
            wanted.add(path)
            if data is not None:
                changed += write(path, data)

    # songs, artists and franchises: plain pages too, without cards (the site's picture stands in)
    song_meta = {r["song_qid"]: r for r in rows("songs")}
    artist_meta = {r["artist_qid"]: r for r in rows("artists")}
    MB = "https://musicbrainz.org/"
    wd_link = lambda q: [{"site": "Wikidata", "handle": None, "url": f"https://www.wikidata.org/wiki/{q}"}] if q else []
    by_artist = defaultdict(lambda: {"name": None, "qid": None, "songs": defaultdict(list)})
    songs_az, page_urls = [], []
    for key, ls_ in by_song.items():
        first = ls_[0]
        title, credit = first["song"].strip(), first.get("artist")
        qid = next((l["song_qid"] for l in ls_ if l.get("song_qid")), None)
        year = next((l["song_year"] for l in ls_ if l.get("song_year")), None)
        m = song_meta.get(qid) or {}
        extra = wd_link(qid) + ([{"site": "MusicBrainz", "handle": None, "url": f"{MB}work/{m['musicbrainz_work']}"}] if m.get("musicbrainz_work")
                                else [{"site": "MusicBrainz", "handle": None, "url": f"{MB}release-group/{m['musicbrainz_release_group']}"}] if m.get("musicbrainz_release_group") else [])
        names = static.artists_of(credit)
        for i, a in enumerate(names):
            A = by_artist[static.slug(a)]
            A["name"] = A["name"] or a
            qids = first.get("artist_qids") or []
            if len(qids) == len(names) and qids[i]:
                A["qid"] = A["qid"] or qids[i]
            A["songs"][key] = (title, len(ls_), year)
        desc = f"“{title}”" + (f" by {credit}" if credit else "") + (f" ({year})" if year else "") + f": lip synced to {len(ls_)} time{'s' if len(ls_) != 1 else ''} on Drag Race."
        ld = {"@type": "MusicComposition", "name": title, **({"sameAs": "http://www.wikidata.org/entity/" + qid} if qid else {})}
        path = OUT / "song" / f"{key}.html"
        wanted.add(path)
        changed += write(path, static_page(f"“{title}”" + (f" by {credit}" if credit else ""), desc, "og.png", f"share/song/{key}.html", ld,
                                           static.song_body(key, title, credit, year, ls_, S, short, extra)))
        songs_az.append((key, title, credit or ""))
        page_urls.append(f"share/song/{key}.html")
    artists_az = []
    for akey, A in by_artist.items():
        if not akey:
            continue
        songs_ = sorted(((k, t, n, y) for k, (t, n, y) in A["songs"].items()), key=lambda x: (-x[2], x[1].lower()))
        n_ls = sum(x[2] for x in songs_)
        mb = (artist_meta.get(A["qid"]) or {}).get("musicbrainz_artist")
        extra = wd_link(A["qid"]) + ([{"site": "MusicBrainz", "handle": None, "url": f"{MB}artist/{mb}"}] if mb else [])
        desc = f"{A['name']} on Drag Race: {n_ls} lip sync{'s' if n_ls != 1 else ''} to {len(songs_)} song{'s' if len(songs_) != 1 else ''}, " \
               + ", ".join(f"“{t}”" for _, t, _, _ in songs_[:3]) + (" and more." if len(songs_) > 3 else ".")
        ld = {"@type": "Thing", "name": A["name"], **({"sameAs": "http://www.wikidata.org/entity/" + A["qid"]} if A["qid"] else {})}
        path = OUT / "artist" / f"{akey}.html"
        wanted.add(path)
        changed += write(path, static_page(A["name"], desc, "og.png", f"share/artist/{akey}.html", ld, static.artist_body(A["name"], songs_, n_ls, extra)))
        artists_az.append((akey, A["name"]))
        page_urls.append(f"share/artist/{akey}.html")
    songs_az.sort(key=lambda x: (x[1].lower(), x[0]))
    artists_az.sort(key=lambda x: (x[1].lower(), x[0]))
    changed += write(OUT / "songs.html", static.songs_index(songs_az, artists_az, SITE))
    franchises_ = []
    for fid, ss in sorted(by_fr.items(), key=lambda x: (x[1][0].get("premiere_date") or "", x[0])):
        name = ss[0]["franchise"]
        years = [s_.get("year") for s_ in ss if s_.get("year")]
        desc = f"{name}: {len(ss)} season{'s' if len(ss) != 1 else ''}" + (f" ({min(years)}–{max(years)})" if len(set(years)) > 1 else "") + ", every season and its winner."
        ld = {"@type": "TVSeries", "name": name}
        path = OUT / "f" / f"{fid}.html"
        wanted.add(path)
        changed += write(path, static_page(name, desc, "og.png", f"share/f/{fid}.html", ld, static.franchise_body(fid, name, ss, off, short,
                                                                                                        len({r["queen_id"] for r in recs if S[r["season_id"]]["franchise_id"] == fid}))))
        franchises_.append((fid, name))
        page_urls.append(f"share/f/{fid}.html")

    # the index of every queen and season page, its stylesheet, and the sitemap (search engines)
    fr_seasons = [(by_fr[f][0]["franchise"], [(s["season_id"], s["label"]) for s in by_fr[f]])
                  for f in sorted(by_fr, key=lambda f: (by_fr[f][0].get("premiere_date") or "", f))]
    queens_az = sorted(((q, sorted(rs, key=lambda r: order[r["season_id"]])[-1]["name"]) for q, rs in by_queen.items()),
                       key=lambda x: (x[1].lower(), x[0]))
    changed += write(OUT / "share.css", static.CSS)
    changed += write(OUT / "index.html", static.index_page(fr_seasons, queens_az, SITE, franchises_))
    built = json.loads((DATA / "summary.json").read_text())["meta"].get("data_built", "")[:10] or str(date.today())
    urls = [SITE, SITE + "share/index.html"] + [SITE + f"share/s/{sid}.html" for _, ss in fr_seasons for sid, _ in ss] \
        + [SITE + f"share/q/{q}.html" for q, _ in queens_az] + [SITE + "share/songs.html"] + [SITE + u for u in page_urls]
    changed += write(ROOT / "web" / "sitemap.xml", static.sitemap(urls, built))

    # pages that moved (an id changed): a small redirect at the old address, so old links still
    # work; the list is kept by hand in web/share/moved.json, which the site also reads
    moved = json.loads((OUT / "moved.json").read_text()) if (OUT / "moved.json").exists() else {}
    for old, new in moved.items():
        if OUT / old not in wanted and OUT / new in wanted:
            wanted.add(OUT / old)
            changed += write(OUT / old, static.moved_page(new, SITE))
    stale = [p for p in OUT.glob("*/*") if p not in wanted]
    for p in stale:
        p.unlink()
    size = sum(p.stat().st_size for p in OUT.glob("*/*"))
    FLAGS.parent.mkdir(exist_ok=True)
    FLAGS.write_text(json.dumps(flags, ensure_ascii=False, indent=1))
    print(f"share pages: {sum(1 for p in wanted if p.suffix == '.html')} ({changed} files written, {len(stale)} removed), {size / 1e6:.1f} MB; "
          f"{len(flags)} cards to look at -> {FLAGS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
