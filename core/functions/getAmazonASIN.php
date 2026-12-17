<?php

/**
 * Gets ASIN by url of a product.
 *
 * @return string|false 10-character ASIN or false
 */
function getAmazonASIN($url) {
    if (!is_string($url) || $url === '') {
        return false;
    }
    $patterns = [
        '%/dp/([A-Z0-9]{10})(?:[/?]|$)%i',
        '%/gp/product/([A-Z0-9]{10})(?:[/?]|$)%i',
        '%/gp/aw/d/([A-Z0-9]{10})(?:[/?]|$)%i',
        '%/([A-Z0-9]{10})(?:[/?]|$)%',
    ];
    foreach ($patterns as $pattern) {
        if (preg_match($pattern, $url, $matches) && isset($matches[1])) {
            return strtoupper($matches[1]);
        }
    }
    error_log('YAAW getAmazonASIN: could not extract ASIN from URL');

    return false;
}