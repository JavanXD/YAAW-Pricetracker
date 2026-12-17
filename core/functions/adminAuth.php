<?php

require_once __DIR__ . '/yaawSecrets.php';

/**
 * Admin authentication for cron-only endpoints (autoload, unittest).
 * Credential is sent only via X-Yaaw-Admin header (never query strings).
 */

function yaaw_admin_is_authenticated(): bool
{
    $expected = yaaw_secret('ADMIN_PASSWORD', false);
    if ($expected === null || $expected === '') {
        return false;
    }
    $header = $_SERVER['HTTP_X_YAAW_ADMIN'] ?? '';

    if (!is_string($header) || $header === '') {
        return false;
    }

    return hash_equals($expected, $header);
}

/** Send 403 and exit when admin credentials are missing or invalid. */
function yaaw_admin_require(): void
{
    if (!yaaw_admin_is_authenticated()) {
        if (!headers_sent()) {
            http_response_code(403);
        }
        die('Failed authentication.');
    }
}