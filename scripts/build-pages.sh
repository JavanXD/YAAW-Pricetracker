#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${ROOT}/dist/pages"
PAGES_CONFIG="${ROOT}/assets/js/config.pages.js"

rm -rf "${OUT}"
mkdir -p "${OUT}"

bash "${ROOT}/scripts/sync-locales.sh"

for f in index.html list.html impressum.html download.html manifest.json; do
  cp "${ROOT}/${f}" "${OUT}/"
done

cp -a "${ROOT}/assets" "${OUT}/"
rm -f "${OUT}/assets/js/config.js"

if [[ ! -f "${PAGES_CONFIG}" ]]; then
  echo "missing ${PAGES_CONFIG}" >&2
  exit 1
fi
cp "${PAGES_CONFIG}" "${OUT}/assets/js/config.js"

if ! grep -q "API_BASE: 'https://www.yaaw.de'" "${OUT}/assets/js/config.js"; then
  echo "Pages config.js missing API_BASE https://www.yaaw.de" >&2
  exit 1
fi

touch "${OUT}/.nojekyll"
echo "Pages artifact ready: ${OUT}"