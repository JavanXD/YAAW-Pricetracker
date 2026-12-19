<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/validation.php';
require_once dirname(__DIR__, 3) . '/core/functions/outboundHttp.php';

final class OutboundHttpTest extends TestCase
{
    public function test_rejects_non_apify_https_endpoint(): void
    {
        $result = yaaw_curl_https_post('https://www.amazon.de/', [], '');
        self::assertSame('URL not allowed', $result['curl_error']);
    }

    public function test_rejects_http_apify_url(): void
    {
        $result = yaaw_curl_https_post('http://api.apify.com/v2/test', [], '');
        self::assertSame('URL not allowed', $result['curl_error']);
    }
}