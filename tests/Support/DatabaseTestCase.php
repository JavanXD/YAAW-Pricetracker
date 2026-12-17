<?php

declare(strict_types=1);

namespace Yaaw\Tests\Support;

use mysqli;
use PHPUnit\Framework\TestCase;

abstract class DatabaseTestCase extends TestCase
{
    protected static ?mysqli $mysqli = null;

    public static function setUpBeforeClass(): void
    {
        $host = getenv('DB_HOST') ?: '127.0.0.1';
        $user = getenv('DB_USER') ?: 'root';
        $pass = getenv('DB_PASSWORD') ?: 'root';
        $db = getenv('DB_DATABASE') ?: 'yaaw_test';
        $port = (int) (getenv('DB_PORT') ?: '3306');

        try {
            $mysqli = @new mysqli($host, $user, $pass, '', $port);
        } catch (\mysqli_sql_exception $e) {
            self::markTestSkipped('MySQL not available: ' . $e->getMessage());
        }
        if ($mysqli->connect_errno) {
            self::markTestSkipped('MySQL not available: ' . $mysqli->connect_error);
        }
        $mysqli->query('CREATE DATABASE IF NOT EXISTS `' . $mysqli->real_escape_string($db) . '`');
        $mysqli->select_db($db);
        self::$mysqli = $mysqli;
    }

    protected function setUp(): void
    {
        if (self::$mysqli === null) {
            $this->markTestSkipped('No database');
        }
        $this->clearPriceCache();
        $this->resetSchema();
        $this->seedFixtures();
    }

    protected function clearPriceCache(): void
    {
        if (!defined('YAAW_PRICE_CACHE_DIR')) {
            return;
        }
        $dir = YAAW_PRICE_CACHE_DIR;
        if (!is_dir($dir)) {
            return;
        }
        foreach (glob($dir . '/*.json') ?: [] as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }
    }

    protected function resetSchema(): void
    {
        $sql = file_get_contents(dirname(__DIR__) . '/schema/ci-schema.sql');
        self::assertNotFalse($sql);
        self::$mysqli->multi_query($sql);
        while (self::$mysqli->more_results() && self::$mysqli->next_result()) {
        }
    }

    protected function seedFixtures(): void
    {
        $sql = file_get_contents(dirname(__DIR__) . '/fixtures/seed.sql');
        self::assertNotFalse($sql);
        self::$mysqli->multi_query($sql);
        while (self::$mysqli->more_results() && self::$mysqli->next_result()) {
        }
    }

    protected function db(): mysqli
    {
        return self::$mysqli;
    }
}