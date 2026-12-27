#!/usr/bin/env bash
# Scheduled refresh (run daily by a systemd user timer; see scripts/systemd/ and README).
#
# In its own worktree on origin/main, so it never touches a branch being worked on:
# re-downloads the pages of seasons that are airing or ended in the last two weeks (other
# pages when their 7-day cache is stale), rebuilds, runs the tests, the audit and the
# models, and re-exports the site's data. If any dataset's rows changed (not just the
# build date), it commits to the branch auto/refresh, opens or updates a pull request, waits for
# the smoke test on that commit and merges it, which publishes the site. If the smoke test fails,
# the PR stays open. On failure it opens a GitHub issue (or comments on the one already open);
# the next run that gets through closes it.
# DRY_RUN=1 stops before committing (and leaves the failure issue alone).
# NO_MERGE=1 leaves the pull request open, to be looked at and merged by hand.
set -euo pipefail
# only the package versions in uv.lock, never whatever is newest today: this runs unattended,
# beside the GitHub login and the YouTube key
export UV_LOCKED=1
REPO=${REPO:-$HOME/code/drag-race-scraper}
WORK=${WORK:-$HOME/scratch/drag-race-refresh}
BRANCH=auto/refresh
step=start
# the failure issue: one open at a time; a later failure comments on it, a run that gets
# through closes it. Trouble reaching GitHub here never changes how the run itself ends.
failure_issues() {
  gh issue list -R "$(git -C "$REPO" remote get-url origin)" --state open --search "Scheduled refresh failed in:title" --json number --jq '.[].number'
}
report_failure() {
  echo "refresh failed at: $step" >&2
  [ -z "${DRY_RUN:-}" ] || return 0
  local repo open body
  repo=$(git -C "$REPO" remote get-url origin) || return 0
  body="The daily refresh failed at step: \`$step\` ($(date -u +%FT%TZ)). See \`journalctl --user -u drag-race-refresh\` on the build machine."
  open=$(failure_issues | head -n 1) || open=
  if [ -n "$open" ]; then
    gh issue comment "$open" -R "$repo" --body "$body" >/dev/null || true
  else
    gh issue create -R "$repo" --title "Scheduled refresh failed" --body "$body" >/dev/null || true
  fi
}
report_success() {
  [ -z "${DRY_RUN:-}" ] || return 0
  local repo n
  repo=$(git -C "$REPO" remote get-url origin) || return 0
  for n in $(failure_issues || true); do
    gh issue close "$n" -R "$repo" --comment "The daily refresh got through again ($(date -u +%FT%TZ)): $1." >/dev/null || true
  done
}
trap report_failure ERR

# wait for memory and disk (herdr is shared), up to two hours
step=memcheck
for i in $(seq 1 12); do
  if memcheck 1G --disk 300M >/dev/null; then break; fi
  [ "$i" = 12 ] && { echo "not enough memory or disk for two hours; skipping today"; exit 0; }
  sleep 600
done

step=worktree
git -C "$REPO" fetch -q origin
if [ ! -d "$WORK/.git" ] && [ ! -f "$WORK/.git" ]; then
  git -C "$REPO" worktree add -q --detach "$WORK" origin/main
  cp -r "$REPO/cache" "$WORK/cache" 2>/dev/null || true
fi
cd "$WORK"
# throw away whatever an earlier run left (a run that stops early, e.g. "no data changed",
# leaves its export behind), before switching: a dirty tree makes the checkout refuse
git reset -q --hard
git clean -qfd -e cache -e output -e .venv
git checkout -q -f --detach origin/main
git reset -q --hard origin/main
[ -f "$REPO/settings.yml" ] && ln -sf "$REPO/settings.yml" settings.yml

step=fetch
recent=$(python3 - <<'PY'
import json, datetime
today = datetime.date.today()
rows = json.load(open("web/data/seasons.json"))["rows"]
ids = [r["season_id"] for r in rows if r["airing"] or (r.get("finale_date") and 0 <= (today - datetime.date.fromisoformat(r["finale_date"])).days < 14)]
print(" ".join(f"--season {i}" for i in ids))
PY
)
[ -n "$recent" ] && uv run drag-race-scrape fetch --refresh $recent
uv run drag-race-scrape fetch
step=build;  uv run drag-race-scrape build
step=audit;  uv run python analysis/audit.py
step=models; uv run --group analysis python analysis/placement_model.py >/dev/null
             uv run --group analysis python analysis/season_sim.py >/dev/null   # after placement_model
             uv run --group analysis python analysis/challenge_model.py >/dev/null
             uv run --group analysis python analysis/fame_model.py >/dev/null   # network: pageviews, cached 30 days
             uv run --group analysis python analysis/lipsync_model.py >/dev/null
             uv run --group analysis python analysis/lipsync_extras.py >/dev/null   # after lipsync_model
