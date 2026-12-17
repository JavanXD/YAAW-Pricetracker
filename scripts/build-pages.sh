#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${ROOT}/dist/pages"

rm -rf "${OUT}"
mkdir -p "${OUT}"

for f in index.html list.html impressum.html download.html manifest.json; do
  cp "${ROOT}/${f}" "${OUT}/"
done

cp -a "${ROOT}/assets" "${OUT}/"

touch "${OUT}/.nojekyll"

mkdir -p "${OUT}/assets/js"
cat >"${OUT}/assets/js/config.js" <<'EOF'
window.YAAW_CONFIG = {
  API_BASE: 'https://www.yaaw.de',
};
EOF

echo "Pages artifact ready: ${OUT}"