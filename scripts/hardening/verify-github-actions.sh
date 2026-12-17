#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WF_DIR="$ROOT/.github/workflows"
fail() { echo "FAIL github-actions: $*" >&2; exit 1; }

[[ -d "$WF_DIR" ]] || fail "no .github/workflows"

for wf in "$WF_DIR"/*.yml "$WF_DIR"/*.yaml; do
  [[ -f "$wf" ]] || continue
  base="$(basename "$wf")"

  if ! grep -qE '^permissions:\s*$' "$wf"; then
    fail "$base must declare top-level permissions:"
  fi
  if ! grep -A5 '^permissions:' "$wf" | grep -qE 'contents:\s*read'; then
    fail "$base must set permissions.contents: read"
  fi
  if grep -qE 'contents:\s*write' "$wf" || grep -qE 'permissions:\s*write-all' "$wf"; then
    fail "$base must not widen contents to write"
  fi

  while IFS= read -r line; do
    if [[ "$line" =~ uses:[[:space:]]*([^@]+)@([^[:space:]#]+) ]]; then
      ref="${BASH_REMATCH[2]}"
      if [[ ! "$ref" =~ ^[0-9a-f]{40}$ ]]; then
        fail "$base pins actions to commit SHA, got @${ref} in: $line"
      fi
    fi
  done < "$wf"
done

echo "OK GitHub Actions permissions and SHA-pinned actions"