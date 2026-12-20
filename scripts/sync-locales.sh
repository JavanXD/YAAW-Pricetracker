#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="${ROOT}/assets/locales"
mkdir -p "${DEST}"
cp "${ROOT}/locales/de.json" "${DEST}/de.json"
cp "${ROOT}/locales/en.json" "${DEST}/en.json"
echo "Synced locales → ${DEST}"