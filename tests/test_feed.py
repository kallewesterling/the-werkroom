"""The what's-new feed (tools/feed/feed.py): says what was added, and never a result."""

import importlib.util
import json
import xml.dom.minidom
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("feed", ROOT / "tools/feed/feed.py")
feed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(feed)


def rows(name):
    return json.loads((ROOT / "web/data" / f"{name}.json").read_text())["rows"]


def test_entry_names_what_was_added_and_no_queen(monkeypatch):
    seasons, episodes, lipsyncs = rows("seasons"), rows("episodes"), rows("lipsyncs")
    # the "old" state: a finished season without its winner yet, and its last episode and lip syncs missing
    done = next(s for s in reversed(seasons) if s.get("winner"))
    sid = done["season_id"]
    last = max(e["episode"] for e in episodes if e["season_id"] == sid)
    old = {
        "seasons": [{**s, "winner": None} if s["season_id"] == sid else s for s in seasons],
        "episodes": [e for e in episodes if not (e["season_id"] == sid and e["episode"] == last)],
        "lipsyncs": [l for l in lipsyncs if not (l["season_id"] == sid and l["lipsync_id"].startswith(f"{sid}-e{last:02d}"))],
    }
    now = {"seasons": seasons, "episodes": episodes, "lipsyncs": lipsyncs}
    monkeypatch.setattr(feed, "head_rows", lambda n: old.get(n, []))
    monkeypatch.setattr(feed, "now_rows", lambda n: now.get(n, []))
    monkeypatch.setattr(feed, "head_videos", lambda: [])
    monkeypatch.setattr(feed, "now_videos", lambda: [{"v": "x1", "season_id": sid}, {"v": "x2", "season_id": sid}])

    lines = feed.changes()
    text = " ".join(t for t, _ in lines)
    assert f"episode {last}" in text and done["label"] in text
    assert "the finale's results are in" in text
    assert "2 new videos" in text
    # spoiler-safe: no queen of any season is named, the winner least of all
    names = {r["name"] for r in rows("careers")}
    named = [n for n in names if len(n) > 3 and f" {n} " in f" {text} "]
    assert not named, f"the feed names queens: {named[:5]}"
    assert done["winner"] not in text

    # and the Atom document is well formed
    entry = {"id": "t", "updated": "2026-12-13T00:00:00+00:00", "title": "test", "lines": lines}
    xml.dom.minidom.parseString(feed.atom([entry]))


def test_nothing_added_means_no_lines(monkeypatch):
    same = {n: rows(n) for n in ("seasons", "episodes", "lipsyncs")}
    monkeypatch.setattr(feed, "head_rows", lambda n: same.get(n, []))
    monkeypatch.setattr(feed, "now_rows", lambda n: same.get(n, []))
    monkeypatch.setattr(feed, "head_videos", lambda: [])
    monkeypatch.setattr(feed, "now_videos", lambda: [])
    assert feed.changes() == []
