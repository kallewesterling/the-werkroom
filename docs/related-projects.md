# Related projects on GitHub

An inventory of GitHub repositories about *Drag Race* with activity in the 12 months before 2026-12-17
(pushed since 2025-12-17), for "Who came before" and for knowing who else works on the same data. Not a list
of endorsements; nothing here has been copied into our data.

**How it was made (2026-12-17):**
- 24 searches of GitHub's repository search, over names, descriptions, topics and READMEs: "rupaul",
  "rpdr", "drag race" and its spellings, "drag queen", "werkroom", "sashay", "snatch game", "lip sync",
  and the franchises by name. Forks were left out.
- That gave 1,520 repositories, mostly car drag racing, "drag and drop" and benchmark "drag races".
  311 candidates were read (README, file list, and the page itself where the README said nothing) and
  classified by hand with Claude's help.
- **90 are about the show**: 37 substantial, 48 small (a page or a toy),
  5 empty.
- GitHub's search misses repositories with uninformative names and no README, and projects hosted
  elsewhere (GitLab, Codeberg, Kaggle, Observable), so this is a floor, not a census.

Substance: **real** = real data, a working app or a meaningful analysis; **small** = a single page or a
toy; **empty** = a name and little else. Stars are as of the search; almost all have 0–2.

## Closest to this project

