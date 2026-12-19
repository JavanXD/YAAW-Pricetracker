<?php

declare(strict_types=1);

require_once __DIR__ . '/apiGuard.php';

/**
 * Resolve the user's email from POST JSON, X-Yaaw-Email header, or form POST.
 * Legacy ?email= GET is accepted only for transition (avoid logging query values).
 */
function yaaw_request_email(): ?string
{
    $email = null;

    $body = yaaw_raw_json_body();
    if (is_array($body) && isset($body['email']) && is_string($body['email'])) {
        $email = $body['email'];
    }

    if ($email === null && isset($_SERVER['HTTP_X_YAAW_EMAIL']) && is_string($_SERVER['HTTP_X_YAAW_EMAIL'])) {
        $email = $_SERVER['HTTP_X_YAAW_EMAIL'];
    }

    if ($email === null && $_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['email']) && is_string($_POST['email'])) {
        $email = $_POST['email'];
    }

    // Legacy GET (e.g. old email action links) — transition only.
    if ($email === null && isset($_GET['email']) && is_string($_GET['email'])) {
        $email = $_GET['email'];
    }

  $sanitized = is_string($email) ? yaaw_sanitize_email_header_value($email) : null;
    if ($sanitized === null) {
        return null;
    }

    return $sanitized;
}

/**
 * @return array<string, mixed>|null decoded JSON body (cached per request)
 */
function yaaw_raw_json_body(): ?array
{
    if (getenv('YAAW_TEST') === '1' && array_key_exists('YAAW_TEST_JSON_BODY', $GLOBALS)) {
        $body = $GLOBALS['YAAW_TEST_JSON_BODY'];

        return is_array($body) ? $body : null;
    }

    static $decoded = null;
    static $read = false;

    if ($read) {
        return $decoded;
    }
    $read = true;

    $contentType = $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '';
    if (!str_contains(strtolower($contentType), 'application/json')) {
        return null;
    }
    $maxBytes = yaaw_api_max_json_bytes();
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if (!is_string($raw) || $raw === '') {
        return null;
    }
    if (strlen($raw) > $maxBytes) {
        return null;
    }
    try {
        $parsed = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }

    $decoded = is_array($parsed) ? $parsed : null;

    return $decoded;
}

/**
 * @return array<string, mixed>
 */
function yaaw_read_json_body(): array
{
    $body = yaaw_raw_json_body();

    return is_array($body) ? $body : [];
}