# Decision log

Decisions about the data and the models, with the options and the reasons. Newest last.
Each entry: **Decision**, **Options**, **Why**, **Consequences**, and where useful
**For the write-up** (what makes it interesting to readers).

---

## 2026-12-09 · Wikipedia as the single source

**Decision.** Scrape English Wikipedia's season pages (Parsoid HTML via the Wikimedia
REST API) for every franchise, and record each page's revision.

**Options.** Fandom wiki (richer, but inconsistent markup and licence questions); the old
JSON output of this repo; per-franchise national-language Wikipedias.

**Why.** One editorial style across all franchises, stable URLs, revision ids for
reproducibility, CC BY-SA.

**Consequences.** We inherit Wikipedia's editorial choices (next entry). National
Wikipedias may hold details that the English pages lack.

## 2026-12-09 · Recover HIGH and LOW from episode summaries

**Decision.** Keep the progress-table code as `outcome`, and derive `placement` by
refining `safe` with "received positive/negative critiques" sentences in the summaries.

**Options.** Use the codes only (no HIGH/LOW for most seasons); use fan-wiki tables.

**Why.** English Wikipedia's progress tables were simplified to WIN / SAFE / BTM / ELIM.
The summaries still say who was critiqued, which restores the distinction for about 3,300
queen-episodes.

**Consequences.** `safe` means "safe or unknown". 13 critiques contradict the code; all
are format quirks and are listed in `report.json`.

**For the write-up.** A neat example of data loss through editorial "cleanup", and of
recovering structure from prose.

## 2026-12-09 · Cross-franchise identity through Wikipedia articles

**Decision.** `queen_id` comes from the queen's own article after redirects (with
Wikidata ids); otherwise from original-season links for returnees; otherwise from the
name. `aliases.yml` overrides.

**Why.** Queens change names (Trinity Taylor → Trinity the Tuck) and move between
franchises; article redirects encode that knowledge.

**Consequences.** Queens without articles are matched by name only; a check confirms
every original-season reference lands on the same `queen_id`.

## 2026-12-09 · Bracketed names in lip sync cells are not participants

**Decision.** Ignore parentheticals in lip sync participant cells, except in All Stars 1
(next entry).

**Why.** In "Priyanka (Jessica, Jimbo)" the brackets are voters; in "Jimbo (Janey)" the
queen picked for elimination; in "Ginger Minj (with Sasha Belle)" a makeover partner.
Matching them displaced five assassins and created about 30 false losers.

## 2026-12-09 · All Stars 1 team lip syncs credit the performer

**Decision.** In All Stars 1 ("Latrila (Manila)"), give a participant row to the team
mate who performed, with a `team` column and the team's result; the other team mate is
not a lip sync participant (her elimination is in `results`).

**Options.** One row per team member (both "lost"); a team-level row with no queen.

**Why.** Only one queen performed; crediting both would distort lip sync records.

## 2026-12-09 · One-off placement codes

**Decision.** `MOLE` (Raven, Down Under vs. the World: planted by Michelle Visage, left
once revealed) → `withdrew`. `LOT` (Latina Royale: eliminated, then saved by the Lotería
twist) → `bottom`.

**Why.** `withdrew` is the nearest "left without elimination" value; `LOT` queens were up
for elimination and stayed, which is what `bottom` means. The raw code stays in `code`.

## 2026-12-09 · Scope of the registry

