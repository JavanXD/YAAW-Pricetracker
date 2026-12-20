<?php

declare(strict_types=1);

/** @deprecated Use yaaw_api_message() — kept for BC in tests during migration */
const YAAW_API_MSG_INVALID = 'Ungültige Anfrage.';
const YAAW_API_MSG_EMPTY_LIST = 'Noch keine Produkte in der Liste.';
const YAAW_API_MSG_FORBIDDEN = 'Keine Berechtigung für diese Anfrage.';
const YAAW_API_MSG_DATABASE = 'Service vorübergehend nicht verfügbar.';

function yaaw_locales_dir(): string
{
    $root = dirname(__DIR__, 2);
    if (is_dir($root . '/locales')) {
        return $root . '/locales';
    }

    return $root . '/assets/locales';
}

function yaaw_resolve_request_lang(): string
{
    static $resolved = null;
    if ($resolved !== null) {
        return $resolved;
    }

    $headerLang = $_SERVER['HTTP_X_YAAW_LANG'] ?? '';
    if ($headerLang === 'de' || $headerLang === 'en') {
        $resolved = $headerLang;

        return $resolved;
    }

    $accept = $_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '';
    if ($accept !== '') {
        foreach (explode(',', $accept) as $part) {
            $tag = strtolower(trim(explode(';', $part)[0]));
            if ($tag === '' || $tag === '*') {
                continue;
            }
            if (str_starts_with($tag, 'de')) {
                $resolved = 'de';

                return $resolved;
            }
            if (str_starts_with($tag, 'en')) {
                $resolved = 'en';

                return $resolved;
            }
        }
    }

    $body = function_exists('yaaw_raw_json_body') ? yaaw_raw_json_body() : null;
    if (is_array($body) && isset($body['lang']) && is_string($body['lang'])) {
        $lang = $body['lang'];
        if ($lang === 'de' || $lang === 'en') {
            $resolved = $lang;

            return $resolved;
        }
    }

    $resolved = 'de';

    return $resolved;
}

/**
 * @return array<string, mixed>
 */
function yaaw_load_locale_catalog(string $lang): array
{
    static $cache = [];
    $lang = $lang === 'en' ? 'en' : 'de';
    if (isset($cache[$lang])) {
        return $cache[$lang];
    }

    $path = yaaw_locales_dir() . '/' . $lang . '.json';
    if (!is_readable($path)) {
        $cache[$lang] = [];

        return $cache[$lang];
    }
    $raw = file_get_contents($path);
    if ($raw === false) {
        $cache[$lang] = [];

        return $cache[$lang];
    }
    try {
        $parsed = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        $parsed = [];
    }
    $cache[$lang] = is_array($parsed) ? $parsed : [];

    return $cache[$lang];
}

function yaaw_i18n_get_path(array $catalog, string $path): ?string
{
    $parts = explode('.', $path);
    $cur = $catalog;
    foreach ($parts as $part) {
        if (!is_array($cur) || !array_key_exists($part, $cur)) {
            return null;
        }
        $cur = $cur[$part];
    }

    return is_string($cur) ? $cur : null;
}

/**
 * @param array<string, string|int|float>|null $params
 */
function yaaw_i18n_interpolate(string $message, ?array $params): string
{
    if ($params === null || $params === []) {
        return $message;
    }
    foreach ($params as $key => $value) {
        $message = str_replace('{' . $key . '}', (string) $value, $message);
    }

    return $message;
}

/**
 * @param array<string, string|int|float>|null $params
 */
function yaaw_api_message(string $code, ?array $params = null): string
{
    $lang = yaaw_resolve_request_lang();
    $catalog = yaaw_load_locale_catalog($lang);
    $msg = yaaw_i18n_get_path($catalog, 'api.' . $code);
    if ($msg === null) {
        $msg = yaaw_i18n_get_path($catalog, 'api.info.' . $code);
    }
    if ($msg === null) {
        $fallback = yaaw_load_locale_catalog('de');
        $msg = yaaw_i18n_get_path($fallback, 'api.' . $code)
            ?? yaaw_i18n_get_path($fallback, 'api.info.' . $code)
            ?? $code;
    }

    return yaaw_i18n_interpolate($msg, $params);
}

/**
 * @param array<string, string|int|float>|null $params
 */
function yaaw_api_json_error(string $code, ?array $params = null): void
{
    echo json_encode(['error' => yaaw_api_message($code, $params), 'code' => $code]);
    exit;
}

function yaaw_product_pending_title(): string
{
    $lang = yaaw_resolve_request_lang();
    $catalog = yaaw_load_locale_catalog($lang);
    $msg = yaaw_i18n_get_path($catalog, 'product.pendingTitle');
    if ($msg === null) {
        $msg = yaaw_i18n_get_path(yaaw_load_locale_catalog('de'), 'product.pendingTitle') ?? '…';
    }

    return $msg;
}