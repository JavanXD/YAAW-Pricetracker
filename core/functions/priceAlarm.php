<?php

declare(strict_types=1);

/**
 * Optional price alarm: unset (null) until user or cron sets a threshold.
 */

function yaaw_parse_price_alarm(mixed $raw): ?float
{
    if ($raw === null) {
        return null;
    }
    if (is_string($raw) && trim($raw) === '') {
        return null;
    }
    if (is_string($raw)) {
        $raw = str_replace(',', '.', trim($raw));
    }
    if (!is_numeric($raw)) {
        return null;
    }
    $value = (float) $raw;
    if ($value <= 0) {
        return null;
    }

    return round($value, 2);
}

function yaaw_price_alarm_is_invalid(mixed $raw): bool
{
    if ($raw === null || $raw === '') {
        return false;
    }
    if (is_string($raw) && trim($raw) === '') {
        return false;
    }
    if (!is_numeric($raw)) {
        return true;
    }

    return (float) $raw < 0;
}

/** ~10 % below current price, two decimal places. */
function yaaw_suggest_price_alarm_from_current(float $currentPrice): float
{
    if ($currentPrice <= 0) {
        return 0.0;
    }

    return round($currentPrice * 0.9, 2);
}

/** Alarm from slider percent (50–100) of current price. */
function yaaw_price_alarm_from_percent(float $currentPrice, float $percent): float
{
    $percent = max(50.0, min(100.0, $percent));

    return round($currentPrice * ($percent / 100.0), 2);
}

function yaaw_set_default_price_alarm_for_track(mysqli $mysqli, int $trackId, float $currentPrice): void
{
    if ($currentPrice <= 0) {
        return;
    }
    $alarm = yaaw_suggest_price_alarm_from_current($currentPrice);
    $trackId = (int) $trackId;
    $alarmStr = (string) $alarm;
    $stmt = $mysqli->prepare('UPDATE Tracks SET PriceAlarm = ? WHERE TrackID = ? AND PriceAlarm <= 0');
    if ($stmt === false) {
        return;
    }
    $stmt->bind_param('si', $alarmStr, $trackId);
    $stmt->execute();
    $stmt->close();
}