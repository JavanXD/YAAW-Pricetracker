<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$snippet = file_get_contents($root . '/hardening/php/php-production.ini.snippet');
if ($snippet === false) {
    fwrite(STDERR, "missing php-production.ini.snippet\n");
    exit(1);
}

if (!preg_match('/^\s*disable_functions\s*=\s*(.+)$/m', $snippet, $m)) {
    fwrite(STDERR, "disable_functions not found in snippet\n");
    exit(1);
}

$disabled = array_flip(array_map('strtolower', array_filter(array_map('trim', explode(',', $m[1])))));

$coreDir = $root . '/core';
$iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($coreDir));
$violations = [];

foreach ($iterator as $file) {
    if (!$file->isFile() || $file->getExtension() !== 'php') {
        continue;
    }
    $path = $file->getPathname();
    $code = file_get_contents($path);
    if ($code === false) {
        continue;
    }
  foreach (extractFunctionCalls($code) as $fn) {
        if (isset($disabled[$fn])) {
            $violations[] = "$fn in " . substr($path, strlen($root) + 1);
        }
    }
}

if ($violations !== []) {
    fwrite(STDERR, "Code calls functions listed in disable_functions:\n  " . implode("\n  ", $violations) . "\n");
    exit(1);
}

echo "OK disable_functions compatible with core PHP sources\n";

/**
 * @return list<string>
 */
function extractFunctionCalls(string $code): array
{
    $tokens = token_get_all($code);
    $calls = [];
    $n = count($tokens);
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($tokens[$i]) || $tokens[$i][0] !== T_STRING) {
            continue;
        }
        $name = strtolower($tokens[$i][1]);
        $j = $i + 1;
        while ($j < $n && is_array($tokens[$j]) && $tokens[$j][0] === T_WHITESPACE) {
            $j++;
        }
        if ($j < $n && $tokens[$j] === '(') {
            $calls[] = $name;
        }
    }
    return $calls;
}