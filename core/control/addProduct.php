<?php

require_once '../mysql.php';
require_once '../functions/cors.php';
require_once '../functions/apiGuard.php';
require_once '../functions/apiErrors.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

require_once '../functions/getAmazonASIN.php';
require_once '../functions/getAmazonPrice.php';
require_once '../functions/getAmazonRegion.php';
require_once '../functions/sendMail.php';
require_once '../functions/validation.php';
require_once '../functions/requestEmail.php';
require_once '../functions/productTrack.php';
require_once '../functions/priceAlarm.php';

$body = yaaw_read_json_body();
$productUrl = $body['product_url'] ?? $_REQUEST['product_url'] ?? null;
$asinParam = $body['asin'] ?? $_REQUEST['asin'] ?? null;

$region = 'de';
$ASIN = null;

if ($productUrl && !$asinParam) {
    $productUrl = is_string($productUrl) ? yaaw_normalize_user_product_url($productUrl) : '';
    $validatedUrl = yaaw_validate_amazon_product_url($productUrl);
    if ($validatedUrl === null) {
        yaaw_api_json_error('invalid_asin');
    }
    $rawAsin = getAmazonASIN($validatedUrl);
    $region = yaaw_normalize_shop_region(getAmazonRegion($validatedUrl));
    $ASIN = yaaw_normalize_asin(is_string($rawAsin) ? $rawAsin : null);
} elseif (!$productUrl && $asinParam) {
    $region = yaaw_normalize_shop_region('de');
    $ASIN = yaaw_normalize_asin(is_string($asinParam) ? $asinParam : null);
} else {
    yaaw_api_json_error('missing_inputs');
}

$emailRaw = yaaw_request_email();
if ($emailRaw === null) {
    yaaw_api_json_error('invalid_email');
}

if ($ASIN === null) {
    yaaw_api_json_error('invalid_asin');
}

$alarmRaw = $body['priceAlarm'] ?? $_REQUEST['priceAlarm'] ?? null;
if (array_key_exists('priceAlarm', $body) && $body['priceAlarm'] === null) {
    $alarmRaw = null;
}
if (yaaw_price_alarm_is_invalid($alarmRaw)) {
    yaaw_api_json_error('invalid_target_price');
}
$priceAlarm = yaaw_parse_price_alarm($alarmRaw) ?? 0.0;

$stmt = $mysqli->prepare('SELECT UserID FROM Users WHERE Email = ? LIMIT 1');
if ($stmt === false) {
    yaaw_api_json_error('database');
}
$stmt->bind_param('s', $emailRaw);
$stmt->execute();
$result = $stmt->get_result();
$row = $result ? $result->fetch_assoc() : null;
$stmt->close();

if ($row === null) {
    $insert = $mysqli->prepare('INSERT INTO Users (Email) VALUES (?)');
    if ($insert === false) {
        yaaw_api_json_error('database');
    }
    $insert->bind_param('s', $emailRaw);
    $insert->execute();
    $UserID = (int) $mysqli->insert_id;
    $insert->close();

    $subject = 'Anmeldung';
    $message = welcomeMessage($emailRaw);
    sendMail($emailRaw, $subject, $message);
} else {
    $UserID = (int) $row['UserID'];
}

$fetched = getAmazonPrice($region, $ASIN);
$outcome = yaaw_track_product($mysqli, $UserID, $region, $ASIN, $priceAlarm, $fetched);

if (!$outcome['ok']) {
    yaaw_api_json_error($outcome['code']);
}

echo json_encode($outcome['product']);