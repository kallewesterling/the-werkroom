# Roadmap

What's next, roughly in order. Mark an item done (with its PR) when it lands; move ideas in and out freely.
Decisions and their reasons still go in `docs/decisions.md`; this is only the list.

## 1. The writing

The research is meant to become blog posts, and that is the part furthest behind.

- [ ] **A first blog post**, drafted from `docs/decisions.md`. Candidates:
  - who came before;
  - born versus based;
  - no lasting differences in lip sync strength;
  - Snatch Game adds nothing clear beyond the record;
  - the near-misses get invited back, the winners don't.

## 2. Data gaps

- [ ] **Missing links and awards:** queens without a Wikidata item (147 of 802), guest-judge appearances unlinked (96 of 1,472), seasons
  with no Miss Congeniality recorded (23), episodes without a Wikidata item (777 of 981).
- [ ] **A standing check against dragracer:** our US results should keep agreeing with Steve Miller's
  dragracer (US 1–14), with the known differences (Sherry Pie's vacated place) listed.

## 3. Analysis

- [ ] **A report card for the models:** after each finale, how well the live chances did that season.
- [ ] **Guest judges:** do some go with harsher or kinder critiques? Few episodes per judge, so carefully.

## 4. Reach

- [ ] **An R package** (the idea from Steve Miller's dragracer). Unlike dragracer, it would fetch the data
  rather than bundle them, since bundled data froze at US season 14. So it would be a thin client:
  - `werkroom_table("queens")` reads a table from a release (the latest, or one pinned by its version or
    DOI, for reproducible work) and caches it locally;
  - each table and column documented from the CSVW metadata (`csv-metadata.json`), so the help pages never
    drift from SCHEMA.md;
  - code under MIT, while the data keep CC BY-SA and the citation, which the package prints.
  
  Its own repository, on r-universe first and CRAN if it proves useful. A Python twin (`pip install`) would
  be nearly free once the R one exists.

## 5. A staging step

Today a merge to main publishes the site within minutes, and the refresh PR's changes are first seen live.
A staging step means seeing a change as the site, before it is published. To scope (Kalle's call on the
open questions):

- [ ] **Previews on herdr** (private, no new accounts): a small server, `werkroom-preview` on a new port
  beside the review app, that serves the site from any branch straight out of git (`git show <ref>:web/<path>`),
  so `http://herdr:8796/pr/115/` shows PR #115 and `/main/` shows main, with no copy of `web/` (83 MB) per
  preview on herdr's small disk. Each PR, the refresh's included, gets its preview link in a comment. It
  serves the files as Pages would (the same commit stamping), and only on the tailnet, so not indexed and no
  visit counts.
- [ ] **An approval before publishing** (GitHub alone, free for a public repo): the `github-pages`
  environment gets Kalle as a required reviewer, so after a merge the deploy waits for a tap on "Approve"
  (on the phone, from GitHub's notification). Optionally the deploy job first runs the smoke test on what
  it is about to publish, and stops if it fails.

Open questions:
- Should anyone besides Kalle see previews? If so, herdr isn't enough: a second repository's Pages
  (`the-werkroom-staging`, noindex) or a preview host such as Cloudflare Pages would be needed.
- Should every merge wait for approval, or only the refresh's (which publishes new data unseen)?
- Is herdr reachable from the phone everywhere Kalle checks things (it is for the review app)?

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
- 2026-12-16 Loose ends: redirects for moved pages, Miss Congeniality timing, MusicBrainz pacing, list numbers (#114).
- 2026-12-16 Story: Moving to the big city (#115).
