"""The plain queen and season pages (tools/share-card/static.py) never show a result of a season
in the spoiler window, and the sitemap lists every page."""

import json
import re
import sys
from datetime import date
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SHARE = ROOT / "web" / "share"
sys.path.insert(0, str(ROOT / "tools" / "share-card"))


def rows(name):
    return json.loads((ROOT / "web" / "data" / f"{name}.json").read_text())["rows"]


@pytest.fixture(scope="module")
def off():
    if not (SHARE / "index.html").exists():
        pytest.skip("share pages not generated")
    import static as pages
    # the pages were written on the day the data were built; judge them by that day
    built = json.loads((ROOT / "web" / "data" / "summary.json").read_text())["meta"]["data_built"][:10]
    return pages.hidden(rows("seasons"), date.fromisoformat(built))


def test_secret_seasons_show_no_results(off):
    for sid in off:
        page = (SHARE / "s" / f"{sid}.html").read_text()
        assert "Placement" not in page and "Lip syncs</h2>" not in page, sid


def test_queens_of_secret_seasons_show_no_results(off):
    for r in rows("season_records"):
        if r["season_id"] in off:
            page = (SHARE / "q" / f"{r['queen_id']}.html").read_text()
            assert re.search(rf'{r["season_id"]}\.html">[^<]*</a></th><td>results hidden', page), r["queen_id"]
            assert f's/{r["season_id"]}.html">' not in page.split("Her lip syncs")[-1] or "Her lip syncs" not in page, r["queen_id"]


def test_sitemap_lists_every_page():
    sm = ROOT / "web" / "sitemap.xml"
    if not sm.exists():
        pytest.skip("no sitemap")
    locs = set(re.findall(r"<loc>https://westerling\.nu/the-werkroom/(.*?)</loc>", sm.read_text()))
    files = {f"share/{p.parent.name}/{p.name}" for p in SHARE.glob("[qs]/*.html")}
    assert files <= locs
