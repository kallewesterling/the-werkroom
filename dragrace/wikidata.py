"""Wikidata links beyond what a Wikipedia article gives directly.

- kinds(): which kinds of thing a Wikidata item is (person, musical work, place, ...), so a
  Wikipedia link that redirects somewhere else (a song without an article redirects to its
  album or artist) does not give a song the album's item.
- participants(): who Wikidata says took part in each season (P1344 "participant in"), to
  link queens who have no English Wikipedia article.
- images(): each queen's picture (P18) on Wikimedia Commons, with a thumbnail, its author
  and its licence, so the site can show it with the credit the licence asks for.
- places(): where each hometown is (P625 coordinates) and its country (P17), for the map.
- music(): for songs and artists, their name, release year (songs), genres, and MusicBrainz
  ids (work and release group for songs, artist for artists), from Wikidata: the MusicBrainz
  ids are Wikidata's own statements, so nothing is asked of MusicBrainz itself.
- episodes(): the episode items Wikidata has for each season (P4908 "season", or P361 "part
  of", with its P1545 number), matched to our episodes by number and title in build.py.
- external_ids(): a queen's or season's pages elsewhere (Fandom, IMDb, Instagram, TikTok, X,
  YouTube, Facebook, her website), from Wikidata's identifiers; links() turns them into URLs.
- COUNTRIES: franchise country codes -> Wikidata items.

Every query is cached in cache/ (like the pages, re-asked after 7 days); offline builds
use the cache only.
"""

from __future__ import annotations

import json
import re
import time
from datetime import datetime, timedelta
from pathlib import Path

import requests

from .fetch import DEFAULT_USER_AGENT, load_settings

SPARQL = "https://query.wikidata.org/sparql"
QID = re.compile(r"^Q\d+$")
KINDS_CACHE = Path("cache/wikidata_kinds.json")
PARTICIPANTS_CACHE = Path("cache/wikidata_participants.json")
IMAGES_CACHE = Path("cache/wikidata_images.json")
FILES_CACHE = Path("cache/commons_files.json")
PLACES_CACHE = Path("cache/wikidata_places.json")
EPISODES_CACHE = Path("cache/wikidata_episodes.json")
MUSIC_CACHE = Path("cache/wikidata_music.json")
WORKS_CACHE = Path("cache/wikidata_works.json")
EXTERNAL_CACHE = Path("cache/wikidata_external.json")
BIRTHPLACES_CACHE = Path("cache/wikidata_birthplaces.json")
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
THUMB_WIDTH = 240   # px; shown at up to 96 px, so sharp on 2x screens
MAX_AGE = timedelta(days=7)

# ISO 3166-1 alpha-2 (as in seasons.yml) -> Wikidata item; "AU/NZ" is both, "INT" none.
# Checked against Wikidata's P297 (ISO code) on 2026-12-10.
COUNTRIES = {
    "US": "Q30", "GB": "Q145", "CA": "Q16", "AU": "Q408", "NZ": "Q664", "TH": "Q869",
    "NL": "Q55", "ES": "Q29", "IT": "Q38", "FR": "Q142", "BE": "Q31", "PH": "Q928",
    "MX": "Q96", "BR": "Q155", "SE": "Q34", "DE": "Q183", "CL": "Q298",
}

# kind -> the classes an item must be an instance of (directly or through subclasses)
KINDS = {
    "person": ["Q5"],                                        # human
    "performer": ["Q5", "Q2088357", "Q215380", "Q15649510"],  # human, musical ensemble, band, group of humans
    "musical_work": ["Q2188189", "Q105543609", "Q134556", "Q7366"],  # musical work, composition, single, song
    # who a queen can play: fictional characters, and figures of myth and religion (Zeus, Eve)
    # a song's title can also be its album's: an item of this kind is never taken for a song
    "album": ["Q482994", "Q169930"],                          # album, EP
    "character": ["Q95074", "Q4271324", "Q24334685", "Q178885"],  # fictional character, mythical character/entity, deity
    "place": ["Q2221906", "Q27096213", "Q486972", "Q56061"],  # geographic location/entity, settlement, admin. territory
    # broadcaster, TV station, TV channel, TV network, (video) streaming service, SVOD,
    # online video platform, OTT service, business (Kantana Group, a production company)
    "broadcaster": ["Q15265344", "Q1616075", "Q2001305", "Q1254874", "Q59152282", "Q63241860",
                    "Q16294865", "Q559856", "Q829548", "Q4830453"],
}


