<?php

require_once '../mysql.php';
require_once '../functions/requestEmail.php';
require_once '../functions/cors.php';
require_once '../functions/apiGuard.php';
require_once '../functions/apiErrors.php';

$body = yaaw_read_json_body();
$emailRaw = yaaw_request_email();
$trackId = isset($body['TrackID']) ? (int) $body['TrackID'] : (isset($_REQUEST['TrackID']) ? (int) $_REQUEST['TrackID'] : 0);

if (yaaw_cors_handle_preflight()) {
    return;
}
yaaw_cors_send_headers();
yaaw_api_require_post();

$wantsJson = !isset($_REQUEST['directAccess']);

if ($wantsJson) {
    header('Content-Type: application/json; charset=utf-8');
}

if ($emailRaw !== null && $trackId > 0) {
    $stmt = $mysqli->prepare(
        'UPDATE Tracks T INNER JOIN Users U ON U.UserID = T.UserID
         SET T.IsActive = 0
         WHERE U.Email = ? AND T.TrackID = ?'
    );
    if ($stmt !== false) {
        $stmt->bind_param('si', $emailRaw, $trackId);
        $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();

        if ($affected === 1) {
            if (!$wantsJson) {
                header('Location: ' . WATCHER_URI . '/list.html');
                exit;
            }
            echo json_encode(['success' => 'true']);
            exit;
        }
    }
    if (!$wantsJson) {
        header('Location: ' . WATCHER_URI . '/list.html');
        exit;
    }
    echo json_encode(['success' => 'false']);
    exit;
}

if ($wantsJson) {
    yaaw_api_json_error('invalid_input', YAAW_API_MSG_INVALID);
} else {
    header('Location: ' . WATCHER_URI . '/list.html');
}