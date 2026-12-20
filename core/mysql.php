<?php

require_once __DIR__ . '/functions/yaawSecrets.php';

$host = yaaw_config('DB_HOST', 'localhost') ?? 'localhost';
$user = yaaw_secret('DB_USER', true);
$password = yaaw_secret('DB_PASSWORD', true);
$database = yaaw_secret('DB_DATABASE', true);

if ($user === null || $password === null || $database === null) {
    error_log('YAAW mysql: database credentials are not configured');
    if (PHP_SAPI !== 'cli') {
        require_once __DIR__ . '/functions/apiErrors.php';
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(503);
        echo json_encode(['error' => yaaw_api_message('database'), 'code' => 'database']);
    }
    exit(1);
}

$mysqli = mysqli_connect($host, $user, $password, $database, 3306);

if (mysqli_connect_errno()) {
    error_log('YAAW mysql: connection failed: ' . mysqli_connect_error());
    if (PHP_SAPI !== 'cli') {
        require_once __DIR__ . '/functions/apiErrors.php';
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(503);
        echo json_encode(['error' => yaaw_api_message('database'), 'code' => 'database']);
    }
    exit(1);
}

foreach (
    [
        'CORS' => 'https://www.yaaw.de',
        'WATCHER_URI' => 'https://www.yaaw.de',
        'ASSOCIATE_TAG' => 'yaaw-21',
    ] as $constName => $default
) {
    if (!defined($constName)) {
        define($constName, yaaw_config($constName, $default) ?? $default);
    }
}

$cacheDir = yaaw_config('YAAW_PRICE_CACHE_DIR');
if ($cacheDir !== null && $cacheDir !== '' && !defined('YAAW_PRICE_CACHE_DIR')) {
    define('YAAW_PRICE_CACHE_DIR', $cacheDir);
}

function close_mysql($mysqli): void
{
    $mysqli->close();
}

register_shutdown_function('close_mysql', $mysqli);