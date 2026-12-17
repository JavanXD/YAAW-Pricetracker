#!/usr/bin/env bash
# Fail when legacy Bootstrap 3/4-only markup remains in shipped frontend sources.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
fail() { echo "FAIL bootstrap5-markup: $*" >&2; exit 1; }

PATTERN='(data-toggle=|data-dismiss=|data-parent=|\bform-group\b|\bform-row\b|\bno-gutters\b|\bcard-block\b|\bjumbotron\b|\btext-left\b|\btext-right\b|\bfloat-left\b|\bfloat-right\b|\bml-[0-5]\b|\bmr-[0-5]\b|\bpl-[0-5]\b|\bpr-[0-5]\b|\bhidden-xs-|\bhidden-sm-|\bhidden-md-|\bhidden-lg-|\bhidden-xl-|\bbg-faded\b|\bmy-12\b|\bcustom-control\b|\binput-group-append\b|\binput-group-prepend\b)'

FILES=()
while IFS= read -r f; do FILES+=("$f"); done < <(
  find "$ROOT" -type f \( -name '*.html' -o -name '*.js' \) \
    ! -path '*/assets/bootstrap4/*' \
    ! -path '*/assets/bootstrap5/*' \
    ! -path '*/docs/*' \
    ! -path '*/app/*' \
    ! -path '*/node_modules/*' \
    ! -path '*/vendor/*' \
    ! -path '*/dist/*' \
    2>/dev/null
)

violations=()
for f in "${FILES[@]}"; do
  if grep -nE "$PATTERN" "$f" >/dev/null 2>&1; then
    while IFS= read -r line; do violations+=("$f:$line"); done < <(grep -nE "$PATTERN" "$f" || true)
  fi
done

if ((${#violations[@]} > 0)); then
  printf '%s\n' "${violations[@]}" >&2
  fail "legacy Bootstrap markup found (${#violations[@]} hits)"
fi

echo "OK no legacy Bootstrap 3/4-only markup in frontend HTML/JS"