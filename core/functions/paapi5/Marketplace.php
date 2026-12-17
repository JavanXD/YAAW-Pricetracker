<?php

/**
 * Shop region (DB / URL TLD) to PA-API 5 endpoint configuration.
 * Default marketplace: Germany (primary YAAW audience).
 */

function yaaw_paapi5_marketplace_for_shop(string $shopRegion): array
{
    $key = strtolower(trim($shopRegion));
    $map = [
        'de' => [
            'host' => 'webservices.amazon.de',
            'aws_region' => 'eu-west-1',
            'marketplace' => 'www.amazon.de',
        ],
        'com' => [
            'host' => 'webservices.amazon.com',
            'aws_region' => 'us-east-1',
            'marketplace' => 'www.amazon.com',
        ],
    ];

    return $map[$key] ?? $map['de'];
}