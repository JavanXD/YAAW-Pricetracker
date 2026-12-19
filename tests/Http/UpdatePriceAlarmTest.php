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
        $add = ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'owner@example.com',
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'priceAlarm' => 5,
        ]);
        $added = json_decode($add['body'], true);
        self::assertIsArray($added);
        self::assertArrayNotHasKey('error', $added, (string) ($added['error'] ?? $add['body']));
    }

    private function ownerTrackId(): int
    {
        $email = 'owner@example.com';
        $stmt = $this->db()->prepare(
            'SELECT T.TrackID FROM Tracks T
             INNER JOIN Users U ON U.UserID = T.UserID
             WHERE U.Email = ? AND T.IsActive = 1
             ORDER BY T.TrackID DESC LIMIT 1'
        );
        self::assertNotFalse($stmt);
        $stmt->bind_param('s', $email);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();
        self::assertIsArray($row);

        return (int) $row['TrackID'];
    }

    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

    public function test_owner_can_update_price_alarm(): void
    {
        $trackId = $this->ownerTrackId();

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
        $trackId = $this->ownerTrackId();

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