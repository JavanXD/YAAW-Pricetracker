<?php

declare(strict_types=1);

namespace Yaaw\Tests\Unit\Security;

use PHPUnit\Framework\TestCase;

final class ClientFacingLeakTest extends TestCase
{
    private const FORBIDDEN = [
        'apify',
        'api.apify.com',
        'apify_token',
        'secrets.php',
        'cronjob',
        'delicious_zebu',
        'mysqli',
        'stack trace',
    ];

    /**
     * @return iterable<string, array{0: string}>
     */
    public static function publicAssetPaths(): iterable
    {
        $root = dirname(__DIR__, 3);
        foreach (
            [
                'assets/js/app.js',
                'assets/js/yaaw-price-hint.js',
                'assets/js/yaaw-amazon-url.js',
                'assets/js/yaaw-ui.js',
                'list.html',
                'index.html',
                'impressum.html',
            ] as $rel
        ) {
            yield $rel => [$root . '/' . $rel];
        }
    }

    /** @dataProvider publicAssetPaths */
    public function test_public_assets_contain_no_internal_provider_hints(string $path): void
    {
        self::assertFileExists($path);
        $content = strtolower(file_get_contents($path) ?: '');
        foreach (self::FORBIDDEN as $needle) {
            self::assertStringNotContainsString(
                strtolower($needle),
                $content,
                basename($path) . ' must not mention internal details: ' . $needle
            );
        }
    }

    public function test_pending_price_info_message_is_user_safe(): void
    {
        $localePath = dirname(__DIR__, 3) . '/locales/de.json';
        $json = file_get_contents($localePath) ?: '';
        self::assertStringContainsString('wird in Kürze automatisch ermittelt', $json);
        self::assertStringNotContainsString('APIFY', $json);
        self::assertStringNotContainsString('Cronjob', $json);
        $track = file_get_contents(dirname(__DIR__, 3) . '/core/functions/productTrack.php') ?: '';
        self::assertStringContainsString("yaaw_api_message('price_pending')", $track);
    }
}