step=export; uv run python dashboard/export.py >/dev/null
step=videos; uv run python tools/youtube/videos.py --quiet || uv run python tools/youtube/videos.py --match --quiet   # YouTube (weekly); if the API fails, the cached uploads
step=share;  uv run --group cards python tools/share-card/pages.py >/dev/null   # share pages and cards
step=feed;   uv run python tools/feed/feed.py   # what's new (web/feed.xml): what this refresh added, compared with main
step=tests;  uv run pytest -q

step=diff
changed=$(python3 - <<'PY'
import json, subprocess, pathlib
out = []
for p in sorted(pathlib.Path("web/data").rglob("*.json")):   # with subfolders (videos/<season>.json)
    try:
        old = json.loads(subprocess.run(["git", "show", f"HEAD:{p}"], capture_output=True, text=True, check=True).stdout)["rows"]
    except Exception:
        old = None
    new = json.loads(p.read_text())["rows"]
    key = lambda rows: sorted(json.dumps(r, sort_keys=True) for r in rows) if isinstance(rows, list) else rows
    if p.name != "downloads.json" and key(old) != key(new):   # row order alone is not a change
        out.append(str(p.relative_to("web/data").with_suffix("")))
print(" ".join(out))
PY
)
# a card changes without the data when a season's results stop being spoilers
[ -n "$(git status --porcelain web/share)" ] && changed="${changed:+$changed }share-cards"
if [ -z "$changed" ]; then echo "no data changed"; report_success "no data changed"; exit 0; fi
if [ -n "${DRY_RUN:-}" ]; then echo "dry run: data changed in $changed; not committing"; exit 0; fi

step=commit
seasons=$(python3 -c "import json;print(', '.join(r['label'] for r in json.load(open('web/data/seasons.json'))['rows'] if r['airing']))")
echo "- $(date +%F) scheduled refresh: data changed in ${changed}. Airing: ${seasons:-none}." >> docs/log.md
git checkout -q -B "$BRANCH"
git add web docs/log.md
git commit -q -m "Scheduled refresh $(date +%F): ${changed}

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
step=push
git push -q -f origin "$BRANCH"
step=pr
if ! gh pr view "$BRANCH" --json state --jq .state 2>/dev/null | grep -q OPEN; then
  gh pr create --base main --head "$BRANCH" --title "Scheduled data refresh" --body "Opened by the daily refresh on the build machine (scripts/refresh.sh). Data changed in: ${changed}.

Seasons airing: ${seasons:-none}. Tests, the audit and the models all ran before this was pushed. The refresh merges this itself once the smoke test passes, which publishes the site.

🤖 Generated with [Claude Code](https://claude.com/claude-code)" >/dev/null
else
  gh pr comment "$BRANCH" --body "Updated $(date +%F): data changed in ${changed}." >/dev/null
fi
echo "pushed $BRANCH: $changed"
if [ -n "${NO_MERGE:-}" ]; then report_success "data changed, pushed to \`$BRANCH\`"; exit 0; fi

# merge only what the smoke test passed: this commit's own run, waited for up to 40 minutes
step="smoke test"
sha=$(git rev-parse HEAD)
smoke=
for i in $(seq 1 80); do
  smoke=$(gh run list --workflow smoke.yml --event pull_request --commit "$sha" --limit 1 --json status,conclusion \
    --jq '.[] | select(.status == "completed") | .conclusion' || true)   # empty: not started, still running, or GitHub not reached
  [ -z "$smoke" ] || break
  sleep "${POLL:-30}"
done
if [ "$smoke" != success ]; then
  echo "smoke test: ${smoke:-no result after 40 minutes}; the pull request stays open" >&2
  false
fi
# with this machine's own login, not a workflow's token: a merge by a workflow would not start the publish
step=merge
gh pr merge "$BRANCH" --merge --match-head-commit "$sha"
echo "merged $BRANCH"
report_success "data changed, merged and published"
