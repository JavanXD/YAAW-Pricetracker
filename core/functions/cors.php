<?php

declare(strict_types=1);

/**
 * Strict CORS for JSON API endpoints (no credentials; allow-list only).
 */

/** @return list<string> */
function yaaw_cors_allowed_origins(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $raw = yaaw_config('CORS_ALLOWED_ORIGINS', '');
    if ($raw === null || trim($raw) === '') {
        $primary = defined('CORS') ? CORS : 'https://www.yaaw.de';
        $raw = $primary . ',https://javanxd.github.io';
    }

    $parts = preg_split('/\s*,\s*/', trim($raw)) ?: [];
    $cached = array_values(array_unique(array_filter($parts, static fn (string $o): bool => $o !== '')));

    return $cached;
}

function yaaw_cors_resolve_allow_origin(?string $origin, array $allowed): ?string
{
    if ($origin === null || $origin === '') {
        return null;
    }

    return in_array($origin, $allowed, true) ? $origin : null;
}

function yaaw_cors_send_headers(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
    $allowed = yaaw_cors_allowed_origins();
    $reflect = yaaw_cors_resolve_allow_origin(is_string($origin) ? $origin : null, $allowed);

    $lines = [];
    if ($reflect !== null) {
        $lines[] = 'Access-Control-Allow-Origin: ' . $reflect;
        $lines[] = 'Vary: Origin';
    }
    $lines[] = 'Access-Control-Allow-Methods: POST, OPTIONS';
    $lines[] = 'Access-Control-Allow-Headers: Content-Type, X-Yaaw-Email';
    $lines[] = 'Access-Control-Max-Age: 86400';

    if (PHP_SAPI === 'cli' && getenv('YAAW_TEST') === '1') {
        $GLOBALS['YAAW_TEST_HEADERS'] = array_merge($GLOBALS['YAAW_TEST_HEADERS'] ?? [], $lines);

        return;
    }

    foreach ($lines as $line) {
        header($line, false);
    }
}

/** @return bool true when OPTIONS was handled (caller should stop) */
function yaaw_cors_handle_preflight(): bool
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'OPTIONS') {
        return false;
    }
    yaaw_cors_send_headers();
    http_response_code(204);
    if (getenv('YAAW_TEST') === '1') {
        return true;
    }
    exit;
}

/** @return list<string> */
function yaaw_cors_test_headers(): array
{
    return $GLOBALS['YAAW_TEST_HEADERS'] ?? [];
}

function yaaw_api_init_json(): void
{
    if (yaaw_cors_handle_preflight()) {
        return;
    }
    yaaw_cors_send_headers();
    if (PHP_SAPI === 'cli' && getenv('YAAW_TEST') === '1') {
        $GLOBALS['YAAW_TEST_HEADERS'] = array_merge(
            $GLOBALS['YAAW_TEST_HEADERS'] ?? [],
            ['Content-Type: application/json; charset=utf-8']
        );

        return;
    }
    header('Content-Type: application/json; charset=utf-8');
}

function yaaw_api_json_endpoint_bootstrap(): bool
{
    yaaw_api_init_json();

    return ($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS';
}