"""The CSVW metadata in web/downloads/csv/ must describe the CSVs as they are: every value
parses as its column's datatype, primary keys are unique, foreign keys resolve."""

import csv
import json
import re
from pathlib import Path

import pytest

DIR = Path(__file__).resolve().parents[1] / "web/downloads/csv"
META = DIR / "csv-metadata.json"
csv.field_size_limit(10**8)

PARSE = {
    "integer": lambda v: re.fullmatch(r"-?\d+", v),
    "double": lambda v: re.fullmatch(r"-?\d+(\.\d+)?([eE][-+]?\d+)?|NaN|INF|-INF", v),
    "date": lambda v: re.fullmatch(r"\d{4}-\d{2}-\d{2}", v),
    "string": lambda v: True,
}


def _read(name):
    with open(DIR / name, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


@pytest.mark.skipif(not META.exists(), reason="downloads not exported")
def test_values_keys_and_references():
    meta = json.loads(META.read_text())
    data = {t["url"]: _read(t["url"]) for t in meta["tables"]}
    bad = []
    for t in meta["tables"]:
        rows, schema = data[t["url"]], t["tableSchema"]
        assert list(rows[0].keys()) == [c["name"] for c in schema["columns"]], t["url"]
        for c in schema["columns"]:
            dt = c["datatype"]
            base = dt if isinstance(dt, str) else dt["base"]
            for r in rows:
                v = r[c["name"]]
                if v == "":
                    continue
                if base == "boolean":
                    ok = v in dt["format"].split("|")
                elif isinstance(dt, dict) and "list" in dt.get("dc:description", ""):
                    try:
                        ok = isinstance(json.loads(v), list)
                    except ValueError:
                        ok = False
                else:
                    ok = PARSE[base](v)
                if not ok:
                    bad.append(f"{t['url']}.{c['name']}={v[:40]!r} is not {base}")
                    break
        pk = schema.get("primaryKey")
        if pk:
            pk = [pk] if isinstance(pk, str) else pk
            keys = [tuple(r[k] for k in pk) for r in rows]
            assert len(keys) == len(set(keys)), f"{t['url']}: duplicate primary keys"
        for fk in schema.get("foreignKeys", []):
            col, ref = fk["columnReference"], fk["reference"]
            have = {r[ref["columnReference"]] for r in data[ref["resource"]]}
            missing = {r[col] for r in rows if r[col] and r[col] not in have}
            assert not missing, f"{t['url']}.{col}: {sorted(missing)[:3]} not in {ref['resource']}"
    assert not bad, bad


@pytest.mark.skipif(not META.exists(), reason="downloads not exported")
def test_episodes_and_roles_link_to_wikidata():
    meta = {t["url"]: t for t in json.loads(META.read_text())["tables"]}
    ep = meta["episodes.csv"]["tableSchema"]
    assert ep["aboutUrl"].endswith("?tab=seasons&season={season_id}&episode={episode}")
    col = {c["name"]: c for c in ep["columns"]}["wikidata_qid"]
    assert col["propertyUrl"].endswith("owl#sameAs")
    episodes = _read("episodes.csv")
    linked = [e for e in episodes if e["wikidata_qid"]]
    assert linked and len({e["wikidata_qid"] for e in linked}) == len(linked), "an item linked to two episodes"
    roles = _read("roles.csv")
    assert any(r["role_qid"] for r in roles)
    assert all(r["role_wiki"] for r in roles if r["role_qid"]), "a role item without a Wikipedia link"
    assert all(re.fullmatch(r"Q\d+", r["role_qid"]) for r in roles if r["role_qid"])


@pytest.mark.skipif(not META.exists(), reason="downloads not exported")
def test_songs_and_artists_link_out():
    meta = {t["url"]: t for t in json.loads(META.read_text())["tables"]}
    cols = {c["name"]: c for c in meta["songs.csv"]["tableSchema"]["columns"]}
    assert meta["songs.csv"]["tableSchema"]["aboutUrl"] == "http://www.wikidata.org/entity/{song_qid}"
    assert cols["musicbrainz_work"]["valueUrl"].startswith("https://musicbrainz.org/work/")
    assert cols["musicbrainz_work"]["propertyUrl"].endswith("owl#sameAs")
    assert "propertyUrl" not in cols["musicbrainz_release_group"], "a release group is not the song itself"
    songs = _read("songs.csv")
    assert all(re.fullmatch(r"\d{1,4}", s["year"]) for s in songs if s["year"]), "years must be whole numbers"
    uuid = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
    assert all(uuid.fullmatch(s["musicbrainz_work"]) for s in songs if s["musicbrainz_work"])
    assert all(uuid.fullmatch(a["musicbrainz_artist"]) for a in _read("artists.csv") if a["musicbrainz_artist"])
