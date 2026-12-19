<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/validation.php';

final class AmazonUrlValidationTest extends TestCase
{
    public function test_accepts_valid_amazon_de_dp_url(): void
    {
        $url = 'https://www.amazon.de/dp/B079QHMFWC/?tag=foo';
        self::assertSame(
            'https://www.amazon.de/dp/B079QHMFWC/?tag=foo',
            yaaw_validate_amazon_product_url($url)
        );
    }

    public function test_rejects_http_scheme(): void
    {
        self::assertNull(yaaw_validate_amazon_product_url('http://www.amazon.de/dp/B079QHMFWC/'));
    }

    public function test_rejects_internal_ip_literal(): void
    {
        self::assertNull(yaaw_validate_amazon_product_url('https://127.0.0.1/dp/B079QHMFWC/'));
    }

    public function test_rejects_metadata_host(): void
    {
        self::assertNull(yaaw_validate_amazon_product_url('https://169.254.169.254/latest/meta-data/'));
    }

    public function test_rejects_userinfo_trick(): void
    {
        self::assertNull(
            yaaw_validate_amazon_product_url('https://evil@www.amazon.de/dp/B079QHMFWC/')
        );
    }

    public function test_rejects_non_amazon_host(): void
    {
        self::assertNull(yaaw_validate_amazon_product_url('https://evil.example/dp/B079QHMFWC/'));
    }

    public function test_rejects_non_standard_port(): void
    {
        self::assertNull(yaaw_validate_amazon_product_url('https://www.amazon.de:8080/dp/B079QHMFWC/'));
    }

    public function test_display_url_blocks_javascript_scheme(): void
    {
        self::assertNull(yaaw_validate_https_display_url('javascript:alert(1)'));
    }
}