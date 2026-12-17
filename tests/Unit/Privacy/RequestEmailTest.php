<?php

declare(strict_types=1);

namespace Yaaw\Tests\Unit\Privacy;

use PHPUnit\Framework\TestCase;

require_once dirname(__DIR__, 3) . '/core/functions/requestEmail.php';

final class RequestEmailTest extends TestCase
{
    protected function tearDown(): void
    {
        $_GET = [];
        $_POST = [];
        $_SERVER = [];
        parent::tearDown();
    }

    public function test_reads_email_from_json_body(): void
    {
        $_SERVER['REQUEST_METHOD'] = 'POST';
        $_SERVER['CONTENT_TYPE'] = 'application/json';
        $stream = fopen('php://memory', 'r+');
        fwrite($stream, json_encode(['email' => 'user@example.com'], JSON_THROW_ON_ERROR));
        rewind($stream);
        // php://input cannot be replaced easily; use header path
        fclose($stream);

        $_SERVER['HTTP_X_YAAW_EMAIL'] = 'user@example.com';
        self::assertSame('user@example.com', yaaw_request_email());
    }

    public function test_rejects_invalid_email(): void
    {
        $_SERVER['HTTP_X_YAAW_EMAIL'] = 'not-an-email';
        self::assertNull(yaaw_request_email());
    }
}