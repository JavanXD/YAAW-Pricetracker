<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$paths = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root . '/core'));
$violations = [];

foreach ($paths as $file) {
    if (!$file->isFile() || $file->getExtension() !== 'php') {
        continue;
    }
    $content = file_get_contents($file->getPathname());
    if ($content === false) {
        continue;
    }
    if (preg_match('/\$_GET\s*\[\s*[\'"]admin[\'"]\s*\]/', $content)) {
        $violations[] = $file->getPathname();
    }
    if (preg_match('/\$_REQUEST\s*\[\s*[\'"]admin[\'"]\s*\]/', $content)) {
        $violations[] = $file->getPathname();
    }
}

$scanFiles = glob($root . '/*.html') ?: [];
$scanFiles[] = $root . '/assets/js/app.js';
$scanFiles[] = $root . '/hardening/cron/yaaw-autoload.sh';
foreach ($scanFiles as $path) {
    if (!is_readable($path)) {
        continue;
    }
    $content = file_get_contents($path);
    if ($content !== false && preg_match('/[?&]admin=/', $content)) {
        $violations[] = $path;
    }
}

if ($violations !== []) {
    fwrite(STDERR, "admin password must not appear in query strings:\n  " . implode("\n  ", $violations) . "\n");
    exit(1);
}

echo "OK no admin query-string auth in application sources\n";