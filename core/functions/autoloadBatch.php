<?php

require_once __DIR__ . '/price/apify.php';

function yaaw_autoload_batch_limit(): int
{
    return defined('YAAW_AUTOLOAD_BATCH_LIMIT') ? (int) YAAW_AUTOLOAD_BATCH_LIMIT : 50;
}

function yaaw_autoload_due_sql(int $refreshSeconds, int $limit): string
{
    $refreshSeconds = max(0, (int) $refreshSeconds);
    $limit = max(1, (int) $limit);

    return "SELECT Tracks.TrackID, Tracks.ProductID, Tracks.LastEmail, Tracks.LastEmailPrice, Tracks.IsMuted,
        Products.ProductTitle, Products.ProductUrl, Products.ProductImage, Products.ProductCode,
        Products.ASIN, Products.Region, Tracks.PriceAlarm, Users.Email, Products.LastUpdate
        FROM Tracks, Users, Products
        WHERE Products.ProductID = Tracks.ProductID
        AND Users.UserID = Tracks.UserID
        AND IsActive = 1
        AND Products.LastUpdate < UNIX_TIMESTAMP()-$refreshSeconds
        ORDER BY Products.LastUpdate ASC
        LIMIT 0,$limit";
}

/**
 * @return list<array<string, mixed>>
 */
function yaaw_autoload_fetch_due_rows(mysqli $mysqli, int $refreshSeconds, ?int $limit = null): array
{
    $limit ??= yaaw_autoload_batch_limit();
    $refreshSeconds = max(0, (int) $refreshSeconds);
    $limit = max(1, (int) $limit);
    $sql = 'SELECT Tracks.TrackID, Tracks.ProductID, Tracks.LastEmail, Tracks.LastEmailPrice, Tracks.IsMuted,
        Products.ProductTitle, Products.ProductUrl, Products.ProductImage, Products.ProductCode,
        Products.ASIN, Products.Region, Tracks.PriceAlarm, Users.Email, Products.LastUpdate
        FROM Tracks, Users, Products
        WHERE Products.ProductID = Tracks.ProductID
        AND Users.UserID = Tracks.UserID
        AND IsActive = 1
        AND Products.LastUpdate < UNIX_TIMESTAMP() - ?
        ORDER BY Products.LastUpdate ASC
        LIMIT ?';
    $stmt = $mysqli->prepare($sql);
    if ($stmt === false) {
        return [];
    }
    $stmt->bind_param('ii', $refreshSeconds, $limit);
    $stmt->execute();
    $result = $stmt->get_result();
    $stmt->close();
    if ($result === false) {
        return [];
    }
    $rows = [];
    while ($row = $result->fetch_assoc()) {
        $rows[] = $row;
    }

    return $rows;
}

function yaaw_product_fetch_succeeded(array|false|null $product): bool
{
    return is_array($product) && isset($product['price']) && $product['price'] != '0.00' && $product['price'] != 0.00;
}

/**
 * @param list<array<string, mixed>> $rows
 * @param callable(string, list<string>): array<string, array|false> $fetchPricesForRegion
 * @return array{lookup: array<string, array<string, array|false>>, updated_product_ids: list<int>, failed_product_ids: list<int>}
 */
function yaaw_autoload_build_price_lookup(array $rows, callable $fetchPricesForRegion): array
{
    $lookup = [];
    $updated = [];
    $failed = [];

    foreach (yaaw_group_asins_by_region($rows) as $region => $asins) {
        $fetched = $fetchPricesForRegion($region, $asins);
        foreach ($fetched as $asin => $product) {
            $lookup[$region][$asin] = $product;
        }
    }

    $seenProducts = [];
    foreach ($rows as $row) {
        $productId = (int) $row['ProductID'];
        if (isset($seenProducts[$productId])) {
            continue;
        }
        $seenProducts[$productId] = true;
        $region = (string) $row['Region'];
        $asin = strtoupper((string) $row['ASIN']);
        $product = $lookup[$region][$asin] ?? false;
        if (yaaw_product_fetch_succeeded($product)) {
            $updated[] = $productId;
        } else {
            $failed[] = $productId;
        }
    }

    return ['lookup' => $lookup, 'updated_product_ids' => $updated, 'failed_product_ids' => $failed];
}

/**
 * Insert price row; update Products.LastUpdate only when $updateLastUpdate is true.
 */
function yaaw_autoload_record_price(mysqli $mysqli, int $productId, string $price, bool $updateLastUpdate): bool
{
    $productId = (int) $productId;
    $insert = $mysqli->prepare('INSERT INTO Prices (ProductID, Price) VALUES (?, ?)');
    if ($insert === false) {
        return false;
    }
    $insert->bind_param('is', $productId, $price);
    $ok = $insert->execute();
    $insert->close();
    if (!$ok) {
        return false;
    }
    if ($updateLastUpdate) {
        $upd = $mysqli->prepare('UPDATE Products SET LastUpdate = UNIX_TIMESTAMP() WHERE ProductID = ?');
        if ($upd === false) {
            return false;
        }
        $upd->bind_param('i', $productId);
        $result = $upd->execute();
        $upd->close();

        return $result;
    }

    return true;
}