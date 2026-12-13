"""Plain-HTML pages for each queen and season (web/share/{q,s}/<id>.html), the index of them
(web/share/index.html) and the sitemap (web/sitemap.xml).

The site draws everything with JavaScript, which search engines read late and partly. These
pages say the same things as text, link to each other (a queen's seasons, a season's queens)
and send readers on to the interactive pages. They can't know a reader's spoiler settings, so
they follow the cards' rule: a season airing or with a finale in the last 14 days shows its cast
and episodes, never its results or lip syncs.
"""

from __future__ import annotations

import html
from datetime import date

RECENT_DAYS = 14   # as in web/js/spoilers.js
from urllib.parse import urlencode

e = lambda x: html.escape(str(x), quote=True)
PLURAL = lambda n, w: f"{n} {w}{'' if n == 1 else 's'}"
RESULT = {"won": "won", "tie_won": "tied", "lost": "lost", "tie_lost": "tied, and went home", "no_result": "no result"}



def hidden(seasons: list[dict], today: date) -> set[str]:
    out = set()
    for s in seasons:
        f = s.get("finale_date")
        if s.get("airing") or (f and 0 <= (today - date.fromisoformat(f)).days < RECENT_DAYS):
            out.add(s["season_id"])
    return out



def site(params: dict) -> str:
    """A link from web/share/<kind>/ to the interactive site."""
    return "../../?" + urlencode(params)