def _session():
    s = requests.Session()
    settings = load_settings()
    app, email = settings.get("APP_NAME"), settings.get("EMAIL")
    s.headers.update({"User-Agent": f"{app} ({email})" if app and email else DEFAULT_USER_AGENT,
                      "Accept": "application/sparql-results+json"})
    return s


def _sparql(session, query: str) -> list[dict]:
    for attempt in range(3):
        r = session.post(SPARQL, data={"query": query}, timeout=120)
        if r.status_code == 429 or r.status_code >= 500:
            time.sleep(10 * (attempt + 1))
            continue
        r.raise_for_status()
        return r.json()["results"]["bindings"]
    r.raise_for_status()
    return []


def _load(path: Path) -> dict:
    return json.loads(path.read_text()) if path.exists() else {}


def _fresh(path: Path) -> bool:
    return path.exists() and datetime.now() - datetime.fromtimestamp(path.stat().st_mtime) < MAX_AGE


def kinds(qids: set[str], offline: bool = False, cache_file: Path = KINDS_CACHE) -> dict[str, list[str]]:
    """qid -> the KINDS it belongs to, or ["unclassified"] for an item with no "instance of"
    at all (build.py accepts those only for links that are not redirects). Asked once per
    item (kinds don't change often), and again for every item when KINDS changes."""
    cache = _load(cache_file)
    signature = json.dumps(KINDS, sort_keys=True)
    if cache.get("_kinds") != signature and not offline:
        cache = {}
    cache["_kinds"] = signature
    todo = sorted(q for q in qids if q and q not in cache)
    if todo and not offline:
        s = _session()
        for i in range(0, len(todo), 200):
            batch = todo[i:i + 200]
            found = {q: set() for q in batch}
            vals = " ".join(f"wd:{q}" for q in batch)
            for kind, classes in KINDS.items():
                cls = " ".join(f"wd:{c}" for c in classes)
                rows = _sparql(s, f"SELECT DISTINCT ?item WHERE {{ VALUES ?item {{ {vals} }} VALUES ?c {{ {cls} }} "
                                  f"?item wdt:P31/wdt:P279* ?c }}")
                for r in rows:
                    found[r["item"]["value"].rsplit("/", 1)[1]].add(kind)
                time.sleep(1)
            rows = _sparql(s, f"SELECT ?item WHERE {{ VALUES ?item {{ {vals} }} FILTER NOT EXISTS {{ ?item wdt:P31 ?x }} }}")
            for r in rows:
                found[r["item"]["value"].rsplit("/", 1)[1]].add("unclassified")
            cache.update({q: sorted(k) for q, k in found.items()})
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, sort_keys=True))
    return cache


POINT = re.compile(r"^Point\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)$")


def point(wkt: str | None) -> tuple[float, float] | None:
    """Wikidata's "Point(lon lat)" -> (lat, lon), or None."""
    m = POINT.match(wkt or "")
    return (float(m.group(2)), float(m.group(1))) if m else None


