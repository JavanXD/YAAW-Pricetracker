<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/validation.php';

final class PlainDisplayTextTest extends TestCase
{
    public function test_decodes_nbsp_and_named_entities(): void
    {
        $raw = 'Fire&nbsp;TV&nbsp;Stick &amp; Alexa';
        self::assertSame('Fire TV Stick & Alexa', yaaw_plain_display_text($raw));
    }

    public function test_normalizes_unicode_nbsp(): void
    {
        self::assertSame('A B', yaaw_plain_display_text("A\u{00A0}B"));
    }
}