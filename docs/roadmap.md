# Roadmap

What's next, roughly in order. Mark an item done (with its PR) when it lands; move ideas in and out freely.
Decisions and their reasons still go in `docs/decisions.md`; this is only the list.

## 1. The writing

The research is meant to become blog posts, and that is the part furthest behind.

- [ ] **"Moving to the big city"**, a story: queens born in one place and competing from another
  (New York City, Los Angeles), and whether that has changed as the franchises spread. Uses the
  birthplaces (Wikidata) beside the hometowns as billed.
- [ ] **A first blog post**, drafted from `docs/decisions.md`. Candidates:
  - who came before;
  - born versus based;
  - no lasting differences in lip sync strength;
  - Snatch Game adds nothing clear beyond the record;
  - the near-misses get invited back, the winners don't.

## 2. Loose ends

- [ ] **Redirects:** pages whose ids changed (`laca-udilla-es` → `laca-udilla`; 47 song and artist pages that
  lost their language tags) need small redirect pages, so old links still work.
- [ ] **Numbered lists:** the tenth item reads "0." on phones (the number is cut off).
- [ ] **Skipped questions:** a Miss Congeniality question skipped while a season airs (Canada 7) should come
  back after the finale.
- [ ] **MusicBrainz:** pace the requests in the refresh so rate limits are rarer.

## 3. Data gaps

- [ ] **Missing links and awards:** queens without a Wikidata item (147 of 802), guest-judge appearances unlinked (96 of 1,472), seasons
  with no Miss Congeniality recorded (23), episodes without a Wikidata item (777 of 981).
- [ ] **A standing check against dragracer:** our US results should keep agreeing with Steve Miller's
  dragracer (US 1–14), with the known differences (Sherry Pie's vacated place) listed.

## 4. Analysis

- [ ] **A report card for the models:** after each finale, how well the live chances did that season.
- [ ] **Guest judges:** do some go with harsher or kinder critiques? Few episodes per judge, so carefully.

## 5. Reach

- [ ] **An R package** (the idea from Steve Miller's dragracer). Unlike dragracer, it would fetch the data
  rather than bundle them, since bundled data froze at US season 14. So it would be a thin client:
  - `werkroom_table("queens")` reads a table from a release (the latest, or one pinned by its version or
    DOI, for reproducible work) and caches it locally;
  - each table and column documented from the CSVW metadata (`csv-metadata.json`), so the help pages never
    drift from SCHEMA.md;
  - code under MIT, while the data keep CC BY-SA and the citation, which the package prints.
  
  Its own repository, on r-universe first and CRAN if it proves useful. A Python twin (`pip install`) would
  be nearly free once the R one exists.

## 6. Habits

- [ ] **A release at each season's end:** the next after Canada's Drag Race 7's finale (late January 2027).
- [ ] **Giving back:**
  - a list of the queens Wikidata lacks, and the items confirmed by hand, for Kalle to submit, if Kalle chooses
    (we never edit Wikidata ourselves);
  - a note to dragracer and Tanya Shapiro now that they are credited.

## Done

- 2026-12-15 v2026.12.15 released: links elsewhere, episode details.
- 2026-12-15 Who came before (#111).
- 2026-12-16 Birthplaces from Wikidata (#112).
