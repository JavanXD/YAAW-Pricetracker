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
        'code' => yaaw_region_default_currency($region),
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

    $titlePlain = html_entity_decode($product['title'], ENT_QUOTES, 'UTF-8');
    $urlPlain = html_entity_decode($product['url'], ENT_QUOTES, 'UTF-8');
    $imagePlain = html_entity_decode($product['image'], ENT_QUOTES, 'UTF-8');
    $codePlain = $product['code'];
    $lastUpdate = $pricePending ? 0 : time();

    $sql = 'INSERT INTO Products (ASIN, Region, ProductCode, ProductTitle, ProductUrl, ProductImage, LastUpdate)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE ProductID=LAST_INSERT_ID(`ProductID`),
              ProductCode=IF(VALUES(LastUpdate) > 0, VALUES(ProductCode), ProductCode),
              ProductTitle=IF(VALUES(LastUpdate) > 0 AND VALUES(ProductTitle) != "", VALUES(ProductTitle), ProductTitle),
              ProductUrl=IF(VALUES(LastUpdate) > 0 AND VALUES(ProductUrl) != "", VALUES(ProductUrl), ProductUrl),
              ProductImage=IF(VALUES(LastUpdate) > 0 AND VALUES(ProductImage) != "", VALUES(ProductImage), ProductImage),
              LastUpdate=IF(VALUES(LastUpdate) > 0, VALUES(LastUpdate), Products.LastUpdate)';
    $stmt = $mysqli->prepare($sql);
    if ($stmt === false) {
        error_log('YAAW track_product: failed to prepare product upsert');

        return [
            'ok' => false,
            'error' => 'Fehler beim Erstellen des Produkts.',
            'code' => 'database',
        ];
    }
    $stmt->bind_param(
        'ssssssi',
        $asinNorm,
        $region,
        $codePlain,
        $titlePlain,
        $urlPlain,
        $imagePlain,
        $lastUpdate
    );
    if (!$stmt->execute()) {
        error_log('YAAW track_product: failed to upsert product ' . $stmt->error);
        $stmt->close();

        return [
            'ok' => false,
            'error' => 'Fehler beim Erstellen des Produkts.',
            'code' => 'database',
        ];
    }
    $stmt->close();

    $productId = (int) $mysqli->insert_id;
    if ($productId <= 0) {
        return [
            'ok' => false,
            'error' => 'Fehler beim Erstellen des Produkts.',
            'code' => 'database',
        ];
    }

    if (!$pricePending) {
        $priceInsert = $mysqli->prepare('INSERT INTO Prices (ProductID, Price) VALUES (?, ?)');
        if ($priceInsert !== false) {
            $priceVal = $product['price'];
            $priceInsert->bind_param('is', $productId, $priceVal);
            $priceInsert->execute();
            $priceInsert->close();
        }
    }

    $priceStarted = $pricePending ? '0' : $product['price'];
    $alarmStr = (string) $priceAlarm;
    $trackInsert = $mysqli->prepare(
        'INSERT INTO Tracks (UserID, ProductID, PriceStarted, PriceAlarm) VALUES (?, ?, ?, ?)'
    );
    if ($trackInsert === false) {
        return [
            'ok' => false,
            'error' => 'Fehler beim Erstellen des Produkts.',
            'code' => 'database',
        ];
    }
    $trackInsert->bind_param('iiss', $userId, $productId, $priceStarted, $alarmStr);
    $trackInsert->execute();
    $trackInsert->close();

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