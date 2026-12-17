<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$example = file_get_contents($root . '/core/secrets.php.example');
if ($example === false) {
    fwrite(STDERR, "missing secrets.php.example\n");
    exit(1);
}

$required = [
    'AWS_PUBLIC_KEY',
    'AWS_PRIVATE_KEY',
    'ASSOCIATE_TAG',
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_DATABASE',
    'CORS',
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