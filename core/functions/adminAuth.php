<?php

/**
 * Admin authentication for cron-only endpoints (autoload, unittest).
 * Credential is sent only via X-Yaaw-Admin header (never query strings).
 */

function yaaw_admin_is_authenticated(): bool
{
    if (!defined('ADMIN_PASSWORD') || ADMIN_PASSWORD === '') {
        return false;
    }

    $expected = (string) ADMIN_PASSWORD;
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