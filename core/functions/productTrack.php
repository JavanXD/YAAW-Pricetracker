<?php

require_once __DIR__ . '/validation.php';
require_once __DIR__ . '/yaawSecrets.php';
require_once __DIR__ . '/price/apify.php';
require_once __DIR__ . '/autoloadBatch.php';

/**
 * @return array{code: string, price: string, image: string, url: string, title: string}
 */
function yaaw_product_stub_pending(string $region, string $asin): array
{
    $region = yaaw_normalize_shop_region($region);
    $asin = yaaw_normalize_asin($asin) ?? $asin;
    $tld = yaaw_shop_region_to_tld($region);
    $url = 'https://www.amazon.' . $tld . '/dp/' . $asin;
    $tag = yaaw_config('ASSOCIATE_TAG', 'yaaw-21');
    if ($tag !== null && $tag !== '') {
        $url .= '?tag=' . rawurlencode($tag);
    }

    return [
        'code' => 'EUR',
        'price' => '0.00',
        'image' => '',
        'url' => htmlspecialchars($url, ENT_QUOTES, 'UTF-8'),
        'title' => htmlspecialchars('Preis wird ermittelt…', ENT_QUOTES, 'UTF-8'),
    ];
}

/**
 * Add or extend tracking for one ASIN.
 *
 * @return array{ok: true, product: array<string, mixed>, price_pending: bool}|array{ok: false, error: string, code: string}
 */
function yaaw_track_product(
    mysqli $mysqli,
    int $userId,
    string $region,
    string $asin,
    float $priceAlarm,
    array|false|null $fetchedProduct
): array {
    $asinNorm = yaaw_normalize_asin($asin);
    if ($asinNorm === null) {
        return [
            'ok' => false,
            'error' => 'Ungültige Amazon-Produkt-URL oder ASIN. Bitte prüfe den Link.',
            'code' => 'invalid_asin',
        ];
    }
    $region = yaaw_normalize_shop_region($region);

    $pricePending = false;
    $product = is_array($fetchedProduct) ? $fetchedProduct : false;
    if (!yaaw_product_fetch_succeeded($product)) {
        error_log('YAAW track_product: price lookup failed or pending for ASIN ' . $asinNorm . ' (region ' . $region . ')');
        $product = yaaw_product_stub_pending($region, $asinNorm);
        $pricePending = true;
    }

    $asinEsc = $mysqli->real_escape_string($asinNorm);
    $regionEsc = $mysqli->real_escape_string($region);
    $titleEsc = $mysqli->real_escape_string(html_entity_decode($product['title'], ENT_QUOTES, 'UTF-8'));
    $urlEsc = $mysqli->real_escape_string(html_entity_decode($product['url'], ENT_QUOTES, 'UTF-8'));
    $imageEsc = $mysqli->real_escape_string(html_entity_decode($product['image'], ENT_QUOTES, 'UTF-8'));
    $codeEsc = $mysqli->real_escape_string($product['code']);

    $lastUpdate = $pricePending ? '0' : (string) time();
    // Existing products keep their title/URL/image/currency unless this fetch succeeded (LastUpdate > 0):
    // a pending stub ("Preis wird ermittelt…") must never overwrite another user's product data.
    $sql = "INSERT INTO Products (ASIN, Region, ProductCode, ProductTitle, ProductUrl, ProductImage, LastUpdate)
            VALUES ('$asinEsc', '$regionEsc', '$codeEsc', '$titleEsc', '$urlEsc', '$imageEsc', $lastUpdate)
            ON DUPLICATE KEY UPDATE ProductID=LAST_INSERT_ID(`ProductID`),
              ProductCode=IF(VALUES(LastUpdate) > 0, VALUES(ProductCode), ProductCode),
              ProductTitle=IF(VALUES(LastUpdate) > 0 AND VALUES(ProductTitle) != '', VALUES(ProductTitle), ProductTitle),
              ProductUrl=IF(VALUES(LastUpdate) > 0 AND VALUES(ProductUrl) != '', VALUES(ProductUrl), ProductUrl),
              ProductImage=IF(VALUES(LastUpdate) > 0 AND VALUES(ProductImage) != '', VALUES(ProductImage), ProductImage),
              LastUpdate=IF(VALUES(LastUpdate) > 0, VALUES(LastUpdate), Products.LastUpdate)";
    if (!$mysqli->query($sql)) {
        error_log('YAAW track_product: failed to upsert product ' . $mysqli->error);

        return [
            'ok' => false,
            'error' => 'Fehler beim Erstellen des Produkts.',
            'code' => 'database',
        ];
    }

    $productId = (int) $mysqli->insert_id;
    if ($productId <= 0) {
        return [
            'ok' => false,
            'error' => 'Fehler beim Erstellen des Produkts.',
            'code' => 'database',
        ];
    }

    if (!$pricePending) {
        $priceEsc = $mysqli->real_escape_string($product['price']);
        $mysqli->query("INSERT INTO Prices (ProductID, Price) VALUES ('$productId', '$priceEsc')");
    }

    $priceStarted = $pricePending ? '0' : $mysqli->real_escape_string($product['price']);
    $alarmEsc = $mysqli->real_escape_string((string) $priceAlarm);
    $userEsc = (int) $userId;
    $mysqli->query("INSERT INTO Tracks (UserID, ProductID, PriceStarted, PriceAlarm) VALUES ('$userEsc', '$productId', '$priceStarted', '$alarmEsc')");

    $response = $product;
    $response['price_pending'] = $pricePending;
    if ($pricePending) {
        $response['info'] = 'Produkt gespeichert. Der aktuelle Preis wird beim nächsten Abgleich ermittelt (Cronjob). Prüfe APIFY_TOKEN in core/secrets.php, falls das länger dauert.';
    }

    return [
        'ok' => true,
        'product' => $response,
        'price_pending' => $pricePending,
    ];
}