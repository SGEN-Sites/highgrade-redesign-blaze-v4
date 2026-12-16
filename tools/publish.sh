#!/usr/bin/env bash
# publish.sh - the V4 publish gate: export the committed workspace to V4's public repo (branch main) and its noindex
# GitHub Pages preview (branch gh-pages). Never pushes the workspace repo itself.
#   [KEYS_DIR=<folder outside the project holding fal.key>] [FAL_KEY_SCAN=<the fal key>] [HF_KEY=<the Higgsfield key>] \
#   [WAIVE_V12_LIST=1] [PUBLISH_NO_PUSH=1] bash tools/publish.sh "<commit message>"
#
# Environment:
#   KEYS_DIR         a folder OUTSIDE the project holding fal.key; the copies are scanned for that key (--keys)
#   FAL_KEY_SCAN     the fal key itself, for a machine without the key file (--env-key FAL_KEY_SCAN)
#                    One of KEYS_DIR and FAL_KEY_SCAN is required (both may be set): with neither the script stops.
#   HF_KEY           the Higgsfield key; scanned for when set, otherwise one line says it was not scanned
#   WAIVE_V12_LIST   =1 lets the run go on without the V1/V2 residue list (tmp/residue.json), with a loud waiver line:
#                    the operator must then have read the new words against the previous version's public copies
#   PUBLISH_NO_PUSH  =1 does everything up to and including both commits, then prints what it would push and stops
#   V4_RENDERED_OK   the full hash of HEAD (git rev-parse HEAD), set only when the operator has run the rendered checks
#                    (v4-check's contrast, islands, seams, chrome and returning, and all of features-check) on exactly that
#                    commit. Then the gate skips its own rendered run and prints one loud line saying so. Unset, empty or
#                    any other value: the gate runs them.
#
# Every gate runs before anything is committed, and fails closed:
#   1. the workspace is clean; the key sources and residue lists are in place. The commit it stands on is the one this run
#      checks and publishes: it is exported (git archive, so export-ignore paths stay out) into tmp/publish-run.*, and its
#      own tools build and check it there. The workspace's dist/ is neither used nor changed
#   2. the commit message (as committed, trailer included) is scanned with the same key and residue lists as the public
#      copies
#   3. build (with its storefront guard), link check (no broken link), and the static checks on the build:
#      v4-check's unit, tones and keys groups, and v2-revisions-check; then the rendered checks: the build is served on a
#      free port and v4-check's contrast, islands, seams, chrome and returning groups run against it in headless Chrome
#      (log tmp/v4-rendered.log), and features-check with every file of tools/feature-checks/ (log tmp/features-check.log;
#      one of them builds the site without each switchable addition), unless V4_RENDERED_OK names this commit. When the
#      workspace has a newer commit or an edit by then, the run stops
#   4. both public copies: the repo copy (the checked commit) and the preview copy (the checked build, through
#      tools/make-pages-preview.mjs, paths under the project prefix); each refuses a clone of another repo
#   5. secret scan and residue scans of both copies: the private list tmp/v3/residue.json with its allow list
#      tmp/v3/residue-allow.json (both required; they protect V4 too), and the V1/V2 list tmp/residue.json (see WAIVE_V12_LIST)
#   6. the preview stays out of search engines: every page carries the robots noindex meta, robots.txt disallows all
# Before each copy is committed its branch is put back to what GitHub has (a dry run's commit is never carried into
# the next run's push). Then both copies are committed, as the author of the checked commit with only the Co-Authored-By trailer,
# and pushed (unless PUBLISH_NO_PUSH=1). The residue lists live in tmp/ (gitignored, never exported), so this file
# names no word from them.
{ # bash reads this block to its end before it runs any of it, so an edit of this file during a run changes nothing
set -euo pipefail
cd "$(dirname "$0")/.."
# V4 (16 Dec 2026): this source publishes to its own repo and link. V1 keeps SGEN-Sites/highgrade-redesign-blaze (local
# clones publish/repo and preview/), V2 keeps SGEN-Sites/highgrade-redesign-blaze-v2 (publish/v2-repo, publish/v2-pages),
# V3 keeps SGEN-Sites/highgrade-redesign-blaze-v3 (publish/v3-repo, publish/v3-pages); V4's clones are separate, so
# publishing V4 can never write to V1, V2 or V3.
REPO_URL="https://github.com/SGEN-Sites/highgrade-redesign-blaze-v4.git"
PREFIX="/highgrade-redesign-blaze-v4"
SRC_DIR="publish/v4-repo"
PAGES_DIR="publish/v4-pages"
PRIV_LIST="tmp/v3/residue.json"
PRIV_ALLOW="tmp/v3/residue-allow.json"
V12_LIST="tmp/residue.json"
NOINDEX='<meta name="robots" content="noindex, nofollow">'
MSG="${1:-Update}"
TRAILER=$'\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>'
WAIVER=""
SERVE_PID=""

# ---- 1. preconditions: a clean workspace, the key sources, the residue lists ----
[ -z "$(git status --porcelain)" ] || { echo "workspace not clean: commit first"; exit 1; }
# The one commit this run checks and publishes. The checks take minutes, and others may commit, edit or build in the
# workspace meanwhile. So everything from here on works on an export of this commit in a folder of this run (step 3), both
# public copies come from it, and a run whose workspace has moved on stops before step 4.
HEAD_FULL="$(git rev-parse HEAD)"
GIT_NAME="$(git log -1 --format=%an "$HEAD_FULL")"; GIT_EMAIL="$(git log -1 --format=%ae "$HEAD_FULL")"

SCAN=()
if [ -n "${KEYS_DIR:-}" ]; then
  [ -f "$KEYS_DIR/fal.key" ] || { echo "KEYS_DIR is set, but it holds no fal.key"; exit 1; }
  SCAN+=(--keys "$KEYS_DIR/fal.key")
fi
[ -z "${FAL_KEY_SCAN:-}" ] || SCAN+=(--env-key FAL_KEY_SCAN)
[ "${#SCAN[@]}" -gt 0 ] || { echo "no fal key to scan for: set KEYS_DIR (a folder outside the project holding fal.key) or FAL_KEY_SCAN (the key)"; exit 1; }
if [ -n "${HF_KEY:-}" ]; then SCAN+=(--env-key HF_KEY); else echo "HF_KEY is not set: the Higgsfield key is not scanned for (no key to scan for)"; fi

for f in "$PRIV_LIST" "$PRIV_ALLOW"; do
  [ -f "$f" ] || { echo "missing $f: the private residue list ($PRIV_LIST) and its allow list ($PRIV_ALLOW) are both required"; exit 1; }
done
if [ -f "$V12_LIST" ]; then
  V12=1
elif [ "${WAIVE_V12_LIST:-}" = "1" ]; then
  V12=0
  WAIVER="==== WAIVER (WAIVE_V12_LIST=1): the V1/V2 residue list $V12_LIST is missing and was NOT scanned. The operator must have read the new words against the previous version's public copies. ===="
  echo "$WAIVER"
else
  echo "missing $V12_LIST (the V1/V2 residue list): put it back, or set WAIVE_V12_LIST=1 once you have read the new words against the previous version's public copies"
  exit 1
fi

# every residue list over one folder; any hit or a broken setup stops the run
residue() {
  node "$TOOLS/residue-scan.mjs" --dir "$1" --patterns "$PRIV_LIST" --allow "$PRIV_ALLOW" || { echo "residue scan failed (private list): $1"; exit 1; }
  if [ "$V12" = "1" ]; then
    node "$TOOLS/residue-scan.mjs" --dir "$1" --patterns "$V12_LIST" || { echo "residue scan failed (V1/V2 list): $1"; exit 1; }
  fi
}

# ---- the commit by itself, in a folder of this run: its tools check it, its build becomes the preview. Only the pictures
# encoded earlier come from the workspace (tmp/img-cache, git-ignored). The build knows them by the size and the time of
# their source, so a source that is byte for byte the workspace's gets its time too; any other is encoded again ----
mkdir -p tmp
RUN_DIR="$(mktemp -d "$PWD/tmp/publish-run.XXXXXX")"
trap 'rm -rf "$RUN_DIR"; [ -z "$SERVE_PID" ] || kill "$SERVE_PID" 2>/dev/null || true' EXIT
trap 'exit 130' INT TERM
SOURCE="$RUN_DIR/source"; TOOLS="$SOURCE/tools"; BUILD="$SOURCE/dist"; MSG_DIR="$RUN_DIR/messages"
mkdir -p "$SOURCE/tmp" "$MSG_DIR"
git archive "$HEAD_FULL" | tar -x -C "$SOURCE"
if [ -d tmp/img-cache ]; then
  ln -s "$PWD/tmp/img-cache" "$SOURCE/tmp/img-cache"
  git ls-files -z assets/generated assets/photos | while IFS= read -r -d '' f; do if cmp -s "$f" "$SOURCE/$f"; then cp -p "$f" "$SOURCE/$f"; fi; done
fi
echo "checking commit $HEAD_FULL"

# ---- 2. the commit messages, exactly as committed, scanned ----
printf '%s\n' "$MSG$TRAILER" > "$MSG_DIR/commit-message.txt"
printf '%s\n' "Preview: $MSG$TRAILER" > "$MSG_DIR/preview-commit-message.txt"
node "$TOOLS/secret-scan.mjs" --dir "$MSG_DIR" "${SCAN[@]}" || { echo "secret scan failed: the commit message"; exit 1; }
residue "$MSG_DIR"

# ---- 3. build, link check, V4's static checks (the logs stay in the workspace's tmp/) ----
MSYS_NO_PATHCONV=1 node "$SOURCE/src/build.mjs"
node "$TOOLS/link-check.mjs" --dir "$BUILD" > tmp/link-check.log 2>&1 || { tail -30 tmp/link-check.log; echo "link check failed"; exit 1; }
grep -E "^files|broken" tmp/link-check.log | head -3 || true
node "$TOOLS/v4-check.mjs" --dir "$BUILD" --only unit,tones,keys > tmp/v4-check.log 2>&1 || { grep -E -A2 "^FAIL" tmp/v4-check.log | head -40 || true; tail -3 tmp/v4-check.log; echo "v4-check failed"; exit 1; }
tail -1 tmp/v4-check.log
node "$TOOLS/v2-revisions-check.mjs" --dir "$BUILD" > tmp/v2-revisions-check.log 2>&1 || { grep -E -A2 "^FAIL" tmp/v2-revisions-check.log | head -40 || true; tail -3 tmp/v2-revisions-check.log; echo "v2-revisions-check failed"; exit 1; }
tail -1 tmp/v2-revisions-check.log

# ---- 3b. the rendered checks: the build served on a free port, v4-check's browser groups and the checks of V4's additions
# against it (headless Chrome). Both run to their end, so one run shows everything that is wrong ----
# BEGIN rendered_gate
rendered_gate() { # rendered_gate <built folder> [extra v4-check arguments]
  local dir="$1" port i; shift
  port="$(node -e 'const s=require("net").createServer().listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')" || { echo "rendered checks: no free port"; return 1; }
  [ -n "$port" ] || { echo "rendered checks: no free port"; return 1; }
  node "$TOOLS/serve.mjs" --root "$dir" --port "$port" > tmp/v4-rendered-serve.log 2>&1 &
  SERVE_PID=$!
  for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
    kill -0 "$SERVE_PID" 2>/dev/null || { cat tmp/v4-rendered-serve.log; echo "rendered checks: the server stopped"; SERVE_PID=""; return 1; }
    curl -fs -o /dev/null "http://127.0.0.1:$port/" && break
    sleep 0.5
  done
  curl -fs -o /dev/null "http://127.0.0.1:$port/" || { echo "rendered checks: the server does not answer on port $port"; kill "$SERVE_PID" 2>/dev/null || true; SERVE_PID=""; return 1; }
  local rc=0 features_rc=0
  node "$TOOLS/v4-check.mjs" --dir "$dir" --only contrast,islands,seams,chrome,returning --base "http://127.0.0.1:$port" "$@" > tmp/v4-rendered.log 2>&1 || rc=$?
  node "$TOOLS/features-check.mjs" --dir "$dir" --base "http://127.0.0.1:$port" > tmp/features-check.log 2>&1 || features_rc=$?
  kill "$SERVE_PID" 2>/dev/null || true
  wait "$SERVE_PID" 2>/dev/null || true
  SERVE_PID=""
  if [ "$rc" -ne 0 ]; then
    grep -E -A2 "^FAIL" tmp/v4-rendered.log | head -40 || true
    tail -3 tmp/v4-rendered.log
    echo "rendered checks failed (v4-check, exit $rc, full log tmp/v4-rendered.log): nothing is published"
  fi
  if [ "$features_rc" -ne 0 ]; then
    grep -E -A2 "^FAIL" tmp/features-check.log | head -40 || true
    tail -3 tmp/features-check.log
    echo "rendered checks failed (features-check, exit $features_rc, full log tmp/features-check.log): nothing is published"
  fi
  [ "$rc" -eq 0 ] && [ "$features_rc" -eq 0 ] || return 1
  tail -1 tmp/v4-rendered.log
  tail -1 tmp/features-check.log
}
# END rendered_gate
if [ -n "${V4_RENDERED_OK:-}" ] && [ "${V4_RENDERED_OK:-}" = "$HEAD_FULL" ]; then
  RENDERED_NOTE="==== V4_RENDERED_OK: the rendered checks (contrast, islands, seams, chrome, returning, features-check) were run by the operator on commit $HEAD_FULL and NOT by this gate. ===="
  echo "$RENDERED_NOTE"
else
  RENDERED_NOTE=""
  rendered_gate "$BUILD" || { echo "rendered checks failed"; exit 1; }
fi

# ---- 3c. the workspace still stands where this run began. The copies below come from the checked commit either way; but a
# newer commit, or an edit, means that what would go public is no longer what the workspace holds ----
HEAD_NOW="$(git rev-parse HEAD)"
[ "$HEAD_NOW" = "$HEAD_FULL" ] || { echo "HEAD moved from ${HEAD_FULL:0:7} to ${HEAD_NOW:0:7} while the checks ran, and ${HEAD_NOW:0:7} was not checked: nothing is published. Run the gate again."; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "the workspace changed while the checks ran: nothing is published. Commit, then run the gate again."; git status --short | head -20; exit 1; }

# ---- 4. both public copies, from the commit and the build that were checked ----
mkdir -p "$SRC_DIR" "$PAGES_DIR"
if [ ! -d "$SRC_DIR/.git" ]; then git -C "$SRC_DIR" init -q -b main; git -C "$SRC_DIR" remote add origin "$REPO_URL"; fi
if [ ! -d "$PAGES_DIR/.git" ]; then git -C "$PAGES_DIR" init -q -b gh-pages; git -C "$PAGES_DIR" remote add origin "$REPO_URL"; fi
for d in "$SRC_DIR" "$PAGES_DIR"; do # never commit or push from a clone of another repo
  [ "$(git -C "$d" remote get-url origin)" = "$REPO_URL" ] || { echo "$d is a clone of $(git -C "$d" remote get-url origin), not $REPO_URL"; exit 1; }
done
find "$SRC_DIR" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
git archive "$HEAD_FULL" | tar -x -C "$SRC_DIR"
MSYS_NO_PATHCONV=1 node "$TOOLS/make-pages-preview.mjs" --prefix "$PREFIX" --dist "$BUILD" --out "$PAGES_DIR"

# ---- 5. secret and residue scans of both copies ----
for d in "$SRC_DIR" "$PAGES_DIR"; do
  node "$TOOLS/secret-scan.mjs" --dir "$d" "${SCAN[@]}" || { echo "secret scan failed: $d"; exit 1; }
  residue "$d"
done

# ---- 6. the preview is noindex: every page carries the robots meta, robots.txt disallows all ----
grep -qF "$NOINDEX" "$PAGES_DIR/index.html" || { echo "preview: index.html lacks $NOINDEX"; exit 1; }
UNMARKED="$(find "$PAGES_DIR" -name '*.html' -not -path "$PAGES_DIR/.git/*" -exec grep -LF "$NOINDEX" {} + || true)"
[ -z "$UNMARKED" ] || { echo "preview: pages without $NOINDEX:"; echo "$UNMARKED" | head -20; exit 1; }
grep -qx 'Disallow: /' "$PAGES_DIR/robots.txt" || { echo "preview: robots.txt does not say Disallow: /"; exit 1; }

# ---- 7. commit both copies, then push both (or stop here with PUBLISH_NO_PUSH=1) ----
# Only an empty change is skipped. Any other commit failure (a failing hook, an identity error) stops the run (set -e).
# The scanned message file is read on stdin (-F -): git -C would look for a relative -F path inside the copy.
# Put a copy's branch back to what GitHub has, so a commit from an earlier (dry or rejected) run is never carried along:
# with the remote-tracking ref, a soft reset to it; without (never pushed), the unpushed HEAD is deleted. The fetch
# tolerates a remote or branch that does not exist yet (a first publish).
# BEGIN rewind_to_remote
rewind_to_remote() { # rewind_to_remote <copy> <branch>
  git -C "$1" fetch -q origin "+refs/heads/$2:refs/remotes/origin/$2" 2>/dev/null || echo "$1: no $2 on GitHub to fetch (a first publish, or the remote does not answer)"
  if git -C "$1" rev-parse --verify --quiet "refs/remotes/origin/$2" > /dev/null; then
    git -C "$1" reset -q --soft "origin/$2"
  elif git -C "$1" rev-parse --verify --quiet HEAD > /dev/null; then
    git -C "$1" update-ref -d HEAD
  fi
}
# END rewind_to_remote
rewind_to_remote "$SRC_DIR" main
git -C "$SRC_DIR" add -A
if git -C "$SRC_DIR" diff --cached --quiet; then
  echo "repo: nothing to commit"
else
  git -C "$SRC_DIR" -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -q -F - < "$MSG_DIR/commit-message.txt"
fi
rewind_to_remote "$PAGES_DIR" gh-pages
git -C "$PAGES_DIR" add -A
if git -C "$PAGES_DIR" diff --cached --quiet; then
  echo "preview: nothing to commit"
else
  git -C "$PAGES_DIR" -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -q -F - < "$MSG_DIR/preview-commit-message.txt"
fi
# a copy whose first run had nothing to commit has no HEAD: stop before any push (and before the no-push summary)
for d in "$SRC_DIR" "$PAGES_DIR"; do
  git -C "$d" rev-parse --verify --quiet HEAD > /dev/null || { echo "$d has no commit yet (HEAD does not exist): its first run had nothing to commit, so there is nothing to push. Stopping before any push."; exit 1; }
done
last() { git -C "$1" log -1 --format='%h %s' 2>/dev/null || echo "(no commit)"; }
if [ "${PUBLISH_NO_PUSH:-}" = "1" ]; then
  echo "PUBLISH_NO_PUSH=1: both copies are committed and NOT pushed. A run without it would push:"
  echo "  $SRC_DIR   main     -> $REPO_URL   last commit: $(last "$SRC_DIR")"
  echo "  $PAGES_DIR gh-pages -> $REPO_URL   last commit: $(last "$PAGES_DIR")"
  [ -z "$WAIVER" ] || echo "$WAIVER"
  [ -z "$RENDERED_NOTE" ] || echo "$RENDERED_NOTE"
  exit 0
fi
git -C "$SRC_DIR" push -q -u origin main
git -C "$PAGES_DIR" push -q -u origin gh-pages
echo "published: repo $(git -C "$SRC_DIR" rev-parse --short HEAD), preview $(git -C "$PAGES_DIR" rev-parse --short HEAD)"
[ -z "$WAIVER" ] || echo "$WAIVER"
[ -z "$RENDERED_NOTE" ] || echo "$RENDERED_NOTE"
exit 0
}
