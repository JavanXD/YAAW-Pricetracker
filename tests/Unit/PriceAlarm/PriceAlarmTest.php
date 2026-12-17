<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/priceAlarm.php';

final class PriceAlarmTest extends TestCase
{
    public function test_parse_empty_or_missing_returns_null(): void
    {
        self::assertNull(yaaw_parse_price_alarm(null));
        self::assertNull(yaaw_parse_price_alarm(''));
        self::assertNull(yaaw_parse_price_alarm('   '));
        self::assertNull(yaaw_parse_price_alarm(0));
        self::assertNull(yaaw_parse_price_alarm('0'));
    }

    public function test_parse_valid_price(): void
    {
        self::assertSame(19.99, yaaw_parse_price_alarm('19,99'));
        self::assertSame(12.5, yaaw_parse_price_alarm(12.5));
    }

    public function test_invalid_negative(): void
    {
        self::assertTrue(yaaw_price_alarm_is_invalid('-1'));
        self::assertFalse(yaaw_price_alarm_is_invalid(''));
    }

    public function test_suggest_ten_percent_below(): void
    {
        self::assertSame(27.0, yaaw_suggest_price_alarm_from_current(30.0));
        self::assertSame(89.99, yaaw_suggest_price_alarm_from_current(99.99));
    }

    public function test_percent_slider_mapping(): void
    {
        self::assertSame(50.0, yaaw_price_alarm_from_percent(100.0, 50));
        self::assertSame(90.0, yaaw_price_alarm_from_percent(100.0, 90));
    }
}