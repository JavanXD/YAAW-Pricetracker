<?php

declare(strict_types=1);

require_once __DIR__ . '/yaawSecrets.php';

/** @var int */
const YAAW_CRON_EXIT_OK = 0;

/** @var int */
const YAAW_CRON_EXIT_ERROR = 1;

/** @var int */
const YAAW_CRON_EXIT_LOCKED = 2;

function yaaw_cron_assert_cli(): void
{
    if (PHP_SAPI !== 'cli') {
        header('Content-Type: text/plain; charset=utf-8');
        http_response_code(403);
        echo "YAAW cron must be run via PHP CLI.\n";
        exit(YAAW_CRON_EXIT_ERROR);
    }
}

function yaaw_cron_default_lock_path(): string
{
    $configured = yaaw_config('YAAW_CRON_LOCK_FILE');
    if ($configured !== null && $configured !== '') {
        return $configured;
    }
    $dataDir = dirname(__DIR__, 2) . '/data';
    if (!is_dir($dataDir)) {
        return sys_get_temp_dir() . '/yaaw-cron.lock';
    }

    return $dataDir . '/yaaw-cron.lock';
}

/**
 * @return resource|false open file handle with exclusive lock, or false if already locked / failed
 */
function yaaw_cron_acquire_lock(string $path)
{
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
        error_log('YAAW cron: cannot create lock directory');

        return false;
    }

    $fp = @fopen($path, 'c+');
    if ($fp === false) {
        error_log('YAAW cron: cannot open lock file');

        return false;
    }

    if (!flock($fp, LOCK_EX | LOCK_NB)) {
        fclose($fp);

        return false;
    }

    ftruncate($fp, 0);
    fwrite($fp, (string) getmypid());
    fflush($fp);

    return $fp;
}