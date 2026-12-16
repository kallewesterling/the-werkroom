"""Release years from MusicBrainz, for lip sync songs whose year Wikidata doesn't give.

One search per song (title and credited artist) in MusicBrainz's recordings. A recording
counts when its title is the song's (case, accents, punctuation, a "[es]" language tag and
bracketed versions like "(Radio Edit)" aside) and its artist credit names one of the song's
credited artists. The year is the earliest first-release date among those recordings: the
song as that artist first released it, so a cover takes the cover's year, not the original's.

MusicBrainz asks for at most one request a second and a User-Agent that names the client and
a contact: the same APP_NAME and EMAIL as for Wikipedia (settings.yml), or the project's
default. Every answer is cached in cache/musicbrainz.json (also the near misses, which the
review queue offers when nothing matched) and asked once; offline builds use the cache only.
"""

from __future__ import annotations

import json
import re
import time
import unicodedata
from pathlib import Path

import requests

from .fetch import DEFAULT_USER_AGENT, load_settings

API = "https://musicbrainz.org/ws/2/recording/"
CACHE = Path("cache/musicbrainz.json")
VERSION = "0.2"


def fold(t: str | None) -> str:
    """Title or name for comparing: no language tag, no bracketed version, no case, accents or punctuation."""
    t = re.sub(r"\s*\[[a-z]{2,3}\]", "", t or "")
    t = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", t)
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower().replace("&", "and")
    return re.sub(r"[^a-z0-9]", "", t)


def credited(artist: str | None) -> list[str]:
    """The artists a credit names: "A feat. B", "A & B", "A and B", "A, B" -> [A, B]."""
    parts = re.split(r",|&|\band\b|\bwith\b|\bfeat(?:uring)?\.?|\bft\.?|\bvs\.?|\bx\b|/", artist or "", flags=re.I)
    return [p.strip() for p in parts if p.strip()]


def _session() -> requests.Session:
    s = requests.Session()
    settings = load_settings()
    app, email = settings.get("APP_NAME"), settings.get("EMAIL")
    s.headers.update({"User-Agent": f"{app}/{VERSION} ( {email} )" if app and email else DEFAULT_USER_AGENT,
                      "Accept": "application/json"})
    return s


def _quote(t: str) -> str:
    return '"' + re.sub(r'([\\"])', r"\\\1", t) + '"'


# the pause between requests: MusicBrainz asks for at most one a second; after a refusal (429/503)
# the pause doubles (up to 10 s) and eases back after each answer, so a busy spell slows us down
PAUSE = {"now": 1.1, "min": 1.1, "max": 10.0}


def _search(s, title: str, artist: str) -> list[dict]:
    q = f"recording:{_quote(re.sub(r'\s*\[[a-z]{2,3}\]', '', title))}"
    if artist:
        q += f" AND artist:{_quote(credited(artist)[0] if credited(artist) else artist)}"
    for attempt in range(4):
        r = s.get(API, params={"query": q, "fmt": "json", "limit": 50}, timeout=60)
        if r.status_code in (429, 503):
            PAUSE["now"] = min(PAUSE["max"], PAUSE["now"] * 2)
            wait = r.headers.get("Retry-After", "")
            time.sleep(max(float(wait) if wait.isdigit() else 0, 5 * (attempt + 1)))
            continue
        r.raise_for_status()
        PAUSE["now"] = max(PAUSE["min"], PAUSE["now"] * 0.8)
        return r.json().get("recordings", [])
    # still rate-limited: an error, not an empty answer, or the song would be cached as not found
    raise requests.HTTPError(f"MusicBrainz still busy ({r.status_code}) after {attempt + 1} tries")


def match(title: str, artist: str, recordings: list[dict]) -> dict:
    """{year, recording, near}: the earliest matching recording's year and id, and up to five
    near misses (same artist, other title; or same title, other artist) for the review queue."""
    want_t, want_a = fold(title), {fold(a) for a in credited(artist)} or {""}
    hits, near = [], []
    for r in recordings:
        names = {fold(c.get("name")) for c in r.get("artist-credit", [])} | {fold((c.get("artist") or {}).get("name")) for c in r.get("artist-credit", [])}
        date = r.get("first-release-date") or ""
        year = int(date[:4]) if re.match(r"^\d{4}", date) else None
        same_t, same_a = fold(r.get("title")) == want_t, bool(names & want_a)
        if same_t and same_a and year:
            hits.append((year, r["id"]))
        elif (same_t or same_a) and year:
            credit = "".join(c.get("name", "") + c.get("joinphrase", "") for c in r.get("artist-credit", []))
            near.append({"recording": r["id"], "title": r.get("title"), "artist": credit, "year": year})
    hits.sort()
    near = sorted({(n["year"], n["title"], n["artist"]): n for n in near}.values(), key=lambda n: (n["year"], n["title"]))[:5]
    return {"year": hits[0][0] if hits else None, "recording": hits[0][1] if hits else None, "near": near}


def years(songs: set[tuple[str, str]], offline: bool = False, cache_file: Path = CACHE) -> dict[tuple[str, str], dict]:
    """(title, artist) -> {year, recording, near}. Asked once per song, at most one request a second."""
    cache = json.loads(cache_file.read_text()) if cache_file.exists() else {}
    key = lambda t, a: f"{t}|{a}"
    todo = sorted(x for x in songs if key(*x) not in cache)
    if todo and not offline:
        s = _session()
        for i, (t, a) in enumerate(todo):
            try:
                cache[key(t, a)] = match(t, a, _search(s, t, a))
            except requests.RequestException as e:   # leave it for the next build
                print(f"[musicbrainz] {t} / {a}: {e}")
            time.sleep(PAUSE["now"])
            if i % 25 == 24:
                cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(cache, indent=1, ensure_ascii=False, sort_keys=True))
    return {x: cache[key(*x)] for x in songs if key(*x) in cache}
