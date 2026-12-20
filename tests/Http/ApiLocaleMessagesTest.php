<?php

declare(strict_types=1);

namespace Yaaw\Tests\Http;

use Yaaw\Tests\Support\ControlRunner;
use Yaaw\Tests\Support\DatabaseTestCase;

final class ApiLocaleMessagesTest extends DatabaseTestCase
{
    public function test_empty_product_list_returns_german_message_and_code(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT_LANGUAGE' => 'de-DE,de;q=0.9',
        ], ['email' => 'neu@example.com']);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('empty', $json['code']);
        self::assertSame('Noch keine Produkte in der Liste.', $json['error']);
    }

    public function test_empty_product_list_returns_english_with_accept_language_en(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT_LANGUAGE' => 'en-GB,en;q=0.9',
        ], ['email' => 'neu@example.com']);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('empty', $json['code']);
        self::assertSame('No products in your list yet.', $json['error']);
    }

    public function test_missing_email_on_list_returns_invalid_input_german(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT_LANGUAGE' => 'de',
        ], []);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_input', $json['code']);
        self::assertSame('Ungültige Anfrage.', $json['error']);
    }

    public function test_missing_email_on_list_returns_invalid_input_english(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT_LANGUAGE' => 'en',
        ], []);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_input', $json['code']);
        self::assertSame('Invalid request.', $json['error']);
    }

    public function test_get_method_returns_method_not_allowed_english(): void
    {
        $res = ControlRunner::run('getProductList.php', [
            'REQUEST_METHOD' => 'GET',
            'HTTP_ACCEPT_LANGUAGE' => 'en',
        ], []);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('method_not_allowed', $json['code']);
        self::assertSame('Only POST requests are allowed.', $json['error']);
    }

    public function test_add_product_invalid_email_returns_localized_code(): void
    {
        $res = ControlRunner::run('addProduct.php', [
            'REQUEST_METHOD' => 'POST',
            'CONTENT_TYPE' => 'application/json',
            'HTTP_ACCEPT_LANGUAGE' => 'en',
        ], [
            'product_url' => 'https://www.amazon.de/dp/B079QHMFWC/',
            'email' => 'not-an-email',
        ]);
        $json = json_decode($res['body'], true);
        self::assertIsArray($json);
        self::assertSame('invalid_email', $json['code']);
        self::assertSame('Missing or invalid email address.', $json['error']);
    }
}