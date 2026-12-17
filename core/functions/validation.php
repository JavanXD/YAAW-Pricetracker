<?php

/** @var list<string> */
function yaaw_allowed_shop_regions(): array
{
    return ['de', 'com', 'uk', 'gb', 'fr', 'it', 'es'];
}

function yaaw_normalize_shop_region(string $region): string
{
    $r = strtolower(trim($region));
    if ($r === 'gb') {
        $r = 'uk';
    }

    return in_array($r, yaaw_allowed_shop_regions(), true) ? $r : 'de';
}

function yaaw_normalize_asin(?string $asin): ?string
{
    if ($asin === null) {
        return null;
    }
    $a = strtoupper(trim($asin));
    if (!preg_match('/^[A-Z0-9]{10}$/', $a)) {
        return null;
    }

    return $a;
}