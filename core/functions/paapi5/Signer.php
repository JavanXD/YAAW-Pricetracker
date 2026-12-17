<?php

/**
 * AWS Signature Version 4 for PA-API 5 (ProductAdvertisingAPI).
 */

function yaaw_paapi5_get_signature_key(string $secretKey, string $dateStamp, string $region, string $service): string
{
    $kSecret = 'AWS4' . $secretKey;
    $kDate = hash_hmac('sha256', $dateStamp, $kSecret, true);
    $kRegion = hash_hmac('sha256', $region, $kDate, true);
    $kService = hash_hmac('sha256', $service, $kRegion, true);

    return hash_hmac('sha256', 'aws4_request', $kService, true);
}

/**
 * @return list<string>
 */
function yaaw_paapi5_signed_headers(
    string $host,
    string $method,
    string $uriPath,
    string $payload,
    string $service,
    string $awsRegion,
    string $accessKey,
    string $secretKey,
    string $amzDate,
    string $dateStamp
): array {
    $algorithm = 'AWS4-HMAC-SHA256';
    $contentType = 'application/json; charset=UTF-8';
    $credentialScope = $dateStamp . '/' . $awsRegion . '/' . $service . '/aws4_request';
    $signedHeaders = 'content-type;host;x-amz-date;x-amz-target';
    $amzTarget = 'com.amazon.paapi5.v1.ProductAdvertisingAPIv1.GetItems';

    $canonicalHeaders = "content-type:$contentType\n"
        . "host:$host\n"
        . "x-amz-date:$amzDate\n"
        . "x-amz-target:$amzTarget\n";
    $payloadHash = hash('sha256', $payload);
    $canonicalRequest = "$method\n$uriPath\n\n$canonicalHeaders\n$signedHeaders\n$payloadHash";

    $stringToSign = "$algorithm\n$amzDate\n$credentialScope\n" . hash('sha256', $canonicalRequest);
    $signingKey = yaaw_paapi5_get_signature_key($secretKey, $dateStamp, $awsRegion, $service);
    $signature = hash_hmac('sha256', $stringToSign, $signingKey);

    $authorizationHeader = "$algorithm Credential=$accessKey/$credentialScope, SignedHeaders=$signedHeaders, Signature=$signature";

    return [
        "Content-Type: $contentType",
        "Host: $host",
        "X-Amz-Date: $amzDate",
        "X-Amz-Target: $amzTarget",
        "Authorization: $authorizationHeader",
    ];
}