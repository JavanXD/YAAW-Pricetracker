-- Example MySQL hardening for YAAW (run as DBA). Adjust names/passwords.
-- Application code only needs SELECT/INSERT/UPDATE on yaaw tables; no DDL in production.

CREATE USER IF NOT EXISTS 'yaaw_app'@'localhost' IDENTIFIED BY 'STRONG_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON yaaw.* TO 'yaaw_app'@'localhost';

-- Remove FILE, SUPER, SHUTDOWN, RELOAD, PROCESS from app user (implicit via grant list).
FLUSH PRIVILEGES;