<?php
declare(strict_types=1);

define('ADMIN_PASSWORD', 'ci-test-secret-value');
require dirname(__DIR__, 2) . '/core/functions/adminAuth.php';

function resetAdminRequest(): void
{
    unset($_GET['admin']);
    unset($_SERVER['HTTP_X_YAAW_ADMIN']);
}

resetAdminRequest();
if (yaaw_admin_is_authenticated()) {
    fwrite(STDERR, "expected unauthenticated when no credentials\n");
    exit(1);
}

$_GET['admin'] = 'ci-test-secret-value';
if (!yaaw_admin_is_authenticated()) {
    fwrite(STDERR, "query admin auth should succeed\n");
    exit(1);
}

resetAdminRequest();
$_GET['admin'] = 'wrong';
if (yaaw_admin_is_authenticated()) {
    fwrite(STDERR, "query admin auth should fail on wrong password\n");
    exit(1);
}

resetAdminRequest();
$_SERVER['HTTP_X_YAAW_ADMIN'] = 'ci-test-secret-value';
if (!yaaw_admin_is_authenticated()) {
    fwrite(STDERR, "header admin auth should succeed\n");
    exit(1);
}

resetAdminRequest();
$_SERVER['HTTP_X_YAAW_ADMIN'] = 'wrong';
$_GET['admin'] = 'ci-test-secret-value';
if (!yaaw_admin_is_authenticated()) {
    fwrite(STDERR, "either valid query or header should authenticate\n");
    exit(1);
}

echo "OK admin auth (query legacy + X-Yaaw-Admin header)\n";