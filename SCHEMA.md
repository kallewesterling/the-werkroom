# Data schema

`drag-race-scrape` writes the same tables three ways into `output/`:

- `parquet/<table>.parquet`, typed, for pandas, polars, R and Observable
- `csv/<table>.csv`, for spreadsheets and diffs
- `dragrace.duckdb`, all tables plus the views below

It also writes `report.json`, a build report: row counts, codes with no mapping,
unresolved names and consistency checks. Read it after every build.

In the CSV files, list columns (such as `queens.names`) are JSON arrays, and
`csv-metadata.json` beside them describes every table in the W3C CSV on the Web format:
column types, primary and foreign keys, and links (each queen, season and franchise has a
URI, her page on the site, and is `owl:sameAs` her Wikidata item where there is one).

All data comes from English Wikipedia. `seasons.wiki_revision` records the page
revision each season was parsed from.

## Keys

| key | form | example |
|---|---|---|
| `franchise_id` | short code from `seasons.yml` | `us`, `us-as`, `uk-vtw`, `es` |
| `season_id` | `<franchise_id>-<NN>` | `us-09`, `global-as-01` |
| `episode` | episode number within the season, as on Wikipedia | `14` |
| `queen_id` | slug, stable across seasons and franchises | `trinity-the-tuck` |
| `lipsync_id` | `<season_id>-e<EE>-<seq>` | `us-13-e01-03` |

### Wikidata items (`*_qid`)

Every `wikidata_qid`, `*_qid` and `*_qids` column comes from the Wikipedia article the page
links to (its Wikidata item), checked for kind: a judge or artist must be a person or a
musical group, a song a musical work, a hometown a place, a network a broadcaster or
streaming service. A link that redirects elsewhere (a song without an article redirects to
its album or singer) and lands on the wrong kind of item gives null, not a wrong item. An
item with no kind recorded on Wikidata is trusted only for a link straight to its
article. Queens without an article are matched as described under `queens`. The lookups
are cached in `cache/` and re-asked weekly (`dragrace/wikidata.py`).

### How `queen_id` is assigned

1. If the contestants table links the queen to her own Wikipedia article, the id comes
   from that article after following redirects. "Trinity Taylor" in season 9 and "Trinity
   the Tuck" in All Stars 4 link to the same article, so they get one id.
   `queens.wikidata_qid` is set for these queens (527 of 802; more through Wikidata, below).
2. A queen without an article who appears in an All Stars or versus season is matched by
   name to the seasons listed as her original season(s). The match also works in reverse:
   a linked returnee identifies her unlinked original appearance.
3. Any other queen without an article gets an id from her name. A `--<country>` suffix is
   added only if two queens in different countries would otherwise get the same id.
4. `aliases.yml` overrides all of the above.

Check: every one of the 298 original-season references resolves to an appearance of
the same `queen_id`.

## Tables

