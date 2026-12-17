<?php

require_once '../mysql.php';
require_once '../functions/cors.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}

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
    $url = $productUrl;
    $rawAsin = getAmazonASIN($url);
    $region = yaaw_normalize_shop_region(getAmazonRegion($url));
    $ASIN = yaaw_normalize_asin(is_string($rawAsin) ? $rawAsin : null);
} elseif (!$productUrl && $asinParam) {
    $region = yaaw_normalize_shop_region('de');
    $ASIN = yaaw_normalize_asin(is_string($asinParam) ? $asinParam : null);
} else {
    echo json_encode(['error' => 'Fehlende Eingaben. Bitte Amazon-Produkt-URL und Wunschpreis angeben.', 'code' => 'invalid_input']);
    exit;
}

$emailRaw = yaaw_request_email();
if ($emailRaw === null) {
    echo json_encode(['error' => 'Fehlende oder ungültige E-Mail-Adresse.', 'code' => 'invalid_input']);
    exit;
}

if ($ASIN === null) {
    echo json_encode(['error' => 'Ungültige Amazon-Produkt-URL oder ASIN. Bitte prüfe den Link.', 'code' => 'invalid_asin']);
    exit;
}

$email = $mysqli->real_escape_string($emailRaw);

$alarmRaw = $body['priceAlarm'] ?? $_REQUEST['priceAlarm'] ?? null;
if (array_key_exists('priceAlarm', $body) && $body['priceAlarm'] === null) {
    $alarmRaw = null;
}
if (yaaw_price_alarm_is_invalid($alarmRaw)) {
    echo json_encode(['error' => 'Ungültiger Wunschpreis.', 'code' => 'invalid_input']);
    exit;
}
$priceAlarm = yaaw_parse_price_alarm($alarmRaw) ?? 0.0;

$result = $mysqli->query("SELECT UserID FROM Users WHERE Email='" . $email . "' LIMIT 0,1");
$row_cnt = $result->num_rows;

if ($row_cnt == 0) {
    $mysqli->query("INSERT INTO Users (Email) VALUES ('" . $email . "')");
    $UserID = (int) $mysqli->insert_id;

    $subject = 'Anmeldung';
    $message = welcomeMessage($emailRaw);
    sendMail($emailRaw, $subject, $message);
} else {
    $row = $result->fetch_assoc();
    $UserID = (int) $row['UserID'];
}

$fetched = getAmazonPrice($region, $ASIN);
$outcome = yaaw_track_product($mysqli, $UserID, $region, $ASIN, $priceAlarm, $fetched);

if (!$outcome['ok']) {
    echo json_encode(['error' => $outcome['error'], 'code' => $outcome['code']]);
    exit;
}

echo json_encode($outcome['product']);