<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/tests/bootstrap.php';
require_once dirname(__DIR__, 3) . '/core/functions/cronCli.php';

final class CronCliTest extends TestCase
{
    public function test_acquire_lock_blocks_second_holder(): void
    {
        $path = sys_get_temp_dir() . '/yaaw-cron-test-' . getmypid() . '.lock';
        @unlink($path);

        $first = yaaw_cron_acquire_lock($path);
        self::assertIsResource($first);
        $second = yaaw_cron_acquire_lock($path);
        self::assertFalse($second);

        flock($first, LOCK_UN);
        fclose($first);
        @unlink($path);
    }

    public function test_dry_run_autoload_does_not_insert_prices(): void
    {
        require_once dirname(__DIR__, 3) . '/core/functions/autoloadRun.php';

        try {
            $mysqli = new mysqli('127.0.0.1', getenv('DB_USER') ?: 'root', getenv('DB_PASSWORD') ?: 'root', '', (int) (getenv('DB_PORT') ?: 3306));
        } catch (mysqli_sql_exception $e) {
            self::markTestSkipped('MySQL not available: ' . $e->getMessage());
        }
        if ($mysqli->connect_errno) {
            self::markTestSkipped('MySQL not available');
        }
        $db = getenv('DB_DATABASE') ?: 'yaaw_test';
        $mysqli->query("CREATE DATABASE IF NOT EXISTS `$db`");
        $mysqli->select_db($db);

        $sql = file_get_contents(dirname(__DIR__, 2) . '/schema/ci-schema.sql');
        self::assertNotFalse($sql);
        $mysqli->multi_query($sql);
        while ($mysqli->more_results() && $mysqli->next_result()) {
        }
        $mysqli->query("INSERT INTO Users (UserID, Email) VALUES (1, 'cron@example.com')");
        $mysqli->query("INSERT INTO Products (ProductID, ASIN, Region, ProductCode, ProductTitle, ProductUrl, ProductImage, LastUpdate)
            VALUES (9, 'B079QHMFWC', 'de', 'EUR', 'Dry', 'http://example/', '', 0)");
        $mysqli->query("INSERT INTO Tracks (TrackID, UserID, ProductID, IsActive, PriceStarted, PriceAlarm) VALUES (9, 1, 9, 1, 0, 50)");

        $fetcher = static fn (string $region, array $asins): array => [
            'B079QHMFWC' => [
                'code' => 'EUR',
                'price' => '12.34',
                'image' => '',
                'url' => 'https://www.amazon.de/dp/B079QHMFWC/',
                'title' => 'Dry',
            ],
        ];

        $before = $mysqli->query('SELECT COUNT(*) AS c FROM Prices')->fetch_assoc();
        yaaw_autoload_run($mysqli, [
            'dry_run' => true,
            'price_fetcher' => $fetcher,
            'batch_limit' => 10,
            'refresh_seconds' => 0,
        ]);
        $after = $mysqli->query('SELECT COUNT(*) AS c FROM Prices')->fetch_assoc();
        self::assertSame($before['c'], $after['c']);
    }
}