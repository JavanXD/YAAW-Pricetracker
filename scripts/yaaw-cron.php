#!/usr/bin/env php
<?php

declare(strict_types=1);

/**
 * CLI price refresh + notifications (preferred over HTTP autoload).
 *
 * Usage: php scripts/yaaw-cron.php [--dry-run] [--verbose] [--limit=N] [--time-budget=N]
 */

$repoRoot = dirname(__DIR__);

require_once $repoRoot . '/core/yaaw-config.php';
require_once $repoRoot . '/core/functions/cronCli.php';
require_once $repoRoot . '/core/functions/autoloadRun.php';

yaaw_cron_assert_cli();

$opts = getopt('', ['dry-run', 'verbose', 'limit::', 'time-budget::', 'lock-file::', 'help']);

if (isset($opts['help'])) {
    fwrite(STDOUT, <<<HELP
YAAW price cron — run via PHP CLI (preferred over HTTP autoload).

Options:
  --dry-run           Log actions without writing prices or sending mail
  --verbose           Log progress to stderr
  --limit=N           Max tracks per run (default: YAAW_AUTOLOAD_BATCH_LIMIT or 50)
  --time-budget=N     Stop after N seconds (default: 170)
  --lock-file=PATH    Override flock path (default: data/yaaw-cron.lock)
  --help              This text

Exit codes: 0 ok, 1 error, 2 another run holds the lock

HELP);
    exit(YAAW_CRON_EXIT_OK);
}

require_once $repoRoot . '/core/mysql.php';

$lockPath = isset($opts['lock-file']) && is_string($opts['lock-file']) ? $opts['lock-file'] : yaaw_cron_default_lock_path();
$lockFp = yaaw_cron_acquire_lock($lockPath);
if ($lockFp === false) {
    fwrite(STDERR, "YAAW cron: already running (lock: $lockPath)\n");
    exit(YAAW_CRON_EXIT_LOCKED);
}

$started = microtime(true);
$dryRun = isset($opts['dry-run']);
$verbose = isset($opts['verbose']);
$limit = isset($opts['limit']) ? (int) $opts['limit'] : null;
$timeBudget = isset($opts['time-budget']) ? (int) $opts['time-budget'] : null;

$runOptions = [
    'dry_run' => $dryRun,
    'verbose' => $verbose,
    'log' => static function (string $line) use ($verbose): void {
        if ($verbose) {
            fwrite(STDERR, $line . PHP_EOL);
        }
    },
];
if ($limit !== null && $limit > 0) {
    $runOptions['batch_limit'] = $limit;
}
if ($timeBudget !== null && $timeBudget >= 0) {
    $runOptions['time_budget_seconds'] = $timeBudget;
}

try {
    $result = yaaw_autoload_run($mysqli, $runOptions);
} catch (Throwable $e) {
    error_log('YAAW cron failed: ' . $e->getMessage());
    flock($lockFp, LOCK_UN);
    fclose($lockFp);
    exit(YAAW_CRON_EXIT_ERROR);
}

$duration = (int) round(microtime(true) - $started);
fwrite(
    STDERR,
    sprintf(
        "YAAW cron done: tracks=%d prices=%d emails=%d dry_run=%s duration=%ds\n",
        $result['processed_tracks'],
        $result['prices_recorded'],
        $result['emails_sent'],
        $dryRun ? 'yes' : 'no',
        $duration
    )
);

flock($lockFp, LOCK_UN);
fclose($lockFp);
exit(YAAW_CRON_EXIT_OK);