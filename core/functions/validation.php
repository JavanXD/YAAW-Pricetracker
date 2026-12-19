<?php

declare(strict_types=1);

/** @var list<string> */
function yaaw_allowed_shop_regions(): array
{
    return ['de', 'com', 'uk', 'gb', 'fr', 'it', 'es'];
}

/** @return list<string> Amazon registrable suffixes for product URLs */
function yaaw_amazon_registrable_suffixes(): array
{
    return ['de', 'com', 'co.uk', 'fr', 'it', 'es'];
}

function yaaw_is_non_public_ip(string $ip): bool
{
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_IPV6) === false) {
        return false;
    }

    return filter_var(
        $ip,
        FILTER_VALIDATE_IP,
        FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
    ) === false;
}

function yaaw_is_disallowed_host(string $host): bool
{
    $host = strtolower(trim($host, '.'));
    if ($host === '') {
        return true;
    }
    if (str_contains($host, '@')) {
        return true;
    }

    $literalBlocked = ['localhost', 'metadata', 'metadata.google.internal', 'instance-data'];
    if (in_array($host, $literalBlocked, true)) {
        return true;
    }

    $normalized = $host;
    if (str_starts_with($normalized, '[') && str_ends_with($normalized, ']')) {
        $normalized = substr($normalized, 1, -1);
    }

    if (filter_var($normalized, FILTER_VALIDATE_IP)) {
        return yaaw_is_non_public_ip($normalized);
    }

    return false;
}

function yaaw_host_matches_amazon(string $host): bool
{
    $host = strtolower(trim($host, '.'));
    if ($host === '' || yaaw_is_disallowed_host($host)) {
        return false;
    }

    foreach (yaaw_amazon_registrable_suffixes() as $suffix) {
        $quoted = preg_quote($suffix, '#');
        if (preg_match("#^(?:www|smile)\.amazon\.{$quoted}$#", $host) === 1) {
            return true;
        }
        if (preg_match("#^amazon\.{$quoted}$#", $host) === 1) {
            return true;
        }
    }

    return false;
}

/**
 * Validate user-supplied Amazon product URLs before parsing ASIN / region (SSRF guard).
 *
 * @return string|null Canonical https URL or null when rejected
 */
function yaaw_validate_amazon_product_url(string $url): ?string
{
    $url = trim($url);
    if ($url === '' || strlen($url) > 2048) {
        return null;
    }
    if (str_contains($url, '@') || str_contains($url, "\0")) {
        return null;
    }

    $parts = parse_url($url);
    if (!is_array($parts)) {
        return null;
    }
    if (($parts['scheme'] ?? '') !== 'https') {
        return null;
    }
    if (isset($parts['user']) || isset($parts['pass'])) {
        return null;
    }

    $port = $parts['port'] ?? null;
    if ($port !== null && (int) $port !== 443) {
        return null;
    }

    $host = (string) ($parts['host'] ?? '');
    if (!yaaw_host_matches_amazon($host)) {
        return null;
    }

    $path = $parts['path'] ?? '/';
    if ($path === '') {
        $path = '/';
    }
    $query = isset($parts['query']) && $parts['query'] !== '' ? '?' . $parts['query'] : '';
    $fragment = isset($parts['fragment']) && $parts['fragment'] !== '' ? '#' . $parts['fragment'] : '';

    return 'https://' . strtolower($host) . $path . $query . $fragment;
}

/**
 * Allow only safe https URLs for UI rendering (product links, images).
 */
function yaaw_validate_https_display_url(string $url): ?string
{
    $url = trim($url);
    if ($url === '' || strlen($url) > 2048) {
        return null;
    }
    $lower = strtolower($url);
    if (str_starts_with($lower, 'javascript:') || str_starts_with($lower, 'data:')) {
        return null;
    }

    $parts = parse_url($url);
    if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https') {
        return null;
    }
    if (isset($parts['user']) || isset($parts['pass'])) {
        return null;
    }
    $port = $parts['port'] ?? null;
    if ($port !== null && (int) $port !== 443) {
        return null;
    }
    $host = (string) ($parts['host'] ?? '');
    if ($host === '' || yaaw_is_disallowed_host($host)) {
        return null;
    }

    return $url;
}

function yaaw_normalize_shop_region(string $region): string
{
    $r = strtolower(trim($region));
    if ($r === 'gb') {
        $r = 'uk';
    }

    return in_array($r, yaaw_allowed_shop_regions(), true) ? $r : 'de';
}

function yaaw_normalize_asin(?string $asin): ?string
{
    if ($asin === null) {
        return null;
    }
    $a = strtoupper(trim($asin));
    if (!preg_match('/^[A-Z0-9]{10}$/', $a)) {
        return null;
    }

    return $a;
}