def places(qids: set[str], offline: bool = False, cache_file: Path = PLACES_CACHE) -> dict[str, dict | None]:
    """qid -> {lat, lon, country_qid, country} (any of them None), or None for an item with
    neither. Asked once per item: places don't move. An item with several coordinates or
    countries (a historic border) gets the one Wikidata ranks first."""
    cache = _load(cache_file)
    todo = sorted(q for q in qids if q and q not in cache)
    if todo and not offline:
        s = _session()
        for i in range(0, len(todo), 200):
            batch = todo[i:i + 200]
            vals = " ".join(f"wd:{q}" for q in batch)
            rows = _sparql(s, f"""SELECT ?item ?coord ?country ?countryLabel WHERE {{ VALUES ?item {{ {vals} }}
                OPTIONAL {{ ?item p:P625 ?cs . ?cs ps:P625 ?coord . ?cs wikibase:rank ?cr . FILTER(?cr != wikibase:DeprecatedRank) }}
                OPTIONAL {{ ?item p:P17 ?ks . ?ks ps:P17 ?country . ?ks wikibase:rank ?kr . FILTER(?kr != wikibase:DeprecatedRank)
                           FILTER NOT EXISTS {{ ?ks pq:P582 ?end }} }}
                SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en". }} }}""")
            found: dict[str, dict | None] = {q: None for q in batch}
            for r in rows:
                q = r["item"]["value"].rsplit("/", 1)[1]
                cur = found[q] or {"lat": None, "lon": None, "country_qid": None, "country": None}
                pt = point(r.get("coord", {}).get("value"))
                if pt and cur["lat"] is None:
                    cur["lat"], cur["lon"] = round(pt[0], 4), round(pt[1], 4)
                if "country" in r and cur["country_qid"] is None:
                    cur["country_qid"] = r["country"]["value"].rsplit("/", 1)[1]
                    cur["country"] = r.get("countryLabel", {}).get("value")
                found[q] = cur if (cur["lat"] is not None or cur["country_qid"]) else None
            cache.update(found)
            time.sleep(1)
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {q: cache.get(q) for q in qids if q}


def participants(season_qids: dict[str, str], offline: bool = False,
                 cache_file: Path = PARTICIPANTS_CACHE) -> dict[str, list[dict]]:
    """season_id -> [{qid, label}] for every item that is "participant in" the season's item.
    Re-asked when older than a week, or when a season is new to the cache."""
    cache = _load(cache_file)
    stale = not _fresh(cache_file) or set(season_qids) - set(cache)
    if stale and not offline and season_qids:
        s = _session()
        by_qid = {q: sid for sid, q in season_qids.items() if q}
        vals = " ".join(f"wd:{q}" for q in by_qid)
        rows = _sparql(s, f"""SELECT DISTINCT ?season ?item ?itemLabel WHERE {{ VALUES ?season {{ {vals} }}
            ?item p:P1344/ps:P1344 ?season .
            SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,mul,es,fr,it,nl,pt,de,sv,th,tl". }} }}""")
        cache = {sid: [] for sid in season_qids}
        for r in rows:
            sid = by_qid[r["season"]["value"].rsplit("/", 1)[1]]
            cache[sid].append({"qid": r["item"]["value"].rsplit("/", 1)[1], "label": r["itemLabel"]["value"]})
        for v in cache.values():
            v.sort(key=lambda x: (x["label"], x["qid"]))
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return cache


