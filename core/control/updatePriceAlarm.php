<?php

declare(strict_types=1);

require_once '../mysql.php';
require_once '../functions/cors.php';
require_once '../functions/apiGuard.php';
require_once '../functions/requestEmail.php';
require_once '../functions/priceAlarm.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

$body = yaaw_read_json_body();
$emailRaw = yaaw_request_email();
$trackId = isset($body['TrackID']) ? (int) $body['TrackID'] : 0;
$alarmRaw = $body['priceAlarm'] ?? null;

if ($emailRaw === null || $trackId <= 0) {
    echo json_encode(['error' => 'Wrong parameter.', 'code' => 'invalid_input']);
    exit;
}

if ($alarmRaw === null || $alarmRaw === '') {
    $alarmValue = 0.0;
} elseif (yaaw_price_alarm_is_invalid($alarmRaw)) {
    echo json_encode(['error' => 'Ungültiger Wunschpreis.', 'code' => 'invalid_input']);
    exit;
} else {
    $alarmValue = yaaw_parse_price_alarm($alarmRaw) ?? 0.0;
}

$alarmStr = (string) $alarmValue;
$stmt = $mysqli->prepare(
    'UPDATE Tracks T INNER JOIN Users U ON U.UserID = T.UserID
     SET T.PriceAlarm = ?
     WHERE U.Email = ? AND T.TrackID = ?'
);
if ($stmt === false) {
    echo json_encode(['error' => 'Service vorübergehend nicht verfügbar.', 'code' => 'database']);
    exit;
}
$stmt->bind_param('ssi', $alarmStr, $emailRaw, $trackId);
$stmt->execute();
$affected = $stmt->affected_rows;
$stmt->close();

if ($affected !== 1) {
    echo json_encode(['error' => 'Wrong parameter.', 'code' => 'forbidden']);
    exit;
}

echo json_encode(['ok' => true, 'PriceAlarm' => $alarmStr]);