- [anotterbryan/werkroom](https://github.com/anotterbryan/werkroom) (since 2026-06, pushed 2026-12-14): a
  relational database of the US main series, seasons 1–18, as ten linked CSVs, with a build pipeline, a
  data-visualisation site and a chatbot. Almost the same name as ours, and also run with Claude Code.
  Its code licence is separate from its data licence (`DATA_LICENSE.md`).
- [aucoeur/rpdrAPI](https://github.com/aucoeur/rpdrAPI) (since 2020, pushed 2026-12-16): a REST and GraphQL
  API with its own scraping pipeline; docs at https://aucoeur.github.io/rpdrAPI/. No licence stated.
- [SebDez/drag-race-contestants](https://github.com/SebDez/drag-race-contestants): JSON on 778 queens across
  25 franchises, from the Fandom wiki.
- [CLEWARNE99/drag_race_data_project](https://github.com/CLEWARNE99/drag_race_data_project): Wikipedia
  season pages into SQLite, with a Streamlit dashboard.
- [trevortibbetts/rpdr-migration-map](https://github.com/trevortibbetts/rpdr-migration-map): where queens
  moved from and to (Fandom wiki data), the same question as our story "Moving to the big city".
- [tkalejandro/drag-race-mcp](https://github.com/tkalejandro/drag-race-mcp): an MCP server (on npm) giving
  AI assistants structured data on queens and placements.


## Data, scrapers and APIs (9)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [aucoeur/rpdrAPI](https://github.com/aucoeur/rpdrAPI) ★8 | Authenticated REST (MongoDB) and newer GraphQL API serving Drag Race data, with an ETL/scraper pipeline; docs on GitHub Pages (data: Own scrapers (sources not named in README)) | real | 2026-12-16 |
| [kallewesterling/the-werkroom](https://github.com/kallewesterling/the-werkroom) ★2 | The Werkroom: every season of every franchise scraped from English Wikipedia into linked tables, with analysis, models and a dashboard; live site westerling.nu/the-werkroom, Zenodo DOI (data: English Wikipedia (plus Wikidata links); licence: LICENSE file present; CITATION.cff) | real | 2026-12-16 |
| [anotterbryan/werkroom](https://github.com/anotterbryan/werkroom) | Relational database of US RPDR seasons 1-18 as ten linked CSVs, with build pipeline, data-viz site and chatbot (data: Hand-compiled; seasons 1-4 verified against Wikipedia; licence: Code LICENSE plus separate DATA_LICENSE.md) | real | 2026-12-14 |
| [CLEWARNE99/drag_race_data_project](https://github.com/CLEWARNE99/drag_race_data_project) | ETL pipeline scraping Wikipedia season pages into SQLite with a Streamlit dashboard (live) (data: Wikipedia season pages (BeautifulSoup)) | real | 2026-09-10 |
| [danilol/queenx-data-mine](https://github.com/danilol/queenx-data-mine) | Multi-level scraping and content-management system for franchise data (React, Drizzle, Postgres) (data: Own scrapers (targets not named)) | real | 2025-12-30 |
| [SebDez/drag-race-contestants](https://github.com/SebDez/drag-race-contestants) | JSON dataset of 778 contestants across 25 franchises and 98 seasons, scraped from the Fandom wiki (data: RuPaul's Drag Race Fandom wiki) | real | 2026-11-01 |
| [jellyfishfingers/RuPaulDragRace](https://github.com/jellyfishfingers/RuPaulDragRace) | Database design diagram (draw.io) for an RPDR database | small | 2026-01-15 |
| [robhern135/drag-race-api-master](https://github.com/robhern135/drag-race-api-master) | Unofficial RESTful Drag Race API (Express/Mongo models) | small | 2026-10-19 |
| [saarhaber/shablam-queen-photos](https://github.com/saarhaber/shablam-queen-photos) | Static GitHub Pages image host for queen portraits used by an app called Shablam | small | 2026-08-26 |

## Analysis and visualisation (8)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [trevortibbetts/rpdr-migration-map](https://github.com/trevortibbetts/rpdr-migration-map) ★1 | GIS map of contestants' migration from hometowns to current cities, with notebooks and interactive map (data: RuPaul's Drag Race Fandom wiki contestant pages plus public location info) | real | 2026-07-02 |
| [beefylemonade/drag-race-lip-sync-visualizer](https://github.com/beefylemonade/drag-race-lip-sync-visualizer) | Scraper, database and report generator visualising lip syncs across all seasons and franchises (data: Own scraper (source not stated)) | real | 2026-11-17 |
| [ianpcox/How_to_win_RPDR](https://github.com/ianpcox/How_to_win_RPDR) | 'How to Win RuPaul's Drag Race': K-means clustering, logistic regression and survival analysis of seasons 1-14 with a Plotly dashboard (data: Staged datasets in data/ (source not stated)) | real | 2026-03-20 |
| [myramay/rupaul-prediction](https://github.com/myramay/rupaul-prediction) | Command-line ML pipeline predicting RPDR winners from episode-by-episode performance (trained on seasons 13-17) (data: Episode performance data in data/ (source not stated)) | real | 2026-03-28 |
| [fdoflorenzano/drag-race-timeline](https://github.com/fdoflorenzano/drag-race-timeline) | Visual timeline of Drag Race seasons (Astro + D3); deployed on GitHub Pages | small | 2026-11-30 |
| [jm29wq8ssh-cmd/drag-race-leaderboard](https://github.com/jm29wq8ssh-cmd/drag-race-leaderboard) | Leaderboard of queens by points-per-episode across franchises, static multi-page site (data: Hand-entered data.js) | small | 2026-03-13 |
| [jmp6778/Data-Wrangling-Beyond-the-Crown-Who-Makes-It-To-The-Top-](https://github.com/jmp6778/Data-Wrangling-Beyond-the-Crown-Who-Makes-It-To-The-Top-) | Data-wrangling course project comparing winners across reality shows including RPDR (R, pandas, DuckDB, Quarto) | small | 2026-12-04 |
| [mabolhal/maythebestwomanwin](https://github.com/mabolhal/maythebestwomanwin) | Sentiment analysis of r/rupaulsdragrace comments on Untucked episodes (data: Reddit API comments; queen names scraped) | small | 2026-09-03 |

## Bots and AI (2)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [tkalejandro/drag-race-mcp](https://github.com/tkalejandro/drag-race-mcp) | Unofficial MCP server providing structured Drag Race knowledge (queens, placements, episodes) for AI assistants; npm package (data: Curated data files in repo (sources not named); licence: LICENSE file present) | real | 2026-08-25 |
| [nacitana61-cmd/drag-race-rag](https://github.com/nacitana61-cmd/drag-race-rag) | Streamlit RAG chatbot answering Drag Race questions (LangChain + Chroma) (data: Embedded text in app.py) | small | 2026-04-26 |

## Fantasy leagues and predictions (15)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [rfriedman22/Rpdr-Fantasy-League](https://github.com/rfriedman22/Rpdr-Fantasy-League) ★1 | Python 'commish' package to run an RPDR fantasy league: season configs, scoring and a generated static site | real | 2026-12-08 |
| [Atticus29/rpdr_fantasy_tracker](https://github.com/Atticus29/rpdr_fantasy_tracker) | R scripts and survey CSVs tracking scores for a friends' RPDR fantasy league (season 11 responses) (data: Hand-collected league survey responses) | real | 2026-12-04 |
| [Brandnamecarr/rpdr-fantasy-league](https://github.com/Brandnamecarr/rpdr-fantasy-league) | Backend API (TypeScript, Prisma, Docker) for an RPDR fantasy league with drafts, episode scoring and fan votes | real | 2026-12-15 |
| [GonzaloGarciaLabuena/dragracerankingweb](https://github.com/GonzaloGarciaLabuena/dragracerankingweb) | Drag Race Ranking: Next.js app to rate queens episode by episode across franchises and generate rankings; live on Vercel | real | 2026-11-18 |
| [jmbilodeaux/rupaul_fantasy_app](https://github.com/jmbilodeaux/rupaul_fantasy_app) | iOS fantasy league app (SwiftUI + Supabase) with browser UX prototype | real | 2026-12-16 |
| [jmhawkins88/fantasy-drag-race](https://github.com/jmhawkins88/fantasy-drag-race) | Flask web app for a fantasy Drag Race league with queens, episodes and predictions | real | 2026-03-01 |
| [paulmourierp-dotcom/dragRacePronostics](https://github.com/paulmourierp-dotcom/dragRacePronostics) | French 'pronostics' (predictions) app for Drag Race with queens, scoring and history (Next.js + Firebase); live on Vercel | real | 2026-08-28 |
| [DragRaceData/Slaydar](https://github.com/DragRaceData/Slaydar) ★1 | Slaydar: Season 19 'people's predictions' page to score queens and predict the winner, single HTML page | small | 2026-12-17 |
| [B0STRA/drag-race-league](https://github.com/B0STRA/drag-race-league) | Drag Race Fantasy League single page with Firebase sync; live on GitHub Pages | small | 2026-12-05 |
| [dailonsmith1-lang/Fantasy-Drag-Race](https://github.com/dailonsmith1-lang/Fantasy-Drag-Race) | Fantasy Drag Race React app with Firebase (template README); live on Vercel | small | 2026-03-26 |
| [Garrett-CM/brickroad](https://github.com/Garrett-CM/brickroad) | Brickroad: fantasy league app for RPDR, v0.1 skeleton | small | 2026-09-11 |
| [Garrett-CM/rpdr-game](https://github.com/Garrett-CM/rpdr-game) | All Stars fantasy league web app (React/Vite), early development v0.7 (licence: MIT (stated in README)) | small | 2026-05-15 |
| [mattshaffer02/All-Stars-Bracket](https://github.com/mattshaffer02/All-Stars-Bracket) | All Stars 11 bracket, single HTML page | small | 2026-07-18 |
| [retrofuturejosh/Drag-Race-Fantasy-League-2026](https://github.com/retrofuturejosh/Drag-Race-Fantasy-League-2026) | Season 18 fantasy league standings page with leaderboard, week-by-week and charts (data: League CSV) | small | 2026-02-21 |
| [Symptom7489/drag-race](https://github.com/Symptom7489/drag-race) | Season 18 fantasy draft league web app (Astro) with accounts and episode scoring | small | 2026-01-06 |

## Season simulators (36)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [boredpikachutoo/2026dragrace](https://github.com/boredpikachutoo/2026dragrace) | Fan update of the edssb-lineage simulator with casts current to 2026 | real | 2026-09-12 |
| [esopare/esoteric-drag-race-simulator](https://github.com/esopare/esoteric-drag-race-simulator) | Esoteric fork of the classic RPDR simulator with franchise builder, hall of fame and track-record maker; live on GitHub Pages | real | 2026-11-06 |
| [ItsDopamina/DragRaceSimulator](https://github.com/ItsDopamina/DragRaceSimulator) | Dopamina's Drag Race simulator v20 in Portuguese with queen bank and bracket formats, single HTML page | real | 2026-05-08 |
| [nazzal5448/drag-race-simulator](https://github.com/nazzal5448/drag-race-simulator) | Fork of the classic TypeScript RPDR simulator (skills-based); live on GitHub Pages | real | 2026-04-14 |
| [rickstorian/Drag-Race-Sim](https://github.com/rickstorian/Drag-Race-Sim) | Drag Race Sim with casts, dice judging, seasons and songs, single HTML page | real | 2026-12-17 |
| [rickstorian/Rickys-drag-race](https://github.com/rickstorian/Rickys-drag-race) | Ricky's Drag Race Simulator with regular/All Stars/All Winners formats and placement chart, single HTML page | real | 2026-12-16 |
| [somewell00-sketch/DragRaceSim](https://github.com/somewell00-sketch/DragRaceSim) | Drag Race Simulator v31.x: large browser simulator with five formats (Regular, Legacy, Assassin, Brackets, All Winners) and Supabase | real | 2026-10-23 |
| [tommylynnnnn/Tommys-drag-race](https://github.com/tommylynnnnn/Tommys-drag-race) | Tommy's Drag Race: browser simulator with real casts through season 15, lip-sync songs and runways, versioned updates | real | 2026-10-28 |
| [vaporwavefm/awesome-amalia](https://github.com/vaporwavefm/awesome-amalia) | Awesome Amalia: RPDR season simulator built with React/Next.js; live at awesome-amalia.vercel.app | real | 2026-11-14 |
| [vildahilda67-sketch/Star-Drag-Race-Simulator](https://github.com/vildahilda67-sketch/Star-Drag-Race-Simulator) | Star Drag Race Simulator with many formats (assassin, tournament, non-elimination), single HTML page | real | 2026-11-10 |
| [xbianchi/werkroom-fantasy](https://github.com/xbianchi/werkroom-fantasy) | Werkroom Fantasy: drag competition simulator with custom casts, stats and multiple season formats | real | 2026-12-15 |
| [9mzct7fyvc-coder/draaag](https://github.com/9mzct7fyvc-coder/draaag) | 'All Winners' drag race simulator as a standalone single HTML page | small | 2026-05-16 |
| [aguacatelicious-byte/Drag-Race-](https://github.com/aguacatelicious-byte/Drag-Race-) | Spanish 'Drag Queens Races' simulator HTML (variant of the same owner's simulator) | small | 2026-11-22 |
| [aguacatelicious-byte/DragQueensRace2020](https://github.com/aguacatelicious-byte/DragQueensRace2020) | 'Drag Queens Races' season simulator in Spanish, single HTML page | small | 2026-11-22 |
| [giannis-beep-beep/drag-race-universe](https://github.com/giannis-beep-beep/drag-race-universe) | 'Drag Race Universe' fan-made simulator in a single very large HTML page | small | 2026-10-14 |
| [glenerysky1-a11y/rupauls-drag-race-simulator](https://github.com/glenerysky1-a11y/rupauls-drag-race-simulator) | Drag Race-style simulator with fictional queens, challenges, lip-syncs and alliances (HTML/JS) | small | 2026-08-09 |
| [leonardomirandaeq-code/rupaulsimulator](https://github.com/leonardomirandaeq-code/rupaulsimulator) | RuPaul's Drag Race simulator in a single HTML page | small | 2026-07-26 |
| [meiyoks/meiyoks-rpdr.github.io](https://github.com/meiyoks/meiyoks-rpdr.github.io) | Script.js for an RPDR simulator (same code as new-rpdr-sim) | small | 2026-01-02 |
| [meiyoks/new-rpdr-sim](https://github.com/meiyoks/new-rpdr-sim) | Script.js tweak/patch for an RPDR simulator (queen cards) | small | 2026-01-02 |
| [pavo-ai/dragracesimulator](https://github.com/pavo-ai/dragracesimulator) | README-only promo repo for dragracesimulator.pw, a custom-queen season simulator with track records (live site, code not in repo) (licence: MIT (stated)) | small | 2026-11-18 |
| [quincywoonie/Quincy-Drag-race-simulator](https://github.com/quincywoonie/Quincy-Drag-race-simulator) | Werkroom Royale season simulator, single HTML page; live on GitHub Pages | small | 2026-11-14 |
| [RuPaulDragRace/Drag-Race-Simulator](https://github.com/RuPaulDragRace/Drag-Race-Simulator) | Hub page linking several drag/reality simulators (Crown, Island, Top Model) with Discord | small | 2026-11-17 |
| [simonsilverstonatehortua-ship-it/drag-race-simulator](https://github.com/simonsilverstonatehortua-ship-it/drag-race-simulator) | Spanish-language static Drag Race simulator with weekly statuses and JSON import/export | small | 2026-12-03 |
| [somewell00-sketch/DragRace](https://github.com/somewell00-sketch/DragRace) | Portuguese first-person narrative drag competition simulator prototype (create your queen, play episodes) | small | 2026-05-20 |
| [tommylynnnnn/drag-race-simulator](https://github.com/tommylynnnnn/drag-race-simulator) | Tiny 'generate winner' simulator page | small | 2026-04-21 |
| [tommylynnnnn/Drag-Race-Simulator-2026](https://github.com/tommylynnnnn/Drag-Race-Simulator-2026) | Drag Race Simulator 2026 stub page | small | 2026-10-28 |
| [tommylynnnnn/My-Drag-Race-Simulator](https://github.com/tommylynnnnn/My-Drag-Race-Simulator) | Seedable Drag Race-style season simulator with cast import and exportable logs | small | 2026-08-09 |
| [tommylynnnnn/Rupaul-Sim](https://github.com/tommylynnnnn/Rupaul-Sim) | Rupaul-Sim: small browser season simulator | small | 2026-06-20 |
| [tommylynnnnn/Rupauls-Drag-Race-Simulator](https://github.com/tommylynnnnn/Rupauls-Drag-Race-Simulator) | Small browser RPDR simulator (HTML/JS) | small | 2026-08-09 |
| [tommylynnnnn/Star-Dragrace-Sim](https://github.com/tommylynnnnn/Star-Dragrace-Sim) | Star Dragrace Sim: cast selection simulator | small | 2026-06-20 |
| [tommylynnnnn/tommys-drag-race-simulator](https://github.com/tommylynnnnn/tommys-drag-race-simulator) | Small Python command-line simulator with queen list | small | 2026-04-21 |
| [aguacatelicious-byte/DragQueensRace](https://github.com/aguacatelicious-byte/DragQueensRace) | Spanish-language simulator stub (README only) | empty | 2026-11-22 |
| [aldensanjuan29-code/Equestria-s-Drag-Race-Simulator](https://github.com/aldensanjuan29-code/Equestria-s-Drag-Race-Simulator) | Empty repo for 'Equestria's Drag Race' simulator | empty | 2026-08-09 |
| [jm29wq8ssh-cmd/DragRaceSim](https://github.com/jm29wq8ssh-cmd/DragRaceSim) | Empty repo for a Drag Race simulator (same owner as a queen leaderboard) | empty | 2026-02-26 |
| [saynowsaylater-hue/rupauls-draggy-race-simulator](https://github.com/saynowsaylater-hue/rupauls-draggy-race-simulator) | Empty repo for a RuPaul's 'draggy race' simulator | empty | 2026-07-24 |
| [tommylynnnnn/rupaul-drag-race-simulator](https://github.com/tommylynnnnn/rupaul-drag-race-simulator) | README-only stub for a simulator ('the other one is premium') | empty | 2026-04-21 |

## Games and quizzes (6)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [ChazWilms/sissy-that-trivia](https://github.com/ChazWilms/sissy-that-trivia) | Sissy That Trivia: single-page RPDR trivia game with ~154 questions; live on GitHub Pages | real | 2026-07-07 |
| [danishygirl/dragrace](https://github.com/danishygirl/dragrace) | Portuguese Drag Race role-play game site (fictional season with cast sheets and moderator panel) | real | 2026-12-08 |
| [draginvasionparis-cmd/drag-invasion-drag-quizz](https://github.com/draginvasionparis-cmd/drag-invasion-drag-quizz) | French RPDR quiz app for live events (Drag Invasion), with host screen and Supabase | real | 2026-10-22 |
| [lwrocks/super-queen-trivia](https://github.com/lwrocks/super-queen-trivia) ★1 | Super Queen Trivia: bootcamp-era RPDR trivia game in vanilla JS; live on GitHub Pages | small | 2026-01-25 |
| [lenaficchi57b/drag-race-roulette](https://github.com/lenaficchi57b/drag-race-roulette) | Drag Race franchise roulette, single HTML page | small | 2026-01-30 |
| [zaethir/shoey](https://github.com/zaethir/shoey) | Drinking-games web app with RPDR categories (and other shows) | small | 2026-09-05 |

## Fan sites and archives (10)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [aDonaam/rpdr-18](https://github.com/aDonaam/rpdr-18) | Season 18 'Fashion Photo RuView': Next.js gallery and rating of runway looks with SQL backend; live at rpdr-18.vercel.app | real | 2026-12-16 |
| [FenderJMora/drag-race-encyclopedia](https://github.com/FenderJMora/drag-race-encyclopedia) | Drag Race Encyclopedia: React/Vite directory of every US and All Stars queen with filters, profiles and appearance histories (data: RuPaul's Drag Race Fandom wiki via MediaWiki API; licence: Wiki content CC BY-SA (noted)) | real | 2026-10-12 |
| [SebDez/drag-race-pokedex](https://github.com/SebDez/drag-race-pokedex) | DRQ Queendex: Angular app to browse, filter and quiz yourself on contestants across franchises (data: SebDez/drag-race-contestants dataset (Fandom wiki)) | real | 2026-12-05 |
| [kydecker/america-my-face](https://github.com/kydecker/america-my-face) ★2 | Meme site built around Monique Heart's 'America, my face...' line (Astro); live site | small | 2026-09-25 |
| [Candichou/elips_page](https://github.com/Candichou/elips_page) | French single-page app about Elips (Drag Race France); live at elips-page.vercel.app | small | 2026-05-04 |
| [chenazam/rpdr](https://github.com/chenazam/rpdr) | React/TypeScript app with a contestants data file (Vite template README) (data: Hand-entered contestants.ts) | small | 2026-04-13 |
| [fabrygameplay-rgb/paige-three-fan-page](https://github.com/fabrygameplay-rgb/paige-three-fan-page) | Fan page for Paige Three (Drag Race UK series 7) with looks and clips | small | 2026-03-14 |
| [tommylynnnnn/Drag-Race-Runway-Archive](https://github.com/tommylynnnnn/Drag-Race-Runway-Archive) | Archive of Drag Race runways (small JS page) | small | 2026-06-06 |
| [tori-penton/rupaul-fanpage.github.io](https://github.com/tori-penton/rupaul-fanpage.github.io) | Practice RuPaul fan page in HTML; live on GitHub Pages | small | 2026-05-30 |
| [Zitroneneis/dragracegayteeveeshow](https://github.com/Zitroneneis/dragracegayteeveeshow) | Silly single-page site for a Drag Race watch-party group chat | small | 2026-05-15 |

## Other (4)

| Repository | What it is | Substance | Pushed |
|---|---|---|---|
| [d-quint/Track-Record-Table-Editor](https://github.com/d-quint/Track-Record-Table-Editor) ★1 | Track Record Table Maker: client-side editor for Drag Race wiki-style track record tables (licence: MIT (stated)) | real | 2026-05-10 |
| [aigleroyal310/RiseUpQueens](https://github.com/aigleroyal310/RiseUpQueens) | Track Record Studio: editor for Drag Race-style track records with Supabase sharing (French UI) | real | 2026-07-16 |
| [GreenRoomSim/JVDatabase](https://github.com/GreenRoomSim/JVDatabase) | Queen database (queens.json) for a fan-run fictional 'Fantasy Drag Race' series (data: Hand-entered) | small | 2026-08-10 |
| [kiriltraykov/dragRaceWithAI](https://github.com/kiriltraykov/dragRaceWithAI) | Podcast-style site where six AI chatbots compete as drag queens in a Drag Race format; live on Netlify | small | 2026-10-31 |
