# Applying YAAW hardening on Plesk (yaaw.de)

Production runs **Apache + PHP (PleskLin)** behind Cloudflare.

1. **Deploy** the Git tree to the vhost document root (Plesk Git or SFTP).
2. **PHP directives:** Plesk → *PHP Settings* for the domain → paste directives from `hardening/php/php-production.ini.snippet` (set `open_basedir` to this vhost path).
3. **Per-directory:** ensure `core/.user.ini` and `core/.htaccess` are deployed (included in this repo).
4. **Secrets:** create `core/secrets.php` from `core/secrets.php.example` on the server only.
5. **Cron:** replace inline `curl '...?admin=PASSWORD'` with `hardening/cron/yaaw-autoload.sh` and `/etc/yaaw/autoload.env`.
6. **MySQL:** optional `hardening/mysql/least-privilege.sql` for a dedicated app user.