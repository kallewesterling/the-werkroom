"""The whole dataset as RDF (Turtle): web/downloads/rdf/the-werkroom.ttl.

schema.org where it has a term (TVSeries, TVSeason, TVEpisode, Person, MusicComposition, Place,
PerformanceRole), a few terms of our own where it has none (web/vocab.ttl: an appearance in a
season, a placement in an episode, a lip sync and its winner), owl:sameAs to Wikidata and
MusicBrainz, and a DCAT/schema.org description of the dataset with subject headings from the
Library of Congress and Homosaurus. The things have the same URIs as in the CSVW metadata
(dashboard/linked.py): the page on the site that shows them.

Written by hand, not with an RDF library: the build gains no dependency, and the format is
simple. tests/test_rdf.py parses the file with rdflib to check it.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from linked import AUTHOR, DOI, LICENSE, REPO, SITE, SUBJECTS, TITLE

VOCAB = SITE + "vocab.ttl#"
WD = "http://www.wikidata.org/entity/"
MB = "https://musicbrainz.org/"
PREFIXES = {
    "schema": "https://schema.org/", "owl": "http://www.w3.org/2002/07/owl#", "xsd": "http://www.w3.org/2001/XMLSchema#",
    "rdfs": "http://www.w3.org/2000/01/rdf-schema#", "dcat": "http://www.w3.org/ns/dcat#", "dct": "http://purl.org/dc/terms/",
    "wd": WD, "wr": VOCAB,
}
LOCAL_NAME = re.compile(r"^[A-Za-z][A-Za-z0-9_-]*$")


def iri(u: str) -> str:
    if u.startswith(WD) and LOCAL_NAME.match(u[len(WD):]):
        return "wd:" + u[len(WD):]
    return "<" + "".join(c if c not in '<>"{}|^`\\ ' else "%%%02X" % ord(c) for c in u) + ">"


def lit(v, dt: str | None = None, lang: str | None = None) -> str:
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, int) and dt is None:
        return str(v)
    s = str(v).replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "\\r")
    return f'"{s}"' + (f"^^{dt}" if dt else f"@{lang}" if lang else "")


def present(v) -> bool:
    """Not None, not NaN, and not an empty string or list."""
    if v is None or isinstance(v, float) and v != v:
        return False
    if isinstance(v, (str, list, tuple)):
        return len(v) > 0
    return True


class Turtle:
    def __init__(self):
        self.lines = [f"@prefix {p}: <{u}> ." for p, u in PREFIXES.items()] + [""]

    def thing(self, subject: str, *pairs):
        """subject, then (predicate, object) pairs; pairs whose object is None are left out."""
        po = [(p, o) for p, o in pairs if o is not None]
        if not po:
            return
        body = " ;\n    ".join(f"{p} {o}" for p, o in po)
        self.lines.append(f"{iri(subject)} {body} .")

    def text(self) -> str:
        return "\n".join(self.lines) + "\n"


def rows(con, sql: str) -> list[dict]:
    cur = con.execute(sql)
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def build(con, built_at: str, downloads: list[dict]) -> str:
    t = Turtle()
    queen = lambda q: f"{SITE}?tab=queens&queen={q}"
    season = lambda s: f"{SITE}?tab=seasons&season={s}"
    franchise = lambda f: f"{SITE}?tab=franchises&franchise={f}"
    episode = lambda s, e: f"{SITE}?tab=seasons&season={s}&episode={e}"
    wd = lambda q: iri(WD + q) if present(q) else None
    same = lambda q: ("owl:sameAs", wd(q))

    # the dataset itself
    t.thing(SITE, ("a", "schema:Dataset, dcat:Dataset"), ("schema:name", lit(TITLE, lang="en")), ("dct:title", lit(TITLE, lang="en")),
            ("schema:url", iri(SITE)), ("schema:identifier", iri(f"https://doi.org/{DOI}")), ("schema:sameAs", iri(REPO)),
            ("schema:license", iri(LICENSE)), ("dct:license", iri(LICENSE)),
            ("schema:creator", iri(AUTHOR["url"])), ("dct:creator", iri(AUTHOR["url"])),
            ("schema:dateModified", lit(str(built_at)[:10], "xsd:date")), ("dct:modified", lit(str(built_at)[:10], "xsd:date")),
            ("schema:isBasedOn", iri("https://en.wikipedia.org/")),
            ("schema:about", ", ".join(iri(u) for u, _ in SUBJECTS)), ("dct:subject", ", ".join(iri(u) for u, _ in SUBJECTS)),
            ("dcat:distribution", ", ".join(iri(SITE + d["file"]) for d in downloads)))
    t.thing(AUTHOR["url"], ("a", "schema:Person"), ("schema:name", lit(AUTHOR["name"])))
    for u, label in SUBJECTS:
        t.thing(u, ("rdfs:label", lit(label, lang="en")))
    for d in downloads:
        t.thing(SITE + d["file"], ("a", "dcat:Distribution, schema:DataDownload"), ("dct:title", lit(d["name"])),
                ("dcat:downloadURL", iri(SITE + d["file"])), ("schema:contentUrl", iri(SITE + d["file"])),
                ("dcat:mediaType", lit(d["media"])), ("schema:encodingFormat", lit(d["media"])))

    # franchises and seasons
    for f in rows(con, "SELECT * FROM franchises ORDER BY franchise_id"):
        t.thing(franchise(f["franchise_id"]), ("a", "schema:TVSeries"), ("schema:name", lit(f["name"])), same(f["wikidata_qid"]),
                ("schema:countryOfOrigin", ", ".join(wd(c) for c in f["country_qids"]) if present(f["country_qids"]) else None),
                ("schema:inDataset", iri(SITE)))
    fname = {f["franchise_id"]: f["name"] for f in rows(con, "SELECT franchise_id, name FROM franchises")}
    for s in rows(con, "SELECT * FROM seasons ORDER BY season_id"):
        label = f"{fname[s['franchise_id']]} {'season ' + str(s['number']) if s['format'] == 'main' or s['number'] > 1 else ''}".strip()
        t.thing(season(s["season_id"]), ("a", "schema:TVSeason"), ("schema:name", lit(label)), same(s["wikidata_qid"]),
                ("schema:partOfSeries", iri(franchise(s["franchise_id"]))), ("schema:seasonNumber", lit(int(s["number"]))),
                ("schema:startDate", lit(s["premiere_date"], "xsd:date") if present(s["premiere_date"]) else None),
                ("schema:endDate", lit(s["finale_date"], "xsd:date") if present(s["finale_date"]) else None),
                ("schema:numberOfEpisodes", lit(int(s["n_episodes"])) if present(s["n_episodes"]) else None),
                ("wr:winner", iri(queen(s["winner_queen_id"])) if present(s["winner_queen_id"]) else None),
                ("wr:network", ", ".join(wd(q) for q in s["network_qids"] if q) if present(s["network_qids"]) and any(s["network_qids"]) else None),
                ("schema:inDataset", iri(SITE)))

    # episodes, with their judges
    judges = {}
    for j in rows(con, "SELECT season_id, episode, wikidata_qid FROM judges WHERE wikidata_qid IS NOT NULL"):
        judges.setdefault((j["season_id"], j["episode"]), []).append(j["wikidata_qid"])
    for e in rows(con, "SELECT season_id, episode, title, air_date, challenge_type, main_challenge, wikidata_qid FROM episodes ORDER BY season_id, episode"):
        if e["episode"] is None:
            continue
        js = sorted(set(judges.get((e["season_id"], e["episode"]), [])))
        t.thing(episode(e["season_id"], e["episode"]), ("a", "schema:TVEpisode"), same(e["wikidata_qid"]),
                ("schema:partOfSeason", iri(season(e["season_id"]))), ("schema:episodeNumber", lit(int(e["episode"]))),
                ("schema:name", lit(e["title"]) if present(e["title"]) else None),
                ("schema:datePublished", lit(e["air_date"], "xsd:date") if present(e["air_date"]) and re.match(r"^\d{4}-\d{2}-\d{2}$", str(e["air_date"])) else None),
                ("wr:challengeType", lit(e["challenge_type"]) if present(e["challenge_type"]) else None),
                ("wr:mainChallenge", lit(e["main_challenge"]) if present(e["main_challenge"]) else None),
                ("wr:judge", ", ".join(wd(q) for q in js) if js else None))

    # queens, their pictures, and their appearances in seasons
    pics = {r["queen_id"]: r for r in rows(con, "SELECT queen_id, file_page_url FROM queen_images")}
    # her pages elsewhere (external_links; Wikidata itself is already owl:sameAs above)
    elsewhere = {}
    for r in rows(con, "SELECT subject_id, url FROM external_links WHERE subject = 'queen' AND site <> 'Wikidata' ORDER BY subject_id, position"):
        elsewhere.setdefault(r["subject_id"], []).append(r["url"])
    for q in rows(con, "SELECT * FROM queens ORDER BY queen_id"):
        others = [n for n in (q["names"] or []) if n != q["name"]] if present(q["names"]) else []
        t.thing(queen(q["queen_id"]), ("a", "schema:Person"), ("schema:name", lit(q["name"])), same(q["wikidata_qid"]),
                ("schema:alternateName", ", ".join(lit(n) for n in others) if others else None),
                ("schema:image", iri(pics[q["queen_id"]]["file_page_url"]) if q["queen_id"] in pics and present(pics[q["queen_id"]]["file_page_url"]) else None),
                ("schema:sameAs", ", ".join(iri(u) for u in elsewhere[q["queen_id"]]) if q["queen_id"] in elsewhere else None),
                ("schema:birthPlace", wd(q["birthplace_qid"]) if present(q.get("birthplace_qid")) else None),
                ("schema:url", iri(queen(q["queen_id"]))))
    for a in rows(con, "SELECT * FROM appearances WHERE queen_id IS NOT NULL ORDER BY season_id, queen_id"):
        t.thing(f"{queen(a['queen_id'])}#{a['season_id']}", ("a", "wr:Appearance"),
                ("wr:queen", iri(queen(a["queen_id"]))), ("wr:season", iri(season(a["season_id"]))),
                ("schema:name", lit(a["name_as_billed"]) if present(a["name_as_billed"]) else None),
                ("wr:finalRank", lit(f"{float(a['final_rank']):g}", "xsd:decimal") if present(a["final_rank"]) else None),
                ("wr:isWinner", lit(bool(a["is_winner"])) if present(a["is_winner"]) else None),
                ("wr:outcome", lit(a["outcome"]) if present(a["outcome"]) else None),
                ("wr:ageAtSeason", lit(int(a["age"])) if present(a["age"]) else None),
                ("wr:hometown", wd(a["hometown_qid"])))
        t.thing(season(a["season_id"]), ("schema:actor", iri(queen(a["queen_id"]))))

    # the track record: each queen's placement in each episode
    for r in rows(con, """SELECT season_id, episode, stage, queen_id, placement, code FROM results
                          WHERE queen_id IS NOT NULL AND episode IS NOT NULL ORDER BY season_id, episode, stage, queen_id"""):
        t.thing(f"{queen(r['queen_id'])}#{r['season_id']}-e{r['episode']}" + (f"-{r['stage']}" if present(r["stage"]) and r["stage"] != 1 else ""),
                ("a", "wr:Placement"), ("wr:queen", iri(queen(r["queen_id"]))), ("wr:episode", iri(episode(r["season_id"], r["episode"]))),
                ("wr:placement", lit(r["placement"]) if present(r["placement"]) else None),
                ("wr:code", lit(r["code"]) if present(r["code"]) else None))

    # lip syncs: the song, the queens and who won
    parts = {}
    for p in rows(con, "SELECT lipsync_id, queen_id, result FROM lipsync_participants WHERE queen_id IS NOT NULL"):
        parts.setdefault(p["lipsync_id"], []).append(p)
    for l in rows(con, "SELECT * FROM lipsyncs ORDER BY lipsync_id"):
        ps = parts.get(l["lipsync_id"], [])
        who = lambda res: ", ".join(iri(queen(p["queen_id"])) for p in ps if p["result"] in res) or None
        artists = [q for q in (l["artist_qids"] or []) if q] if present(l["artist_qids"]) else []
        t.thing(f"{episode(l['season_id'], l['episode'])}#{l['lipsync_id']}", ("a", "wr:LipSync"),
                ("wr:episode", iri(episode(l["season_id"], l["episode"]))),
                ("wr:song", wd(l["song_qid"])), ("wr:songTitle", lit(l["song"].strip()) if present(l["song"]) else None),
                ("wr:artist", ", ".join(wd(q) for q in artists) if artists else None),
                ("wr:artistCredit", lit(l["artist"]) if present(l["artist"]) else None),
                ("wr:participant", who({"won", "lost", "tie_won", "tie_lost", "no_result", None}) if ps else None),
                ("wr:winner", who({"won", "tie_won"})), ("wr:loser", who({"lost", "tie_lost"})))

    # who queens played (Snatch Game and acting challenges): schema.org's PerformanceRole
    for i, r in enumerate(rows(con, "SELECT * FROM roles ORDER BY season_id, episode, queen_id, role")):
        node = f"{episode(r['season_id'], r['episode'])}#role-{r['queen_id']}-{i}"
        t.thing(episode(r["season_id"], r["episode"]), ("schema:actor", iri(node)))
        t.thing(node, ("a", "schema:PerformanceRole"), ("schema:actor", iri(queen(r["queen_id"]))),
                ("schema:characterName", lit(r["role"])), ("wr:character", wd(r["role_qid"])))

    # songs, artists and places: what Wikidata says about them
    for s in rows(con, "SELECT * FROM songs ORDER BY song_qid"):
        t.thing(WD + s["song_qid"], ("a", "schema:MusicComposition"), ("schema:name", lit(s["title"]) if present(s["title"]) else None),
                ("schema:datePublished", lit(f"{int(s['year']):04d}", "xsd:gYear") if present(s["year"]) and int(s["year"]) > 0 else None),
                ("schema:genre", ", ".join(wd(g) for g in s["genre_qids"]) if present(s["genre_qids"]) else None),
                ("owl:sameAs", iri(MB + "work/" + s["musicbrainz_work"]) if present(s["musicbrainz_work"]) else None),
                ("wr:releaseGroup", iri(MB + "release-group/" + s["musicbrainz_release_group"]) if present(s["musicbrainz_release_group"]) else None))
    for a in rows(con, "SELECT * FROM artists ORDER BY artist_qid"):
        t.thing(WD + a["artist_qid"], ("schema:name", lit(a["name"]) if present(a["name"]) else None),
                ("schema:genre", ", ".join(wd(g) for g in a["genre_qids"]) if present(a["genre_qids"]) else None),
                ("owl:sameAs", iri(MB + "artist/" + a["musicbrainz_artist"]) if present(a["musicbrainz_artist"]) else None))
    for p in rows(con, "SELECT * FROM places ORDER BY place_qid"):
        t.thing(WD + p["place_qid"], ("a", "schema:Place"), ("schema:name", lit(p["name"])),
                ("schema:latitude", lit(f"{p['lat']}", "xsd:decimal") if present(p["lat"]) else None),
                ("schema:longitude", lit(f"{p['lon']}", "xsd:decimal") if present(p["lon"]) else None),
                ("schema:containedInPlace", wd(p["country_qid"])))
    return t.text()


def write(con, built_at: str, downloads: list[dict], out: Path) -> Path:
    out.mkdir(parents=True, exist_ok=True)
    path = out / "the-werkroom.ttl"
    path.write_text(build(con, built_at, downloads))
    return path
