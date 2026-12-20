<?php

declare(strict_types=1);

const YAAW_API_MSG_INVALID = 'Ungültige Anfrage.';
const YAAW_API_MSG_EMPTY_LIST = 'Noch keine Produkte in der Liste.';
const YAAW_API_MSG_FORBIDDEN = 'Keine Berechtigung für diese Anfrage.';
const YAAW_API_MSG_DATABASE = 'Service vorübergehend nicht verfügbar.';

function yaaw_api_json_error(string $code, string $message): void
{
    echo json_encode(['error' => $message, 'code' => $code]);
    exit;
}