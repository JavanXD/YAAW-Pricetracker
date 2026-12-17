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
    $pattern = '%/([a-zA-Z0-9]{10})(?:[/?]|$)%';
    if (preg_match($pattern, $url, $matches) && isset($matches[1])) {
        return $matches[1];
    }
    error_log('YAAW getAmazonASIN: could not extract ASIN from URL');

    return false;
}