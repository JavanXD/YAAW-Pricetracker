<?php

require_once '../mysql.php';
require_once '../functions/requestEmail.php';
require_once '../functions/cors.php';
require_once '../functions/apiGuard.php';
require_once '../functions/apiErrors.php';

if (yaaw_api_json_endpoint_bootstrap()) {
    return;
}
yaaw_api_require_post();

$body = yaaw_read_json_body();
$emailRaw = yaaw_request_email();
$trackId = isset($body['TrackID']) ? (int) $body['TrackID'] : (isset($_REQUEST['TrackID']) ? (int) $_REQUEST['TrackID'] : 0);

if ($emailRaw !== null && $trackId > 0) {
    $stmt = $mysqli->prepare(
        'UPDATE Tracks T INNER JOIN Users U ON U.UserID = T.UserID
         SET T.IsFavorite = 1 - T.IsFavorite
         WHERE U.Email = ? AND T.TrackID = ?'
    );
    if ($stmt === false) {
        yaaw_api_json_error('database', YAAW_API_MSG_DATABASE);
    }
    $stmt->bind_param('si', $emailRaw, $trackId);
    $stmt->execute();
    $affected = $stmt->affected_rows;
    $stmt->close();

    if ($affected === 1) {
        $sel = $mysqli->prepare('SELECT IsFavorite FROM Tracks WHERE TrackID = ? LIMIT 1');
        if ($sel !== false) {
            $sel->bind_param('i', $trackId);
            $sel->execute();
            $result = $sel->get_result();
            $row = $result ? $result->fetch_assoc() : null;
            $sel->close();
            if ($row !== null) {
                echo json_encode(['IsFavorite' => $row['IsFavorite']]);
                exit;
            }
        }
    }
}

yaaw_api_json_error('invalid_input', YAAW_API_MSG_INVALID);