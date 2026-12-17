<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use PHPUnit\Framework\TestCase;

final class SecretsExposureTest extends TestCase
{
    public function test_core_htaccess_denies_secrets_and_mysql(): void
    {
        $ht = file_get_contents(dirname(__DIR__, 2) . '/core/.htaccess');
        self::assertNotFalse($ht);
        self::assertMatchesRegularExpression('/secrets\\\\\.php/', $ht);
        self::assertMatchesRegularExpression('/mysql\\\\\.php/', $ht);
    }

    public function test_yaaw_secrets_helper_does_not_echo_values(): void
    {
        $path = dirname(__DIR__, 2) . '/core/functions/yaawSecrets.php';
        $src = file_get_contents($path);
        self::assertNotFalse($src);
        self::assertStringNotContainsString('echo', $src);
        self::assertStringNotContainsString('print_r', $src);
    }

    public function test_mysql_does_not_print_connection_errors_to_clients(): void
    {
        $src = file_get_contents(dirname(__DIR__, 2) . '/core/mysql.php');
        self::assertNotFalse($src);
        self::assertStringContainsString('error_log(', $src);
        self::assertDoesNotMatchRegularExpression('/echo\s+[^;]*mysqli_connect_error/', $src);
    }
}