**Decision.** 92 seasons in 26 franchises as of 2026-12-09. Left out: *RuPaul's Secret
Celebrity Drag Race* (celebrities, not drag queens; Kalle's call). Not yet aired: US
season 19 (2027-01-08), Drag Race South Africa.

**Why.** The research is about drag performers and the competition format.

## 2026-12-09 · Original seasons hold only seasons

**Decision.** `appearances.original_seasons` keeps only `season_id`s; other references
(Pangina Heals' "Drag Race Thailand", which she hosted) go to `report.json`.

## 2026-12-09 · Completeness: audit against the infobox, correct with errata

**Decision.** Before any modelling, audit every season against what its own infobox
claims (episodes, contestants, winner) and for internal consistency: every lip sync
elimination appears in the progress table, and every main-season elimination before a
finale has a lip sync. Correct Wikipedia's typos in `errata.yml` (`fix`), and record
flags that are real in the same file (`confirm`), each with its evidence.

**Options.** Patch the parser for each oddity; edit Wikipedia first and re-scrape; ignore
the residue.

**Why.** Errata are explicit, reviewable and reversible, and they double as a list of
fixes to send to Wikipedia. Special cases in the parser hide what was changed.

**Consequences.** Two fixes (Down Under 3 lip sync labelled with the wrong episode;
Mexico 2 reunion numbered 9 instead of 11). Ten confirmations, for example Chile's duel
format, and three judges' cuts at the final three in US seasons 1–3. After the audit, the
only open items are in seasons still airing.

**For the write-up.** No lip sync contradicts the progress table anywhere in 92 seasons;
the two Wikipedia tables were edited independently, so that agreement is evidence of
quality. The early US seasons' judges' cuts are a format change worth a sentence.

## 2026-12-09 · Unranked queens and no-result lip syncs stay explicit

**Decision.** Co-winners (All Stars 4) both get rank 1. Queens Wikipedia does not rank
(disqualified; Misua, who died during filming of Philippines 4; the mole Raven) keep a
null rank. Showcase and remote-finale lip syncs (US 12, US 13, Canada 6 episode 1) get
`result = no_result` rather than null.

**Why.** Null used to mean both "parse failed" and "nothing to record"; now null rank has
a documented meaning and `no_result` is a value.

**Consequences.** Models must decide how to treat unranked queens (see `docs/models.md`).

## 2026-12-09 · Placement models use the shape of a record, not its length

**Decision.** Model A (final placement) uses each queen's *rates* of win/high/low/bottom
over her competitive episodes, shrunk toward her season's rates with 3 pseudo-episodes.
The elimination and the finale are not part of the record. Model B (episode by episode)
uses *counts* so far, since all remaining queens have had about the same number of
episodes.

**Options.** Counts (wins, bottoms) to the end; counts plus episodes survived; rates
without shrinkage.

**Why.** Counts at the end of a run mostly measure how long a queen lasted, which is the
answer itself: ordering by episodes survived gives Spearman 0.98 and says nothing.
Shrinkage stops a queen out in episode 2 from getting a 100 % win rate; shrinking toward
the season's rate absorbs differences between seasons in how many critiques were
recovered.

**Consequences.** A's accuracy is modest (held-out mean Spearman 0.47 in main seasons) but
honest. Lows and bottoms barely move the full order once survival is removed, but they
matter for the crown (winner model).

**For the write-up.** "Wins and highs sort the field; bottoms only cost you the crown."

## 2026-12-09 · Fit main seasons and returning formats separately; leave out Chile and airing seasons

**Decision.** Fit main seasons (65) and All Stars + versus (23) as separate families with
the same features. Leave out Chile (cl-01, cl-02) from all placement models, and the
airing seasons ca-07 and es-06 from fitting (they get live curves). Queens without a rank
(disqualified, Misua, Raven) are out of models A and D.

**Options.** One pooled model with a format indicator; include Chile with its duel codes.

**Why.** Rank-ordered and conditional logits compare queens within a season, so a format
indicator cancels out and cannot fix the different meaning of a win or a bottom under
points, picks or brackets. Chile's duels and missing summaries make its record not
comparable. Season context as interactions (era, non-US) did not improve held-out accuracy
(Spearman 0.464 vs 0.470), so the main model has none.

**Consequences.** Returning-format results rest on 23 varied seasons and are rough.

## 2026-12-09 · Recovered HIGH/LOW measurably improves prediction

**Decision.** Use `placement` (codes refined with critiques) as the record in all placement
models, and report a codes-only (`outcome`) refit as model C.

**Why.** Held out over 65 main seasons, critiques raise mean Spearman from 0.394 to 0.470
(better in 47 seasons, worse in 17; Wilcoxon p = 4e-6), cut winner log loss from 1.62 to
1.38, and make the late-season favourite right more often (51 % → 56 %).

**Consequences.** Seasons with few recovered critiques (br-02, ph-04, es-05, fr-as-01,
us-as-01, us-as-11) are modelled with a flatter record than they had.

**For the write-up.** Wikipedia's tables dropped HIGH/LOW; the prose kept it, and
recovering it is worth about a fifth more rank correlation. Data loss through cleanup,
reversed — and measured.

## 2026-12-09 · All Stars casting: 3-year window plus exposure covariate

**Decision.** Model D uses only main seasons that premiered at least 3 years before the
data date (2026-12-09), adds log(years since premiere) as a covariate, and fixes the
reference date in code so re-runs agree.

**Options.** All seasons uncorrected; a discrete-time survival model.

**Why.** Recent queens haven't had time to be cast. A window plus an exposure term is rough
but transparent; a hazard model is overkill for 537 queens.

**Consequences.** Still right-censored; casts announced but not aired are invisible;
franchise effects mix casting preference with how many returning seasons a franchise has.

**For the write-up.** The best route to All Stars is to nearly win: winners are cast 15 %
of the time, top-quarter non-winners 56 %, the bottom half 27 %.

## 2026-12-09 · Lip sync model: pairs, weights and ties

**Decision.** Expand each lip sync into winner×loser pairs; each lip sync carries total
weight 1, split evenly over its pairs. Ties (double shantay/sashay) are pairs with outcome
½. Winners are not compared with each other.

**Options.** Every pair weight 1; a Plackett–Luce multi-queen likelihood; drop ties; a
Davidson tie parameter.

**Why.** One judged performance is one observation; counting a 1-vs-3 smackdown as three
wins lets smackdown winners dominate. A half-win says exactly what a tie says (neither was
better) and needs no extra parameter.

**Consequences.** 1,024 lip syncs give 1,114 pairs. Sensitivity: every pair weighted 1
correlates 0.97 with the main ratings; dropping ties 0.998.

**For the write-up.** Smackdowns are where "lip sync strength" looks largest, which is why
the weighting matters.

## 2026-12-09 · Lip sync model: prior width by empirical Bayes — and what it says

**Decision.** Choose the prior sd on queen strengths by the Laplace-approximate marginal
likelihood instead of fixing it; publish those ratings, with a fixed-sd-0.5 version only
for display in the model page.

**Options.** A fixed sd (0.5, 1); cross-validation; empirical Bayes.

**Why.** The width of the prior is the question itself — how much do queens differ? Fixing
it would assume the answer.

**Consequences.** Empirical Bayes picks 0.05, the smallest on the grid; none of the 179
ranked queens has an interval that excludes 0. The dashboard says so rather than ranking
queens as if the differences were real.

**For the write-up.** The headline: on what Wikipedia records, lip syncs look close to coin
flips between queens. There is little evidence of a lasting lip sync talent, except among
returning veterans (the better past record wins 69 % of veteran-vs-veteran pairs).

## 2026-12-09 · Lip sync model: "earlier lip syncs this season" covariate; no stake multipliers

**Decision.** Add a covariate for the difference in earlier lip syncs this season,
separately for elimination lip syncs and the rest. Drop the planned multipliers for stake
and format.

**Why.** The multiplier model was not identified (multipliers ran to 10–140; out-of-sample
log-loss 1.09–2.1, worse than a coin). The covariate is interpretable.

**Consequences.** −0.43 log-odds per earlier lip sync in elimination lip syncs (95 % −0.59
to −0.27); about 0 elsewhere. It is the only part of the model that beats a coin flip out
of sample.

**For the write-up.** "The bottom wears you down": each earlier trip to the bottom cuts the
odds of surviving the next by about a third (e^−0.43 ≈ 0.65), after the queen's own
strength. The judges judge the whole run.

## 2026-12-09 · Split ties and solo performances fixed in the parser, not the model

**Decision.** The lip sync model found 23 ties written as two rows (participant and song
cells spanning both, the result split). First worked around in the model, then fixed in
the parser: rows sharing those spanning cells are one lip sync, with their results merged.
Single-queen performances get `result = no_result`.

**Options.** Merge in the model only; errata entries for each; fix the parser.

**Why.** It is one consistent table layout, not 23 typos, and every consumer of the data
(the `lipsync_pairs` view, the dashboard) was counting each tie as two opposite wins.

**Consequences.** 1,076 → 1,047 lip syncs: the 23 ties, plus 6 three-way double
eliminations that were split the same way (e.g. Jorgeous and DeJa Skye vs. Daya Betty, US
14). Eight solo performances (Spain 4's semifinal and others) are no longer read as ties.
The model's own merge step stays as a guard and finds nothing. Model results moved very
little.

**For the write-up.** A modelling agent catching a parsing bug through a statistical
oddity (impossible "win and loss" pairs) is a nice example of why the models and the data
pipeline should be built side by side.

## 2026-12-09 · `results` rows carry a stage

**Decision.** Add `results.stage` (1, 2, 3 within an episode) instead of collapsing
multi-column episodes.

**Why.** Multi-round finales (US All Stars 10 and 11, Belgium 2, All Stars 9) and award
columns take several columns of one episode; collapsing them would lose the rounds. Rows
are now unique on (season, episode, queen, stage), which the audit checks.

## 2026-12-09 · The dashboard is a static website, not a claude.ai artifact

**Decision.** Rebuild the dashboard as plain files in `web/` (HTML, CSS, JS, vendored d3,
JSON data), published to GitHub Pages from `main`. The page's code carried over almost
unchanged: a 90-line runtime (`web/js/runtime.js`) gives it the same `dash.draw`/`data`/
`calc`/`params` interface it was written against.

**Options.** Keep the artifact (private to claude.ai accounts, can't be put on the open
web); a framework app (React/Vite, Observable Framework); a static site.

**Why.** It has to be publishable to the internet. A static site has no build step, no
server and nothing to keep patched; any host can serve it. The data are small (2 MB).

**Consequences.**
- `web/data/` is committed, because the site is published from the repository and
  `output/` is not; `dashboard/export.py` writes there.
- The data are derived from Wikipedia, so they are published under CC BY-SA 4.0 with
  attribution: in the page footer, in each file's `meta.license` and in the README.
- d3 is vendored rather than loaded from a CDN (no third-party requests, works offline).
- The type is the system sans; the chart colours are the validated categorical palette,
  with a dark scheme that follows the reader's system setting.
- The chosen season lives in the URL (`?season=us-16`), so a season can be linked.
- The claude.ai artifact stayed as it was, no longer updated, and was deleted on 2026-12-10.

## 2026-12-10 · Dashboard tabs: whole show, franchise, season, queen, models

**Decision.** Split the one long page into five tabs, each a different scale: the whole
show, one franchise across its seasons, one season, one queen, and the models. Every view
is in the URL. Tables sort by any column; names and seasons link across tabs.

**Why.** The page only looked inside one season. Cross-season questions (has the show
changed? how do franchises differ? who comes back?) need their own views, and one long
page was hard to use on a phone.

**Consequences.**
- Two new datasets: `season_records` (one row per queen per season: wins, highs, lows,
  bottoms, lip syncs, Miss Congeniality, age) and `lipsyncs` (every lip sync with its
  queens and results). `seasons` gains runner-up, Miss Congeniality and tie counts.
- Miss Congeniality is the "Miss C" award code only. The unexplained `MC` code (US 16,
  Philippines: Slaysian Royale) is left out until its meaning is known. Many seasons don't
  mark Miss Congeniality in their progress table at all (UK 1–5), so blanks mean "not
  recorded", not "not awarded".
- *The Switch* (Chile) is left out of the show-wide records: its duel format gives far
  more "wins" than any other show. It keeps its own records on its franchise tab.

**For the write-up.** Show-wide records are where format differences bite: a record list
across franchises is only fair if the formats count the same things.

## 2026-12-10 · Downloads on the site

**Decision.** A Data tab offers the full tables (CSV and Parquet, per table and zipped),
the DuckDB database, the model outputs and the dashboard's own JSON. The files are made by
`dashboard/export.py` into `web/downloads/` and committed with the site (about 9 MB).

**Options.** Link to GitHub (people would have to know git); GitHub Releases (a separate
step to keep in sync); files next to the site.

**Why.** One export makes the charts and the downloads from the same build, so they
can't drift apart, and anyone can get the data in one click.

**Consequences.** Each re-export rewrites binary files in git (the DuckDB file is 3.7 MB).
That's acceptable at this size; if it grows, move the bundles to Releases. Every zip has a
README with the CC BY-SA 4.0 notice and a link to SCHEMA.md. The tables include what
Wikipedia publishes about each queen (age at filming, hometown), nothing more.

## 2026-12-10 · What if? tab: play any season, change any result

**Decision.** A tab where each season can be played one episode at a time, every result
can be changed, and each next step branches ("if she goes home", "if she wins"), with
every queen's chance of winning updated. It runs the placement model's win-probability
model (model B) in the browser, from each season's own coefficients and coded results
saved by `analysis/placement_model.py`.

**Options.** Replay only (show the real curves step by step); simulate the rest of the
season (needs an episode-by-episode model we don't have: who wins a challenge, who lands
in the bottom); evaluate model B on the changed record.

**Why.** Model B answers "chance of winning, given the record so far" directly, so a
changed record needs no simulation: just new counts. Using the season's own
leave-one-season-out coefficients means that, played as it happened, the page shows
exactly the probabilities in the frontrunner chart (tested: 6,055 of 6,055 match).

**Consequences.**
- In a branch, everyone but the chosen queen counts as safe: the simplest assumption, and
  it is stated on the page.
- Airing seasons can be played past the last aired episode, until three queens are left.
- Changes live in the URL (`alt=3-0-E` = episode 3, queen 0, out), so a scenario can be
  shared.
- Chile is not playable (not modelled).

**For the write-up.** The model's weights make for good stories: a win is worth about
three times the odds (e^1.11), a bottom divides them by about 2.3. Sending a favourite
home early often leaves no clear successor, which says something about how flat the
field is after episode 3 or 4.

## 2026-12-10 · Spoilers: hide seasons airing or just ended, by default

**Decision.** Results of seasons still airing, or whose finale aired in the last 14 days,
are left out of the whole site by default: counts, records, careers, charts, model curves,
the what-if tab. A banner names them; a reader can show all, or one season at a time, and
the choice is stored in their browser, not in the URL. Pages about a hidden season, or a
queen known only from one, show a spoiler gate instead.

**Options.** A label only ("(airing)"); hide airing seasons on their own pages only; hide
them everywhere (chosen); keep the choice in the URL.

**Why.** Results leak through aggregates (a queen's career wins, the records table, a
model's favourite), not only through the season's page, so the filter sits under every
dataset. A choice in the URL would let a shared link spoil its reader; in the browser it
can't. Two weeks after the finale covers people who watch a few days late.

**Consequences.**
- Careers and headline counts are now summed in the page from a new per-season dataset
  (`career_seasons`), which includes lip syncs in seasons a queen wasn't cast in (lip
  sync assassins), as `careers` always did. Tested equal to the exported totals.
- Lip sync ratings were fitted on all aired lip syncs; hidden seasons drop out of the
  table but still shaped the ratings a little.
- Downloads are not filtered; the Data tab says so.
- Found on the way: `seasons.airing` was "no single winner", so All Stars 4 (co-winners)
  counted as airing. Now "nobody has won yet".

## 2026-12-10 · Scheduled refresh opens a pull request, never publishes

**Decision.** A daily systemd timer on the build machine re-downloads airing seasons,
rebuilds, runs tests, audit and models, re-exports, and opens or updates a PR from
`auto/refresh` when data rows changed. Merging stays a person's decision.

**Options.** Cron vs. systemd timer (timer: logs in the journal, catches up after
downtime); GitHub Actions (would need the whole pipeline in CI, and Wikipedia's API from
CI); push straight to main (publishes unreviewed data); PR (chosen).

**Why.** Parsing surprises happen most on airing seasons, whose pages change shape week
to week; a PR shows the diff before it goes public.

**Consequences.** Exports must be deterministic, or every run would open a PR: tie-breakers
added to every `ORDER BY` (rows with the same premiere date and episode, and a
Miss Congeniality list, came out in varying order).

## 2026-12-10 · Renamed to "The Werkroom: Drag Race in data"; an open invitation to use the data

**Decision.** The repository is now `the-werkroom` (was `drag-race-scraper`), the site
https://westerling.nu/the-werkroom/. The Data tab opens with an invitation: researchers,
students and journalists may use the datasets without asking, and are asked to cite the
project with its build date. `CITATION.cff` gives the citation to GitHub's "Cite this
repository"; the downloads' README carries it too.

**Why.** The project outgrew "scraper": it is a dataset, models and a site. A clear
invitation and a ready citation make reuse more likely and keep the provenance visible.
The build date matters because the data follow Wikipedia.

**Consequences.** GitHub redirects the old repo URL, but the old Pages address
(`/drag-race-scraper/`) now 404s. The local checkout, the Python package `dragrace` and the
CLI `drag-race-scrape` keep their names (renaming them would break nothing for readers and
gain nothing).

## 2026-12-10 · Linked data, the light way: Wikidata IDs, CSVW, schema.org, Zenodo

**Decision.** Four steps, no RDF store: (1) Zenodo archives each GitHub release with a
DOI; (2) franchises and seasons get Wikidata IDs like queens (from the same Wikipedia
`pageprops` lookup); (3) a schema.org `Dataset` description in the site's `<head>`;
(4) W3C CSVW metadata beside the CSVs, with types, keys and URIs: each queen, season and
franchise is identified by her page on the site and `owl:sameAs` her Wikidata item.

**Options.** A Turtle/RDF export and a SPARQL endpoint (Wikidata already is the endpoint;
a parallel graph would need upkeep few would use); contributing results to Wikidata
(community rules, later and by hand).

**Why.** These are what people who reuse data actually use: a citable DOI, IDs that join to
Wikidata, discoverability, and a machine-readable schema. CSVW makes the RDF view derivable
by standard tools without us maintaining one.

**Consequences.**
- A single-season franchise has one Wikipedia article, so its season and franchise share a
  Wikidata item (9 seasons).
- Queens without a Wikipedia article (275 of 802) have no Wikidata ID. Matching them by name
  on Wikidata would risk wrong links; left for a reviewed pass.
- Found on the way: list cells in the CSVs were Python reprs (`['us-04']`); now JSON arrays.
- Keys and references are checked before they are declared, and `tests/test_csvw.py`
  checks every value against its declared type.

## 2026-12-10 · Link everything we can to Wikidata, and check each link's kind

**Decision.** Wikidata IDs for judges, lip sync songs and artists, hometowns, networks and
franchise countries, from the Wikipedia links we already parse, plus more queens through
Wikidata itself. Every link from a Wikipedia title is checked for kind (person or group,
musical work, place, broadcaster or streaming service); a mismatch gives null.

**Why the kind check.** Wikipedia redirects things without an article: a song to its
album or singer (*Lieben wir* to Shirin David), a judge to a family or a show (Rajo
Laurel, Evan Biddell). Following the redirect would link the song to the singer. An
item with no kind recorded is trusted only when the link went straight to its article.

**Queens without an article.** Wikidata lists participants (P1344) for 85 of our 92
seasons. Matching names within a season, never across, links 107 more queens. Tested
first on queens we already link: it agreed 609 times out of 611. Ten more name-only
matches were checked by hand (right country, described as a drag performer) and listed in
`wikidata.yml`. That makes 644 of 802; the other 158 have no item.

**Consequences.**
- The two disagreements are probably duplicate items on Wikidata: Robin Fierce
  (Q121603053 from her article, Q117217293 as a US 15 participant) and Katana (Q142352799,
  Q142311981). Worth merging there, by hand.
- Six of the hand-checked queens have English articles that their season pages don't link.
- Things without any Wikipedia link (some guest judges, songs, artists) are not matched by
  name: too risky without a review.
- The build now asks Wikidata (cached; re-asked weekly), so the scheduled refresh does too.

## 2026-12-10 · A review app for what only a person can decide

**Decision.** A small app on herdr (`tools/review/`, port 8795, tailnet only), made for a
phone: one question at a time, candidates as large buttons with links to Wikidata and
Wikipedia, skip, back and a note. Answers go to `review/answers.jsonl` in the repo.

**Why.** Kalle reviews on the phone, like the swedish-theatre-history review apps. A file
of answers in the repo keeps every decision with its date, and lets the build use Wikidata
answers directly.

**What's in the queue first (130).** Guest judges (49), songs (15) and artists (4) with
no Wikipedia link but an exact-name Wikidata candidate of the right kind (songs: by the
same artist); the 10 hand-linked queens and 2 Wikidata duplicates; 13 code-vs-critique
contradictions; 3 unexplained "MC" codes; 34 seasons with no Miss Congeniality in the data.

**Also.** Before queueing, the build reuses a link made for the same judge, song or artist
elsewhere (Wikipedia links a name only at its first mention on a page): 106 more judge
rows and 15 songs linked without asking anyone.

## 2026-12-10 · Calibrating the chance of winning, and showing its range

**Decision.** The win model's score is multiplied by a temperature that depends on the
number of queens left, τ = exp(a + b · log(left / 8)), fitted on other seasons' held-out
predictions; main seasons only. Every chance gets an 80% range from 200 seeded draws of the
coefficients.

**Why.** A check of the held-out chances showed the model was overconfident at the top
(85% came true 70% of the time), all of it late in a season: counts grow, so gaps look
bigger than they are. A temperature keeps the order and the What if? engine simple (one
multiplication) and fixes the top (above 70%: 79% predicted, 79% happened). Options
compared, held out: one factor per stage (≤4, 5–7, 8+ left), a smooth factor (chosen: as
good, two parameters), none. For All Stars and versus seasons every option made held-out
log loss worse, so they stay as they were. Interactions of the features with the stage were
not tried: more parameters for the same effect.

**Ranges.** From the weights' uncertainty only: honest about what the model doesn't know
about its own weights, silent about what it can't see. The draws use a tiny seeded
generator (mulberry32) so that Python and the browser produce the same ranges, and the
test checks they do.

## 2026-12-10 · A model of each episode, and the season played out

**Decision.** A second model ranks each episode's queens (win > high > safe > low >
bottom) and picks who goes home from the bottom, both from the record as rates; the rest of
a season is simulated 4,000 times from any point, following the season's real number of
queens left after each episode, with the win model for the finale. New on the site: the
chance to reach the finale and to go home next (season chart, What if?); the chance of
winning stays the win model's.

**Why the real schedule.** Without it, every season with a double elimination, a
no-elimination week or a return would get wrong finale chances. The cost: before a
no-elimination episode, everyone's chance of going home is 0, which tells the reader the
format. The page says so in that case.

**Why keep the win model for winning.** The simulation is no better at it held out (log
loss 0.303 against 0.298 with the shared win model), and the win model is exact in the browser and has a range.

**Worth a paragraph.** In All Stars and versus seasons, the win rate so far barely predicts
the next episode's placement (+0.06, interval across zero), against +0.89 in main seasons:
returning formats are closer to a fresh contest every week.

## 2026-12-10 · One win model for every format; no franchise-specific weights

**Decision.** The win model (placement B) is fitted once on all finished seasons, main and
returning alike. Until now it was fitted per family, like the other placement models.

**Why.** `analysis/pooling_check.py`, held out: shared beats separate for both families
(main 1.478 → 1.472, returning 1.664 → 1.592 winner log loss per point). Returning formats
are 23 seasons and borrow strength from 65 main ones. Options tried and rejected: a
returning-format deviation from the shared weights, shrunk with spreads 0.1 to 1 (always
worse, best 1.599), and franchise deviations within each family (no gain: best main 1.474,
returning 1.661). The temperature was re-tested on the shared model: still main seasons
only.

**Consequences.** One set of weights in `unfolding.coefficients.all`; the What if? engine
is unchanged (it uses per-season weights). Comebacks and favourites shift a little. Model
A, D and the episode model are still per family.

**Worth a paragraph.** Franchises and formats judge alike, as far as a record of wins,
highs, lows and bottoms can show: a win in Thailand is worth what a win in the US is.

## 2026-12-10 · No specialists: strength by kind of challenge

**Decision.** Publish the test, not a ranking per kind: one career strength per queen
across all her seasons, plus a strength per kind of challenge, spreads chosen on held-out
episodes. The per-kind part adds 0.1 log-likelihood units held out (career strength: 14).
The site shows the finding, which kinds of win predict the crown (with a multiple-testing
warning), and the strongest careers.

**Why not a "best at Snatch Game" list.** With per-kind strengths that small, the list is
the career ranking in disguise; presenting it as specialist talent would be false.

**Spoilers.** Fitted on finished seasons only, and each row of the strongest-queens table
lists its seasons, so the spoiler filter can hide it.

## 2026-12-10 · Fame for casting: a Wikipedia article in the year after the finale

**Decision.** Measure fame as English Wikipedia pageviews in the 12 months after a queen's
finale; leave out queens cast back within 15 months; don't use follower counts or
sitelinks (recorded now, after any casting).

**Result.** The signal is having an article at all (odds × 19, held-out AUC 0.71 → 0.79),
not how much it was read (× 0.78 per tenfold). Not added to the published casting model
(D), which covers seasons back to 2009: pageviews start in 2015. Reported beside it.

**Caveat accepted.** Articles deleted since are invisible and probably belonged to queens
who weren't cast, which may overstate the contrast.

## 2026-12-10 · The record decides lip syncs; the song can't be tested well

**Decision.** Add the track-record gap to the lip sync model as an analysis
(`lipsync_extras.py`), not to the published strength ratings: the ratings answer "who is a
better lip syncer", and mixing in the record would change that question.

**Result.** Held out since 2023, the record lifts the prediction from a coin (54% right) to
60%; the old "repeat lip syncers go home" effect was mostly the record. Song: only 13 songs
repeat at least three times between queens with different records, so the test (p = 0.37)
can only rule out a large effect.

## 2026-12-11 · Review answers applied: "MC" is Miss Congeniality; reviewed critique conflicts

**Decision.** An `MC` code in a progress table's award position means Miss Congeniality,
like `Miss C`: the build maps it (Kalle, in the review app; the pages agree: US 16's tied
Miss Congeniality, Sapphira Cristál with Xunami Muse; Suki Doll in Slaysian Royale; The
Switch's "Mejor Compañera (MC)", Jessica Parker). This replaces the 2026-12-08 rule that
left `MC` out.

Critique conflicts answered in the review app are listed in the build report as
`critique_conflicts_reviewed` instead of `critique_conflicts`. "Both" (the code stands and
the critique is true too) keeps the code: All Stars 5 episode 5 (from then on everyone not
top is "bottom"), the All Stars 10 and 11 "MVQ" queens who were praised but missed the top
two. An answer of "critique" would set the placement from the critique.

**Not changed.** Placements in All Stars 5 from episode 5 on still count "not top" as
bottom, as the table says. That makes those queens look worse to the models than a normal
bottom would; a format-aware fix is possible but would be a modelling choice of its own.

**Skipped, no change.** Seasons answered "skip" for Miss Congeniality stay blank (not
recorded), and the two Wikidata duplicates noted as "the same person" keep their current
item.

## 2026-12-11 · Open review questions answered by research; local Miss Congeniality names

**Decision.** Claude answered the open review questions it could settle from sources, as
answers in `review/answers.jsonl` marked `"by": "claude"`, each with its evidence. Kalle
can override any of them in the app (the latest answer counts). Sources: the season pages'
own descriptions of guest judges, other-language Wikipedias (es, fr, it, pt, sv, nl, de,
th), and each Wikidata candidate's description, occupation, dates and identifiers.

- **Miss Congeniality under local names** counts as Miss Congeniality (voted by the other
  queens; Italian and French Wikipedia list them as such): Germany's Miss Darling, Italy's
  Miss Drag Simpatia, Global All Stars' Miss Global Peacemaker, with `MC`. The `code`
  column keeps the original.
- A Miss Congeniality named in an answer is set on her last row in the season (Down Under
  vs the World 1: Nicole Paige Brooks, voted but not broadcast, per English Wikipedia).
- US All Stars seasons: none awarded. Holland 1 (Ma'Ma Queen, named unofficially on a
  podcast after the season) left to Kalle. Fifteen other seasons: no source names one; left
  blank ("not recorded").
- Name splitting keeps acts with "and"/"&" in their names whole (`names.ONE_ACT`: Tegan
  and Sara, New & Jiew), found because "Sara" was queued as a judge.

**Why research answers in the same file.** One place for every answer, with who gave it
and why, keeps the build simple and the provenance visible.

## 2026-12-11 · Guest-judge candidates must be alive and of a plausible age

**Decision.** The review queue drops a Wikidata candidate for a guest judge if, by its
birth and death dates, the person would have been under 16 or over 100 when the episodes
aired, or had died before they aired (`MIN_AGE`, `MAX_AGE`, `implausible()` in
`tools/review/make_queue.py`). Dates less precise than a year are ignored.

**Why these bounds.** Kalle suggested nobody born before about 1929 (80 before the first
season, 2009). Wikidata's dates for the 783 judges already linked say otherwise: the oldest
were 89 at broadcast (Sandra Milo, Ruta Lee), with Georgia Holt 88 and Cloris Leachman 83 or
84; the youngest 17. So the limits leave margin on both sides. Checked against all 783
linked judges: none would be ruled out. The rule catches the 1870-born nun offered for Marie
Guérin and a basketball player born in 2008 offered for Rokia Bamba.

**Found on the way.** Traci Melchor and Victoria Shakespears are "born 1901" on Wikidata: a
century-precision date ("20th century"), which is why precision is checked.

**Not done.** Rules by occupation (a nun can't judge) would be ad hoc; the age rule covers
the cases seen so far.

## 2026-12-11 · The fan wiki as a source; Miss Congeniality voted after the season counts

**Decision.** The RuPaul's Drag Race fan wiki (rupaulsdragrace.fandom.com, read through its
API with a generic user agent) is a source for review research, cited by URL in each
answer's note. A Miss Congeniality voted by the season's own queens counts even when it was
announced after the season (Holland 1, Ma'Ma Queen: Kalle's answer; Canada 1, Tynomi Banks:
not acknowledged by the show's accounts, counted the same way). A title given by anyone
else does not (UK 3: Anubis, a PopBuzz poll). UK 1 and 2: none, as the fan wiki says.

**Consequence.** Both seasons are in the casting model; its numbers shift a little (docs
updated). Eleven seasons are still unknown after Wikipedia in eight languages and the fan
wiki: blank, "not recorded".

## 2026-12-11 · Spelling variants as review candidates

**Decision.** For guest judges and lip sync artists without a Wikidata item, the review
queue also runs Wikidata's fuzzy full-text search ("Name~") and offers a person whose
label is a near spelling of the name: same number of words, at least 90 % alike
(`close()` in `tools/review/make_queue.py`). They are marked "≈ spelled …", come after exact
matches, pass the same age rule, and are never linked without an answer. Items described as
researchers or scientists (bulk imports) are never offered for a judge.

**Why.** English Wikipedia spells Luca Tommassini "Tomassini"; the prefix search only found
a businessman. At 85 % the fuzzy search offered three wrong people (Nicholas Hubbard for
Nicholas Huchard and the like); at 90 % none of those, while Tomassini/Tommassini is 97 %.

## 2026-12-11 · Kalle's Miss Congeniality answers from the app

Down Under 1: Anita Wigl'it, voted by her fellow queens on *Drag Race Yearbook* (June 2021),
counted under the "voted by the season's own queens" rule. The Switch 2, Down Under 2–4,
UK 4 and 5, Sweden 1 and Brazil 2: none (unofficial fan or magazine titles not counted).
Canada 7 (still airing) skipped. UK vs the World 1: a three-way tie, Cheryl Hole, Janey Jacké
and Jujubee, voted by their castmates on *Drag Race Yearbook*, not on the show; recorded as a
tie at Kalle's request, the answer's note saying it was a Yearbook vote (a Miss
Congeniality answer may name several queens: "id1,id2,id3"). Kalle's notes cite Google AI summaries; they are kept as given.

## 2026-12-11 · A footnote for Miss Congeniality given off the show

**Decision.** Seasons whose Miss Congeniality was voted off the show (after the season, on
*Drag Race Yearbook*, or never broadcast: Holland 1, Canada 1, Down Under 1, UK vs the World
1, Down Under vs the World 1) carry `seasons.miss_congeniality_note`, from a new `notes`
section of `errata.yml`. The site shows a "†" after the name (season tiles, the queens
table's badge, the franchise table) and the note in words below, not only on hover, so it
works on phones. The build warns if an answer sets a Miss Congeniality and no note exists.

## 2026-12-11 · "The show over time": filters and trend lines

**Decision.** The chart can show or hide each format, narrow to one franchise (those with
at least two seasons), and draw straight-line trends per format (least squares on the
premiere date, with the 95% band of the fitted line) and/or the yearly average. Trend lines
are on by default; the yearly average, formerly always shown, is now a toggle. Below the
chart, each trend in words: its value at the first and last season. A trend whose slope is
not clearly different from zero (|slope| under t × its standard error) is dashed and
called "a flat line fits about as well". No trend for under four seasons or under about
two years of spread. All in the browser (`web/js/overview.js`); parameters `tf`, `tfr`, `tl`.

**Why straight lines.** A trend line here is a description, not a model; a straight line
with its band is easy to read and honest about how little twelve years of a few seasons a
year can say. Smoothers (LOESS) would chase single seasons.

## 2026-12-11 · Charts on touchscreens

**Decision.** Tooltips work by tap: in `drTip` (shared by every chart), a touch on a mark
shows its tip, which stays until a tap elsewhere; marks that open a page (`tip.go`) do so on
the second tap, and the tip says "Tap again to …". With a mouse nothing changes. Charts
don't select text or show the long-press menu (`user-select: none`, `-webkit-touch-callout:
none`). The trend chart's dots get invisible 22 px hit areas.

**How it was checked.** Playwright with an emulated phone (touch) and a desktop (mouse):
first tap shows the tip, a tap on empty space closes it, a second tap opens the season, the
track grid's cells show tips; mouse hover and click as before.

## 2026-12-11 · On phones, table links open a summary sheet first

**Decision.** On touchscreens (`(hover: none) and (pointer: coarse)`), a season, queen or
franchise link in a table or a records list opens a sheet at the bottom of the screen: a
short summary (season: dates, winner, runner-up, Miss Congeniality with its footnote,
size; queen: seasons, best placing, wins, lip syncs; franchise: seasons, queens, latest
winner) and a large "Open …" button, plus Close (or a tap outside). With a mouse, links go
straight to the page. Summaries come from the loaded, spoiler-filtered data; with nothing
to summarise the link is followed. Tested with Playwright (phone and desktop emulation).

**Why.** In a dense table a tap meant to scroll or read often lands on a link; the sheet
makes that harmless and shows the essentials without leaving the page.

## 2026-12-11 · Networks: degrees of separation, the franchise web, a queen's lip sync web

**Decision.** Three network views, all computed in the page from the spoiler-filtered
`career_seasons` (cast rows only) and `lipsyncs`, so no new export:

1. *Degrees of separation* (Overview): two queens are one step apart if they were cast in
   the same season; a breadth-first search gives the shortest chain. It opens on the two
   queens furthest apart, and a footnote gives the network's shape: how many queens are
   linked, the average separation, and which seasons no returning queen links to the rest.
2. *How the franchises connect* (Overview): one dot per franchise (sized by its queens,
   coloured by format), a line where franchises share queens (width by count). A seeded
   force layout (`d3.randomLcg(7)`), so it looks the same on every visit; labels that collide
   try other sides and are hidden if none is free (the tooltip still names every dot).
3. *Her lip sync web* (Queens tab): her opponents around her, an arrow from winner to loser
   (thicker for more lip syncs; grey if they split or tied), and in a faint outer ring the
   queens those opponents faced.

**Options considered.** One force graph of every queen or every lip sync: a hairball, mostly
separate per-season clusters, and unreadable on a phone. Shared guest judges or songs as
networks: too few are shared across franchises to be more than a list.

**Choices worth a paragraph.** A lip sync link is drawn only between a winner and a loser, or
between two queens who tied; the two winners (or two losers) of a three-way lip sync didn't
beat each other, so they get no link. Separation counts any shared season, All Stars and
versus seasons included: those are what connect the franchises at all.

## 2026-12-11 · Lip sync web: a deeper red when the loss sent her home

**Decision.** In a queen's lip sync web, an opponent she never beat is drawn in a deeper red
(`--dr-sent-home`: #8e1416 on light, #b81f22 on dark) with an outline ring when one of
those losses eliminated her (`eliminated` in `lipsyncs`); other losses stay the usual red.
The tooltip says "she lost and was sent home". Lip syncs for your legacy on All Stars, and
other losses that don't eliminate, stay plain red.

**Why.** Kalle's suggestion: being sent home is a worse loss than losing a lip sync that
doesn't eliminate. The ring is there because a deep red is hard to see on the dark
background, and so the difference doesn't rest on colour alone.

## 2026-12-11 · A festive look, and the title "The Werkroom: Drag Race in Data"

**Decision.** Kalle asked for more festive colours ("it is a page about drag after all"):
hot pink and royal violet as accents with gold, a soft blush page in light mode and a deep
plum night in dark mode, a pride gradient under the top bar and above the footer, gradient
accents on tiles, the selected tab and buttons, a sparkle in the brand and favicon, and
Abril Fatface (a fashion-magazine Didone, SIL Open Font License, self-hosted in
`web/vendor/fonts/` with its licence) for headings and tile values.

The chart palette changed with it, but stayed validated (dataviz validator: lightness
band, chroma, adjacent colour-blind separation, normal-vision separation, contrast; light
against #ffffff, dark against #1b1320): violet, pink, gold, teal, orange, blue, plum, green.
Series 1, the "good" colour (a challenge win, a won lip sync), is violet rather than pink, so
it stays far from the red used for eliminations. The returns chart now colours All Stars
and versus as the format chart does (pink, gold), with blue for "both" (checked as a
triple). Buttons with white text use a deeper pink (#d4246f, 4.9:1), not the chart pink
(4.4:1).

The title is now "The Werkroom: Drag Race in Data" everywhere (page, citation, Zenodo, CSVW,
downloads), and the Overview heading shows it in full.

**Addendum (same day): shimmering metals.** Kalle asked for a shimmer on gold and other
metals. Gold, silver and bronze are metallic gradients (`--dr-metal-*`) with a light band
that sweeps across and then rests (`dr-sheen`), on decoration only: the brand's sparkle,
the heading underlines, and medal tiles, which `drTiles` dresses through an optional third
item: the season's winner (gold) and runner-up (silver), a queen's titles (gold) and her best
placement (gold, silver or bronze for 1st–3rd). With "reduce motion" set, nothing moves.
Data marks don't shimmer: a moving fill would pull the eye from the values.

## 2026-12-11 · Queens' faces, from Wikimedia Commons, with their credits

**Decision.** Kalle asked for queens' faces in little circles. Each queen's Wikidata item
may name a picture (P18) on Wikimedia Commons; the build looks these up (`wikidata.images()`,
cached weekly) with a 250 px thumbnail, the author and the licence, into a new table
`queen_images` (390 queens; all freely licensed, mostly CC BY 2.0 and CC BY-SA 4.0: see
`report.json` `queen_image_licenses`). The site shows them in circles: large on her page,
with a credit line (author, licence, file page), and small in the lip sync web, the
degrees-of-separation chain and the phone popup, each with the credit in its tooltip.
Winners get a shimmering gold ring; queens without a picture get their initials.

**Options considered.** Hosting copies of the images in the repo (no: they're not ours to
relicense, and the dataset is CC BY-SA while many photos are CC BY or other licences); face
crops from a face detector (no: heavy, and cropping is a modification some licences ask to be
noted); the fan wiki's images (no: mostly screenshots of copyrighted TV, not freely licensed).

**Why this way.** The thumbnails are served by Wikimedia itself (hotlinking thumbnails is
allowed and expected), so the repo holds only links and credits. Attribution: CC licences
ask for credit "reasonable to the medium"; the full credit is on the queen's page and in
every picture's tooltip, and the footer says where photos come from. A Commons author given
only as a web address (often a Flickr profile) is shown as its user name, linked. Tracking
parameters Commons adds to thumbnail URLs are dropped. The circle crops to the upper part of
the picture (`object-position: 50% 18%`), where faces usually are in full-length runway photos.

## 2026-12-11 · A theme button: Auto, Light, Dark

**Decision.** A button in the top bar cycles Auto (follow the device) → Light → Dark; the
choice is kept in this browser (`localStorage` "dr-theme"; Auto is the default and is stored
as nothing). A small script in `<head>` sets `data-theme` on `<html>` before the page is
drawn, so there's no flash of the wrong theme, and follows the device while on Auto. The dark
tokens moved from a `prefers-color-scheme` media query to `:root[data-theme="dark"]`, so
there is one copy of them; runtime.js re-reads the chart colours and redraws on
`dr-themechange`. On phones the button shows only its icon.

**Why.** Kalle asked for a switcher. Without JavaScript the page stays light, but the
dashboard needs JavaScript for everything else anyway.

## 2026-12-11 · "Every winner" gallery; joint winners named in the seasons export

**Decision.** The Overview gets a gallery of every crowned queen (faces in gold rings, newest
first, the newest 18 with a button for all), read from `season_records` so All Stars 4's two
winners both appear. Building it showed that `web/data/seasons.json` had no winner for All
Stars 4 (its `winner_queen_id` is null because two queens won), so its season page said
"Still airing". The export now names joint winners ("Monét X Change, Trinity the Tuck");
`winner_id` stays null for them, as in the `seasons` table. Short season tags ("US 6", "UK vs
the World 1") now come from one shared helper (`drFranchiseShort`, `drSeasonTag`).
## 2026-12-11 · A share card (og:image)

**Decision.** Links to the site now show a 1200×630 preview card (`web/og.png`, with Open
Graph and Twitter tags): the title in Abril Fatface, the pride stripe, a gold sparkle and a
one-line description. It has no numbers (so it never goes stale) and no photos (which would
need credits a preview can't carry). Its source is `tools/share-card/card.html`; re-render
with `tools/share-card/render.py`.
## 2026-12-11 · Accessibility check: axe, plus contrast computed by hand

**What was checked.** axe-core (4.14) on every tab in light and dark mode: no violations. axe
can't measure contrast over the page's background glow (a gradient), so contrast was computed
for every text colour on every background (page, glow at its strongest, panel, popover).
Body text, muted text and links pass 4.5:1 everywhere (muted on the light glow is the
lowest, 4.52). The gradient text did not: in dark mode the brand (pink 3.95, violet 3.52) and
the end of the page titles (violet 2.98 on the glow) fell short.

**Decision.** Text gradients get their own tokens, `--dr-ink-accent` and `--dr-ink-accent-2`
(light #b81d5f / #6d33d9, dark #ff5fa8 / #b48cff), all at least 5:1 on the glow; the button
accent stays as it was (white text on it is 4.9:1).

**Left as is.** Chart marks respond to pointer and touch, not the keyboard; every chart has
a text description (aria-label) and most have a table or text list beside them.
## 2026-12-11 · Photos for queens Wikidata has none for: picked by hand from Commons

**Decision.** 412 queens have no picture on Wikidata. For those with their own category on
Wikimedia Commons (a subcategory of a franchise's "contestants" category, or a category of
her exact name filed under drag queens or Drag Race; photos also one level down, as they're
often filed by event), the review app shows up to 8 photos (kind `queen_photo`, 38 queens
now), and Kalle picks one or "none". The build looks up the chosen file's thumbnail, author
and licence (`wikidata.files()`, cached weekly) and adds it to `queen_images` with
`source = "reviewed"`; Wikidata's picture always wins when there is one.

**Options considered.** Picking automatically (the first file, or the largest): no, a
category holds crowd shots, out-of-drag photos and other people, and a wrong face on a
queen's page is worse than none. Adding the picks to Wikidata (P18): that's an edit to a
shared database, for Kalle to choose to do, not something the build should do. Matching
categories by name alone: half the hits were other things (Category:Milan, Category:Gravy).

## 2026-12-11 · The selected tab is a pill, not an underline

**Decision.** The selected tab's gradient underline sat 3 px above the pride stripe under the
top bar, so two lines showed. The selected tab is now a soft pink pill (15% accent with a thin
ring; hover a fainter one); the bar keeps its height and the pride stripe is the only line.
## 2026-12-11 · Search queens by description, with rules and not AI

**Decision.** The Queens tab's search box also takes a description: "won 4 challenges and lip
synced to Britney", "runner-up on All Stars", "sent Vanjie home". `web/js/ask-engine.js` reads
it with fixed rules: the text is normalised (number words to digits, "lip-synced" to one
word), the names the data knows are found in it (queens, songs, artists, seasons,
franchises, with aliases such as "UK 2", "AS7", "Down Under"), and phrase patterns around them
become conditions, shown as chips that can be switched off. Words no rule recognises are
reported ("Not understood, so left out: …"), never guessed. A plain name still finds the queen.
The question lives in the URL (`?tab=queens&find=…`), so a search can be shared.

**Options considered.** A language model: no; it would need a server or a key, cost money
per question, and could answer wrongly and confidently. A form of dropdowns: exact, but slow
to use for the way people actually ask. Rules with visible chips keep the typing of a chat and
the honesty of a form: you see exactly what was understood.

**Choices inside it.** A plain number means exactly that many ("won 4 challenges" = 4;
"at least 4" and "4 or more" say otherwise). Counts are summed over the seasons the sentence
names, or over every season. Short or everyday names (the songs "Hot", "Try", "If"; "us" as in
"tell us") count only where the sentence makes them a name ("lip synced to Hot", "on US").
Hidden (spoiler) seasons are left out, as everywhere. `tests/test_ask_engine.py` checks a
dozen questions against the rows directly.

## 2026-12-12 · The search reads "won a lip sync against …" in more forms

**Decision.** "Won a lip sync against X" now also works when X is a first name two to four
queens share ("against Alyssa": Alyssa Edwards or Alyssa Hunter, said so on the chip; such a
name counts only after a word like "against" or "beat", so a bare "Alyssa" is still a name
search), with a count ("won 2 lip syncs against Jujubee"), with several queens ("against A
and B": each one), and with a kind of opponent ("against a winner", "lost to a runner-up":
a queen with that placing in any season). A trailing "in a lip sync" is part of the phrase.

## 2026-12-12 · Short queen names need a queen's context; deploys name scripts by commit

**Decision.** A short one-word name (under six letters, like "Jinkx") is read as a queen after a
word that makes it one ("against", "beat", "to", "by", …) or when it is the whole search; a
short song or artist name still needs a lip sync context ("lip synced to Toxic"). Before, a
short queen name needed the song context too, so "against jinkx" was not understood. "The
winner of UK 1" / "a runner-up of US 5" as an opponent counts that placing in those seasons
only. The deploy adds `?v=<commit>` to every script and stylesheet URL in index.html.

**Why.** Testing the new questions on the live site turned these up. GitHub Pages lets browsers
keep each file for 10 minutes under the same name, so right after a deploy a browser could run
the new page with an old search script; a name per commit keeps page and scripts in step.

## 2026-12-12 · The search answers in a sentence, and ranks, counts and corrects names

**Decision.** The search box takes questions, not only descriptions, and answers first in a
sentence with the queens named as links ("<queen> has the most challenge wins: <n>.
Next: …"; "<n> queens won their season, with no challenge wins: …"). New kinds of question:
superlatives (most/fewest of challenge wins, lip syncs won, lost or in all, times in the
bottom, highs, lows, seasons, franchises, titles; the youngest/oldest; the first/most recent,
by finale date), summed over the seasons the question is about, so "the youngest winner" is
her age the season she won; "how many …"; a fact about one queen ("how many challenges did
Jinkx win?", "where did Bob place?", "how old was Jinkx?"), answered from her seasons with her
card; negation ("never won her season", "didn't make the top 3", "wasn't Miss Congeniality");
titles and repeated places ("won twice", "placed 2nd twice"); the other way round ("who did
Bob send home?", "who did Alyssa lip sync against?"). Ties share a place (#2, #2, #5).

A name nothing else understood is matched against queens' names: one letter off (two for
nine letters or more), or the start of just one queen's full name ("bianca del ri"), and only
when one queen is the closest. The page says what it read ("Read “jinx monsoon” as Jinkx
Monsoon"). A queen's first name of three or four letters ("Bob") is hers when no other queen
has it, after a word that makes it a queen.

**Why.** To feel like asking rather than filtering, while staying fixed rules: the same
question always gets the same answer, the chips still show how it was read and can be
switched off, and the note says it is not AI. The answer sentence is built from the chips'
own wording, so it can't claim more than the rules found.

## 2026-12-12 · The search reads episodes and hometowns

**Decision.** The site gets `data/episodes.json` (title, air date, main challenge, its kind and
the guest judges of each episode), and `season_records` gets the queen's hometown as billed
that season. The search uses them with the per-episode placements it already had
(`track_records`): a kind of challenge ("won Snatch Game", "in the bottom in a Rusical"), an
episode ("went home in episode 3 of UK 2", the premiere, the finale, her first episode), a
guest judge ("won a challenge judged by Lady Gaga"), runs ("won 3 challenges in a row", "back
to back bottoms"; main-challenge wins only, not the crown), lip syncs in an episode, double
shantays and sashays, quitting, disqualification and coming back in the same season, and
"main season" (a country's own show, not All Stars or a versus season). Superlatives can be
counted per season ("the most challenge wins in a single season") and by kind ("won the most
Snatch Games"). A hometown is matched on any of its parts ("from Texas", "from Seattle").
Questions about one queen gain her episodes ("how did Jinkx do in Snatch Game?", "which
challenges did Jinkx win?", "when did Alyssa Edwards go home?"), her hometown, episodes lasted
and times safe.

**Why.** Episode questions are most of what fans ask. The kind of challenge is the build's
keyword heuristic (`dragrace/challenges.py`), so the page says so whenever a question uses
one, and each card names the episodes that were counted, so a misfiled challenge is visible.
Words for kinds of challenge ("snatch") are never read as a queen's nickname.

## 2026-12-12 · The search box suggests questions as you type

**Decision.** The Queens search box drops the browser's datalist of names for its own list
(an ARIA combobox: arrow keys, Enter, Escape, click). As you type it offers queens whose name
starts with it (picking one opens her page) and questions: about a name in the text (a queen,
season, franchise, song, artist, hometown, guest judge or kind of challenge, from fixed
templates), ways to narrow what is typed when it already reads as a question ("… and won the
season", "… on All Stars", "how many queens …"), and general questions containing the words
typed. Each shows how many queens it finds, or "answer"/"ranked". `drAsk.suggest` makes the
list in the engine.

**Why.** A question box only helps if people know what it can answer. Every suggestion is put
through the parser before it is shown, and dropped if any word is not understood or (for a
plain search) it finds no queen, so picking one always gives an answer; the test checks that
for a range of inputs and that the counts match the search.

## 2026-12-12 · Questions to start from in the empty search box

**Decision.** Focusing the empty Queens search box opens the suggestion list under "Try
asking": three fixed questions (the most challenge wins, the youngest winner, Snatch Game and
the crown) and four that change with each visit, picked with a seed the page draws once per
load: one about a winner, one about one of the six most recently finished seasons, one about
a kind of challenge and one general question. They go through the same check as every
suggestion (read in full, with an answer; a queen's episode question only if she had such an
episode).

**Why.** The empty box is where people don't yet know what to ask. A few varied, real
questions show the range better than a fixed list, and the fixed three keep the best ones
always there. The engine takes the seed, so tests can check fixed seeds.

## 2026-12-12 · Random questions, answered, on the Overview

**Decision.** The Overview gets a section "Ask about the queens" before "Every winner": six
questions drawn at random (the same starters as the empty search box, but none fixed: one of
the three standing questions, two about winners, one about a recent season, one about a kind
of challenge, general ones), each shown as a card with the search's written answer, linking to
the full result on the Queens tab; "Other questions" draws new ones, and a box sends your own
question to the Queens tab.

**Why.** The Overview is where most visitors land, and the search sits two tabs away. Showing
answers, not just questions, makes the point at a glance that the data can answer things, and
a fresh draw each visit makes the page worth a second look. The cards reuse the engine
unchanged, so whatever a card says is exactly what the search says.

## 2026-12-12 · One question of each kind in a set of starters

**Decision.** The starters (the Overview's cards and the empty search box) keep one question
per *shape*: the parser's reading with the names taken out. Questions about one queen are
grouped by what they ask (her lip sync opponents, her Snatch Game, …), rankings into "the most
…" of any count and "the youngest/first" by age or date, and searches by their kinds of
condition ("won a roast and won the season" and "won a ball and won the season" are one shape).
Spare general questions fill the places of those dropped.

**Why.** Random picks gave sets such as "Who did Jimbo lip sync against?" next to "Who did
Jinkx Monsoon lip sync against?": two cards that show the same thing. Taking the shape from
the parse, not from the template text, also catches near-twins from different lists ("Who won
the most challenges?" and "Who won the most Snatch Games?").

## 2026-12-12 · The search reads the models too

**Decision.** The search answers from four model outputs, loaded in the background (the
search does not wait for them): lip sync strength (Bradley–Terry; the 179 ranked queens),
the challenge model's 25 strongest queens, the placement model's favourite after each episode
(the highest chance to win; "favourite going into the finale" is the last prediction
episode), and its biggest comebacks (the `upsets` list the Models tab shows). Rankings by a
model say so in a note after the answer. Lip sync strengths sit within a few hundredths of each
other under the model's prior, so the answer ranks by strength but shows each queen's record.

**Why.** "Who's the best lip syncer?" and "Was she the favourite?" are the questions fans ask,
and the site already has the answers on the Models tab. Season-level questions (cast sizes,
seasons with ties) stay out: the search finds queens.

**Also.** A ranking with a season named ("the most challenges on UK 2") counted every season
of the queens on it; it now counts the named seasons only.
## 2026-12-12 · The tab row scrolls; the selected tab gets a bar; cards explain on hover

**Decision.** The tabs keep their right alignment through the first tab's auto margin, so a
row too long for the screen starts at the left and scrolls (fades mark the side with more).
The selected tab drops the pill for a short accent bar under its word, inside the tab, clear
of the pride stripe. Card text is not selectable. On desktop, pausing on a queen, season or
franchise linked in a card shows its facts (the same ones phones get in the tap sheet), the
headline tiles say what they count, and a question card unfolds its whole answer.

**Why.** At widths between phone and desktop the first tabs were cut off and could not be
reached. The pill read as a button outline; the bar is quieter. Cards are for reading at a
glance, and the hover gives what a glance leaves out without a click.

## 2026-12-12 · The menu in two groups, and the search in the bar

**Decision.** The tabs read Overview · Franchises · Seasons · Queens, a thin divider, then
Models · What if? · Data: browsing from the whole show down to one queen, then the analysis
and the downloads. The search leaves the Queens tab for the menu bar, as a button "Who was the
queen who…" (just "Ask" on narrower screens) that opens a panel under the bar with the
suggestions; "/" opens it from anywhere. A question opens its answer on the Queens tab, which
now heads it with "You asked …", Edit and Clear.

**Options.** Kalle chose this over three menus (Explore ▾, Models ▾) and a separate Ask tab,
and asked for the search in the bar, named in the show's voice.

**Why.** The old order mixed browsing and models (What if? sat between Seasons and Queens). The
search answers questions about every part of the show, so it belongs to no one tab; in the bar
it is one keystroke from anywhere, and the Queens tab is left for the answers and her page.

## 2026-12-12 · Roles: who a queen played

**Decision.** A new table `roles` (season, episode, queen, role, the role's Wikipedia page)
from the plain lists in Wikipedia's episode summaries: "Alaska as [[Lady Bunny]]". It is kept
general: Snatch Game's celebrities and the parts in acting challenges and Rusicals come from
the same pattern, and `episodes.challenge_type` (or the `snatch_game` view) tells them apart.
A list item counts only when the name before " as " is one of that season's queens. Two
characters in one item ("Prince and The Lady Chablis", All Stars 7) are two rows; notes in
brackets are left out of the role.

**Coverage.** 76 of 84 Snatch Game episodes; the rest (some newer non-US seasons, All Stars 8
and 10) have no list on their page. Absent, not zero: the search says a queen "has no Snatch
Game role in the data shown".

**Search.** A role's name is a name the parser knows unless a queen, song, artist or judge has
it; the role rules accept those too ("who played Cher": Cher the artist), and a short name
counts after a role verb. "Who did X in Snatch Game?" reads X as a queen when she played
Snatch Game herself, otherwise as the character.

## 2026-12-12 · Previous and next queen

**Decision.** A queen's page opens with a bar: the previous and next queen, with faces, and
an order switch, A–Z (every queen, wrapping round) or "Her season" (the cast of her latest
season, or the season in the URL, in finishing order, ending at the winner and the first
out). The arrow keys step through the same order. The examples line above her page went; the
search is in the menu bar now.

**Why.** Kalle asked for an easy way from queen to queen, and for her page to stand apart
from the search. A–Z is the predictable walk; a season's cast in placing order is the
interesting one, and keeping the season in the URL stops the walk jumping to another cast
when a queen has a later season.

## 2026-12-12 · Context under the numbers; a random queen

**Decision.** Every tile with a raw number gets a short line under it saying where the number
stands. A queen's counts are set against all queens: her rank when she is near the top ("joint
6th of 779 queens"), the share who share it when it is the lowest value ("as for 72% of
queens"), and otherwise the median. A franchise's counts are ranked among franchises, and a
season's lip syncs are set against the other seasons of its franchise. The Overview's totals
are given as rates or breakdowns: seasons a year, countries, queens who came back, ties.
Ratios ("1.0 an episode") are given where a rank would say little.

**Why.** Kalle found the bare numbers hard to read: "7 challenge wins" means little unless
you know that puts her 6th of 779. A middling rank such as "412th" reads worse than the median
it sits near, so ranks are kept for the top.

**Random queen.** With no queen in the URL, the Queens tab picks one at random each visit,
among queens with a photo (a page without one looks broken as a landing page). The pick holds
for the visit, so moving between tabs doesn't change her.

## 2026-12-12 · Accessibility pass

**Decision.** Checked with axe-core over every tab and the new views (an episode, a comparison,
a season question, a table of queens, the search panel), in light and dark, at desktop and
phone widths, plus by keyboard. The hover cards, which add context for a mouse, now also show
on keyboard focus and are announced as their link's description; the overview tiles that carry
a hint are focusable for that. A box that scrolls sideways is made focusable, and named after
its table or section, only while it overflows and has nothing inside to focus (on a desktop the
tables fit and stay out of the tab order).

**The map's dots are not focusable.** Hundreds of dots in the tab order would make the page a
chore to cross; the lists under the map (commonest hometowns, countries) are the keyboard's and
screen readers' way to the same facts, and the map itself is an image with a summary.
## 2026-12-12 · Share cards: a page per queen and season

**Decision.** A link to a queen or a season should preview as that queen or season, not as the
site. Previewers don't run JavaScript and the site is one `index.html` with a query string,
so each queen and season gets a small static page (`web/share/q/<queen_id>.html`,
`web/share/s/<season_id>.html`) with its own title, description and card, which sends readers
on to the real page at once (a meta refresh and `location.replace`; its canonical link is the
real page). The share button gives that page's link; an episode or a search answer shares its
own link, with the site's card.

**The cards.** 1200×630, drawn with Pillow (not a browser, so the daily refresh can redraw them
without Chromium) in the site's display face and a flat palette quantised to 64 colours: about
20 KB each, 15.6 MB for all 894. No photos, which would need their credits on the image. A
card is rewritten only when it changes, so the refresh doesn't churn them.

**Spoilers.** As on the site, results of a season still airing or ended in the last 14 days are
left out of its card and its queens' cards ("results hidden"). The refresh counts a changed card
as a change, so cards are redrawn when the results become public even if no data row changed.

**Considered.** Generating the image in the browser on demand (a previewer never would run it);
an image service (outside the static site); cards only for winners (a share button that
previews well for some queens and not others).
## 2026-12-12 · A map of hometowns

**Decision.** Each hometown, as billed on a queen's season, is placed by its Wikidata item's
coordinates (P625) and given its current country (P17, ended statements left out); a new table
`places`. Wikipedia links a place only at its first mention, so a quarter of the hometown cells
had no link (New York City 37 times, Los Angeles 28, Toronto 19): those take the item linked for
the exact same text elsewhere, and a text never linked anywhere is looked up as a Wikipedia
title and kept only if Wikidata says it is a place. All 1,069 appearances are now placed; the 65
hometown texts resolved without a link were checked by eye.

**The map.** A dot per place, its area by the number of queens (a queen billed from two places
counts at each, so the dots add up to more than the queens), on Natural Earth's 1:110m
countries (public domain, via world-atlas). The view zooms to the Americas, Europe, or Asia and
Oceania. The same places are listed under the map (the ten commonest hometowns, and countries),
so the map is not the only way in. A dot opens "queens from …" in the search, whose count can
differ by a queen or two: the search matches the text of the hometown, the map its item.

**Caveat.** A hometown is what the show billed, often the city a queen lives in when cast rather
than where she grew up; the map says "hometown as billed".
## 2026-12-12 · Episode pages

**Decision.** An episode's page lives inside the Seasons tab (`?season=us-05&episode=5`),
replacing the season's page below the picker, rather than as a tab of its own: an episode
belongs to its season, the picker and the spoiler gate stay in reach, and the URL still links
straight to it. It shows the air date, the kind of challenge (read from its description; "other"
isn't shown), the main challenge, the guest judges, every queen's placing grouped best first
with the character she played (Snatch Game, acting parts), and the lip sync. It is built only
from tables already exported (`episodes`, `track_records`, `lipsyncs`, `roles`), so it needs no
new export. The guest judges are as Wikipedia lists them. (US 5's Snatch Game lists "Downtown Julie
Brown, Julie Brown": not a duplicate, but the two Julie Browns, judging together as a joke;
checked 2026-12-12, it is the only such pair.)
## 2026-12-12 · The search answers questions about seasons, and compares two queens

**Seasons.** A question whose subject is a season ("which season", "seasons with", "the
biggest cast") and that names no queen, song or judge is read as a question about seasons:
ranked by a season's own numbers (cast, episodes, lip syncs, ties, lip syncs of three or more,
returning queens, average age, the winner's challenge wins, date) or picked by them (a tie, a
lip sync of three or more, the favourite after episode 1 lost or won, the winner never won a
challenge or was never in the bottom, still airing). "Who won the most challenges in a single
season?" stays a question about queens: a "who" makes it one. The answer is a sentence and a
table of the seasons, sortable.

**"The favourite lost."** Read from the frontrunners model: the queen with the highest chance
to win after the season's first episode. That is an early and weak favourite; 60 of the
seasons' favourites so defined did not win. The sentence says "the favourite after the first
episode" so it isn't read as the favourite going into the finale (which the queen questions
already cover).

**Two queens.** "X vs Y", "compare X and Y", "who is better, X or Y" show them side by side:
seasons, titles, best placement, challenge wins, highs, safes, lows, bottoms, lip syncs, lip
sync strength, Snatch Game characters, age; the better of the two is marked where "better" is
plain (more wins, fewer bottoms), not for seasons or safes. A sentence says where they met and
any lip sync between them. "X and Y" alone still finds the two queens, with a link to compare.

**Tables.** A list of queens can be shown as a table instead of cards (`?fview=table`), with
the ranking's value, seasons and placings, wins, bottoms and lip syncs; sortable by any column.

## 2026-12-13: Stories are worked out in the page, not written once

**Decision:** the Stories tab's walkthroughs ("Do frontrunners win?", "The most dominant
winners", "Lip sync for your life") compute every number from the datasets the page has loaded,
and their sentences are templates around those numbers. A story copies as Markdown, with links,
as the start of a blog post.

**Options:** stories written once as prose with fixed numbers (better writing, but out of date
after the next finale, and they would leak results hidden as spoilers); numbers from
`output/analysis/*.json` (true for one build only).

**Why:** the site changes every week a season airs, and the spoiler rule says anything summed
across seasons is summed in the page. Templates keep the stories true; the Markdown copy is
where a person's writing starts, and numbers quoted in a post should still be checked against a
fresh build (CLAUDE.md).

**Consequences:** ties are named rather than one queen picked ("4 share the record of 5 challenge
wins"); the one judgement in the text ("one episode says a good deal") is backed by a number
worked out beside it (the chance of a queen picked at random, from the cast sizes).
## 2026-12-13: Share cards wrap rather than overflow; the review app spot-checks them

**Decision:** a card's title or number-box value that won't fit on one line at the old smallest
size goes on two lines (split where the longer line is shortest), and the summary line moves
down to make room. Cards that fitted before are left byte-for-byte as they were. Every run lists
cards that still may not read well; the review app shows those and a fixed spot check.

**Options:** shrink further (unreadable in a small preview); cut with "…" (loses a winner's
name); check all 894 cards by eye (too many, and they change daily).

**Why:** the automatic check found what a look at a few cards had missed: 12 season cards ran
off the edge. A spot check covers what a program can't judge (does "Kornbread "The Snack" Jeté"
look right?).
## 2026-12-13: Song and artist pages: a song is its title and its lead artist

**Decision:** a song's page (`?song=`) gathers the lip syncs whose title and lead artist (the
first name in the credit) match, after removing accents, case and punctuation. An artist's page
(`?artist=`) gathers every lip sync whose credit names her, wherever she is in it.

**Options:** the credit as written (splits "Adrenaline" by "RuPaul" from "RuPaul ft. Myah Marie",
and "Celine" from "Céline Dion"); the title alone (merges different songs: "Green Light" by Lorde
and by Beyoncé, "Physical" by Olivia Newton-John and by Dua Lipa).

**Why:** of 20 titles with more than one credit, the lead artist keeps apart the 14 that are
different songs or covers and joins the 6 that differ only by a featured singer, a fourth name
or an accent (Geronimo, Born Naked, Adrenaline, Lady Marmalade, and two Céline Dion songs).
Left apart: "P!nk" and "Pink" on Lady Marmalade (both lead with Christina Aguilera, so it is one
song page, but Pink has two artist pages).

**Consequences:** a cover is a separate song ("Holding Out for a Hero" by Bonnie Tyler and by
Adam Lambert); the songs table on the Overview groups songs the same way.

## 2026-12-13: Official YouTube videos, linked by their titles

**Decision:** link videos from the show's official YouTube channels (RuPaul's Drag Race,
WOWPresents, Drag Race On Crave, Drag Race España, and VH1 and MTV where the video is about
Drag Race), matched to queens, seasons, episodes and lip syncs by reading their titles. Links
only, never embedded players. Every upload is fetched through the YouTube Data API (about 430
units the first time, a few a week after; the free quota is 10,000 a day) and kept in
`cache/youtube/`; the matches go to `web/data/videos.json`.

**Options:** a "Search YouTube" link on every lip sync (no fetching, but no verified clip, and it
can land on fan uploads); fan channels, which hold far more lip syncs (taken down often, and not
ours to send readers to); embedding (loads YouTube and its cookies on every page).

**Matching:** a queen by any name she competed under (a name two queens share is skipped; a
one-word name only as written as a name, so "Jan" the queen but not "FRIDAY JAN 8"); a season
by its franchise's words and number ("All Stars 7", "S12 E1"); a lip sync by its song and one of
its queens, its artist and a queen in a lip sync title, or two of its queens in a lip sync title,
best evidence first. "Living for the Lipsync" (a commentary series) is not a lip sync, and
"RuPaul's Drag Race" in a title is not the artist RuPaul. A sample of 40 lip sync matches read
by eye had one error, fixed (a queen named Cheryl taken for Cheryl the singer).

**What there is:** 21,310 uploads; 7,939 name a queen or a season; 219 of the 1,047 lip syncs have
an official clip (the channels post clips of recent US seasons mostly). Other franchises'
broadcasters have no official channel found (BBC Three included); much of theirs is on WOWPresents.

**Spoilers:** every row has a season_id, so the page's spoiler filter hides it with its season.
A video naming a queen but no season gets the season she was on when it was published (or her
next, for a video from before it aired); only videos whose season is certain are listed on the
season's page.

## 2026-12-13: A settings dialog, a spoiler banner you can put away, a menu button on phones

**Decision:** the theme button becomes ⚙ Settings, a small dialog (not a tab) holding the colour
theme, the spoiler choice (hide, or show everything; seasons shown one at a time can be hidden
again) and the spoiler banner. The banner is now a large card at the top of every page while a
season is hidden or just shown. "Got it" puts it away for 30 days, or until the set of airing or
just-ended seasons changes, whichever is first; the dialog can bring it back. All of it is kept in
the browser (localStorage), never in the URL. Below 700 px the tabs fold behind a ☰ button and the
logo stays.

**Options:** a Settings tab (rejected: three settings, and a tab sits among the content); a banner
that can never be dismissed (Kalle wanted to click it away); a dismissal that lasts forever (a new
season would then go unannounced).
## 2026-12-13: The Queens tab opens on an index, not a random queen

**Decision:** with no queen chosen, the Queens tab shows an index (like the Seasons and
Franchises tabs' own pages): a "random queen" button, a form to compare two queens, every queen
A to Z (one letter at a time, filtered by franchise), and "Queens with the most seasons", which
used to sit at the foot of every queen's page. Each queen's page links back ("All queens") and
has its own "Compare with another queen".

**Replaces:** the random queen on arrival (2026-12-12, above); kept as the button. Kalle's
reasoning: the table belonged to no particular queen, and the tab should follow the structure of
the others.

## 2026-12-13: Zoomable maps, without trapping the page's scroll

**Decision:** the hometown maps zoom and pan (d3.zoom, 1× to 24×; dots keep their size on screen).
Mouse: drag, double-click, and Ctrl/⌘ + scroll; a plain scroll scrolls the page and shows a hint.
Touch: two fingers pinch; one finger pans only once zoomed in. Buttons +, − and Reset (back to the
chosen region). The region buttons animate the same zoom.

**Why:** a map that takes every scroll or swipe traps readers scrolling past it, the commonest
complaint about embedded maps; Ctrl + scroll and two-finger pinch are the conventions people know
from other maps.

## 2026-12-13: Share cards for comparisons, for pairs who lip synced

**Decision:** a card and share page for each pair of queens who lip synced against each other
(1,086 pairs outside the spoiler window), at `share/c/<a>--<b>.html`, ids in alphabetical
order: both names, their seasons, seasons/titles/challenge wins/lip syncs won side by side, and
their head-to-head ("Head to head in lip syncs: 2–1", or "neither beating the other" for ties).
On a comparison, the Share button asks (one HEAD request) whether the pair has a card and shares
it if so, otherwise the plain link, so a shared link never 404s.

**Options:** every pair (impossible on a static site: millions); pairs who shared a season (about
13,000 cards, ~300 MB); a card drawn in the browser (link previews are fetched by servers that
don't run JavaScript). Lip sync pairs are the natural "vs", they are where the "Or try" pairs on
the Queens index come from, and they cost 29 MB.
## 2026-12-13: Guess the queen

**Decision:** a game on the Queens index. A queen is picked at random (from every franchise, or
one, remembered in the browser) and up to eight clues are shown one at a time, hardest first:
the year she first competed and how many seasons, her country, her record (wins, bottoms, lip
syncs), her best finish or crowns, a character she played, her hometown, her seasons, her
initials. A wrong guess or "Another clue" shows the next; points are the clues left unused plus
one. Names are compared without case, accents or punctuation; the input suggests every name, not
just the pool, so suggestions don't give the answer away. A running tally stays in the browser.

**Spoilers:** the clues come from the spoiler-filtered rows, so a queen only on hidden seasons
is never picked, and a hidden season adds nothing to anyone's clues.
## 2026-12-13: Replay the season

**Decision:** a section on each season page with a slider (and Play) over its episodes. Each step
shows the cast after that episode: the queens still in, ordered by their record so far (wins,
then highs, then fewest bottoms and lows), and those who went home below, latest first. Rows keep
their element and slide to their new place (no motion with reduced motion). A line says what the
episode did ("Alyssa Edwards won the challenge; Honey Mahogany and Vivienne Pinay went home"), read
out by screen readers. It reads the spoiler-filtered track records, so a hidden season has nothing
to replay; it starts at the last episode, the same state the track record already shows.
## 2026-12-13: Queens with a record like hers

**Decision:** each queen page lists the six queens whose runs look most like hers. A run is six
rates from `season_records`, summed over her seasons: wins, highs, lows and bottoms per episode,
how far she got for her cast's size (1 for a winner, 0 for first out, averaged over seasons), and
her share of lip syncs won (with one win and one loss added, so 1–0 isn't 100%). Each rate is
divided by its spread across queens, and the nearest are by plain distance. Queens with fewer than
three episodes are left out (too little to compare). Computed in the page, so spoiler-filtered.
Each match says the measure they're closest on and the one they differ most on.

**Why this and not more:** it's transparent (six numbers anyone can check), and it says "records
only, nothing about the drag" on the page: two queens with the same track record can be nothing
alike, and the page shouldn't pretend otherwise.
## 2026-12-13: A what's-new feed that never spoils

**Decision:** an Atom feed (`web/feed.xml`) with one entry per refresh that added something: new
seasons, episodes (with their titles), lip syncs (counted), a season's finale being in, and new
videos (counted by season). It never names a queen, a winner or an elimination: a feed reader
can't apply a reader's spoiler settings, so the entries only point to the site, which can.
`tests/test_feed.py` fails if an entry names any queen.

**Options:** a full changelog with results (rejected: spoils airing seasons for every subscriber);
results only for seasons outside the spoiler window (rejected: readers behind on a season are the
ones a feed reaches, and the "haven't seen" list lives in their browser).
## 2026-12-13: Load only what a page shows

**Measured first** (compressed data on arrival, phone): the Overview 414 KB, a queen 508 KB,
a season 611 KB, the Queens index 508 KB. The code, CSS and fonts are another ~240 KB, mostly
d3 (90 KB) and the search engine (31 KB), left as they are.

**Decision:** four changes, each from a measured cause.
- The videos (255 KB) are one file per season plus an index of the seasons whose videos name each
  queen (hosts and judges are named outside their own seasons: 1,518 mentions).
- The search index asks for its five model datasets (250 KB) only when a question is answered or
  the search is open; the Overview's starters and the season pages' judge links don't need them.
- The queen page's draws do nothing without a queen, so the Queens index loads only its own data.
- `<section data-lazy>` draws when it comes within about a screen of view, judged once no dataset
  is loading (before then the page is short and everything looks near). Used for the season
  page's favourites chart (121 KB).

**Result:** the Overview 256 KB, a queen 333 KB, a season 244 KB, the Queens index 98 KB.

**Found on the way:** the video matcher was not deterministic (franchise words of equal length
were tried in set order, which changes per run), so 11 videos flipped between runs. The US show's
words now come last ("RuPaul's Drag Race" is in nearly every title as branding), which also moved
83 videos from a US season to the All Stars season their titles name ("All Stars 10 Episode 1" had
been US 10). One video ("All Stars 5 Queens Pick Their Favorite Season 12 Looks") no longer links.
## 2026-12-13: Seasons you haven't seen yet

**Decision:** besides the automatic rule (airing, or finale in the last 14 days), readers can list
seasons they haven't seen; those are hidden whatever their dates, by the same filter, so nothing
from them reaches any count or page. Adding a season can take the later seasons of the same series
with it (by premiere date, within the id's series: `uk-`, `us-as-`…), since being behind usually
means the latest seasons. "Show them" on the banner reveals only the airing seasons; "Show every
season" on a gate clears the list too. Kept in the browser (`behind` in `dr-spoilers`), never in
the URL. `tests/test_spoilers.py` checks a listed season leaks nowhere.
## 2026-12-13: A browser smoke test on every pull request

**Decision:** `tests/smoke/smoke.py`, run by `.github/workflows/smoke.yml` on pull requests that
change `web/`, opens every tab and the main pages (a queen, a season, an episode, a comparison, the
search, Settings, the phone menu) at 390 px and 1200 px, light and dark, and fails on any console
error, a page wider than the screen, or an axe-core violation.

**Why:** in one day, four bugs reached Kalle's eyes that this would have caught: labels under the
track-record cells, a zoom that stopped, a page 4 px too wide, a contrast failure. The pytest suite
checks the engines and the data, not the page.

**Not chosen:** screenshot diffing (noisy with live data that changes daily); a separate CI
browser matrix (Chromium alone catches these).

## 2026-12-13: Wikidata ids for episodes and for who queens played

**Decision:** two more kinds of link. Episodes take the item Wikidata has for them (204 of 981,
mostly US seasons 4 on: Wikidata has few episode items for other franchises), matched when both
the number in the season and the title agree; four titles differed only in form ("Big Opening #1"
vs "Big Opening Number 1", "Spoof!" vs "Spoof! (There It Is)"), so the comparison forgives "#",
a leading "The" and one title being the start of the other. Number-only matches are listed in
the report, not linked. Roles (who a queen played) take the item of their Wikipedia link when it
is a person, a group, a fictional character, or a figure of myth or religion (597 of 768). Links
that redirect to something else stay empty: Val Garland's to the show she judges, Alana
Thompson's to her family, Peppa Pig's to the series.

**Found on the way:** the cache of item kinds never noticed a change to the classes a kind
allows, so a new class would have applied only to items asked about later. It now records the
classes it was built with and asks again when they change. The re-ask changed no existing link.

**Why it matters:** the people impersonated in Snatch Game become linked data: with their items,
the roles join to birthplaces, occupations and dates in Wikidata, which a later post (or the
site) can ask about.

## 2026-12-13: Release years, genres and MusicBrainz ids for the lip sync songs, from Wikidata

**Decision:** two new tables, `songs` and `artists`, with what Wikidata says about each song and
artist item the lip syncs link to: release year (663 of 693 songs), genres, and MusicBrainz ids
(581 of 693 songs, 568 of 581 artists). The MusicBrainz ids are Wikidata's own statements, so
the build asks nothing of MusicBrainz: one source to cite, one cache, and no second service to
identify ourselves to. The Overview gains "When the songs came out" (lip syncs by the decade of
their song); song and artist pages show the year, genres and links to Wikidata and MusicBrainz.

**Options:** MusicBrainz's own API (more recordings and dates, but a second source with a
one-request-a-second limit, and its dates are per release, so "the" year needs rules of its
own); Spotify or Discogs ids (closed APIs, or terms that don't suit open data).

**Caveats to say in a post:** a year is the song's first release as Wikidata dates it, so covers
take the original's year and a folk song can be centuries old ("Old MacDonald", 1706); genres are
as fine-grained as Wikidata's ("dance-pop" and "pop music" are both counted).

## 2026-12-13: The dataset as RDF, with subject headings and schema.org on the share pages

**Decision:** the export writes the whole dataset as one Turtle file. It uses schema.org where
schema.org has a term (series, seasons, episodes, people, performance roles, songs, places),
a small vocabulary of our own for what it lacks (`web/vocab.ttl`: an appearance in a season, a
placement in an episode, a lip sync and its winner), `owl:sameAs` to Wikidata and MusicBrainz,
and DCAT for the downloads. The URIs are the same as the CSVW's: the page on the site that
shows each thing, so every URI resolves to something a person can read.

**Subject headings:** the dataset description (in the RDF and the page's JSON-LD) carries Library
of Congress headings ("Drag queens on television", "Drag queens", "Drag shows", "Lipsynching",
"Reality television programs") and Homosaurus terms ("Drag", "Drag queens"), each looked up and
checked to resolve. Homosaurus is the LGBTQ+ vocabulary libraries and archives use, so this is
how the dataset would be found next to their collections. Getty's vocabularies were considered
and left out: AAT is about art and objects and has little for performance, ULAN covers visual
artists, and TGN adds nothing for places beyond their Wikidata items.

**Share pages** carry a schema.org description of their queen (Person), season (TVSeason) or pair,
with Wikidata `sameAs`: they are plain HTML, so crawlers read them without running the site.

**Options:** an RDF library in the build (rdflib; rejected to keep the build's dependencies as
they are: the Turtle is simple to write, and the test parses it with rdflib instead); new
`/id/...` URIs (rejected: a static site can't do content negotiation, and the CSVW already
published the page URIs); a SPARQL endpoint (needs a server; the Turtle loads into any store).

## 2026-12-13: Song years from three sources: Wikidata, MusicBrainz, then a hand check

**Decision:** a lip sync's `song_year` comes from the first of these that has one:
1. **Wikidata**, through the song's item. Songs Wikipedia doesn't link are now also looked up on
   Wikidata by title and performer (items whose performer, P175, is the lip sync's artist). A
   match counts only when exactly one such item has the title and it is a musical work, not an album.
   The review's "none" answer for a song is respected.
2. **MusicBrainz**: a recording search by title and lead credited artist, keeping the earliest
   first-release date among recordings whose folded title and artist match. Bracketed versions and
   language tags are ignored, so "Cheguei [pt]" matches "Cheguei". Requests go at one a second
   with the same user agent (app name and contact) as the Wikipedia fetches, as MusicBrainz asks.
   Each song is asked once and cached. The recording id is kept (`song_musicbrainz_recording`).
3. **The review app** (kind `song_year`): the song, MusicBrainz's near misses as options, a field
   for a typed year, and "Can't tell".

`song_year_source` records which one, and `song_qid_source` records how a song got its Wikidata item.

**Options:** MusicBrainz alone (rejected: Wikidata's years are curated per work, MusicBrainz's are per
release, so Wikidata goes first); Discogs or Spotify (need accounts and keys, and their terms are
stricter about reuse); leaving the gaps (the "When the songs came out" chart then left out the
less-known songs, many from franchises outside the US).

**Caveat accepted:** MusicBrainz dates the recording. A cover or remix with the same title and artist
can take the original's year or a later one. The years are for the chart and the song pages, and
the source column lets anyone filter them.

**Result:** 960 of 1,047 lip syncs now have a song year: 803 from Wikidata and 157 from MusicBrainz.
The Wikidata performer match linked 23 lip syncs' songs that Wikipedia doesn't link.

## 2026-12-13: Plain pages for every queen and season, and a sitemap

**Decision:** the share pages for queens and seasons stop redirecting and become pages of their
own: a queen's seasons, placements and lip syncs (with her opponents linked), a season's cast,
episodes and lip syncs, as plain HTML with a link into the interactive page. An index
(`share/index.html`, linked from the site's footer) reaches every one, and `sitemap.xml` lists them.
The site's page title now names what it shows ("Jinkx Monsoon · The Werkroom", "RuPaul's Drag
Race season 5, episode 4 · The Werkroom").

**Why:** the site draws everything with JavaScript, at one address with query strings. Search
engines index that late and partly, so a search for a queen's name rarely finds it. The plain
pages carry the same facts as text, link to each other, and keep their schema.org descriptions.

**Spoilers:** a static page can't know a reader's settings, so it follows the cards' rule: a season
airing or with a finale in the last 14 days shows its cast and episodes, never placements or
lip syncs. The pages are rewritten on each refresh, so a season's results appear once it leaves
the window. Readers' own "haven't seen yet" lists can't apply here; the pages say so in the footer.

**Options:** pre-rendering the whole site (a headless browser in the refresh; heavy on herdr, and it
would bake one reader's spoiler choice into the HTML); pages per pair of queens as well (left as
redirects and marked `noindex`: about a thousand thin pages would dilute the rest); a `robots.txt`
(it must sit at the domain's root, which is another site; with none, everything may be crawled, and
the sitemap can be given to search engines directly or named in that root file).

## 2026-12-13: Visit counts with GoatCounter

**Decision:** count visits with GoatCounter (the-werkroom.goatcounter.com), on the published site and the
plain queen and season pages. It sets no cookies, keeps nothing that identifies a reader, and needs no consent
banner. `web/js/visits.js` loads it only on westerling.nu, so local previews and the CI smoke test load
nothing. The site keeps each view in the query string, so the script counts every new view as a path made of
its ids only (tab, franchise, season, episode, queen, song, artist, story). Display settings are dropped,
and a question typed into the search is counted as `find=…`, never by its words.

**Why:** to see which pages and charts people actually use before reshaping the Overview and the menu,
instead of guessing.

**Options:** Plausible or Fathom (paid; same idea); Google Analytics (cookies, a consent banner, and data
sent to an ad company: rejected); server logs (GitHub Pages doesn't provide them); nothing (the redesign
would rest on guesses).

## 2026-12-13: A grouped menu, and the Overview's sections moved to pages of their own

**Decision:** the flat row of eight tabs becomes four groups (Explore, Stories, Analysis, Data & about), each
opening a panel of pages with a line saying what each is. The Overview's sections move to five new pages:
Songs & artists (the song and artist pages, the most-used songs, when the songs came out), Places (the
hometown map), Records, The show over time (seasons per year, the season-by-season explorer, franchises
compared, who gets invited back) and How it all connects (degrees of separation, the franchise network). The
Overview keeps its headline, On this day, the question cards and the winners, and becomes a narrative page in
the next change.

**Why:** the Overview had grown to fifteen sections with no order to them, and the menu had no room for more
pages. Grouping the pages, each with a line of explanation, tells a newcomer what is there without opening every tab.
Nothing was removed: every chart still exists, on a page named for it.

**Options:** a menu with sub-items but no descriptions (shorter, but names like "What if?" and "Models" say little
to a newcomer); a sidebar (takes width from the charts on a laptop); keeping the flat row and adding tabs (it already
scrolled sideways on laptops). Tested first as a mockup (branch mockup-overview).

**Consequences:** song links now say `tab=songs`; the old `tab=overview&song=` links still open the song.

## 2026-12-13: The Overview as a story, and songs measured by their age at the lip sync

**Decision:** the Overview becomes a short story in six chapters: the show's growth, who wins, new hits or classics,
coming back, how the franchises connect, and where the queens come from. Each has a sentence or two worked out
from the data in the page, one chart (the same one as on its own page), and links deeper. The headline and the
summary cards stay on top (Kalle liked them), then the chapters, then Keep exploring, the question cards and On this day.

**Song age:** how modern a franchise's lip syncs are is measured by each song's age when it was lip synced to (the
year the season aired minus the year the song came out), not by its release year. Release years would make every
older season look old-fashioned: a 1990s hit was new in a 2009 season and is a classic in a 2024 one. Ages fall into
four bands: new (out within 2 years), recent (3 to 10), older (11 to 25) and classic (over 25). The bands are a
reading aid; the median age is given beside each bar. Franchises and seasons with fewer than 8 dated lip syncs are
left out of the comparison.

**Why:** fifteen sections with no order gave a newcomer no way in. Chapters with a claim each give one, and every
chart is still a click away. The texts are computed so they can't go stale or show a hidden season's results.

**For the write-up:** the franchises differ more than one might guess, and not by format: Slaysian Royale and the
Canadian and French All Stars pick the newest songs, while the UK, Holland and España All Stars lean on classics.

## 2026-12-13: Models, in plain words

A page under Analysis (`?tab=plain`) explains the models for readers with no statistics: what a model is, that a
chance is not a promise (with twenty dice-rolling queens to try), testing on held-back seasons, calibration, the
4,000 replays, beating a baseline (log loss), intervals and zero, odds and log-odds (a rule-of-thumb table), strength
ratings, and what the models can't see. Each part opens with a one-line short version, then a live example worked out
from the same dataset the Models page shows. The Models page, the stories, season pages, What if? and queen pages link
to the part that explains a term where the term appears, and the stories now say what "the placement model" is the
first time they name it.

**Why:** the site showed chances, log-odds and 95% intervals to everyone and explained them only in statistical
terms. A reader who doesn't know what a model is should still be able to read a season's chances correctly: above
all, that an outsider winning is not the model failing.

## 2026-12-13: Lip sync strength: no lasting differences, so the site shows records

Jinkx Monsoon's lip sync strength showed as +0.00. The cause was the model, not her. Empirical Bayes picked σ = 0.05,
the smallest value on its grid. Extending the grid down to 0.001 shows the evidence is highest as σ → 0: the results
are best explained by no lasting, queen-specific lip sync ability. The widest σ within 2 log units of the best is
0.32, so large differences are ruled out. The fitted `rating` is now 0 for every queen.

- **Grid:** the model's grid starts at 0.001, and `meta.prior_sd_max_plausible` reports the widest σ still allowed.
- **The Models chart** shows the σ = 0.5 fit (`rating_prior_sd_0_5`, with its own interval), labelled as the most
  generous reading; none of its intervals excludes 0 either.
- **The strength-and-placement finding** uses the σ = 0.5 rating, because it needs an order and the fitted one is flat.
- **Search answers ("best lip syncer")** rank queens by lip sync record (share won, ties as halves, then number, then
  whom they beat), and say it is a record, not a talent score.
- **The queen comparison** no longer has a "lip sync strength" rank. The queen page leads with her record and says
  what the model finds.

**Why:** ranking 179 queens by differences in the third decimal presented noise as a result, and "+0.00" looked like
a bug. The finding itself (lip syncs turn on the night and the season's record, not on who the queen is) is the
interesting part, and now the site says it.

## 2026-12-13: Elsewhere: a queen's and a season's pages on other sites

A new table, `external_links`, lists each queen's and season's pages elsewhere:
- Wikipedia and Wikidata;
- from Wikidata's identifiers: Fandom (P6262), IMDb (P345), Instagram (P2003), TikTok (P7085), X (P2002), YouTube
  (P11245 handle, else P2397 channel), Facebook (P2013) and her website (P856).

Queen and season pages show them as an "Elsewhere" row under the share button. The plain share pages list them too,
and put them in schema.org `sameAs`. The RDF gives queens `schema:sameAs` to the same pages.

- **Fandom: only the English RuPaul's Drag Race wiki, one page each.** Wikidata also lists pages on unrelated wikis
  (Big Brother, Little Mix, a dubbing wiki), which would only confuse.
- **No official website for seasons.** Wikidata's are mostly dead network pages (logoonline.com).
- **Links are as Wikidata has them, unchecked.** An account may have been renamed or closed, and the fix is on
  Wikidata, where anyone can make it (we don't edit it ourselves).

**Why:** the fan sites and the queens' own accounts are where readers go next, and linking them (with `sameAs`)
helps search engines tie the pages to the right people. Coverage: 450 of 802 queens have at least one link beyond
Wikipedia and Wikidata (see `report.json`'s `external_links` for counts by site).

## 2026-12-13: This week, for seasons still airing

An airing season's page opens with a **This week** section after its latest episode. It shows:
- who won and who went home;
- the favourite, the biggest rise and the biggest fall;
- each queen's chance of winning, reaching the finale and going home next, with the change in points since the
  episode before. A column is left out when it says nothing, such as everyone's sure place in the finale.

The Overview has an **Airing now** strip that links to it.

- **Spoilers.** The section draws from the filtered datasets, so it stays empty while the season is hidden. The strip
  shows only names and episode counts, and says when the chances are behind a spoiler warning.
- **No share card with results.** A shared link must never spoil anyone, so sharing uses the page's own link, and the
  reader's settings decide.

**Why:** a season on air is when people look things up every week. The models already gave chances after every
episode, but they were buried in a chart halfway down the page.

## 2026-12-13: Plain pages for songs, artists and franchises

Search engines index the plain pages in `web/share/`. Until now those covered only queens and seasons, so a search
for a song ("Call Me Mother drag race") found nothing of ours. Now every song lip synced to has a plain page (915),
every artist (622) and every franchise (26). There is an A to Z at `share/songs.html`, and everything is in the
sitemap. Queen and season pages link each lip sync's song to its page, and season pages link their franchise.

- **Spoilers.** Lip syncs from seasons in the spoiler window are left out. A song used only there gets no page until
  the window passes. Franchise pages show "results hidden" for those seasons. `tests/test_share_pages.py` checks both.
- **Same keys as the site.** The Python `slug`, `artists_of` and `song_key` port `drSlug`, `drArtists` and
  `drSongKey`, so a plain page and its interactive page share an address. I checked all 1,047 lip syncs give the
  same keys in both.
- **No cards.** The site's own picture (`og.png`) stands in; drawing 1,500 more cards would add a lot of files for
  little gain.

## 2026-12-13: Three more stories

The Stories page gains three stories, each worked out from the data as it is read:
- **Snatch Game:** the most impersonated celebrities, and whether winning it wins the season. It does more often
  than chance, but the challenge model finds nothing clear beyond the rest of her record, which the story says,
  linking the plain-words page. It also lists recent winners and whom they played, where the part is recorded.
- **Who gets invited back?:** casting by placement (the top quarter far more often than winners) and by fame (having
  a Wikipedia article matters; its views don't), plus the queens who came back from furthest down to win.
- **New hits or classics?:** the song's age at the lip sync, its median by era, the oldest songs and the newest.
  Traditional songs are left out of "the oldest" (Wikidata dates them from when they were written, such as "Old
  MacDonald", 1706), and the story's note says so.

The song-age bands are shared with the chart (`window.drSongAgeBands`), so the two can't disagree.

## 2026-12-13: Richer episode pages; two parser fixes

**Episode view.** Each episode now also shows:
- **The mini-challenge and the runway theme**, where the page gives them.
- **"What happened":** Wikipedia's episode summary, credited (CC BY-SA 4.0) under it.
- **Chances, before and after:** each queen's chance of winning the season after the episode before and
  after this one, with the change (the placement model's frontrunners).

The summaries and the mini-challenge and runway are a separate dataset, `episode_details` (867 rows, about
660 KB), loaded only by the episode view, so `episodes.json`, which most pages load, stays small.

**Bilingual titles.** España's episode list gives a title and its Spanish original ("Title" "AltTitle"),
which came out as one string with a quote in the middle. `split_title` splits them: `episodes.title_alt`
keeps the original, and the page shows it in brackets. 115 titles changed.

**Interlanguage tags.** Wikipedia's `{{ill}}` template follows a red link with " [es]" pointing to another
language's article, and `clean_text` kept the tag as part of the name. It is now dropped everywhere. Fixed:
- 43 song titles ("La zarzamora [es]" → "La zarzamora");
- guest judges' and Snatch Game roles' names;
- one queen, Laca Udilla (España 5): her id was `laca-udilla-es`, and is now `laca-udilla`, which also lets
  her Wikidata item match (Q136758439). Old links to her by the old id no longer open her page.

## 2026-12-13: Likely Wikidata items for queens without one, for review

157 queens have no Wikidata item: no article links one, and no season lists her as a participant. The
review queue now offers likely items for them (kind `queen_match`). It searches her names (and a fuzzy
search), and keeps only humans whose occupation is drag queen, drag performer or drag king, whose
description says drag, or who are listed as taking part in a Drag Race season. Those participants come
first. An item another queen already has is never offered. The build takes the item picked
(`apply_queen_matches`, tested), as with the other review kinds.

Only 8 queens get candidates. The other 149 have no likely item on Wikidata, and we don't create one:
we never edit Wikidata. Some candidates are listed under a real name (Harry Mulvany for Scarlett Harlett),
and some may be someone else of the same name or style (Botota Fox for Stephanie Fox), so each needs a
person's check.

## 2026-12-15: A MusicBrainz rate limit is an error, not "not found"

The 2026-12-15 refresh lost the song year of 13 lip syncs ("Zombieboy", "Too Much", "Dyosa", …). MusicBrainz
answered 429/503 to four tries in a row, and `_search` then returned an empty list, which `match` read as "no
such recording". The miss was cached, so the song would never be asked again. Now the last refusal raises,
`years()` leaves the song out of the cache (as it already did for other network errors), and the next build
asks again. The refresh worktree's cache had 14 such entries; they were removed by hand.

## 2026-12-15: Who came before; no data taken from earlier projects

A "Who came before" section on Data & about (`#before`, also in the menu) credits the earlier Drag Race data work:
- **Data:** Steve Miller's dragracer R package, Tanya Shapiro's drag-race project and rpdr-stats, which builds on it.
- **Prediction:** Jezebel's 2013 survival analysis, Data for Progress's 2019 prediction competition and Teddy
  Groves's ability model.
- **The show as a network:** Neo4j's knowledge graph.

**Reusing their data was considered and declined:**
- **dragracer** (GPL-2, a software licence): US main seasons 1–14, all derived from Wikipedia, as ours are. Its one
  extra, hand-entered "purported" dates of birth, is personal data about real people; we already have each
  queen's age on the show.
- **tashapiro/drag-race** has no licence, so all rights are reserved: not reusable without asking. Its extra,
  Spotify audio features (valence, danceability…), also falls under Spotify's terms, and Spotify closed that
  endpoint to new apps in late 2024.
- **Data for Progress's** weekly viewer surveys (2019) were never published as data, as far as a search shows.

**Possible later:** dragracer could serve as an independent check of our US results (agreement on placements),
without redistributing it.

Blog paragraph: fans have counted *Drag Race* for over a decade, mostly the US show, mostly frozen when a fan's
season of interest ended. The Werkroom's difference is scope (every franchise), currency (a daily refresh) and
linkage (Wikidata, MusicBrainz, a DOI), not the questions, which are often theirs.

## 2026-12-16: Where the queens were born, beside where they were based

Comparing Steve Miller's dragracer (US seasons 1–14) with our data showed that about 22 of 184 US "hometowns"
differ in substance, not just in spelling. Mostly, dragracer gives where a queen comes from, while Wikipedia's
cast tables give where she was based when she competed (Bianca Del Rio: New Orleans against New York City).
Its ranks and ages differed too, but ours follow Wikipedia's own labels (Sherry Pie's vacated 4th place in
US 12), so nothing there changed.

**Decision:** take each queen's place of birth from Wikidata (P19) instead of from dragracer. Wikidata is
CC0, covers every franchise, and links each place to an item. Now 504 of 802 queens have one:
- **The data:** `queens.birthplace_qid` and `queens.birthplace`; birthplaces join hometowns in `places`, and
  the RDF has `schema:birthPlace`.
- **The site:**
  - a switch on the Places map, "Where they were based" / "Where they were born" (`?where=born`, the Places
    page only, so the Overview's and franchise pages' maps stay hometowns);
  - "born in X" on each queen's page;
  - in the search, "born in X" and "where was X born" now mean the birthplace, while "from X" keeps
    meaning the hometown as billed.

The site thanks dragracer for the idea, on the map's note and in SCHEMA.md.

**Options considered:**
- **Using dragracer's hometowns:** declined. GPL-2 data, US only, and not consistently of origin (Utica Queen
  goes the other way).
- **Wikidata's residence (P551):** too sparse, 79 queens.

## 2026-12-16: The story "Moving to the big city"

- **What it compares:** each queen's birthplace (Wikidata P19) against the hometown billed on her first season.
  A queen counts as having moved when the two are more than 50 km apart. That threshold treats a city and its
  suburbs as the same place.
- **Who it covers:** only the 489 queens with both a birthplace and a geocoded hometown, more often the better
  known. The story says so.
- **What it found:**
  - 45% moved;
  - New York City, Los Angeles and Toronto drew the most movers;
  - Canada, the US and France had the largest shares of movers, Spain and Brazil the smallest;
  - the share fell overall, but only because the newer franchises cast nearer home. On the US show it held
    at about two thirds.
- **Caveat in the text:** a franchise's Wikipedia page may give where a queen is from rather than where she lives,
  so some of the differences between franchises may be in the billing.
- **Small groups:** groups of fewer than 15 queens are left out of the charts.
- **Computed in the page:** all numbers are worked out from the datasets loaded there, so they stay spoiler-safe
  and current.

## 2026-12-16: Loose ends: moved pages, Miss Congeniality timing, MusicBrainz pacing

- **Moved pages:** the language-tag fix and Laca Udilla's new id moved 49 share pages, so old links broke.
  `web/share/moved.json` now lists each old address and its new one, kept by hand and added to whenever an
  id changes. pages.py writes a redirect page at each old address (noindex, canonical to the new page, kept
  out of the sitemap), and the site swaps an old `?queen=`, `?song=` or `?artist=` for the new one. Tests
  check that every target exists and that redirects stay out of the sitemap. Options considered:
  - **Server redirects:** GitHub Pages has none.
  - **Keeping the old pages as duplicates:** they would go stale.
- **Miss Congeniality questions:** the review queue asks only about seasons that are over (someone has won,
  the site's own test for "airing"). Canada 7 had been asked mid-season. A skipped question already stays in
  the queue, so the skip didn't lose it.
- **MusicBrainz pacing:**
  - after a refusal (429/503), the pause between requests doubles, up to 10 s, and eases back after each
    answer;
  - a `Retry-After` header is respected.
  
  This week's refreshes were refused repeatedly at a fixed 1.1 s.
- **Numbered lists:** the records and map lists now leave room for two-digit numbers ("10." showed as "0."
  on phones).

## 2026-12-16: A staging step: previews on herdr, approval for refreshes

- **Previews:** `tools/preview/serve.py` serves the site from main and from each open PR at
  http://herdr:8796/, on the tailnet only, and comments the link on each PR that touches `web/`.
  - It reads files straight out of a bare clone with `git cat-file`, so a preview costs no disk;
    `web/` is 83 MB and herdr's disk is small.
  - Not public: Kalle chose the tailnet over a public preview host, so there is no new account and
    nothing for search engines to find.
- **Approval:** only a merged data refresh waits for Kalle's approval in GitHub before it is published
  (a job in environment `refresh-approval`, which has Kalle as the required reviewer). Kalle's choice:
  the refresh is the one change nobody has looked at; other merges have been seen in their PR and
  preview.
  - The deploy no longer cancels a waiting run, so a later merge waits its turn instead of skipping the
    approval.
  - Main is cumulative, so rejecting holds only that deploy. To keep a refresh off the site, revert it.
- **Smoke test:** the deploy runs none of its own. The smoke test already runs on every push to a PR
  branch, `auto/refresh` included.

## 2026-12-17: Who's behind the site, and the projects alongside it

- **Who's behind this:** a new section on the Data & about page (`#who`), with a menu item and a line in the
  footer. In Kalle's own words (first person): a drag historian trained in the digital humanities, using AI in
  free time to build a larger body of work on the community's histories, with this site as one avenue.
- **How the site is made:** the section says plainly that the site is built with Claude Code under Kalle's
  direction, and points to the decision log and to GitHub issues for corrections. Kalle asked for it after
  liking a similar note on another fan site. Being open about how the site is made fits a site that logs
  every decision.
- **Alongside, today:** "Who came before" gains a fourth item on projects active now: RPDR Tracking, rpdrAPI,
  drag-race-contestants and rpdr-migration-map. It links to the full inventory in `docs/related-projects.md`.
  People are named only where they name themselves; otherwise the project's name is used.

## 2026-12-26: The refresh closes its own failure issue

**Decision.** When the daily refresh fails and a "Scheduled refresh failed" issue is already open, it comments on
that issue; when a run gets through (data pushed, or no data changed), it closes the issue with a comment.

**Options.** Close by hand (as before); open a new issue for each failure; one issue that follows the state.

**Why.** Issue 89 stayed open for two weeks after the refresh had recovered, and while it was open the script
reported no further failures. A new issue each day would be noise; one issue that opens, collects and closes
says whether the refresh is broken now.

**Consequences.** An open issue means the last run that finished, failed. A day skipped for lack of memory or a
dry run changes nothing. If GitHub can't be reached, the report is lost but the run ends as it would have.

## 2026-12-27: Four security fixes after a review

**Decision.** (1) The preview server shows only pull requests from branches of this repository, never a fork's.
(2) The review app takes answers only as JSON from its own page, under a host name it knows. (3) A photo's
licence, file and thumbnail addresses are kept only if they are web addresses (`wikidata.web_url`, in the build;
the site checks again before making a link). (4) The daily refresh installs only the package versions in
`uv.lock` (`UV_LOCKED=1`; Pillow and fontTools moved into a `cards` dependency group).

**Options.** For the previews: show fork PRs in a sandbox (a second origin, or a strict policy header); show them
only after a click to approve; leave them out. For the review app: a password; a token in the address; checks on
where a request comes from. For the links: check in the site only; in the build only; both.

**Why.** The site is public and built from pages anyone can edit, and the two small servers on herdr have no
login because they are on the tailnet. But a browser on the tailnet also opens other pages. A fork's PR was
served at the same address as everything else, with a link commented under my name, so a stranger's script could
run inside the tailnet. Any page could post an answer to the review app, and its notes are read by the next
working session. Commons' licence link is text from the file's page: a `javascript:` link there would have run on
westerling.nu when clicked. And the refresh ran whatever Pillow was newest that morning, beside the GitHub login.
Leaving fork PRs out is the fix with nothing to get wrong; there have been none so far. Checking where a request
comes from needs no password to type on a phone. The link check is in both places because the data are also
downloaded and reused.

**Consequences.** A fork's PR gets no preview and no comment: read it on GitHub. The review app refuses a host
name it doesn't know (add it to `WERKROOM_REVIEW_NAMES` in the service). A new package for the refresh must be
added to `pyproject.toml` and locked, or the run fails at that step. Not done here, because they are settings
or need a decision: a branch rule on `main`, secret scanning, a content security policy, an integrity hash for
the visit counter's script. Blog-post material: a static site has servers after all, the ones used to make it.

## 2026-12-27: The smaller security fixes: a policy for the page, our own copy of the counter, no rewriting of the data

**Decision.** (1) The site and the share pages carry a content security policy: only their own files, pictures
over https, the visit count to GoatCounter; no inline script. The theme script moved to `js/theme.js`. (2)
GoatCounter's script is our own copy (`web/vendor/goatcounter/`, release v2.7.0), not loaded from gc.zgo.at.
(3) The CSV downloads are not changed to stop spreadsheet formulas; a test fails if a cell reads as one. (4)
Both servers on herdr hang up on any address that is not this machine or the tailnet. (5) The publish workflow
asks GitHub whether a commit came from `auto/refresh`, instead of trusting the commit message; a run started by
hand is asked too. (6) Actions are named by commit, with Dependabot proposing updates monthly. (7) The feed's
links are encoded.

**Options.** For the counter: an integrity hash on GoatCounter's hosted, versioned script; our own copy; no
counter. For the CSVs: put a quote mark before any cell starting with `=`, `+`, `-` or `@` (the usual advice);
do it only in the zip; leave the data and test for it. For the servers: bind to the tailnet's address only;
listen everywhere and check who connects. For the policy: a `<meta>` (GitHub Pages sets no headers of ours).

**Why.** The policy is the net under everything else: the `javascript:` licence link fixed earlier today would
have been refused by it. With our own copy of the counter, the site runs no script from another host at all, so
the policy can say `script-src 'self'` and nobody else's server can change what the page runs; the cost is
updating a file by hand, rarely. The data are for research: a quote mark in front of a title is wrong data for
everyone who reads the file with code, to protect the few who open it in Excel, and today no cell needs it
(checked: none). A failing test stops the refresh and puts the cell in front of me. Binding to the tailnet's
address fails when the service starts before Tailscale does; checking the caller's address has no such order.
The commit message was the weak part of the approval step: a squash merge rewords it.

**Consequences.** Anything new the page loads from another host must be added to the policy, or vendored; an
inline script in `index.html` no longer runs. Styles stay allowed inline (`style-src 'unsafe-inline'`: the
page has 27 `style=` attributes), which is the policy's soft spot. The share pages get the policy when the next
refresh rewrites them (not regenerated here, to keep that diff with the refresh). A song really called `=`
would fail the CSV test: add it to `KNOWN` in `tests/test_csv_formulas.py`. Reaching a server from an address
outside the tailnet needs `WERKROOM_REVIEW_CLIENTS` / `WERKROOM_PREVIEW_CLIENTS`. Still settings, not code, and
not reachable from a session: a rule on `main`, secret scanning with push protection, Dependabot alerts. Blog
material: "protect the spreadsheet user or keep the data true" is a choice every published CSV makes, usually
without saying so.

## 2026-12-27: The refresh merges and publishes itself

**Decision.** The approval step for data refreshes (2026-12-16) is gone, and `scripts/refresh.sh` merges its own
pull request once the smoke test passes on that commit. Kalle's choice.

**Options.** Keep the approval; drop it but still merge each refresh by hand; merge automatically too. For the
merge: GitHub's auto-merge (needs a rule on `main` with required checks, which there isn't); a workflow (a merge
made with a workflow's own token starts no other workflow, so nothing would be published); the refresh script,
with the build machine's login.

**Why.** The approval did not do what it was for. The refresh of 2026-12-22 waited five days for a click and held
every publish behind it; GitHub keeps only one waiting run per group, so the refreshes of 12-25, 12-26 and 12-27
were dropped from the queue and went live, unapproved, with the next merge.

**Consequences.** Nobody looks at the data before they are public. What stands in between: the unit tests (spoiler
checks included), the models running through, and the smoke test. The audit runs but only reports, and none of them
notices a plausible wrong result, such as a bad edit on Wikipedia that parses; it stays on the site until Wikipedia
is corrected and the next refresh runs, or the merge is reverted. If the smoke test fails, the pull request stays
open and an issue says so. `NO_MERGE=1` brings back the hand merge. Blog material: a safety step that depends on
someone clicking every day becomes a queue.
