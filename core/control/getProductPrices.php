<?php

require_once '../mysql.php';
require_once '../functions/cors.php';
require_once '../functions/requestEmail.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}

$body = yaaw_read_json_body();
$productId = isset($body['ProductID']) ? (int) $body['ProductID'] : (isset($_REQUEST['ProductID']) ? (int) $_REQUEST['ProductID'] : 0);

if ($productId <= 0) {
    echo json_encode(['error' => 'Wrong parameter.']);
    exit;
}

$sql = 'SELECT UNIX_TIMESTAMP(Prices.Time)*1000 AS "Time", Prices.Price
        FROM Prices
        WHERE ProductID = "' . $productId . '"
        AND UNIX_TIMESTAMP(Prices.Time) > UNIX_TIMESTAMP()-365*24*60*60
        ORDER BY Time DESC
        LIMIT 0, 5000';
$result = $mysqli->query($sql);

$rows = [];
if ($result) {
    while ($row = $result->fetch_assoc()) {
        $data = [];
        $v1['v'] = 'Date(' . intval($row['Time']) . ')';
        $v2['v'] = floatval($row['Price']);
        $data[] = $v1;
        $data[] = $v2;
        $rows[]['c'] = $data;
    }
}

$col1['label'] = 'Date';
$col1['type'] = 'datetime';
$col2['label'] = 'Preis';
$col2['type'] = 'number';
$cols = [$col1, $col2];

$json['cols'] = $cols;
$json['rows'] = $rows;
echo json_encode($json);