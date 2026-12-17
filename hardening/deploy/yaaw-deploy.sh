#!/usr/bin/env bash
# YAAW release deploy for the Plesk host (runs as root via systemd, never from the web).
#
#   yaaw-deploy.sh auto              Deploy the GitHub 'deploy' branch head if it is new (path unit / timer).
#   yaaw-deploy.sh deploy <sha>      Build a release from <sha> (must be fetched into the mirror) and activate it.
#   yaaw-deploy.sh rollback          Re-activate the previous release and run the smoke test.
#   yaaw-deploy.sh snapshot <name>   Save the docroot's managed paths as a release (baseline for rollback).
#   yaaw-deploy.sh status
#
# Source of truth is a root-owned bare mirror fetched from GitHub over HTTPS. The Plesk Git
# staging checkout (written by the subscription user) is only a trigger, never a file source.
# Only an allowlist of website files is synced; core/secrets.php is never written or deleted.
set -euo pipefail
umask 022

DOCROOT=${YAAW_DOCROOT:-/var/www/vhosts/yaaw.de/yaaw.de}
BASE=${YAAW_DEPLOY_BASE:-/opt/yaaw/deploy}
MIRROR=$BASE/mirror.git
RELEASES=$BASE/releases
REMOTE=${YAAW_DEPLOY_REMOTE:-https://github.com/JavanXD/YAAW-Pricetracker.git}
BRANCH=${YAAW_DEPLOY_BRANCH:-deploy}
LOG=${YAAW_DEPLOY_LOG:-/var/log/yaaw/deploy.log}
SMOKE=${YAAW_SMOKE:-/opt/yaaw/bin/yaaw-smoke.sh}
KEEP=${YAAW_KEEP_RELEASES:-3}
OWNER=yaaw_de
GROUP=psacln

ROOT_FILES=(index.html list.html impressum.html download.html manifest.json .htaccess)
MANAGED_DIRS=(assets core bin scripts)

log() { printf '%s yaaw-deploy: %s\n' "$(date -Is)" "$*" | tee -a "$LOG" >&2; }
die() { log "ERROR: $*"; exit 1; }

mkdir -p "$RELEASES" "$(dirname "$LOG")"
exec 9>"$BASE/.lock"
flock -n 9 || { log "another deploy is running"; exit 2; }

mirror_fetch() {
  if [[ ! -d "$MIRROR" ]]; then
    git init -q --bare "$MIRROR"
    git --git-dir="$MIRROR" remote add origin "$REMOTE"
  fi
  git --git-dir="$MIRROR" fetch -q --prune origin "+refs/heads/master:refs/remotes/origin/master"
  if git --git-dir="$MIRROR" ls-remote --exit-code -q origin "refs/heads/$BRANCH" >/dev/null 2>&1; then
    git --git-dir="$MIRROR" fetch -q origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
  fi
}

current_release() { readlink -f "$BASE/current" 2>/dev/null || true; }

build_release() { # $1 = commit sha, $2 = label (tested sha) -> echoes release dir
  local sha=$1 label=${2:-$1} tmp rel
  git --git-dir="$MIRROR" cat-file -e "$sha^{commit}" || die "unknown commit $sha"
  tmp=$(mktemp -d "$RELEASES/.build.XXXXXX")
  git --git-dir="$MIRROR" archive "$sha" | tar -x -C "$tmp"
  rel="$RELEASES/$(date +%Y%m%d-%H%M%S)-${label:0:7}"
  mkdir -p "$rel/bin" "$rel/scripts"
  for f in "${ROOT_FILES[@]}"; do [[ -f "$tmp/$f" ]] && cp -p "$tmp/$f" "$rel/"; done
  cp -a "$tmp/assets" "$tmp/core" "$rel/"
  rm -f "$rel/core/secrets.php" "$rel/core/secrets.example.php" "$rel/core/secrets.php.example"
  cp -p "$tmp/bin/yaaw-cron" "$tmp/bin/.htaccess" "$rel/bin/"
  cp -p "$tmp/scripts/yaaw-cron.php" "$tmp/scripts/price-smoke.php" "$tmp/scripts/.htaccess" "$rel/scripts/"
  rm -rf "$tmp"
  # Cache-bust JS/CSS (Cloudflare edge caches /assets for hours; the server has no CF API token).
  sed -i -E "s#((src|href)=\"assets/[^\"?]+\.(js|css))\"#\1?v=${sha:0:7}\"#g" "$rel"/*.html
  grep -q "API_BASE: ''" "$rel/assets/js/config.js" || { rm -rf "$rel"; die "assets/js/config.js is not same-origin"; }
  echo "$label $sha" > "$rel/.revision"
  echo "$rel"
}

activate() { # $1 = release dir
  local rel=$1 f d
  [[ -d "$rel/core" && -d "$rel/assets" ]] || die "incomplete release $rel"
  for f in "${ROOT_FILES[@]}"; do
    [[ -f "$rel/$f" ]] && install -m 0644 -o "$OWNER" -g "$GROUP" "$rel/$f" "$DOCROOT/$f"
  done
  for d in "${MANAGED_DIRS[@]}"; do
    [[ -d "$rel/$d" ]] || continue
    # --exclude also protects the excluded file from --delete.
    rsync -rlpt --delete --exclude='/secrets.php' --exclude='/.revision' \
      --chmod=D0755,F0644 --chown="$OWNER:$GROUP" "$rel/$d/" "$DOCROOT/$d/"
    find "$DOCROOT/$d" ! -path "$DOCROOT/core/secrets.php" \( ! -user "$OWNER" -o -perm /0022 \) \
      -exec chown "$OWNER:$GROUP" {} + -exec chmod go-w {} + 2>/dev/null || true
  done
  [[ -f "$DOCROOT/bin/yaaw-cron" ]] && chmod 0755 "$DOCROOT/bin/yaaw-cron"
  [[ -f "$DOCROOT/core/secrets.php" ]] || die "core/secrets.php missing after activate"
  ln -sfn "$rel" "$BASE/current.tmp" && mv -Tf "$BASE/current.tmp" "$BASE/current"
  log "activated $(basename "$rel")"
}

prune() {
  local cur prev keep=() r
  cur=$(current_release); prev=$(readlink -f "$BASE/previous" 2>/dev/null || true)
  mapfile -t all < <(ls -1dt "$RELEASES"/*/ 2>/dev/null | sed 's#/$##')
  local n=0
  for r in "${all[@]}"; do
    n=$((n+1))
    if (( n > KEEP )) && [[ "$r" != "$cur" && "$r" != "$prev" ]]; then rm -rf "$r"; log "pruned $(basename "$r")"; fi
  done
}