### `franchises`
`franchise_id`, `name`, `country`, `format`, `wiki_page` (the franchise's article),
`wikidata_qid` (its Wikidata item; all 26 have one), `country_qids` (list: the country's
item; two for Down Under, none for Global All Stars)

`format` is one of:
- `main`: new queens
- `all_stars`: returning queens from one franchise
- `versus`: returning queens from several franchises (vs. the World, Global All Stars,
  Slaysian Royale, Latina Royale)

### `seasons`
`season_id`, `franchise_id`, `number`, `format`, `country`, `wiki_page`, `wiki_revision`,
`premiere_date`, `finale_date`, `n_episodes`, `n_queens`, `network`, `winner_queen_id`,
`miss_congeniality_note` (set when the season's Miss Congeniality was voted off the show:
after the season, on *Drag Race Yearbook*, or never broadcast; from `errata.yml` notes),
and what the page's infobox claims, for the audit: `infobox_n_episodes`,
`infobox_n_contestants`, `infobox_winner`, `infobox_release`, and `wikidata_qid`: the
Wikidata item of the season's article. A franchise with only one season has one article
for both, so its season and franchise share an item (9 seasons, such as `de-01`); a
season whose page redirects to the franchise's article in a franchise with several
seasons gets none (none do, as of 2026-12). `network_wikis` (list: the articles the
infobox's network row links to) and `network_qids` (their items, in the same order).

### `queens`
`queen_id`, `name` (most recent billed name), `names` (every billed name), `wiki_title`,
`wikidata_qid`, `wikidata_source`: where the link comes from: `wikipedia` (her article,
527), `wikidata_season` (no English article linked, but Wikidata lists exactly one item of
that name as a participant in her season, 107), `reviewed` (checked by hand, in
`wikidata.yml`, 10), or null (no item found, 158). No item is linked to two queens.
`birthplace_qid`, `birthplace`: where she was born, from her Wikidata item (place of birth, P19;
a preferred statement first, then the lowest QID), and the place's label; null when Wikidata
doesn't say. Often not her hometown as billed, which is where she was based when she competed.
The idea comes from Steve Miller's dragracer R package, whose US data give a hometown of origin.

### `external_links`: a queen's or a season's pages elsewhere
One row per link, for each queen and season, in the order the site lists them (`position`,
from 0): `subject` (`queen` or `season`), `subject_id` (a `queen_id` or `season_id`), `site`
(`Wikipedia`, `Wikidata`, `Fandom`, `IMDb`, `Instagram`, `TikTok`, `X`, `YouTube`,
`Facebook`, `Website`), `handle` (the account name on a social site, else null), `url`,
`source` (`wikipedia`: her article, from `wiki_title`, or the season's page; `wikidata`:
the item itself, or one of its identifiers). Identifiers come from `dragrace/wikidata.py`
(`external_ids()`, cached in `cache/wikidata_external.json` and re-asked weekly; `links()`
makes the URLs). Fandom is only the English RuPaul's Drag Race wiki, one page each; a
YouTube handle (P11245) stands in for channel ids (P2397); a season's official website is
left out (Wikidata's are mostly dead network pages). Links are as Wikidata has them and are
not checked: an account may have been renamed or closed. See `report.json`'s
`external_links` for the counts.

### `queen_images`: a queen's picture, with its credit
One row per queen whose Wikidata item has a picture (P18; the first by file name if it has
several), looked up on Wikimedia Commons (`dragrace/wikidata.py`, `images()`, cached in
`cache/wikidata_images.json` and re-asked weekly). `queen_id`, `wikidata_qid`, `image_file`
(the file's name on Commons), `thumb_url` (a 250 px wide thumbnail on Wikimedia's servers),
`file_page_url` (the file's page on Commons), `author` (Commons' "Artist" field as text, or
its "Credit" if there is none; sometimes only a web address, such as a Flickr profile; null
for a few), `license` (e.g. `CC BY 2.0`), `license_url` (null for public domain), `source`: `wikidata`
(her item's picture) or `reviewed` (no picture on Wikidata; a photo from her own category on
Commons, chosen by hand in the review app, kind `queen_photo`, looked up with
`wikidata.files()` and cached in `cache/commons_files.json`). The images
are not part of this dataset: each has its own licence, and whoever shows one must credit it
as its licence asks (the site does, on each queen's page). See `report.json`'s
`rows.queen_images` and `queen_image_licenses` for the counts.

### `appearances`: one row per queen per season
`season_id`, `queen_id`, `name_as_billed`, `age`, `hometown`, `hometown_wiki`, `hometown_qid`,
`outcome` (text, e.g. "4th place"), `final_rank` (1 = winner, including both co-winners of
All Stars 4; tied places share a rank; null for queens Wikipedia does not rank: the
disqualified, Misua (Philippines 4, who died during filming), Raven (the Down Under vs.
the World mole), and seasons still airing),
`is_winner`, `original_seasons` (list of `season_id`s, returning formats only),
`original_placements` (parallel to `original_seasons`; a reference that is not a season,
such as a franchise a queen hosted, is dropped and listed in `report.json`), `extra` (JSON of any other columns, e.g. Team, Points, Stars)

### `results`: one row per queen per episode (per stage)
This is the track-record grid in long form. Episodes after a queen has left are omitted.
`stage` numbers the columns of one episode (1, 2, 3): multi-round finales (US All Stars 10
and 11, Belgium 2, All Stars 9) and award columns (Miss Congeniality, Fan Favourite) take
more than one. Rows are unique on (`season_id`, `episode`, `queen_id`, `stage`); to get one
row per queen per episode, take the last stage.

| column | meaning |
|---|---|
| `code` | the cell as written on Wikipedia: `WIN`, `TOP2`, `BTM`, `BVR`… |
| `code_description` | that season's legend text for the code |
| `outcome` | the code mapped to the shared vocabulary below |
| `critique` | `positive` / `negative` / null, taken from the episode summary |
| `placement` | `outcome`, refined with `critique`: `safe` + positive becomes `high`, `safe` + negative becomes `low` |
| `won_challenge` | won (or shared) the main challenge, including All Stars `TOP2` |
| `in_bottom` | up for elimination (`bottom` or `eliminated`) |
| `award` | season awards shown in the grid: Miss Congeniality, Golden Boot… |

**Vocabulary** for `outcome` and `placement`:

| group | values |
|---|---|
| competitive, best to worst | `win` › `high` › `safe` › `low` › `bottom` › `eliminated` |
| end of season | `winner`, `runner_up` |
| left otherwise | `quit`, `withdrew`, `disqualified` |
| not competing | `guest`, `returned` (came back into the competition), `returned_lost` (tried to come back and failed) |
| anything else | `other` (kept raw; listed in `report.json`) |

Codes mean different things in different seasons. In a main season `TOP2` means "top
two, lost the lip sync for the win" and maps to `high`. In All Stars it means "won the
challenge, lost the Lip Sync For Your Legacy" and maps to `win`. `dragrace/codes.py`
classifies each code from its own season's legend text where there is one, and from a
default table otherwise. Each season's legend is in `placement_codes`.

> **Why `critique` matters.** English Wikipedia's progress tables now record only
> WIN / SAFE / BTM / ELIM; HIGH and LOW have been removed. The episode summaries still
> say who "receive(s) positive/negative critiques". That restores the HIGH and LOW
> distinction for roughly 3,300 queen-episodes in 82 seasons. Where a summary has no
> such sentence, `placement` stays `safe`. So treat `safe` as "safe or unknown", and
> model with that in mind.
>
> `report.json → critique_conflicts` lists the 13 cases where a critique contradicts the
> code. All of them are format quirks rather than errors: All Stars 10/11 `MVQ` queens
> were praised but placed bottom on points, and in Drag Race Thailand a queen could win
> the maxi challenge and still land in the bottom.

### `placement_codes`
`season_id`, `code`, `description`: each season's legend, for auditing the mapping.

### `episodes`
`season_id`, `episode`, `episode_overall`, `title`, `title_alt` (the title in the show's own language, where Wikipedia gives both, as in España; else null), `air_date` (ISO), `air_date_text`,
`viewers`, `viewers_unit` (only where the page has a ratings table), `summary`,
`main_challenge`, `challenge_type`, `mini_challenge`, `runway_theme`, `wikidata_qid`

`wikidata_qid` is the episode's Wikidata item, where Wikidata has one (mostly US seasons 4 on):
an item whose season (P4908, or "part of") is the season's item, matched when both its number
in the season and its title agree with ours (forgiving "#"/"Number", a leading "The", and one
title being the start of the other). Items whose number matches but whose title doesn't are
listed in `report.json` (`wikidata_episodes_mismatched`) and left unlinked.

`challenge_type` is a keyword heuristic (`dragrace/challenges.py`). Values: `snatch_game`,
`makeover`, `ball`, `rusical`, `roast`, `talent_show`, `music`, `comedy`, `acting`,
`design`, `dance`, `branding`, `lip_sync`, `photo_shoot`, `other`. Check it against
`main_challenge` before relying on it.

### `episode_facts`: every bullet under an episode summary
`season_id`, `episode`, `key` (normalised, e.g. `guest_judge`, `mini_challenge_winner`,
`farewell_message`), `key_raw`, `value`, `links` (Wikipedia titles linked in the bullet)

### `judges`
`season_id`, `episode`, `role` (`guest_judge`, `alternating_judge`, `special_guest`,
`guest_host`, `coach`), `name`, `wiki_title`, `wikidata_qid`

### `places`: where a hometown or a birthplace is
`place_qid` (Wikidata item, the key `appearances.hometown_qid` and `queens.birthplace_qid` point
to), `name` (the hometown as billed most often; for a place that is only a birthplace, its
Wikidata label), `lat`, `lon` (Wikidata's coordinates, P625), `country_qid`, `country`
(its current country, P17, ignoring ended statements)

One row per hometown or birthplace item. A hometown cell without a link takes the item linked for the same
text elsewhere, or, with no link anywhere, its own text looked up as a Wikipedia title if that
is a place ("Bangkok", "Santiago, Chile"). Coordinates are a point for the whole place (a
city's centre), good for a map, not for distances.

### `songs`: what Wikidata says about a lip sync song
`song_qid` (key; `lipsyncs.song_qid` refers to it), `title` (as the lip syncs name it most
often), `year` (earliest publication date, P577), `genres` and `genre_qids` (P136, sorted by
name), `musicbrainz_work` (P435) and `musicbrainz_release_group` (P436)

One row per song item a lip sync links to. Everything is Wikidata's: the MusicBrainz ids are
its statements, not looked up at MusicBrainz. A year is the song's first release as Wikidata
dates it, so a cover or a folk song can be old ("Old MacDonald", 1706). Genres are as fine as
Wikidata makes them ("dance-pop", "pop music" and "synth-pop" side by side).

### `artists`: what Wikidata says about a lip sync artist
`artist_qid` (key; each item in `lipsyncs.artist_qids`), `name` (as credited on a lip sync
naming that artist alone, else Wikidata's label), `genres`, `genre_qids`, `musicbrainz_artist` (P434)

### `roles`: who a queen played in an episode
`season_id`, `episode`, `queen_id`, `role`, `role_wiki` (the role's Wikipedia page, where linked),
`role_qid` (the Wikidata item of the person or character played: only when the link goes to a
person, a group, a fictional character or a figure of myth or religion, so a link that redirects
to a TV show or a family gives none)

From the plain lists in the episode summaries ("Alaska as [[Lady Bunny]]"): Snatch Game's
celebrities (join `episodes` on `challenge_type = 'snatch_game'`, or use the `snatch_game`
view), and parts in acting challenges, Rusicals and other performances. Two characters in one
item ("Prince and The Lady Chablis") are two rows; notes in brackets ("as Patsy Stone from
Absolutely Fabulous") are left out of `role`. A season page without such a list has no rows:
a few Snatch Games (newer non-US seasons and some All Stars) are not covered.

### `lipsyncs`
`lipsync_id`, `season_id`, `episode`, `seq`, `song`, `artist`, `song_wiki`,
`artist_wikis`, `participant_header`, `winner_text`, `eliminated_text`, `other` (JSON),
`song_qid`, `artist_qids` (list, parallel to `artist_wikis`), `song_qid_source`, `song_year`,
`song_year_source`, `song_musicbrainz_recording`

`song_qid_source` says where the song's item came from: `wikipedia` (the page links the song,
or links it for the same title and artist elsewhere), `reviewed` (chosen in the review app), or
`wikidata_performer` (no link: the one Wikidata item with the song's title whose performer, P175,
is the lip sync's artist, if it is a musical work and not an album).

`song_year` is the year the song came out, and `song_year_source` where it came from:
`wikidata` (the item's earliest publication date, as in `songs.year`); `musicbrainz` (the
earliest first release of a MusicBrainz recording with the same title credited to the same
artist: the song as that artist released it, so a cover takes the cover's year; its recording
is `song_musicbrainz_recording`); or `reviewed` (a year given in the review app, kind
`song_year`). Titles are compared without case, accents, punctuation, a language tag ("[es]")
or a bracketed version ("(Radio Edit)").

`participant_header` is the column heading of the lip sync: "Bottom contestants", "Top
All Stars", "Eliminated contestants" and so on. It is the most reliable signal of what was
at stake (elimination, the win, a return).

### `lipsync_participants`
`lipsync_id`, `queen_id`, `name`, `team` (All Stars 1 only), `role` (`lipsyncer` /
`assassin`, where assassin also covers a host), `result` (`won`, `lost`, `tie_won` for a
double shantay, `tie_lost` for a double sashay, `no_result` for solo performances and for
showcase and remote-finale performances where the table names no winner), `eliminated`

Lip sync assassins and hosts are not in that season's cast. They are linked to their
`queen_id` by name. Bracketed names in a participant cell are not participants: in
"Jimbo (Janey)" or "Priyanka (Jessica, Jimbo)" they are the queen picked for elimination
or the voters, and they are left out.

All Stars 1 was played in pairs. There the cell names the team and, in brackets, the team
mate(s) who performed ("Latrila (Manila)"). Each performer gets a row, with `team` set and
the team's result. The other team mate is not a participant, even when the team was
eliminated; her elimination is in `results`.

## Views (DuckDB only)

- `track_records`: competitive `results` joined with season, queen, final rank and challenge type
- `lipsync_pairs`: one row per (winner_id, loser_id) pair, ready for Bradley–Terry or Elo
- `snatch_game`: `roles` in Snatch Game episodes, with the queen's name and her placement
- `queen_careers`: seasons, franchises, best rank, titles, challenge wins and bottoms per queen

## Corrections and the audit

`errata.yml` corrects typos in Wikipedia's tables (`fix`, applied during the build and
listed in `report.json → errata_applied`) and records things the audit flags that are how
a season really went (`confirm`). Every entry says why.

`analysis/audit.py` checks each season against its infobox (episodes, contestants, winner)
and for internal consistency (ranks, results, lip syncs against eliminations, judges,
field coverage). It writes `output/analysis/audit.md`. As of 2026-12-09 the only open
items are in seasons still airing.

## Known gaps

- **The Switch Drag Race (Chile)** has no lip sync table. Its progress tables use its
  own duel format. The English pages have no episode summaries.
- **Canada's Drag Race season 7** and **Drag Race España 6** are still airing, so their
  rows are partial.
- **Drag Race España 6 and Philippines 4** have no episode summaries on English
  Wikipedia, so they have no facts, judges or challenge types.
- **Down Under 1–2** had permanent judges and few guest judges, so `judges` is sparse there
  by design.
- `safe` means "safe or unknown": the share of unknown varies by season (in
  `output/analysis/audit.md`).