def music(qids: set[str], offline: bool = False, cache_file: Path = MUSIC_CACHE) -> dict[str, dict]:
    """qid -> {label, year, genres: [[qid, label]], mb_work, mb_release_group, mb_artist} (any of
    them None or empty) for songs and artists. year is the earliest publication date (P577);
    genres are P136, sorted by label. Everything is asked again when the cache is a week old."""
    cache = _load(cache_file)
    if not _fresh(cache_file):
        cache = {}
    todo = sorted(q for q in qids if q and q not in cache)
    if todo and not offline:
        s = _session()
        for i in range(0, len(todo), 200):
            batch = todo[i:i + 200]
            vals = " ".join(f"wd:{q}" for q in batch)
            found = {q: {"label": None, "year": None, "genres": {}, "mb_work": None, "mb_release_group": None, "mb_artist": None}
                     for q in batch}
            rows = _sparql(s, f"""SELECT ?item ?itemLabel (MIN(YEAR(?d)) AS ?year) (SAMPLE(?w) AS ?work) (SAMPLE(?rg) AS ?group)
                (SAMPLE(?a) AS ?artist) WHERE {{ VALUES ?item {{ {vals} }}
                OPTIONAL {{ ?item wdt:P577 ?d }} OPTIONAL {{ ?item wdt:P435 ?w }} OPTIONAL {{ ?item wdt:P436 ?rg }}
                OPTIONAL {{ ?item wdt:P434 ?a }}
                SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,mul". ?item rdfs:label ?itemLabel }} }}
                GROUP BY ?item ?itemLabel""")
            for r in rows:
                f = found[r["item"]["value"].rsplit("/", 1)[1]]
                f["label"] = r.get("itemLabel", {}).get("value")
                y = r.get("year", {}).get("value")
                f["year"] = int(y) if y and y.lstrip("-").isdigit() else None
                f["mb_work"] = r.get("work", {}).get("value")
                f["mb_release_group"] = r.get("group", {}).get("value")
                f["mb_artist"] = r.get("artist", {}).get("value")
            time.sleep(1)
            rows = _sparql(s, f"""SELECT ?item ?g ?gLabel WHERE {{ VALUES ?item {{ {vals} }} ?item wdt:P136 ?g .
                SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,mul". }} }}""")
            for r in rows:
                g = r["g"]["value"].rsplit("/", 1)[1]
                found[r["item"]["value"].rsplit("/", 1)[1]]["genres"][g] = r.get("gLabel", {}).get("value") or g
            for f in found.values():
                f["genres"] = sorted(([q, l] for q, l in f["genres"].items()), key=lambda x: (x[1].lower(), x[0]))
            cache.update(found)
            time.sleep(1)
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {q: cache[q] for q in qids if q in cache}


def works_by(artist_qids: set[str], offline: bool = False, cache_file: Path = WORKS_CACHE) -> dict[str, list[dict]]:
    """artist qid -> [{qid, labels}] for every item whose performer (P175) is the artist, with
    its English (and multilingual) labels, for matching lip sync songs that Wikipedia doesn't
    link. Re-asked when older than a week, or when an artist is new to the cache."""
    cache = _load(cache_file)
    stale = not _fresh(cache_file) or set(artist_qids) - set(cache)
    if stale and not offline and artist_qids:
        s = _session()
        todo = sorted(artist_qids)
        cache = {a: [] for a in todo}
        for i in range(0, len(todo), 100):
            vals = " ".join(f"wd:{a}" for a in todo[i:i + 100])
            rows = _sparql(s, f"""SELECT ?a ?item ?label WHERE {{ VALUES ?a {{ {vals} }} ?item wdt:P175 ?a ; rdfs:label ?label .
                FILTER(LANG(?label) = "en" || LANG(?label) = "mul") }}""")
            found: dict[tuple, set] = {}
            for r in rows:
                k = (r["a"]["value"].rsplit("/", 1)[1], r["item"]["value"].rsplit("/", 1)[1])
                found.setdefault(k, set()).add(r["label"]["value"])
            for (a, q), labels in sorted(found.items()):
                cache[a].append({"qid": q, "labels": sorted(labels)})
            time.sleep(1)
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return cache


def episodes(season_qids: dict[str, str], offline: bool = False,
             cache_file: Path = EPISODES_CACHE) -> dict[str, list[dict]]:
    """season_id -> [{qid, label, number}] for every TV episode item whose season (P4908, or
    P361 "part of") is the season's item; number is the statement's P1545 ("series ordinal"),
    or None. Re-asked when older than a week, or when a season is new to the cache."""
    cache = _load(cache_file)
    stale = not _fresh(cache_file) or set(season_qids) - set(cache)
    if stale and not offline and season_qids:
        s = _session()
        by_qid = {q: sid for sid, q in season_qids.items() if q}
        vals = " ".join(f"wd:{q}" for q in by_qid)
        rows = _sparql(s, f"""SELECT DISTINCT ?season ?item ?itemLabel ?ord WHERE {{ VALUES ?season {{ {vals} }}
            {{ ?item p:P4908 ?st . ?st ps:P4908 ?season . }}
            UNION {{ ?item p:P361 ?st . ?st ps:P361 ?season . ?item wdt:P31/wdt:P279* wd:Q21191270 . }}
            OPTIONAL {{ ?st pq:P1545 ?ord }}
            SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,mul". }} }}""")
        cache = {sid: [] for sid in season_qids}
        for r in rows:
            sid = by_qid[r["season"]["value"].rsplit("/", 1)[1]]
            o = (r.get("ord") or {}).get("value")
            cache[sid].append({"qid": r["item"]["value"].rsplit("/", 1)[1], "label": r["itemLabel"]["value"],
                               "number": int(o) if o and o.isdigit() else None})
        for v in cache.values():
            v.sort(key=lambda x: (x["number"] or 0, x["qid"]))
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return cache


