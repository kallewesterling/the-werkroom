"""The review queue's plausibility rule for guest-judge candidates (tools/review/make_queue.py)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools" / "review"))
from make_queue import implausible  # noqa: E402
from dragrace.build import apply_queen_matches  # noqa: E402


def person(born=None, died=None, born_precision=11, died_precision=11):
    claims = {}
    if born:
        claims["P569"] = [{"mainsnak": {"datavalue": {"value": {"time": f"+{born}T00:00:00Z", "precision": born_precision}}}}]
    if died:
        claims["P570"] = [{"mainsnak": {"datavalue": {"value": {"time": f"+{died}T00:00:00Z", "precision": died_precision}}}}]
    return {"claims": claims}


def test_plausible_ages_pass():
    assert implausible(person("1926-04-30"), "2010-03-29", "2010-03-29") is None   # Cloris Leachman, 83
    assert implausible(person("1999-01-01"), "2016-04-18", "2016-04-18") is None   # 17
    assert implausible(person(), "2020-01-01", "2020-01-01") is None               # no dates: keep


def test_too_old_too_young_or_dead():
    assert implausible(person("1870-01-01"), "2023-01-01", "2023-01-01") == "born 1870"
    assert implausible(person("2008-01-01"), "2023-01-01", "2023-01-01") == "born 2008"
    assert implausible(person("1950-01-01", "2019-05-01"), "2020-01-01", "2020-01-01") == "died 2019-05-01"
    assert implausible(person("1950-01-01", "2019-00-00", died_precision=9), "2020-01-01", "2020-01-01") == "died 2019"


def test_died_after_airing_is_fine():
    assert implausible(person("1926-01-01", "2022-12-10"), "2014-04-14", "2014-04-14") is None  # Georgia Holt


def test_century_precision_ignored():
    # Wikidata's "20th century" is stored as 1901
    assert implausible(person("1901-00-00", born_precision=7), "2026-01-01", "2026-01-01") is None


def test_spelling_variants():
    from make_queue import close
    assert close("Luca Tomassini", "Luca Tommassini")          # English Wikipedia's misspelling
    assert close("Michelle Visage", "Michele Visage")
    assert not close("Luca Tommassini", "Luca Tommassini")     # identical: an exact match, not a variant
    assert not close("Nicholas Huchard", "Nicholas Hubbard")   # 87 % alike: too far
    assert not close("Celina", "Celina Cercado")               # a longer name is another question


def test_queen_match_answers():
    by_id = {"a": {"wikidata_qid": None}, "b": {"wikidata_qid": "Q2"}, "c": {"wikidata_qid": None},
             "d": {"wikidata_qid": None}}
    apply_queen_matches(by_id, {"queen_match:a": {"value": "Q1"}, "queen_match:b": {"value": "Q9"},
                                "queen_match:c": {"value": "Q2"}, "queen_match:d": {"value": "none"},
                                "queen_match:gone": {"value": "Q5"}})
    assert by_id["a"] == {"wikidata_qid": "Q1", "wikidata_source": "reviewed"}   # picked
    assert by_id["b"]["wikidata_qid"] == "Q2"                                     # had one already
    assert by_id["c"]["wikidata_qid"] is None                                     # another queen's item
    assert by_id["d"]["wikidata_qid"] is None                                     # none of these
