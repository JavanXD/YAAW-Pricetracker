<?php

require_once '../mysql.php';
require_once '../functions/requestEmail.php';

header('Content-type:application/json;charset=utf-8');
header('Access-Control-Allow-Origin: ' . CORS);

$list = [];
$emailRaw = yaaw_request_email();

if ($emailRaw !== null) {
    $email = $mysqli->real_escape_string($emailRaw);

    $sql = "SELECT Tracks.TrackID, Tracks.IsMuted, Tracks.IsFavorite, Products.ProductID, Products.ProductTitle, Products.ProductUrl, Products.ProductImage, Products.ProductCode, Tracks.PriceStarted, Tracks.PriceAlarm 
            FROM Tracks, Users, Products
            WHERE Users.Email = '" . $email . "'
            AND Products.ProductID = Tracks.ProductID
            AND Users.UserID = Tracks.UserID
            AND IsActive = 1
            ORDER BY Tracks.IsFavorite DESC, Tracks.Created ASC";
    $result = $mysqli->query($sql);

    if ($result && $result->num_rows > 0) {
        while ($row = $result->fetch_assoc()) {
            $productId = (int) $row['ProductID'];
            $sql = 'SELECT ROUND(MIN(Price),2) AS "Min", ROUND(MAX(Price),2) AS "Max", ROUND(AVG(Price),2) AS "AVG", Price AS "Newest", Time
            FROM Prices
            WHERE ProductID = "' . $productId . '"
            ORDER BY Time DESC
            LIMIT 0,1';
            $result_product = $mysqli->query($sql);
            $row_product = $result_product ? $result_product->fetch_assoc() : null;

            $row['Min'] = $row_product['Min'] ?? null;
            $row['Max'] = $row_product['Max'] ?? null;
            $row['AVG'] = $row_product['AVG'] ?? null;

            $list[] = $row;
        }
        echo json_encode($list);
        exit;
    }
    $error = ['error' => 'Empty.'];
} else {
    $error = ['error' => 'Wrong parameter.'];
}

echo json_encode($error);