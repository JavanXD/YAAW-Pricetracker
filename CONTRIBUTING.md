# Contributing to YAAW-Pricetracker

## Secrets and credentials

- **Never** commit real credentials. Runtime config lives in `core/secrets.php` (gitignored) or environment variables (`YAAW_*` or the same names as in `core/secrets.example.php`).
- Use `core/secrets.example.php` as the template only.
- Do not add Android keystores (`.keystore`, `.jks`, `.p12`), `google-services.json`, or `.env` files with secrets.

### Pre-commit (recommended)

```bash
pip install pre-commit
pre-commit install
```

This runs [gitleaks](https://github.com/gitleaks/gitleaks) with `.gitleaks.toml` and `.gitleaks.baseline.json` so only **new** leaks fail the hook. Historical findings stay in the baseline until you intentionally refresh it.

### Android / `app/` folder

If you add a mobile app under `app/`, keep signing keys out of git. Use CI secrets (e.g. GitHub Actions encrypted secrets) for release signing only.

## Tests

See [TESTING.md](TESTING.md).