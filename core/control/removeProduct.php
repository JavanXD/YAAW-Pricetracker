<?php

require_once '../mysql.php';
require_once '../functions/requestEmail.php';

$body = yaaw_read_json_body();
$emailRaw = yaaw_request_email();
$trackId = isset($body['TrackID']) ? (int) $body['TrackID'] : (isset($_REQUEST['TrackID']) ? (int) $_REQUEST['TrackID'] : 0);
require_once '../functions/cors.php';

yaaw_cors_handle_preflight();
yaaw_cors_send_headers();

$wantsJson = !isset($_REQUEST['directAccess']);

if ($wantsJson) {
    header('Content-Type: application/json; charset=utf-8');
}

if ($emailRaw !== null && $trackId > 0) {
    $email = $mysqli->real_escape_string($emailRaw);

    $mysqli->query('UPDATE Tracks T JOIN Users U ON (U.UserID = T.UserID)
                    SET T.IsActive = 0
                    WHERE U.Email = "' . $email . '"
                    AND T.TrackID = "' . $trackId . '"');

    if ($mysqli->affected_rows == 1) {
        if (!$wantsJson) {
            header('Location: ' . WATCHER_URI . '/list.html');
            exit;
        }
        echo json_encode(['success' => 'true']);
        exit;
    }
    if (!$wantsJson) {
        header('Location: ' . WATCHER_URI . '/list.html');
        exit;
    }
    echo json_encode(['success' => 'false']);
    exit;
}

if ($wantsJson) {
    echo json_encode(['error' => 'Wrong parameter.']);
} else {
    header('Location: ' . WATCHER_URI . '/list.html');
}