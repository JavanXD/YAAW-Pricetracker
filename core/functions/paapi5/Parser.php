<?php

/**
 * Map PA-API 5 GetItems JSON to the legacy YAAW product array.
 *
 * Prefer OffersV2.Listings.Price (Offers is deprecated per Amazon PA-API 5 docs).
 * Falls back to Offers.Listings.Price for older responses.
 */

function yaaw_paapi5_item_to_product(array $item): array|false
{
    $titleRaw = $item['ItemInfo']['Title']['DisplayValue'] ?? null;
    $detailUrl = $item['DetailPageURL'] ?? null;
    $imageUrl = $item['Images']['Primary']['Large']['URL'] ?? null;

    if (!is_string($titleRaw) || $titleRaw === '' || !is_string($detailUrl) || $detailUrl === '') {
        return false;
    }

    $priceInfo = yaaw_paapi5_extract_price($item);
    if ($priceInfo === null) {
        return false;
    }

    [$amount, $currency] = $priceInfo;
    $priceFormatted = number_format((float) $amount, 2, '.', '');
    if ($priceFormatted === '0.00') {
        return false;
    }

    return [
        'code' => htmlspecialchars((string) $currency, ENT_QUOTES, 'UTF-8'),
        'price' => $priceFormatted,
        'image' => is_string($imageUrl) ? htmlspecialchars($imageUrl, ENT_QUOTES, 'UTF-8') : '',
        'url' => htmlspecialchars($detailUrl, ENT_QUOTES, 'UTF-8'),
        'title' => htmlspecialchars($titleRaw, ENT_QUOTES, 'UTF-8'),
    ];
}

/**
 * @return array{0: float|int|string, 1: string}|null
 */
function yaaw_paapi5_extract_price(array $item): ?array
{
    $v2Listings = $item['OffersV2']['Listings'] ?? null;
    if (is_array($v2Listings) && isset($v2Listings[0]['Price']['Money']['Amount'])) {
        $money = $v2Listings[0]['Price']['Money'];

        return [$money['Amount'], $money['Currency'] ?? 'EUR'];
    }

    $v1Listings = $item['Offers']['Listings'] ?? null;
    if (is_array($v1Listings) && isset($v1Listings[0]['Price']['Amount'])) {
        $price = $v1Listings[0]['Price'];

        return [$price['Amount'], $price['Currency'] ?? 'EUR'];
    }

    return null;
}