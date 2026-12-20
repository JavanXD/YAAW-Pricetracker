<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class ApiGermanMessagesTest extends DatabaseTestCase
{
    public function test_empty_product_list_returns_german_message_and_code(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], ['email' => 'neu@example.com']);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('empty', $json['code']);
        self::assertSame('Noch keine Produkte in der Liste.', $json['error']);
    }

    public function test_missing_email_on_list_returns_invalid_input_german(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
        ], []);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_input', $json['code']);
        self::assertSame('Ungültige Anfrage.', $json['error']);
    }
}