# Testing YAAW

## PHPUnit

```bash
composer install
export DB_HOST=127.0.0.1 DB_USER=root DB_PASSWORD=root DB_DATABASE=yaaw_test
mysql -e "CREATE DATABASE IF NOT EXISTS yaaw_test"
./vendor/bin/phpunit
```

Suites:

- `tests/Unit` — pure PHP helpers
- `tests/Integration` — MySQL (schema in `tests/schema/ci-schema.sql`), including product save with mocked Apify
- `tests/Http` — static/HTML privacy checks

CI runs PHPUnit on PHP 8.3 and 8.5 with a MySQL service container.

## Hardening scripts

```bash
bash scripts/hardening/run-all.sh
```

This includes legacy price regression checks and PHPUnit when `vendor/` is present.

## Secret scanning (local)

```bash
gitleaks detect --config .gitleaks.toml --no-git --no-banner --redact
gitleaks detect --config .gitleaks.toml --baseline-path .gitleaks.baseline.json --no-banner --redact
```

Optional: install [pre-commit](https://pre-commit.com/) per [CONTRIBUTING.md](CONTRIBUTING.md).