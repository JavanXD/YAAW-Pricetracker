<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$iniPath = $root . '/core/.user.ini';
$ini = parse_ini_file($iniPath, false, INI_SCANNER_RAW);
if ($ini === false) {
    fwrite(STDERR, "could not parse core/.user.ini\n");
    exit(1);
}

$required = [
    'expose_php' => '0',
    'display_errors' => '0',
    'log_errors' => '1',
    'allow_url_include' => '0',
    'allow_url_fopen' => '0',
    'file_uploads' => '0',
    'session.cookie_httponly' => '1',
    'session.cookie_secure' => '1',
    'session.cookie_samesite' => 'Lax',
    'session.use_strict_mode' => '1',
];

$failed = false;
foreach ($required as $key => $expected) {
    if (!array_key_exists($key, $ini)) {
        fwrite(STDERR, "missing $key in core/.user.ini\n");
        $failed = true;
        continue;
    }
    $actual = strtolower((string) $ini[$key]);
    $exp = strtolower($expected);
    if ($actual !== $exp && !($exp === '0' && $actual === 'off') && !($exp === '1' && $actual === 'on')) {
        fwrite(STDERR, "core/.user.ini $key=$actual expected $expected\n");
        $failed = true;
    }
}

if ($failed) {
    exit(1);
}

echo "OK core/.user.ini hardened posture\n";