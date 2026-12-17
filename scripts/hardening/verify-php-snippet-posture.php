<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$snippet = file_get_contents($root . '/hardening/php/php-production.ini.snippet');
if ($snippet === false) {
    fwrite(STDERR, "missing php-production.ini.snippet\n");
    exit(1);
}

$checks = [
    'expose_php = Off',
    'allow_url_include = Off',
    'allow_url_fopen = Off',
    'disable_functions =',
    'file_uploads = Off',
];

foreach ($checks as $needle) {
    if (strpos($snippet, $needle) === false) {
        fwrite(STDERR, "php-production.ini.snippet missing: $needle\n");
        exit(1);
    }
}

$template = $root . '/hardening/php/open_basedir.plesk.template';
if (!is_readable($template) || strpos(file_get_contents($template) ?: '', 'open_basedir') === false) {
    fwrite(STDERR, "open_basedir.plesk.template missing or incomplete\n");
    exit(1);
}

echo "OK php-production.ini.snippet posture\n";