#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [[ -f package-lock.json ]]; then
  npm install
else
  npm install
fi
mkdir -p assets/bootstrap5/css assets/bootstrap5/js
cp node_modules/bootstrap/dist/css/bootstrap.min.css assets/bootstrap5/css/
cp node_modules/bootstrap/dist/js/bootstrap.bundle.min.js assets/bootstrap5/js/
cp node_modules/jquery/dist/jquery.min.js assets/js/jquery-4.1.0.min.js
sri() {
  openssl dgst -sha384 -binary "$1" | openssl base64 -A
}
cat > assets/frontend-sri.json <<EOF
{
  "bootstrap.min.css": "sha384-$(sri assets/bootstrap5/css/bootstrap.min.css)",
  "bootstrap.bundle.min.js": "sha384-$(sri assets/bootstrap5/js/bootstrap.bundle.min.js)",
  "jquery.min.js": "sha384-$(sri assets/js/jquery-4.1.0.min.js)"
}
EOF
echo "Vendored Bootstrap 5 + jQuery 4. SRI hashes in assets/frontend-sri.json"