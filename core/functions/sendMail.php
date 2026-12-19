<?php

declare(strict_types=1);

require_once __DIR__ . '/apiGuard.php';

function yaaw_list_link_with_email(string $email, string $extraHashParams = ''): string
{
    $hash = 'email=' . rawurlencode($email);
    if ($extraHashParams !== '') {
        $hash .= '&' . ltrim($extraHashParams, '&');
    }

    return WATCHER_URI . '/list.html#' . $hash;
}

function sendMail($to, $pSubject, $pMessage) {
    $recipient = is_string($to) ? yaaw_sanitize_email_header_value($to) : null;
    if ($recipient === null) {
        error_log('YAAW sendMail: rejected invalid recipient');

        return false;
    }

    $subjectFragment = is_string($pSubject) ? yaaw_sanitize_mail_subject_fragment($pSubject) : null;
    if ($subjectFragment === null) {
        error_log('YAAW sendMail: rejected invalid subject');

        return false;
    }

    $subject = 'YAAW.de - ' . $subjectFragment;
    $from = 'AmazonWatcher@yaaw.de';

    $message = '<html><body>';
    $message .= '' . $pMessage . '';
    $message .= '</body></html>';

    $headers = "MIME-Version: 1.0" . "\r\n";
    $headers .= "Content-type: text/html; charset=iso-8859-1" . "\r\n";
    $headers .= "X-MSMail-Priority: High" . "\r\n";
    $headers .= "From: $from" . "\r\n" .
        "Reply-To: $from" . "\r\n" .
        "Return-Path: $from" . "\r\n";

    return mail($recipient, $subject, $message, $headers);
}

function createMessage($row, $product) {

    $email = $row['Email'];
    $trackId = (int) $row['TrackID'];
    $list = yaaw_list_link_with_email($email);
    $addLink = yaaw_list_link_with_email($email, 'product_url=' . rawurlencode($row['ProductUrl']) . '#add');
    $removeLink = yaaw_list_link_with_email($email, 'removeTrack=' . $trackId);
    $muteOn = yaaw_list_link_with_email($email, 'muteTrack=' . $trackId . '&mute=1');
    $muteOff = yaaw_list_link_with_email($email, 'muteTrack=' . $trackId . '&mute=0');

    $message = '<h1 style="color:#f40;">Neuer Preisalarm auf Amazon'.$row["Region"].'!</h1>';
    $message .= '<p><a href="' . htmlspecialchars($row["ProductUrl"], ENT_QUOTES, 'UTF-8') . '" rel="noreferrer noopener">' . htmlspecialchars($row["ProductTitle"], ENT_QUOTES, 'UTF-8') . '</a>" wurde günstiger und ist nun für einen Preis von <strong>' . htmlspecialchars((string) $product['price'], ENT_QUOTES, 'UTF-8') . ' ' . htmlspecialchars($row["ProductCode"], ENT_QUOTES, 'UTF-8') . '</strong> zu haben.</p>';
    $message .= '<p><img src="' . htmlspecialchars($row["ProductImage"], ENT_QUOTES, 'UTF-8') . '" alt="Produktbild" title="' . htmlspecialchars($row["ProductTitle"], ENT_QUOTES, 'UTF-8') . '"/></p>';
    $message .= '<p><a href="' . htmlspecialchars($list, ENT_QUOTES, 'UTF-8') . '">Alle Preisverläufe auf YAAW.de ansehen.</a></p>';
    $message .= '<p><a href="' . htmlspecialchars($removeLink, ENT_QUOTES, 'UTF-8') . '">Überwachung für dieses Produkt entfernen.</a></p>';
    $message .= '<p><a href="' . htmlspecialchars($addLink, ENT_QUOTES, 'UTF-8') . '">Dieses Produkt mit neuer Preisschwelle der Überwachung hinzufügen.</a></p>';
    $message .= '<p><a href="' . htmlspecialchars($muteOn, ENT_QUOTES, 'UTF-8') . '">Benachrichtigungen für dieses Produkt stummschalten.</a></p>';
    $message .= '<p><a href="' . htmlspecialchars($muteOff, ENT_QUOTES, 'UTF-8') . '">Benachrichtigungen (wieder) aktivieren.</a></p>';

    return $message;
}

function welcomeMessage($email) {

    $list = yaaw_list_link_with_email($email);
    $message = '<p>Vielen Dank f&uuml;r Deine Anmeldung auf deinem Preisw&auml;chter f&uuml;r Amazon <a href="' . htmlspecialchars($list, ENT_QUOTES, 'UTF-8') . '"><strong>YAAW.de</strong></a>.<br>Um Deine beobachteten Produkte zu verwalten, &ouml;ffne <a href="' . htmlspecialchars($list, ENT_QUOTES, 'UTF-8') . '">deine Produktliste</a>.</p>';
    $message .= '<p>Das warst nicht Du? Dann schreib uns eine Mail.</p>';

    return $message;
}