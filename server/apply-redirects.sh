#!/bin/sh
# Runs as root on the server when a deploy changes .redirects.conf.
# Only comments and redirects to this site or old.guilhermezeus.com are accepted, so a leaked
# deploy key can't add anything else to the nginx config.
set -eu

SRC=/var/www/guilhermezeus/.redirects.conf
DEST=/etc/nginx/snippets/guilhermezeus-redirects.conf

[ -f "$SRC" ] && [ ! -L "$SRC" ] || exit 0
tmp=$(mktemp)
trap 'rm -f "$tmp" "$tmp.old"' EXIT
head -c 65536 "$SRC" > "$tmp"
cmp -s "$tmp" "$DEST" && exit 0

if LC_ALL=C grep -qvE '^(# [A-Za-z0-9 .,]*|location ~ \^/[A-Za-z0-9_./\\-]+(/\?)?\$ \{ return 301 (https://old\.guilhermezeus\.com)?/([A-Za-z0-9_-][A-Za-z0-9_./-]*)?; \})$' "$tmp"; then
  echo "Rejected: $SRC has a line that is not a plain redirect." >&2
  exit 1
fi

cp "$DEST" "$tmp.old"
install -m 644 "$tmp" "$DEST"
if ! nginx -t; then
  install -m 644 "$tmp.old" "$DEST"
  exit 1
fi
systemctl reload nginx
echo "Redirects updated."
