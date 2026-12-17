<?php

require_once '../mysql.php';
require_once '../functions/requestEmail.php';

header('Content-type:application/json;charset=utf-8');
header('Access-Control-Allow-Origin: ' . CORS);

$body = yaaw_read_json_body();
$emailRaw = yaaw_request_email();
$trackId = isset($body['TrackID']) ? (int) $body['TrackID'] : (isset($_REQUEST['TrackID']) ? (int) $_REQUEST['TrackID'] : 0);

if ($emailRaw !== null && $trackId > 0) {
    $email = $mysqli->real_escape_string($emailRaw);

    $mysqli->query('UPDATE Tracks T JOIN Users U ON (U.UserID = T.UserID)
                    SET T.IsFavorite = 1-T.IsFavorite 
                    WHERE U.Email = "' . $email . '"
                    AND T.TrackID = "' . $trackId . '"');
    if ($mysqli->affected_rows == 1) {
        $result = $mysqli->query("SELECT IsFavorite FROM Tracks WHERE TrackID = '" . $trackId . "' LIMIT 0,1");
        $row = $result->fetch_assoc();
        echo json_encode(['IsFavorite' => $row['IsFavorite']]);
        exit;
    }
}

echo json_encode(['error' => 'Wrong parameter.']);