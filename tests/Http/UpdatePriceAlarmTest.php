<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class UpdatePriceAlarmTest extends DatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        putenv('YAAW_TEST_APIFY=fail');
        ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'owner@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 5,
        ]);
    }

    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

    public function test_owner_can_update_price_alarm(): void
    {
        $trackId = (int) $this->db()->query('SELECT TrackID FROM Tracks LIMIT 1')->fetch_assoc()['TrackID'];

        $res = ControlRunner::run('updatePriceAlarm.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'owner@example.com',
            'TrackID' => $trackId,
            'priceAlarm' => '12.50',
        ]);

        $json = json_decode($res['body'], true);
        self::assertTrue($json['ok']);
        self::assertSame('12.5', $json['PriceAlarm']);
    }

    public function test_other_user_cannot_update_price_alarm(): void
    {
        $trackId = (int) $this->db()->query('SELECT TrackID FROM Tracks LIMIT 1')->fetch_assoc()['TrackID'];

        $res = ControlRunner::run('updatePriceAlarm.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'intruder@example.com',
            'TrackID' => $trackId,
            'priceAlarm' => '1',
        ]);

        $json = json_decode($res['body'], true);
        self::assertSame('forbidden', $json['code']);
    }
}