def head(title: str, desc: str, canonical: str, image: str, ld_json: str, depth: int = 2, noindex: bool = False) -> str:
    up = "../" * (depth - 1)
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>{e(title)} · The Werkroom</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(canonical)}">
{'<meta name="robots" content="noindex">' if noindex else ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="The Werkroom: Drag Race in Data">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(canonical)}">
{f'<meta property="og:image" content="{e(image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' if image else ''}
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="{up}share.css">
{ld_json}<script src="{up}../js/visits.js" defer></script>
</head>
<body>
<header class="top"><a class="brand" href="{up}index.html"><span aria-hidden="true">✦</span> The Werkroom</a>
<nav aria-label="The site"><a href="{up}../">Charts and models</a> · <a href="{up}index.html">Every queen and season</a></nav></header>
<main>
"""


FOOT = """</main>
<footer><p>Data: English Wikipedia's <i>Drag Race</i> season pages, by their contributors, licensed
<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>; these pages are derived from them and shared under the same licence.
Photos: Wikimedia Commons, credited beside each. Results of seasons still airing (or with a finale in the last two weeks) are left out, so these pages don't spoil them.
Visits are counted with <a href="https://www.goatcounter.com/">GoatCounter</a>: no cookies, nothing that identifies you.</p></footer>
</body></html>
"""


def table(headers: list[str], rows: list[list[str]], caption: str, nums: set[int] = frozenset()) -> str:
    th = "".join(f'<th scope="col"{" class=n" if i in nums else ""}>{h}</th>' for i, h in enumerate(headers))
    body = "".join("<tr>" + "".join((f"<th scope=row>{c}</th>" if i == 0 else f'<td{" class=n" if i in nums else ""}>{c}</td>')
                                    for i, c in enumerate(r)) + "</tr>" for r in rows)
    return f'<div class="tw"><table><caption>{e(caption)}</caption><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table></div>'


def queen_body(qid: str, name: str, rs: list[dict], S: dict, off: set, lipsyncs: list[dict], img: dict | None,
               elsewhere: list[dict], desc: str, rank_text, short, long) -> str:
    """rs: her season_records rows, oldest first."""
    out = [f"<h1>{e(name)}</h1>", f'<p class="lede">{e(desc)}</p>',
           f'<p><a class="btn" href="{e(site({"tab": "queens", "queen": qid}))}">Her full page, with charts</a></p>']
    if img and img.get("thumb_url"):
        credit = " · ".join(x for x in [img.get("author"), img.get("license")] if x)
        out.append(f'<figure class="face"><img src="{e(img["thumb_url"])}" alt="{e(name)}" width="120" height="120" loading="lazy" referrerpolicy="no-referrer">'
                   f'<figcaption><a href="{e(img.get("file_page_url") or "")}">Photo</a>{": " + e(credit) if credit else ""}</figcaption></figure>')
    rows = []
    for r in rs:
        sid, s = r["season_id"], S[r["season_id"]]
        link = f'<a href="../s/{e(sid)}.html">{e(long(s))}</a>'
        if sid in off:
            rows.append([link, "results hidden (airing, or just ended)", "", "", "", "", ""])
        else:
            rows.append([link, e(rank_text(r.get("final_rank"))), str(r.get("wins") or 0), str(r.get("highs") or 0),
                         str(r.get("lows") or 0), str(r.get("bottoms") or 0), f"{r.get('ls_won') or 0}–{r.get('ls_lost') or 0}"])
    out.append("<h2>Her seasons</h2>")
    out.append(table(["Season", "Placement", "Wins", "Highs", "Lows", "Bottoms", "Lip syncs won–lost"], rows,
                     f"{name}'s seasons", nums={2, 3, 4, 5, 6}))
    mine = [l for l in lipsyncs if l["season_id"] not in off and any(q.get("queen_id") == qid for q in l.get("queens") or [])]
    if mine:
        items = []
        for l in mine:
            me = next(q for q in l["queens"] if q.get("queen_id") == qid)
            others = [q for q in l["queens"] if q.get("queen_id") != qid and q.get("name")]
            vs = ", ".join(f'<a href="{e(q["queen_id"])}.html">{e(q["name"])}</a>' if q.get("queen_id") else e(q["name"]) for q in others)
            song = f"“{e((l.get('song') or '?').strip())}”" + (f" by {e(l['artist'])}" if l.get("artist") else "")
            items.append(f'<li><a href="../s/{e(l["season_id"])}.html">{e(short(S[l["season_id"]]))}</a>, episode {l["episode"]}: {song}'
                         + (f" against {vs}" if vs else "") + f" — {e(RESULT.get(me.get('result'), me.get('result') or ''))}</li>")
        out.append(f"<h2>Her lip syncs</h2><ul class=ls>{''.join(items)}</ul>")
    out.append(elsewhere_html(elsewhere))
    return "\n".join(out)


AT = {"Instagram", "TikTok", "X", "YouTube"}


def elsewhere_html(links: list[dict]) -> str:
    """Her (or the season's) pages on other sites: external_links rows, as one line of links."""
    if not links:
        return ""
    text = lambda x: e(x["site"]) + (f' <span class=small>{"@" if x["site"] in AT else ""}{e(x["handle"])}</span>' if x.get("handle") else "")
    return "<h2>Elsewhere</h2><p>" + " · ".join(f'<a href="{e(x["url"])}" rel="noopener">{text(x)}</a>' for x in links) + "</p>"


def season_body(sid: str, s: dict, cast: list[dict], episodes: list[dict], lipsyncs: list[dict], secret: bool, desc: str,
                prev_next: tuple, elsewhere: list[dict], rank_text, short) -> str:
    out = [f"<h1>{e(s['label'])}</h1>", f'<p class="lede">{e(desc)}</p>',
           f'<p><a class="btn" href="{e(site({"tab": "seasons", "season": sid}))}">The full season, with charts</a></p>']
    if secret:
        out.append('<p class="note">This season is airing or has just ended, so its results are left out here. '
                   f'<a href="{e(site({"tab": "seasons", "season": sid}))}">The site</a> shows them behind a spoiler warning.</p>')
        rows = [[f'<a href="../q/{e(r["queen_id"])}.html">{e(r["name"])}</a>', e(r.get("hometown") or "")]
                for r in sorted(cast, key=lambda r: r["name"].lower())]
        out.append("<h2>The queens</h2>" + table(["Queen", "Hometown"], rows, f"The queens of {s['label']}"))
    else:
        rows = [[f'<a href="../q/{e(r["queen_id"])}.html">{e(r["name"])}</a>', e(rank_text(r.get("final_rank"))), e(r.get("hometown") or ""),
                 str(r.get("wins") or 0), str(r.get("highs") or 0), str(r.get("lows") or 0), str(r.get("bottoms") or 0),
                 f"{r.get('ls_won') or 0}–{r.get('ls_lost') or 0}"]
                for r in sorted(cast, key=lambda r: (r.get("final_rank") if r.get("final_rank") is not None else 99, r["name"].lower()))]
        out.append("<h2>The queens</h2>" + table(["Queen", "Placement", "Hometown", "Wins", "Highs", "Lows", "Bottoms", "Lip syncs won–lost"],
                                                 rows, f"The queens of {s['label']}, in their final order", nums={3, 4, 5, 6, 7}))
    if episodes:
        items = "".join(f'<li><a href="{e(site({"tab": "seasons", "season": sid, "episode": ep["episode"]}))}">Episode {ep["episode"]}'
                        + (f": “{e(ep['title'])}”" if ep.get("title") else "") + "</a>"
                        + (f" ({e(ep['air_date'])})" if ep.get("air_date") else "")
                        + (f" — {e(ep['main_challenge'])}" if ep.get("main_challenge") else "") + "</li>" for ep in episodes)
        out.append(f"<h2>Episodes</h2><ol class=eps>{items}</ol>")
    if lipsyncs and not secret:
        items = []
        for l in lipsyncs:
            qs = " vs ".join((f'<b><a href="../q/{e(q["queen_id"])}.html">{e(q["name"])}</a></b>' if q.get("result") in ("won", "tie_won")
                              else f'<a href="../q/{e(q["queen_id"])}.html">{e(q["name"])}</a>') if q.get("queen_id") else e(q.get("name") or "?")
                             for q in l.get("queens") or [])
            song = f"“{e((l.get('song') or '?').strip())}”" + (f" by {e(l['artist'])}" if l.get("artist") else "")
            items.append(f"<li>Episode {l['episode']}: {song} — {qs}</li>")
        out.append(f"<h2>Lip syncs</h2><p class=small>Winners in bold.</p><ul class=ls>{''.join(items)}</ul>")
    nav = []
    if prev_next[0]:
        nav.append(f'← <a href="{e(prev_next[0][0])}.html">{e(prev_next[0][1])}</a>')
    if prev_next[1]:
        nav.append(f'<a href="{e(prev_next[1][0])}.html">{e(prev_next[1][1])}</a> →')
    if nav:
        out.append('<nav class="pn" aria-label="Other seasons">' + " · ".join(nav) + "</nav>")
    out.append(elsewhere_html(elsewhere))
    return "\n".join(out)


def index_page(seasons_by_franchise: list[tuple[str, list[tuple[str, str]]]], queens: list[tuple[str, str]], site_url: str) -> str:
    """Every season (by franchise) and every queen (A to Z), linked: one page that reaches them all."""
    out = [head("Every queen and season", "Every Drag Race season and queen in The Werkroom's data, each with its own page.",
                site_url + "share/index.html", "", "", depth=1),
           "<h1>Every queen and season</h1>",
           '<p class="lede">Each season and each queen has a page of her own here: records, placements and lip syncs as plain text. '
           'The <a href="../">charts, maps and models</a> are on the main site.</p>', "<h2>Seasons</h2>"]
    for fr, ss in seasons_by_franchise:
        out.append(f"<h3>{e(fr)}</h3><ul class=cols>" + "".join(f'<li><a href="s/{e(sid)}.html">{e(lab)}</a></li>' for sid, lab in ss) + "</ul>")
    out.append("<h2>Queens, A to Z</h2><ul class=cols>" + "".join(f'<li><a href="q/{e(q)}.html">{e(n)}</a></li>' for q, n in queens) + "</ul>")
    out.append(FOOT)
    return "\n".join(out)


def sitemap(urls: list[str], lastmod: str) -> str:
    body = "".join(f"<url><loc>{e(u)}</loc><lastmod>{lastmod}</lastmod></url>\n" for u in urls)
    return f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{body}</urlset>\n'


CSS = """/* plain pages for each queen and season (tools/share-card/static.py) */
:root { --bg: #fff8fc; --fg: #1d1320; --muted: #6b5b6e; --line: #ead9e6; --link: #b3126f; --accent: #7a2ee0; --panel: #ffffff; }
@media (prefers-color-scheme: dark) { :root { --bg: #140d17; --fg: #f4eaf2; --muted: #b9a7bd; --line: #3a2a40; --link: #ff7ac0; --accent: #b08cff; --panel: #1f1424; } }
@font-face { font-family: "Abril Fatface"; font-display: swap; src: url(../vendor/fonts/abril-fatface-latin.woff2) format("woff2"); }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
a { color: var(--link); }
.top { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: baseline; justify-content: space-between; padding: 12px 20px; border-bottom: 1px solid var(--line); }
.brand { font: 22px "Abril Fatface", Georgia, serif; text-decoration: none; }
.brand span { color: #d49a1c; }
main { max-width: 960px; margin: 0 auto; padding: 8px 20px 40px; }
h1, h2, h3 { font-family: "Abril Fatface", Georgia, serif; font-weight: 400; line-height: 1.15; }
h1 { font-size: clamp(30px, 6vw, 46px); margin: 20px 0 8px; }
h2 { font-size: 26px; margin: 32px 0 8px; }
.lede { font-size: 18px; color: var(--muted); }
.btn { display: inline-block; padding: 8px 16px; border-radius: 999px; background: var(--accent); color: #fff; text-decoration: none; font-weight: 600; }
.note { border-left: 3px solid var(--accent); padding: 4px 12px; }
.face { float: right; margin: 0 0 12px 16px; text-align: center; font-size: 12px; color: var(--muted); max-width: 140px; }
.face img { border-radius: 50%; object-fit: cover; display: block; margin: 0 auto 4px; }
.tw { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: 15px; }
caption { text-align: left; color: var(--muted); font-size: 13px; padding-bottom: 4px; }
th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
thead th { font-size: 13px; color: var(--muted); font-weight: 600; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.ls li, .eps li { margin: 4px 0; }
.small { font-size: 13px; color: var(--muted); }
.cols { columns: 16em; column-gap: 24px; padding-left: 1.2em; }
.pn { margin-top: 28px; }
footer { max-width: 960px; margin: 0 auto; padding: 16px 20px 40px; font-size: 13px; color: var(--muted); border-top: 1px solid var(--line); }
@media (max-width: 600px) { .face { float: none; margin: 8px 0; text-align: left; } .face img { margin: 0 0 4px; } }
"""
