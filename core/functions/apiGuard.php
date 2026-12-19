<?php

declare(strict_types=1);

/** Max JSON body size for API endpoints (bytes). */
function yaaw_api_max_json_bytes(): int
{
    return 65536;
}

function yaaw_api_require_post(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        return;
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        if (PHP_SAPI === 'cli' && getenv('YAAW_TEST') === '1') {
            $GLOBALS['YAAW_TEST_HTTP_CODE'] = 405;
        } else {
            http_response_code(405);
        }
        echo json_encode(['error' => 'Nur POST-Anfragen sind erlaubt.', 'code' => 'method_not_allowed']);
        exit;
    }
}

function yaaw_sanitize_email_header_value(string $value): ?string
{
    if ($value === '' || strlen($value) > 254) {
        return null;
    }
    if (preg_match("/[\r\n\0]/", $value)) {
        return null;
    }
    if (!filter_var($value, FILTER_VALIDATE_EMAIL)) {
        return null;
    }

    return $value;
}

function yaaw_sanitize_mail_subject_fragment(string $value): ?string
{
    $value = trim($value);
    if ($value === '' || strlen($value) > 200) {
        return null;
    }
    if (preg_match("/[\r\n\0]/", $value)) {
        return null;
    }

    return $value;
}