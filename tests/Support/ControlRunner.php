<?php

declare(strict_types=1);

namespace Yaaw\Tests\Support;

final class ControlRunner
{
    /**
     * @param array<string, mixed> $server
     * @param array<string, mixed> $body
     *
     * @return array{headers: list<string>, body: string, http_code: int}
     */
    public static function run(string $controlPhp, array $server, array $body): array
    {
        $root = dirname(__DIR__, 2);
        $cmd = [
            PHP_BINARY,
            $root . '/tests/Support/run-control.php',
            $controlPhp,
            json_encode($server, JSON_THROW_ON_ERROR),
            json_encode($body, JSON_THROW_ON_ERROR),
        ];

        $proc = proc_open(
            $cmd,
            [
                1 => ['pipe', 'w'],
                2 => ['pipe', 'w'],
            ],
            $pipes,
            $root
        );
        if (!is_resource($proc)) {
            throw new \RuntimeException('Failed to start control runner');
        }
        $stdout = stream_get_contents($pipes[1]);
        $stderr = stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        $code = proc_close($proc);
        if ($code !== 0) {
            throw new \RuntimeException('Control runner failed: ' . $stderr);
        }

        /** @var array{headers: list<string>, body: string, http_code: int} $decoded */
        $decoded = json_decode($stdout, true, 512, JSON_THROW_ON_ERROR);

        return $decoded;
    }

    /** @param list<string> $headers */
    public static function headerValue(array $headers, string $name): ?string
    {
        $needle = strtolower($name) . ':';
        foreach ($headers as $line) {
            if (str_starts_with(strtolower($line), $needle)) {
                return trim(substr($line, strlen($name) + 1));
            }
        }

        return null;
    }
}