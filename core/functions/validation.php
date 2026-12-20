<?php

declare(strict_types=1);

/**
 * @return array<string, array{tld: string, currency: string}>
 */
function yaaw_marketplaces(): array
{
    static $map = null;
    if ($map !== null) {
        return $map;
    }
    $map = [
        'de' => ['tld' => 'de', 'currency' => 'EUR'],
        'fr' => ['tld' => 'fr', 'currency' => 'EUR'],
        'it' => ['tld' => 'it', 'currency' => 'EUR'],
        'es' => ['tld' => 'es', 'currency' => 'EUR'],
        'nl' => ['tld' => 'nl', 'currency' => 'EUR'],
        'be' => ['tld' => 'be', 'currency' => 'EUR'],
        'com' => ['tld' => 'com', 'currency' => 'USD'],
        'uk' => ['tld' => 'co.uk', 'currency' => 'GBP'],
        'ca' => ['tld' => 'ca', 'currency' => 'CAD'],
        'jp' => ['tld' => 'co.jp', 'currency' => 'JPY'],
        'au' => ['tld' => 'com.au', 'currency' => 'AUD'],
        'pl' => ['tld' => 'pl', 'currency' => 'PLN'],
        'se' => ['tld' => 'se', 'currency' => 'SEK'],
    ];

    return $map;
}

/** @var list<string> */
function yaaw_allowed_shop_regions(): array
{
    return array_keys(yaaw_marketplaces());
}

/** Longest TLD first — avoid matching `com` inside `com.au`. */
function yaaw_amazon_tlds_longest_first(): array
{
    $tlds = array_map(static fn (array $m): string => $m['tld'], yaaw_marketplaces());
    usort($tlds, static fn (string $a, string $b): int => strlen($b) <=> strlen($a));

    return array_values(array_unique($tlds));
}

function yaaw_region_default_currency(string $region): string
{
    $region = yaaw_normalize_shop_region($region);
    $meta = yaaw_marketplaces()[$region] ?? null;

    return $meta['currency'] ?? 'EUR';
}

function yaaw_shop_region_to_tld(string $region): string
{
    $region = yaaw_normalize_shop_region($region);
    $meta = yaaw_marketplaces()[$region] ?? null;

    return $meta['tld'] ?? 'de';
}

function yaaw_region_from_amazon_host(string $host): ?string
{
    $host = strtolower(trim($host, '.'));
    if ($host === '') {
        return null;
    }
    foreach (yaaw_amazon_tlds_longest_first() as $tld) {
        $quoted = preg_quote($tld, '#');
        if (preg_match("#^(?:www|smile)\.amazon\.{$quoted}$#", $host) === 1) {
            foreach (yaaw_marketplaces() as $region => $meta) {
                if ($meta['tld'] === $tld) {
                    return $region;
                }
            }
        }
        if (preg_match("#^amazon\.{$quoted}$#", $host) === 1) {
            foreach (yaaw_marketplaces() as $region => $meta) {
                if ($meta['tld'] === $tld) {
                    return $region;
                }
            }
        }
    }

    return null;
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

    foreach (yaaw_amazon_tlds_longest_first() as $tld) {
        $quoted = preg_quote($tld, '#');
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
/**
 * Pull the first https URL from mobile share text, or return trimmed input.
 */
function yaaw_normalize_user_product_url(string $raw): string
{
    $raw = trim($raw);
    if ($raw === '') {
        return '';
    }
    if (preg_match('#https?://[^\s<>"\']+#i', $raw, $matches) === 1) {
        return rtrim($matches[0], '.,;:!?)}\]\'"');
    }

    return $raw;
}

function yaaw_validate_amazon_product_url(string $url): ?string
{
    $url = yaaw_normalize_user_product_url($url);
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

/**
 * Decode stored HTML entities for safe plain-text UI display (not for HTML output).
 */
function yaaw_plain_display_text(string $text): string
{
    $decoded = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');

    return str_replace("\u{00A0}", ' ', $decoded);
}