deploy_sha() { # $1 = commit to build, $2 = label (tested master sha)
  local sha=$1 label=${2:-$1} prev oldprev rel
  prev=$(current_release)
  oldprev=$(readlink -f "$BASE/previous" 2>/dev/null || true)
  rel=$(build_release "$sha" "$label")
  log "deploying $label (build commit ${sha:0:12}) previous=$(basename "${prev:-none}")"
  [[ -n "$prev" ]] && ln -sfn "$prev" "$BASE/previous"
  activate "$rel"
  if YAAW_SMOKE_REVISION="$label" "$SMOKE"; then
    echo "$label" > "$BASE/deployed-sha"
    log "smoke OK, deployed $label"
    prune
    return 0
  fi
  log "smoke FAILED for $label, restoring previous release"
  echo "$label" >> "$BASE/failed-shas"
  if [[ -n "$prev" ]]; then
    [[ -n "$oldprev" && -d "$oldprev" ]] && ln -sfn "$oldprev" "$BASE/previous"
    activate "$prev"
    if YAAW_SMOKE_REVISION="$(cut -d" " -f1 "$prev/.revision" 2>/dev/null)" "$SMOKE"; then log "rollback OK: $(basename "$prev") restored"; else log "rollback smoke ALSO FAILED - manual check needed"; fi
  else
    log "no previous release to restore - manual check needed"
  fi
  return 1
}

cmd=${1:-status}
case "$cmd" in
  auto)
    mirror_fetch
    head=$(git --git-dir="$MIRROR" rev-parse "refs/remotes/origin/$BRANCH")
    tested=$(git --git-dir="$MIRROR" show "$head:DEPLOY_REVISION" 2>/dev/null | tr -d '[:space:]' || true)
    [[ "$tested" =~ ^[0-9a-f]{40}$ ]] || die "deploy head ${head:0:12} has no valid DEPLOY_REVISION"
    parent=$(git --git-dir="$MIRROR" rev-parse "$head^")
    [[ "$parent" == "$tested" ]] || die "deploy head parent ${parent:0:12} != DEPLOY_REVISION ${tested:0:12}"
    git --git-dir="$MIRROR" merge-base --is-ancestor "$tested" refs/remotes/origin/master || die "$tested is not on master"
    if [[ "$(cat "$BASE/deployed-sha" 2>/dev/null)" == "$tested" ]]; then log "already deployed ${tested:0:12}"; exit 0; fi
    if grep -qx "$tested" "$BASE/failed-shas" 2>/dev/null; then log "skip ${tested:0:12}: smoke failed before"; exit 0; fi
    deploy_sha "$head" "$tested"
    ;;
  deploy)
    mirror_fetch
    sha=$(git --git-dir="$MIRROR" rev-parse "${2:?sha}^{commit}")
    deploy_sha "$sha" "$sha"
    ;;
  rollback)
    prev=$(readlink -f "$BASE/previous" 2>/dev/null || true)
    [[ -n "$prev" && -d "$prev" ]] || die "no previous release"
    cur=$(current_release)
    activate "$prev"; ln -sfn "$cur" "$BASE/previous"
    "$SMOKE" && log "manual rollback to $(basename "$prev") OK" || die "smoke failed after rollback"
    ;;
  snapshot)
    name=${2:?name}; rel="$RELEASES/$(date +%Y%m%d-%H%M%S)-$name"
    mkdir -p "$rel"
    for f in "${ROOT_FILES[@]}"; do [[ -f "$DOCROOT/$f" ]] && cp -p "$DOCROOT/$f" "$rel/"; done
    for d in "${MANAGED_DIRS[@]}"; do [[ -d "$DOCROOT/$d" ]] && rsync -a --exclude='/secrets.php' "$DOCROOT/$d/" "$rel/$d/"; done
    echo "$name" > "$rel/.revision"
    ln -sfn "$rel" "$BASE/current"
    log "snapshot $(basename "$rel") saved as current"
    ;;
  status)
    echo "current:  $(basename "$(current_release)")"
    echo "previous: $(basename "$(readlink -f "$BASE/previous" 2>/dev/null || echo none)")"
    echo "deployed: $(cat "$BASE/deployed-sha" 2>/dev/null || echo unknown)"
    ls -1t "$RELEASES"
    ;;
  *) echo "usage: $0 auto|deploy <sha>|rollback|snapshot <name>|status" >&2; exit 64 ;;
esac
