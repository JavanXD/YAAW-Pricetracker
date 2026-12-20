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
    $toggle = !isset($body['mute']) && !isset($_REQUEST['mute']);
  if ($toggle) {
        $stmt = $mysqli->prepare(
            'UPDATE Tracks T INNER JOIN Users U ON U.UserID = T.UserID
             SET T.IsMuted = 1 - T.IsMuted
             WHERE U.Email = ? AND T.TrackID = ?'
        );
        if ($stmt !== false) {
            $stmt->bind_param('si', $emailRaw, $trackId);
        }
    } else {
        $muteVal = isset($body['mute']) ? ($body['mute'] ? 1 : 0) : ((bool) $_REQUEST['mute'] ? 1 : 0);
        $stmt = $mysqli->prepare(
            'UPDATE Tracks T INNER JOIN Users U ON U.UserID = T.UserID
             SET T.IsMuted = ?
             WHERE U.Email = ? AND T.TrackID = ?'
        );
        if ($stmt !== false) {
            $stmt->bind_param('isi', $muteVal, $emailRaw, $trackId);
        }
    }

    if (isset($stmt) && $stmt !== false) {
        $stmt->execute();
        $affected = $stmt->affected_rows;
        $stmt->close();

        if ($affected === 1) {
            $sel = $mysqli->prepare('SELECT IsMuted FROM Tracks WHERE TrackID = ? LIMIT 1');
            if ($sel !== false) {
                $sel->bind_param('i', $trackId);
                $sel->execute();
                $result = $sel->get_result();
                $row = $result ? $result->fetch_assoc() : null;
                $sel->close();
                if ($row !== null) {
                    if (!$wantsJson) {
                        header('Location: ' . WATCHER_URI . '/list.html');
                        exit;
                    }
                    echo json_encode(['IsMuted' => $row['IsMuted']]);
                    exit;
                }
            }
        }
    }
}

if ($wantsJson) {
    yaaw_api_json_error('invalid_input', YAAW_API_MSG_INVALID);
} else {
    header('Location: ' . WATCHER_URI . '/list.html');
}