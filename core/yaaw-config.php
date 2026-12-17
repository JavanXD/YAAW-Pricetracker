<?php

/** Seconds between product price refreshes (Apify batch / file cache TTL). */
if (!defined('YAAW_REFRESH_SECONDS')) {
    define('YAAW_REFRESH_SECONDS', 86400);
}