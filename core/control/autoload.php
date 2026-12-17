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
require_once __DIR__ . '/../functions/price/apify.php';
require_once __DIR__ . '/../functions/adminAuth.php';

if (!yaaw_admin_is_authenticated()) {
    die('Failed authentication.');
}

$refreshSeconds = (int) YAAW_REFRESH_SECONDS;

$sql = "SELECT Tracks.TrackID, Tracks.ProductID, Tracks.LastEmail, Tracks.LastEmailPrice, Tracks.IsMuted,
        Products.ProductTitle, Products.ProductUrl, Products.ProductImage, Products.ProductCode,
        Products.ASIN, Products.Region, Tracks.PriceAlarm, Users.Email
        FROM Tracks, Users, Products
        WHERE Products.ProductID = Tracks.ProductID
        AND Users.UserID = Tracks.UserID
        AND IsActive = 1
        AND Products.LastUpdate < UNIX_TIMESTAMP()-$refreshSeconds
        ORDER BY Products.LastUpdate ASC
        LIMIT 0, 50";
$result = $mysqli->query($sql);

if ($result->num_rows > 0) {
    $rows = [];
    while ($row = $result->fetch_assoc()) {
        $rows[] = $row;
    }

    ob_flush();
    flush();

    $priceLookup = [];
    foreach (yaaw_group_asins_by_region($rows) as $region => $asins) {
        $fetched = yaaw_fetch_prices_for_region($region, $asins);
        foreach ($fetched as $asin => $product) {
            $priceLookup[$region][$asin] = $product;
        }
    }

    foreach ($rows as $row) {
        $region = (string) $row['Region'];
        $asin = strtoupper((string) $row['ASIN']);
        $product = $priceLookup[$region][$asin] ?? false;

        if ($product !== false && $product !== null && $product['price'] != 0.00) {
            $mysqli->query("INSERT INTO Prices (ProductID, Price) VALUES ('" . $row['ProductID'] . "', '" . $product['price'] . "')");
            echo '<p>' . $row['ProductID'] . '/' . $row['TrackID'] . '  - Neuen Preis hinzugefügt: ' . $product['price'] . ' (' . $row['Email'] . ')</p>';

            if ($product['price'] <= $row['PriceAlarm']) {
                if ($row['LastEmail'] < time() - 24 * 60 * 60) {
                    if ($row['IsMuted'] != 0) {
                        if ($product['price'] != $row['LastEmailPrice']) {
                            $message = createMessage($row, $product);
                            $mailed = sendMail($row['Email'], $row['ProductTitle'], $message);
                            if ($mailed) {
                                echo '<p>' . $product['price'] . ' <= ' . $row['PriceAlarm'] . ' - Sende Email an ' . $row['Email'] . '</p>';
                                $mysqli->query("UPDATE Tracks SET LastEmail=UNIX_TIMESTAMP(), LastEmailPrice='" . $product['price'] . "' WHERE TrackID='" . $row['TrackID'] . "'");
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
            $mysqli->query("UPDATE Products SET LastUpdate=UNIX_TIMESTAMP() WHERE ProductID='" . $row['ProductID'] . "'");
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