# Wikidata lists pages on many Fandom wikis (Big Brother, dubbing, LGBT); the site links the Drag Race one
FANDOM_WIKI = "rupaulsdragrace"
# Wikidata identifiers -> (site, URL for the value), in the order the site lists them. The URL
# forms are Wikidata's own formatter URLs (P1630), checked 2026-12-13, except Fandom and IMDb,
# which link straight to the page instead of through a redirect service.
EXTERNAL = {
    "P6262": "Fandom", "P345": "IMDb", "P2003": "Instagram", "P7085": "TikTok", "P2002": "X",
    "P11245": "YouTube", "P2397": "YouTube", "P2013": "Facebook", "P856": "Website",
}


def _external_url(prop: str, v: str) -> str | None:
    if prop == "P6262":   # "wiki:Article" (or "lang.wiki:Article"): only the English Drag Race wiki
        m = re.fullmatch(r"(?:([a-z-]+)\.)?([a-z0-9-]+):(.+)", v)
        if not m or m.group(2) != FANDOM_WIKI or (m.group(1) or "en") != "en":
            return None
        page = requests.utils.quote(m.group(3).replace(" ", "_"), safe="_(),'!:%")
        return f"https://{FANDOM_WIKI}.fandom.com/wiki/{page}"
    if prop == "P345":
        kind = {"nm": "name", "tt": "title"}.get(v[:2])
        return f"https://www.imdb.com/{kind}/{v}/" if kind else None
    if prop == "P856":
        return v if re.match(r"https?://", v) else None
    forms = {"P2003": "https://www.instagram.com/{}/", "P7085": "https://www.tiktok.com/@{}", "P2002": "https://x.com/{}",
             "P11245": "https://www.youtube.com/@{}", "P2397": "https://www.youtube.com/channel/{}",
             "P2013": "https://www.facebook.com/{}"}
    return forms[prop].format(requests.utils.quote(v, safe="._-")) if prop in forms else None


def external_ids(qids: set[str], offline: bool = False, cache_file: Path = EXTERNAL_CACHE) -> dict[str, dict]:
    """QID -> {property: [values]} for the identifiers in EXTERNAL (sorted values; items with
    none are cached as {}). Re-asked when older than a week or when an item is new to the cache."""
    cache = _load(cache_file)
    qids = {q for q in qids if q and QID.match(q)}
    stale = not _fresh(cache_file) or qids - set(cache)
    if stale and not offline and qids:
        s = _session()
        got: dict[str, dict[str, set]] = {q: {} for q in qids}
        items = sorted(qids)
        for i in range(0, len(items), 300):
            vals = " ".join(f"wd:{q}" for q in items[i:i + 300])
            props = " ".join(f"wdt:{p}" for p in EXTERNAL)
            for r in _sparql(s, f"SELECT ?item ?p ?v WHERE {{ VALUES ?item {{ {vals} }} VALUES ?p {{ {props} }} ?item ?p ?v }}"):
                q, prop = r["item"]["value"].rsplit("/", 1)[1], r["p"]["value"].rsplit("/", 1)[1]
                got[q].setdefault(prop, set()).add(r["v"]["value"])
        cache = {q: {p: sorted(v) for p, v in sorted(d.items())} for q, d in sorted(got.items())}
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {q: cache[q] for q in qids if q in cache}


