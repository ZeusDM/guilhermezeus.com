# Server setup

Installed by hand, once. Change these files here, then reinstall them.

- `apply-redirects.sh` goes to `/usr/local/sbin/guilhermezeus-apply-redirects` (mode 755, root).
- The `.path` and `.service` units go to `/etc/systemd/system/`, then
  `systemctl enable --now guilhermezeus-redirects.path`.
- The nginx site config includes `/etc/nginx/snippets/guilhermezeus-redirects.conf`.
- The nginx site config sets `error_page 404 /404.html;` for the custom not-found page.
- GitHub's deploy key is in `~zeus/.ssh/authorized_keys`, limited to the web root:
  `restrict,command="/usr/bin/rrsync -wo -munge /var/www/guilhermezeus" ssh-ed25519 ...`

If redirects don't update: `journalctl -u guilhermezeus-redirects`.
