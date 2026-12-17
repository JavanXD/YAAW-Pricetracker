<?php

declare(strict_types=1);

/**
 * Load credentials from environment variables (preferred) or core/secrets.php (defines).
 * Never log or return secret values in user-facing output.
 */

function yaaw_secrets_file_path(): string
{
    return dirname(__DIR__) . '/secrets.php';
}

function yaaw_load_secrets_file(): void
{
    static $loaded = false;
    if ($loaded) {
        return;
    }
    $loaded = true;
    $path = yaaw_secrets_file_path();
    if (is_readable($path)) {
        require_once $path;
    }
}

/** @return list<string> */
function yaaw_secret_env_keys(string $name): array
{
    return [$name, 'YAAW_' . $name];
}

function yaaw_is_placeholder_credential(string $value): bool
{
    static $placeholders = [
        'APIFY_TOKEN',
        'DB_USER',
        'DB_PASSWORD',
        'DB_DATABASE',
        'CHANGE_ME_LONG_RANDOM',
        'DB_HOST',
    ];

    return in_array($value, $placeholders, true);
}

/**
 * @param bool $required When true, logs a server-side error if unset (no secret value in log).
 */
function yaaw_secret(string $name, bool $required = true): ?string
{
    yaaw_load_secrets_file();

    foreach (yaaw_secret_env_keys($name) as $envKey) {
        $fromEnv = getenv($envKey);
        if ($fromEnv !== false && $fromEnv !== '') {
            return $fromEnv;
        }
    }

    if (defined($name)) {
        $constant = constant($name);
        if (is_string($constant) && $constant !== '' && !yaaw_is_placeholder_credential($constant)) {
            return $constant;
        }
        if (is_string($constant) && $constant !== '' && yaaw_is_placeholder_credential($constant)) {
            if ($required) {
                error_log("YAAW: required config '$name' is still a placeholder in core/secrets.php or env");
            }

            return null;
        }
    }

    if ($required) {
        error_log("YAAW: required config '$name' is not set (set env or core/secrets.php)");
    }

    return null;
}

/**
 * Non-secret configuration (may have safe defaults).
 */
function yaaw_config(string $name, ?string $default = null): ?string
{
    return yaaw_secret($name, false) ?? $default;
}