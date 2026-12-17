<?php
/**
 * Price refresh + notification HTTP endpoint (legacy).
 * Prefer CLI: bin/yaaw-cron or php scripts/yaaw-cron.php — see docs/CRON.md
 */

header('Content-Type: text/html; charset=utf-8');

@ini_set('output_buffering', 'Off');
@ini_set('zlib.output_compression', 0);
@ini_set('implicit_flush', 1);
@ob_end_clean();
set_time_limit(0);
ob_start();

echo str_repeat('        ', 1024 * 8);
?>
<!DOCTYPE html>
<html>
<head>
    <title>Autoload</title>
    <meta http-equiv="refresh" content="300">
</head>
<body>

<?php

$initime = time();

require_once __DIR__ . '/../yaaw-config.php';
require_once __DIR__ . '/../mysql.php';
require_once __DIR__ . '/../functions/adminAuth.php';
require_once __DIR__ . '/../functions/autoloadRun.php';

yaaw_admin_require();

$log = static function (string $line): void {
    echo '<p>' . htmlspecialchars($line, ENT_QUOTES, 'UTF-8') . '</p>';
    flush();
    ob_flush();
};

$result = yaaw_autoload_run($mysqli, [
    'verbose' => false,
    'log' => $log,
]);

echo '<p>PHP Time: ' . (time() - $initime) . ' secs </p>';
?>

</body>
</html>