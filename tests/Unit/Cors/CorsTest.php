<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/tests/bootstrap.php';
require_once dirname(__DIR__, 3) . '/core/functions/cors.php';

final class CorsTest extends TestCase
{
    public function test_resolve_allow_origin_matches_allowlist(): void
    {
        $allowed = ['https://www.yaaw.de', 'https://javanxd.github.io'];
        $this->assertSame(
            'https://javanxd.github.io',
            yaaw_cors_resolve_allow_origin('https://javanxd.github.io', $allowed)
        );
        $this->assertSame(
            'https://www.yaaw.de',
            yaaw_cors_resolve_allow_origin('https://www.yaaw.de', $allowed)
        );
    }

    public function test_resolve_rejects_unknown_origin(): void
    {
        $allowed = ['https://www.yaaw.de', 'https://javanxd.github.io'];
        $this->assertNull(yaaw_cors_resolve_allow_origin('https://evil.example', $allowed));
        $this->assertNull(yaaw_cors_resolve_allow_origin('https://javanxd.github.io.attacker.example', $allowed));
        $this->assertNull(yaaw_cors_resolve_allow_origin('', $allowed));
    }

    public function test_default_allowlist_includes_plesk_and_github_pages(): void
    {
        $list = yaaw_cors_allowed_origins();
        $this->assertContains('https://www.yaaw.de', $list);
        $this->assertContains('https://javanxd.github.io', $list);
        $this->assertNotContains('https://evil.example', $list);
    }
}