def birthplaces(qids: set[str], offline: bool = False, cache_file: Path = BIRTHPLACES_CACHE) -> dict[str, dict]:
    """Queen QID -> {place_qid, label}: her place of birth (P19), or {} for none. A preferred
    statement wins over a normal one, then the lowest QID, so the choice is stable. Re-asked
    when older than a week or when an item is new to the cache."""
    cache = _load(cache_file)
    qids = {q for q in qids if q and QID.match(q)}
    stale = not _fresh(cache_file) or qids - set(cache)
    if stale and not offline and qids:
        s = _session()
        got: dict[str, list] = {q: [] for q in qids}
        items = sorted(qids)
        for i in range(0, len(items), 300):
            vals = " ".join(f"wd:{q}" for q in items[i:i + 300])
            for r in _sparql(s, f"""SELECT ?item ?place ?placeLabel ?rank WHERE {{ VALUES ?item {{ {vals} }}
                    ?item p:P19 ?st . ?st ps:P19 ?place ; wikibase:rank ?rank . FILTER(?rank != wikibase:DeprecatedRank)
                    SERVICE wikibase:label {{ bd:serviceParam wikibase:language "en,mul,es,fr,pt,it,de,nl,sv,tl,th". }} }}"""):
                q, place = r["item"]["value"].rsplit("/", 1)[1], r["place"]["value"].rsplit("/", 1)[1]
                if QID.match(place):   # not an unknown value
                    label = r.get("placeLabel", {}).get("value")
                    got[q].append((not r["rank"]["value"].endswith("PreferredRank"), int(place[1:]), place,
                                   None if not label or QID.match(label) else label))   # no label in any of those languages
        cache = {q: ({"place_qid": min(v)[2], "label": min(v)[3]} if v else {}) for q, v in sorted(got.items())}
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {q: cache[q] for q in qids if q in cache}


def links(ids: dict) -> list[dict]:
    """{property: [values]} -> [{site, handle, url}] in EXTERNAL's order, one per URL. A YouTube
    handle (P11245) stands in for the channel ids (P2397) when the item has one."""
    out, seen = [], set()
    for prop, site in EXTERNAL.items():
        if prop == "P2397" and ids.get("P11245"):
            continue
        for v in ids.get(prop) or []:
            url = _external_url(prop, v)
            if url and prop == "P6262" and any(x["site"] == site for x in out):
                continue   # one page on the Drag Race wiki
            if not url:
                continue
            key = url.lower().split("://", 1)[-1].removeprefix("www.").rstrip("/")   # http/https, www or not: one page
            if key not in seen:
                seen.add(key)
                # the account name for social sites; nothing for an article, an id or a website
                out.append({"site": site, "handle": v if prop in ("P2003", "P7085", "P2002", "P11245", "P2013") else None, "url": url})
    return out


def web_url(u: str | None) -> str | None:
    """An address to link to, only if it is a web address: Commons' licence link is text from the
    file's page, which anyone can write, and a `javascript:` link would run on the site."""
    return u if isinstance(u, str) and re.match(r"https?://[^\s<>\"']+$", u) else None


def _plain(html: str | None) -> str | None:
    """Commons' extmetadata fields are HTML; the text, with whitespace tidied."""
    if not html:
        return None
    text = re.sub(r"<[^>]+>", "", html)
    text = re.sub(r"\s+", " ", text.replace("&amp;", "&").replace("&nbsp;", " ").replace("&quot;", '"').replace("&#039;", "'")).strip()
    return text or None


def images(qids: set[str], offline: bool = False, cache_file: Path = IMAGES_CACHE) -> dict[str, dict]:
    """QID -> {file, thumb, page, author, license, license_url} for items with a picture
    (P18; the first, by file name, when there are several). Re-asked when older than a week
    or when an item is new to the cache; items without a picture are cached as null."""
    cache = _load(cache_file)
    qids = {q for q in qids if q and QID.match(q)}
    stale = not _fresh(cache_file) or qids - set(cache)
    clean = lambda v: {**v, "thumb": (v.get("thumb") or "").split("?")[0] or None}   # no tracking parameters
    if not (stale and not offline and qids):
        return {q: clean(v) for q, v in cache.items() if v and q in qids}
    s = _session()
    rows = _sparql(s, "SELECT ?item ?img WHERE { VALUES ?item { %s } ?item wdt:P18 ?img }" % " ".join(f"wd:{q}" for q in sorted(qids)))
    files: dict[str, str] = {}
    for r in sorted(rows, key=lambda r: r["img"]["value"]):
        q = r["item"]["value"].rsplit("/", 1)[1]
        files.setdefault(q, requests.utils.unquote(r["img"]["value"].rsplit("/", 1)[1]))
    meta = commons_meta(s, set(files.values()))
    cache = {q: meta.get(files.get(q)) for q in sorted(qids)}
    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {q: clean(v) for q, v in cache.items() if v}


