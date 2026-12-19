<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/apiGuard.php';
require_once dirname(__DIR__, 3) . '/core/functions/sendMail.php';

final class SendMailTest extends TestCase
{
    public function test_rejects_header_injection_in_recipient(): void
    {
        self::assertFalse(sendMail("user@example.com\r\nBcc: evil@example.com", 'Test', '<p>x</p>'));
    }

    public function test_rejects_crlf_in_subject_fragment(): void
    {
        self::assertFalse(sendMail('user@example.com', "ok\r\nX: y", '<p>x</p>'));
    }

    public function test_sanitize_email_rejects_overlong_address(): void
    {
        $long = str_repeat('a', 250) . '@example.com';
        self::assertNull(yaaw_sanitize_email_header_value($long));
    }
}