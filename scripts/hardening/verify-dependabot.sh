#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DF="$ROOT/.github/dependabot.yml"
fail() { echo "FAIL dependabot: $*" >&2; exit 1; }

[[ -f "$DF" ]] || fail "missing dependabot.yml"
grep -q 'package-ecosystem: npm' "$DF" || fail "npm ecosystem required"
grep -q 'package-ecosystem: github-actions' "$DF" || fail "github-actions ecosystem required"

echo "OK dependabot covers npm and github-actions"