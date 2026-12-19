<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$path = $root . '/core/functions/outboundHttp.php';
$code = file_get_contents($path);
if ($code === false) {
    fwrite(STDERR, "missing apify.php\n");
    exit(1);
}

if (!preg_match('/CURLOPT_SSL_VERIFYPEER\s*,\s*true/', $code)) {
    fwrite(STDERR, "CURLOPT_SSL_VERIFYPEER must be true\n");
    exit(1);
}
if (!preg_match('/CURLOPT_SSL_VERIFYHOST\s*,\s*2/', $code)) {
    fwrite(STDERR, "CURLOPT_SSL_VERIFYHOST must be 2\n");
    exit(1);
}
if (!preg_match('/CURLOPT_PROTOCOLS\s*,\s*CURLPROTO_HTTPS/', $code)) {
    fwrite(STDERR, "CURLOPT_PROTOCOLS must restrict to HTTPS\n");
    exit(1);
}
if (!preg_match('/CURLOPT_FOLLOWLOCATION\s*,\s*false/', $code)) {
    fwrite(STDERR, "CURLOPT_FOLLOWLOCATION must be false\n");
    exit(1);
}

echo "OK outbound HTTPS client verifies TLS\n";