"""The RDF download (dashboard/rdf.py) must parse, and say what the tables say."""

from pathlib import Path

import pytest

rdflib = pytest.importorskip("rdflib")
ROOT = Path(__file__).resolve().parents[1]
TTL = ROOT / "web/downloads/rdf/the-werkroom.ttl"
SITE = "https://westerling.nu/the-werkroom/"
S, OWL, WR = rdflib.Namespace("https://schema.org/"), rdflib.OWL, rdflib.Namespace(SITE + "vocab.ttl#")


@pytest.fixture(scope="module")
def g():
    if not TTL.exists():
        pytest.skip("downloads not exported")
    graph = rdflib.Graph()
    graph.parse(TTL, format="turtle")
    return graph


def test_parses_and_has_every_kind(g):
    for cls in (S.TVSeries, S.TVSeason, S.TVEpisode, S.Person, S.MusicComposition, S.Place, S.PerformanceRole,
                WR.Appearance, WR.Placement, WR.LipSync):
        assert any(g.subjects(rdflib.RDF.type, cls)), cls


def test_a_known_queen_and_season(g):
    jinkx = rdflib.URIRef(SITE + "?tab=queens&queen=jinkx-monsoon")
    us5 = rdflib.URIRef(SITE + "?tab=seasons&season=us-05")
    assert (jinkx, S.name, rdflib.Literal("Jinkx Monsoon")) in g
    assert any(str(o).startswith("http://www.wikidata.org/entity/Q") for o in g.objects(jinkx, OWL.sameAs))
    assert (us5, WR.winner, jinkx) in g
    assert (us5, S.actor, jinkx) in g


def test_dataset_has_subjects_and_distributions(g):
    ds = rdflib.URIRef(SITE)
    subjects = {str(o) for o in g.objects(ds, rdflib.URIRef("http://purl.org/dc/terms/subject"))}
    assert "http://id.loc.gov/authorities/subjects/sh2021001448" in subjects
    assert any("homosaurus.org" in s for s in subjects)
    dist = list(g.objects(ds, rdflib.URIRef("http://www.w3.org/ns/dcat#distribution")))
    assert any(str(d).endswith("the-werkroom.ttl") for d in dist)


def test_vocabulary_defines_every_term_used(g):
    vocab = rdflib.Graph()
    vocab.parse(ROOT / "web/vocab.ttl", format="turtle")
    defined = {str(s) for s in vocab.subjects()}
    used = {str(p) for p in g.predicates() if str(p).startswith(str(WR))} | {str(o) for o in g.objects(None, rdflib.RDF.type) if str(o).startswith(str(WR))}
    assert used and used <= defined, sorted(used - defined)
