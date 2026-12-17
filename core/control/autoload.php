<?php
/**
 * Price refresh + notification cron endpoint (X-Yaaw-Admin header).
 * Schedule hourly on the server; YAAW_REFRESH_SECONDS (default 24h) gates Apify fetches.
 */

header('Content-Type: text/html; charset=utf-8');

@ini_set('output_buffering', 'Off');
@ini_set('zlib.output_compression', 0);
@ini_set('implicit_flush', 1);
@ob_end_clean();
set_time_limit(0);
ob_start();

echo str_repeat('        ', 1024 * 8);
?>
<!DOCTYPE html>
<html>
<head>
    <title>Autoload</title>
    <meta http-equiv="refresh" content="300">
</head>
<body>

<?php

$initime = time();

require_once __DIR__ . '/../yaaw-config.php';
require_once __DIR__ . '/../mysql.php';
require_once __DIR__ . '/../functions/sendMail.php';
require_once __DIR__ . '/../functions/getAmazonPrice.php';
require_once __DIR__ . '/../functions/autoloadBatch.php';
require_once __DIR__ . '/../functions/adminAuth.php';

yaaw_admin_require();

$refreshSeconds = (int) YAAW_REFRESH_SECONDS;
$rows = yaaw_autoload_fetch_due_rows($mysqli, $refreshSeconds);

if ($rows !== []) {
    ob_flush();
    flush();

    $batch = yaaw_autoload_build_price_lookup($rows, 'yaaw_fetch_prices_for_region');
    $lookup = $batch['lookup'];
    $lastUpdateApplied = [];

    foreach ($rows as $row) {
        $region = (string) $row['Region'];
        $asin = strtoupper((string) $row['ASIN']);
        $product = $lookup[$region][$asin] ?? false;
        $productId = (int) $row['ProductID'];

        if (yaaw_product_fetch_succeeded($product)) {
            $shouldUpdateLast = !isset($lastUpdateApplied[$productId]);
            yaaw_autoload_record_price($mysqli, $productId, (string) $product['price'], $shouldUpdateLast);
            if ($shouldUpdateLast) {
                $lastUpdateApplied[$productId] = true;
            }

            echo '<p>' . $row['ProductID'] . '/' . $row['TrackID'] . '  - Neuen Preis hinzugefügt: ' . $product['price'] . ' (' . $row['Email'] . ')</p>';

            if ($product['price'] <= $row['PriceAlarm']) {
                if ($row['LastEmail'] < time() - 24 * 60 * 60) {
                    if ($row['IsMuted'] != 0) {
                        if ($product['price'] != $row['LastEmailPrice']) {
                            $message = createMessage($row, $product);
                            $mailed = sendMail($row['Email'], $row['ProductTitle'], $message);
                            if ($mailed) {
                                echo '<p>' . $product['price'] . ' <= ' . $row['PriceAlarm'] . ' - Sende Email an ' . $row['Email'] . '</p>';
                                $mysqli->query("UPDATE Tracks SET LastEmail=UNIX_TIMESTAMP(), LastEmailPrice='" . $mysqli->real_escape_string((string) $product['price']) . "' WHERE TrackID='" . (int) $row['TrackID'] . "'");
                            } else {
                                echo '<p>' . $product['price'] . ' <= ' . $row['PriceAlarm'] . ' - Error: Fehler beim Senden an ' . $row['Email'] . '</p>';
                            }
                        } else {
                            echo '<p>' . $product['price'] . ' <= ' . $row['PriceAlarm'] . ' - Email wurde mit diesem Preis bereits versandt. (' . $row['Email'] . ')</p>';
                        }
                    } else {
                        echo '<p>' . $product['price'] . ' <= ' . $row['PriceAlarm'] . ' - Benachrichtigung ist stummgeschalten. (' . $row['Email'] . ')</p>';
                    }
                } else {
                    echo '<p>' . $product['price'] . ' <= ' . $row['PriceAlarm'] . ' - Email wurde bereits im vorgegebenen Zeitraum versandt. (' . $row['Email'] . ')</p>';
                }
            }
        } else {
            echo '<p>' . $row['ProductID'] . '/' . $row['TrackID'] . '  - Kein Preis (Apify); LastUpdate unverändert für Retry.</p>';
        }

        flush();
        ob_flush();
    }
    echo '<p>Finished.</p>';
} else {
    echo '<p>Empty.</p>';
}

echo '<p>PHP Time: ' . (time() - $initime) . ' secs </p>';
?>

</body>
</html>