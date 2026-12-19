<?php

declare(strict_types=1);

require_once __DIR__ . '/autoloadBatch.php';
require_once __DIR__ . '/getAmazonPrice.php';
require_once __DIR__ . '/sendMail.php';
require_once __DIR__ . '/priceAlarm.php';

/**
 * Run price refresh, DB updates, and optional alert emails for due products.
 *
 * @param array{
 *   dry_run?: bool,
 *   verbose?: bool,
 *   refresh_seconds?: int,
 *   batch_limit?: int,
 *   time_budget_seconds?: int,
 *   log?: callable(string): void,
 *   price_fetcher?: callable(string, list<string>): array<string, array|false>
 * } $options
 *
 * @return array{
 *   processed_tracks: int,
 *   prices_recorded: int,
 *   emails_sent: int,
 *   stopped_by_time_budget: bool,
 *   messages: list<string>
 * }
 */
function yaaw_autoload_run(mysqli $mysqli, array $options = []): array
{
    $dryRun = (bool) ($options['dry_run'] ?? false);
    $verbose = (bool) ($options['verbose'] ?? false);
    $refreshSeconds = (int) ($options['refresh_seconds'] ?? (defined('YAAW_REFRESH_SECONDS') ? YAAW_REFRESH_SECONDS : 86400));
    $batchLimit = (int) ($options['batch_limit'] ?? yaaw_autoload_batch_limit());
    $timeBudget = (int) ($options['time_budget_seconds'] ?? yaaw_autoload_time_budget_seconds());
    $log = $options['log'] ?? static function (string $line) use ($verbose): void {
        if ($verbose) {
            error_log('YAAW cron: ' . $line);
        }
    };
    /** @var callable(string, list<string>): array<string, array|false> $fetcher */
    $fetcher = $options['price_fetcher'] ?? 'yaaw_fetch_prices_for_region';

    $started = time();
    $messages = [];
    $processedTracks = 0;
    $pricesRecorded = 0;
    $emailsSent = 0;
    $stoppedByBudget = false;

    $emit = static function (string $line) use ($log, &$messages): void {
        $messages[] = $line;
        $log($line);
    };

    $rows = yaaw_autoload_fetch_due_rows($mysqli, $refreshSeconds, $batchLimit);
    if ($rows === []) {
        $emit('No products due for refresh.');

        return [
            'processed_tracks' => 0,
            'prices_recorded' => 0,
            'emails_sent' => 0,
            'stopped_by_time_budget' => false,
            'messages' => $messages,
        ];
    }

    $batch = yaaw_autoload_build_price_lookup($rows, $fetcher);
    $lookup = $batch['lookup'];
    $lastUpdateApplied = [];

    foreach ($rows as $row) {
        if ($timeBudget > 0 && (time() - $started) >= $timeBudget) {
            $stoppedByBudget = true;
            $emit('Time budget exceeded; remaining tracks deferred.');
            break;
        }

        ++$processedTracks;
        $region = (string) $row['Region'];
        $asin = strtoupper((string) $row['ASIN']);
        $product = $lookup[$region][$asin] ?? false;
        $productId = (int) $row['ProductID'];
        $trackId = (int) $row['TrackID'];

        if (yaaw_product_fetch_succeeded($product)) {
            $shouldUpdateLast = !isset($lastUpdateApplied[$productId]);
            if (!$dryRun) {
                if (yaaw_autoload_record_price($mysqli, $productId, (string) $product['price'], $shouldUpdateLast)) {
                    ++$pricesRecorded;
                }
            } elseif ($shouldUpdateLast) {
                ++$pricesRecorded;
            }
            if ($shouldUpdateLast) {
                $lastUpdateApplied[$productId] = true;
            }

            if ((float) $row['PriceAlarm'] <= 0 && !$dryRun) {
                yaaw_set_default_price_alarm_for_track($mysqli, $trackId, (float) $product['price']);
                $row['PriceAlarm'] = yaaw_suggest_price_alarm_from_current((float) $product['price']);
            }

            $emit($productId . '/' . $trackId . ' price ' . $product['price'] . ' (track due)');

            if ((float) $row['PriceAlarm'] > 0 && $product['price'] <= $row['PriceAlarm']) {
                $mailResult = yaaw_autoload_maybe_send_alert($mysqli, $row, $product, $dryRun);
                $emailsSent += $mailResult['sent'];
                $emit($mailResult['message']);
            }
        } else {
            $emit($productId . '/' . $trackId . ' no price from fetcher; LastUpdate unchanged for retry.');
        }
    }

    if (!$stoppedByBudget) {
        $emit('Batch finished.');
    }

    return [
        'processed_tracks' => $processedTracks,
        'prices_recorded' => $pricesRecorded,
        'emails_sent' => $emailsSent,
        'stopped_by_time_budget' => $stoppedByBudget,
        'messages' => $messages,
    ];
}

function yaaw_autoload_time_budget_seconds(): int
{
    if (defined('YAAW_AUTOLOAD_TIME_BUDGET_SECONDS')) {
        return max(0, (int) YAAW_AUTOLOAD_TIME_BUDGET_SECONDS);
    }
    $fromEnv = yaaw_config('YAAW_AUTOLOAD_TIME_BUDGET_SECONDS', '170');

    return max(0, (int) ($fromEnv ?? 170));
}

/**
 * @param array<string, mixed> $row
 * @param array<string, mixed> $product
 *
 * @return array{sent: int, message: string}
 */
function yaaw_autoload_maybe_send_alert(mysqli $mysqli, array $row, array $product, bool $dryRun): array
{
    $price = $product['price'];
    $email = (string) $row['Email'];

    if ((float) $row['PriceAlarm'] <= 0) {
        return [
            'sent' => 0,
            'message' => $price . ' — Wunschpreis noch nicht gesetzt (wird beim ersten Preis gesetzt).',
        ];
    }

    if ($row['LastEmail'] >= time() - 24 * 60 * 60) {
        return [
            'sent' => 0,
            'message' => $price . ' <= alarm — email already sent within 24h (' . $email . ').',
        ];
    }

    if ((int) $row['IsMuted'] === 0) {
        return [
            'sent' => 0,
            'message' => $price . ' <= alarm — notifications muted (' . $email . ').',
        ];
    }

    if ($product['price'] == $row['LastEmailPrice']) {
        return [
            'sent' => 0,
            'message' => $price . ' <= alarm — same price already mailed (' . $email . ').',
        ];
    }

    if ($dryRun) {
        return [
            'sent' => 0,
            'message' => $price . ' <= alarm — dry-run, would email ' . $email . '.',
        ];
    }

    $message = createMessage($row, $product);
    $mailed = sendMail($email, (string) $row['ProductTitle'], $message);
    if (!$mailed) {
        return ['sent' => 0, 'message' => $price . ' <= alarm — mail() failed for ' . $email . '.'];
    }

    $trackId = (int) $row['TrackID'];
    $lastPrice = (string) $product['price'];
    $upd = $mysqli->prepare(
        'UPDATE Tracks SET LastEmail = UNIX_TIMESTAMP(), LastEmailPrice = ? WHERE TrackID = ?'
    );
    if ($upd !== false) {
        $upd->bind_param('si', $lastPrice, $trackId);
        $upd->execute();
        $upd->close();
    }

    return ['sent' => 1, 'message' => $price . ' <= alarm — emailed ' . $email . '.'];
}