<?php

/**
 * Admin authentication for cron-only endpoints (autoload, unittest).
 * Supports migration from ?admin= in query strings to X-Yaaw-Admin header.
 */

function yaaw_admin_is_authenticated(): bool
{
    if (!defined('ADMIN_PASSWORD') || ADMIN_PASSWORD === '') {
        return false;
    }

    $expected = (string) ADMIN_PASSWORD;

    if (isset($_GET['admin']) && is_string($_GET['admin'])) {
        if (hash_equals($expected, $_GET['admin'])) {
            return true;
        }
    }

    $header = $_SERVER['HTTP_X_YAAW_ADMIN'] ?? '';
    if (is_string($header) && $header !== '' && hash_equals($expected, $header)) {
        return true;
    }

    return false;
}