def commons_meta(session, names: set[str], _from_original: bool = False) -> dict[str, dict]:
    """File name (without "File:") -> {file, thumb, page, author, license, license_url}, from
    the Commons API, 50 files a request."""
    meta: dict[str, dict] = {}
    names_ = sorted(names)
    for i in range(0, len(names_), 50):
        for attempt in range(3):
            r = session.get(COMMONS_API, params={"action": "query", "format": "json", "formatversion": 2, "prop": "imageinfo",
                                                 "iiprop": "url|extmetadata|user", "iiurlwidth": THUMB_WIDTH,
                                                 "iiextmetadatafilter": "Artist|LicenseShortName|LicenseUrl|Credit",
                                                 "titles": "|".join(f"File:{n}" for n in names_[i:i + 50])},
                            headers={"Accept": "application/json"}, timeout=60)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(10 * (attempt + 1))
                continue
            r.raise_for_status()
            break
        data = r.json()["query"]
        norm = {n["to"]: n["from"] for n in data.get("normalized", [])}
        for page in data.get("pages", []):
            info = (page.get("imageinfo") or [None])[0]
            if not info:
                continue
            em = info.get("extmetadata", {})
            name = norm.get(page["title"], page["title"]).split(":", 1)[1]
            meta[name] = {"file": name, "thumb": (info.get("thumburl") or info.get("url") or "").split("?")[0] or None,
                          "page": info.get("descriptionurl"),
                          "author": _plain((em.get("Artist") or {}).get("value")) or _plain((em.get("Credit") or {}).get("value")),
                          "license": _plain((em.get("LicenseShortName") or {}).get("value")),
                          "license_url": (em.get("LicenseUrl") or {}).get("value"),
                          "_user": info.get("user")}
    # a crop names no author of its own: take the original's ({{Extracted from|...}}),
    # else the uploader's
    orphans = [n for n, m in meta.items() if not m["author"]]
    if orphans and not _from_original:
        originals = {}
        for n in orphans:
            r = session.get(COMMONS_API, params={"action": "query", "format": "json", "formatversion": 2, "prop": "revisions",
                                                 "rvprop": "content", "rvslots": "main", "titles": f"File:{n}"},
                            headers={"Accept": "application/json"}, timeout=60)
            text = ((r.json()["query"]["pages"][0].get("revisions") or [{}])[0].get("slots", {}).get("main", {}).get("content", ""))
            m = re.search(r"\{\{\s*(?:Extracted from|Derived from|Cropped)\s*\|\s*(?:1=)?\s*(?:File:)?([^|}]+)", text, re.I)
            if m:
                originals[n] = m.group(1).strip()
        found = commons_meta(session, set(originals.values()), _from_original=True) if originals else {}
        for n in orphans:
            src = found.get(originals.get(n, ""), {})
            meta[n]["author"] = src.get("author") or (f"{meta[n]['_user']} (uploader)" if meta[n]["_user"] else None)
    for m in meta.values():
        m.pop("_user", None)
    return meta


def files(names: set[str], offline: bool = False, cache_file: Path = FILES_CACHE) -> dict[str, dict]:
    """Commons metadata for files chosen by hand (the review app's queen_photo answers),
    cached like images(): re-asked weekly or when a file is new to the cache."""
    cache = _load(cache_file)
    names = {n for n in names if n}
    if (not _fresh(cache_file) or names - set(cache)) and not offline and names:
        cache = {n: v for n, v in commons_meta(_session(), names).items()}
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {n: cache[n] for n in names if cache.get(n)}
