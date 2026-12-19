<?php

declare(strict_types=1);

/**
 * Hardened outbound HTTPS client (Apify and other fixed endpoints).
 */

/**
 * @param list<string> $headers
 * @return array{body: string, http_code: int, curl_error: ?string}
 */
function yaaw_curl_https_post(string $url, array $headers, string $body, int $connectTimeout = 15, int $timeout = 120): array
{
    if (!function_exists('curl_init')) {
        return ['body' => '', 'http_code' => 0, 'curl_error' => 'curl extension missing'];
    }

    if (!yaaw_curl_url_is_allowed_endpoint($url)) {
        return ['body' => '', 'http_code' => 0, 'curl_error' => 'URL not allowed'];
    }

    $curl = curl_init($url);
    curl_setopt($curl, CURLOPT_HTTPHEADER, $headers);
    curl_setopt($curl, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($curl, CURLOPT_POST, true);
    curl_setopt($curl, CURLOPT_POSTFIELDS, $body);
    curl_setopt($curl, CURLOPT_SSL_VERIFYHOST, 2);
    curl_setopt($curl, CURLOPT_SSL_VERIFYPEER, true);
    curl_setopt($curl, CURLOPT_CONNECTTIMEOUT, $connectTimeout);
    curl_setopt($curl, CURLOPT_TIMEOUT, $timeout);
    curl_setopt($curl, CURLOPT_FOLLOWLOCATION, false);
    curl_setopt($curl, CURLOPT_MAXREDIRS, 0);
    if (defined('CURLOPT_PROTOCOLS') && defined('CURLPROTO_HTTPS')) {
        curl_setopt($curl, CURLOPT_PROTOCOLS, CURLPROTO_HTTPS);
    }
    if (defined('CURLOPT_REDIR_PROTOCOLS') && defined('CURLPROTO_HTTPS')) {
        curl_setopt($curl, CURLOPT_REDIR_PROTOCOLS, CURLPROTO_HTTPS);
    }

    $responseBody = curl_exec($curl);
    $curlError = curl_errno($curl) ? curl_error($curl) : null;
    $httpCode = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    curl_close($curl);

    return [
        'body' => is_string($responseBody) ? $responseBody : '',
        'http_code' => $httpCode,
        'curl_error' => $curlError,
    ];
}

function yaaw_curl_url_is_allowed_endpoint(string $url): bool
{
    $parts = parse_url($url);
    if (!is_array($parts)) {
        return false;
    }
    if (($parts['scheme'] ?? '') !== 'https') {
        return false;
    }
    if (isset($parts['user']) || isset($parts['pass'])) {
        return false;
    }
    $port = $parts['port'] ?? null;
    if ($port !== null && (int) $port !== 443) {
        return false;
    }
    $host = strtolower((string) ($parts['host'] ?? ''));
    if ($host === '' || yaaw_is_disallowed_host($host)) {
        return false;
    }

    return $host === 'api.apify.com' || str_ends_with($host, '.api.apify.com');
}