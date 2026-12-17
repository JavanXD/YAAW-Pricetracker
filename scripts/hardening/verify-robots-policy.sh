#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
ROBOTS="$ROOT/robots.txt"
fail() { echo "FAIL robots: $*" >&2; exit 1; }

if [[ ! -f "$ROBOTS" ]]; then
  echo "OK no robots.txt (default allow for crawlers and AI bots)"
  exit 0
fi

# Blanket deny blocks search engines and AI crawlers — forbidden for this project.
if grep -qiE '^[[:space:]]*Disallow:[[:space:]]*/[[:space:]]*$' "$ROBOTS"; then
  fail "robots.txt must not Disallow: / for all agents"
fi

echo "OK robots.txt allows crawling (no blanket disallow)"