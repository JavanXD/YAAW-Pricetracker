<?php

declare(strict_types=1);

header('Content-type:application/json;charset=utf-8');

require_once '../functions/getAmazonASIN.php';
require_once '../functions/getAmazonRegion.php';
require_once '../functions/getAmazonPrice.php';
require_once '../functions/apiErrors.php';

if (isset($_REQUEST['product_url']) && !isset($_REQUEST['asin'])) {
    $url = $_REQUEST['product_url'];
    $asin = getAmazonASIN($url);
    $region = getAmazonRegion($url);
} elseif (!isset($_REQUEST['product_url']) && isset($_REQUEST['asin'])) {
    $asin = $_REQUEST['asin'];
    $region = 'de';
} else {
    yaaw_api_json_error('invalid_input', YAAW_API_MSG_INVALID);
}

if (!is_string($asin) || strlen($asin) !== 10) {
    yaaw_api_json_error('invalid_asin', 'Ungültige Amazon-Produkt-URL oder ASIN.');
}

$response = getAmazonPrice($region, $asin);
echo json_encode($response);