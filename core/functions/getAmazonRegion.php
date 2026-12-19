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
    $host = strtolower($host);
    if (str_contains($host, 'amazon.co.uk')) {
        return 'uk';
    }
    if (str_contains($host, 'amazon.fr')) {
        return 'fr';
    }
    if (str_contains($host, 'amazon.it')) {
        return 'it';
    }
    if (str_contains($host, 'amazon.es')) {
        return 'es';
    }
    if (str_contains($host, 'amazon.com')) {
        return 'com';
    }
    if (str_contains($host, 'amazon.de')) {
        return 'de';
    }

    return 'de';
}