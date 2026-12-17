<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$examplePaths = [$root . '/core/secrets.example.php', $root . '/core/secrets.php.example'];
$example = false;
foreach ($examplePaths as $p) {
    $example = file_get_contents($p);
    if ($example !== false) {
        break;
    }
}
if ($example === false) {
    fwrite(STDERR, "missing core/secrets.example.php (or secrets.php.example)\n");
    exit(1);
}

if (!is_file($root . '/core/functions/yaawSecrets.php')) {
    fwrite(STDERR, "missing core/functions/yaawSecrets.php\n");
    exit(1);
}

$required = [
    'APIFY_TOKEN',
    'ASSOCIATE_TAG',
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_DATABASE',
    'CORS',
    'CORS_ALLOWED_ORIGINS',
    'WATCHER_URI',
    'ADMIN_PASSWORD',
];

foreach ($required as $const) {
    if (!preg_match("/define\(\s*'$const'\s*,/", $example)) {
        fwrite(STDERR, "secrets.php.example missing define('$const')\n");
        exit(1);
    }
}

$gitignore = file_get_contents($root . '/.gitignore');
if ($gitignore === false || strpos($gitignore, 'core/secrets.php') === false) {
    fwrite(STDERR, ".gitignore must list core/secrets.php\n");
    exit(1);
}

echo "OK secrets.php.example and gitignore posture\n";