<?php

require_once '../mysql.php';
require_once '../functions/cors.php';
require_once '../functions/requestEmail.php';
require_once '../functions/apiGuard.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

$body = yaaw_read_json_body();
$productId = isset($body['ProductID']) ? (int) $body['ProductID'] : (isset($_REQUEST['ProductID']) ? (int) $_REQUEST['ProductID'] : 0);
$emailRaw = yaaw_request_email();

if ($emailRaw === null || $productId <= 0) {
    echo json_encode(['error' => 'Wrong parameter.']);
    exit;
}

$own = $mysqli->prepare(
    'SELECT 1 FROM Tracks T
     INNER JOIN Users U ON U.UserID = T.UserID
     WHERE U.Email = ? AND T.ProductID = ? AND T.IsActive = 1
     LIMIT 1'
);
if ($own === false) {
    echo json_encode(['error' => 'Wrong parameter.']);
    exit;
}
$own->bind_param('si', $emailRaw, $productId);
$own->execute();
$owned = $own->get_result();
$own->close();
if ($owned === false || $owned->num_rows < 1) {
    echo json_encode(['error' => 'Wrong parameter.']);
    exit;
}

$stmt = $mysqli->prepare(
    'SELECT UNIX_TIMESTAMP(Prices.Time) * 1000 AS `Time`, Prices.Price
     FROM Prices
     WHERE ProductID = ?
       AND UNIX_TIMESTAMP(Prices.Time) > UNIX_TIMESTAMP() - 365 * 24 * 60 * 60
     ORDER BY Time DESC
     LIMIT 5000'
);
if ($stmt === false) {
    echo json_encode(['error' => 'Wrong parameter.']);
    exit;
}
$stmt->bind_param('i', $productId);
$stmt->execute();
$result = $stmt->get_result();

$rows = [];
$points = [];
if ($result) {
    while ($row = $result->fetch_assoc()) {
        $ts = (int) $row['Time'];
        $price = (float) $row['Price'];
        $points[] = ['t' => $ts, 'p' => $price];
        $data = [];
        $v1['v'] = 'Date(' . $ts . ')';
        $v2['v'] = $price;
        $data[] = $v1;
        $data[] = $v2;
        $rows[]['c'] = $data;
    }
}
$stmt->close();
$points = array_reverse($points);

$col1['label'] = 'Date';
$col1['type'] = 'datetime';
$col2['label'] = 'Preis';
$col2['type'] = 'number';
$cols = [$col1, $col2];

$json['cols'] = $cols;
$json['rows'] = $rows;
$json['points'] = $points;
echo json_encode($json);