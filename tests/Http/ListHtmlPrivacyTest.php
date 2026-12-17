<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use PHPUnit\Framework\TestCase;

final class ListHtmlPrivacyTest extends TestCase
{
    public function test_list_html_strips_legacy_email_from_url(): void
    {
        $html = file_get_contents(dirname(__DIR__, 2) . '/list.html');
        self::assertNotFalse($html);
        self::assertStringContainsString('no-referrer', $html);
        self::assertStringContainsString('yaaw-session.js', $html);
        $js = file_get_contents(dirname(__DIR__, 2) . '/assets/js/yaaw-session.js');
        self::assertNotFalse($js);
        self::assertStringContainsString('replaceState', $js);
        self::assertStringContainsString('searchParams', $js);
    }
}