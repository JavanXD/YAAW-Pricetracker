<?php

require_once '../mysql.php';
require_once '../functions/requestEmail.php';
require_once '../functions/cors.php';
require_once '../functions/apiGuard.php';
require_once '../functions/validation.php';
require_once '../functions/apiErrors.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

$list = [];
$emailRaw = yaaw_request_email();

if ($emailRaw !== null) {
    $stmt = $mysqli->prepare(
        "SELECT Tracks.TrackID, Tracks.IsMuted, Tracks.IsFavorite, Products.ProductID, Products.ProductTitle,
                Products.ProductUrl, Products.ProductImage, Products.ProductCode, Tracks.PriceStarted, Tracks.PriceAlarm
         FROM Tracks
         INNER JOIN Users ON Users.UserID = Tracks.UserID
         INNER JOIN Products ON Products.ProductID = Tracks.ProductID
         WHERE Users.Email = ? AND Tracks.IsActive = 1
         ORDER BY Tracks.IsFavorite DESC, Tracks.Created ASC"
    );
    if ($stmt === false) {
        yaaw_api_json_error('database', YAAW_API_MSG_DATABASE);
    }
    $stmt->bind_param('s', $emailRaw);
    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();

    if ($result && $result->num_rows > 0) {
        $priceStmt = $mysqli->prepare(
            'SELECT ROUND(MIN(Price),2) AS MinP, ROUND(MAX(Price),2) AS MaxP, ROUND(AVG(Price),2) AS AVGP
             FROM Prices WHERE ProductID = ?'
        );
        $latestStmt = $mysqli->prepare(
            'SELECT Price FROM Prices WHERE ProductID = ? ORDER BY Time DESC LIMIT 1'
        );
        $sparkStmt = $mysqli->prepare(
            'SELECT Price FROM Prices WHERE ProductID = ? ORDER BY Time DESC LIMIT 30'
        );
        while ($row = $result->fetch_assoc()) {
            $productId = (int) $row['ProductID'];
            $row['Min'] = null;
            $row['Max'] = null;
            $row['AVG'] = null;
            $row['LatestPrice'] = null;
            $row['Sparkline'] = [];
            if ($priceStmt !== false) {
                $priceStmt->bind_param('i', $productId);
                $priceStmt->execute();
                $agg = $priceStmt->get_result();
                $row_product = $agg ? $agg->fetch_assoc() : null;
                if ($row_product !== null) {
                    $row['Min'] = $row_product['MinP'];
                    $row['Max'] = $row_product['MaxP'];
                    $row['AVG'] = $row_product['AVGP'];
                }
            }
            if ($latestStmt !== false) {
                $latestStmt->bind_param('i', $productId);
                $latestStmt->execute();
                $latestRes = $latestStmt->get_result();
                $latestRow = $latestRes ? $latestRes->fetch_assoc() : null;
                if ($latestRow !== null) {
                    $row['LatestPrice'] = $latestRow['Price'];
                }
            }
            if ($sparkStmt !== false) {
                $sparkStmt->bind_param('i', $productId);
                $sparkStmt->execute();
                $sparkRes = $sparkStmt->get_result();
                $spark = [];
                if ($sparkRes) {
                    while ($s = $sparkRes->fetch_assoc()) {
                        $spark[] = round((float) $s['Price'], 2);
                    }
                }
                $row['Sparkline'] = array_reverse($spark);
            }
            $row['ProductTitle'] = yaaw_plain_display_text((string) $row['ProductTitle']);
            $list[] = $row;
        }
        if ($priceStmt !== false) {
            $priceStmt->close();
        }
        if ($latestStmt !== false) {
            $latestStmt->close();
        }
        if ($sparkStmt !== false) {
            $sparkStmt->close();
        }
        echo json_encode($list);
        exit;
    }
    yaaw_api_json_error('empty', YAAW_API_MSG_EMPTY_LIST);
}

yaaw_api_json_error('invalid_input', YAAW_API_MSG_INVALID);