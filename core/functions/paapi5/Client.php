<?php

require_once __DIR__ . '/Marketplace.php';
require_once __DIR__ . '/Signer.php';

/**
 * PA-API 5 GetItems client. PA-API 5 is deprecated (migrate to Creators API before May 2026).
 *
 * @phpstan-type HttpResult array{body: string, http_code: int, curl_error: ?string}
 */
class YaawPaapi5Client
{
    private const SERVICE = 'ProductAdvertisingAPI';
    private const URI_PATH = '/paapi5/getitems';
    private const CONNECT_TIMEOUT = 5;
    private const TIMEOUT = 15;

    /** @var null|callable(string,list<string>,string): HttpResult */
    private static $httpHandler = null;

    /** @param null|callable(string,list<string>,string): HttpResult $handler */
    public static function setHttpHandler(?callable $handler): void
    {
        self::$httpHandler = $handler;
    }

    /**
     * @param list<string> $asins
     * @return array<string, mixed>|false Decoded JSON or false on transport/parse failure
     */
    public function getItems(string $shopRegion, array $asins): array|false
    {
        if (!function_exists('curl_init')) {
            error_log('YAAW PA-API: cURL extension is not available');

            return false;
        }

        if (!defined('AWS_PUBLIC_KEY') || !defined('AWS_PRIVATE_KEY') || !defined('ASSOCIATE_TAG')) {
            error_log('YAAW PA-API: missing AWS credentials constants in secrets.php');

            return false;
        }

        $asins = array_values(array_filter(array_map('trim', $asins)));
        if ($asins === []) {
            return false;
        }

        $market = yaaw_paapi5_marketplace_for_shop($shopRegion);
        $host = $market['host'];
        $awsRegion = $market['aws_region'];

        $payload = json_encode([
            'ItemIds' => $asins,
            'Resources' => [
                'Images.Primary.Large',
                'ItemInfo.Title',
                'OffersV2.Listings.Price',
                'Offers.Listings.Price',
            ],
            'Marketplace' => $market['marketplace'],
            'PartnerType' => 'Associates',
            'PartnerTag' => ASSOCIATE_TAG,
        ], JSON_THROW_ON_ERROR);

        $amzDate = gmdate('Ymd\THis\Z');
        $dateStamp = gmdate('Ymd');

        $headers = yaaw_paapi5_signed_headers(
            $host,
            'POST',
            self::URI_PATH,
            $payload,
            self::SERVICE,
            $awsRegion,
            AWS_PUBLIC_KEY,
            AWS_PRIVATE_KEY,
            $amzDate,
            $dateStamp
        );

        $url = "https://$host" . self::URI_PATH;
        $result = self::$httpHandler !== null
            ? (self::$httpHandler)($url, $headers, $payload)
            : self::curlPost($url, $headers, $payload);

        if ($result['curl_error'] !== null) {
            error_log('YAAW PA-API: curl error: ' . $result['curl_error']);

            return false;
        }

        if ($result['http_code'] !== 200) {
            error_log('YAAW PA-API: HTTP ' . $result['http_code'] . ' from GetItems');

            return false;
        }

        if ($result['body'] === '') {
            error_log('YAAW PA-API: empty response body');

            return false;
        }

        try {
            $decoded = json_decode($result['body'], true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $e) {
            error_log('YAAW PA-API: invalid JSON response');

            return false;
        }

        if (!is_array($decoded)) {
            return false;
        }

        if (isset($decoded['Errors']) && is_array($decoded['Errors'])) {
            foreach ($decoded['Errors'] as $err) {
                if (!is_array($err)) {
                    continue;
                }
                $code = $err['Code'] ?? 'Unknown';
                $message = $err['Message'] ?? '';
                error_log("YAAW PA-API: API error $code: $message");
            }
        }

        return $decoded;
    }

    /**
     * @param list<string> $headers
     * @return HttpResult
     */
    private static function curlPost(string $url, array $headers, string $payload): array
    {
        $curl = curl_init($url);
        curl_setopt($curl, CURLOPT_HTTPHEADER, $headers);
        curl_setopt($curl, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($curl, CURLOPT_POSTFIELDS, $payload);
        curl_setopt($curl, CURLOPT_CUSTOMREQUEST, 'POST');
        curl_setopt($curl, CURLOPT_SSL_VERIFYHOST, 2);
        curl_setopt($curl, CURLOPT_SSL_VERIFYPEER, true);
        curl_setopt($curl, CURLOPT_CONNECTTIMEOUT, self::CONNECT_TIMEOUT);
        curl_setopt($curl, CURLOPT_TIMEOUT, self::TIMEOUT);

        $body = curl_exec($curl);
        $curlError = curl_errno($curl) ? curl_error($curl) : null;
        $httpCode = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
        curl_close($curl);

        return [
            'body' => is_string($body) ? $body : '',
            'http_code' => $httpCode,
            'curl_error' => $curlError,
        ];
    }
}