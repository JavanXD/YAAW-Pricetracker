<?php

require_once __DIR__ . '/validation.php';

function getAmazonRegion($url)
{
    if (!is_string($url) || $url === '') {
        return 'de';
    }
    $host = parse_url($url, PHP_URL_HOST);
    if (!is_string($host) || $host === '') {
        return 'de';
    }
    $region = yaaw_region_from_amazon_host($host);

    return $region !== null ? $region : 'de';
}