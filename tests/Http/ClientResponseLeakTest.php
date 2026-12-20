<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use PHPUnit\Framework\TestCase;
use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class ClientResponseLeakTest extends DatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        putenv('YAAW_TEST_APIFY=fail');
    }

    protected function tearDown(): void
    {
        putenv('YAAW_TEST_APIFY');
        parent::tearDown();
    }

    public function test_add_product_and_suggest_price_responses_contain_no_internal_names(): void
    {
        $add = ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'leak@example.com',
            'product_url' => 'https://www.amazon.de/dp/B09B8X9RGM/',
            'priceAlarm' => 5,
        ]);
        self::assertClientBodyClean($add['body']);

        $suggest = ControlRunner::run('suggestProductPrice.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], [
            'email' => 'leak@example.com',
            'product_url' => 'https://www.amazon.de/dp/B09B8X9RGM/',
        ]);
        self::assertClientBodyClean($suggest['body']);
    }

    private static function assertClientBodyClean(string $body): void
    {
        $lower = strtolower($body);
        foreach (['apify', 'api.apify.com', 'secrets.php', 'cronjob', 'mysqli', 'stack trace'] as $bad) {
            TestCase::assertStringNotContainsString($bad, $lower, 'Response leaked: ' . $bad . ' in ' . $body);
        }
    }
}