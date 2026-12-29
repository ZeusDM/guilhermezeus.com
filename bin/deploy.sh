#!/bin/sh
# Build the site from scratch and copy it to the server.
# The web root is replaced exactly: files not in the build are deleted.
# If the generated redirects changed, nginx is reloaded (asks for the sudo password).
set -eu

HOST=${DEPLOY_HOST:-guilhermezeus.com}
ROOT=/var/www/guilhermezeus
REDIRECTS=/etc/nginx/snippets/guilhermezeus-redirects.conf

cd "$(dirname "$0")/.."
rm -rf _site _nginx
npm run build

rsync -rlptz --delete _site/ "$HOST:$ROOT/"

if ssh "$HOST" "cat $REDIRECTS" | cmp -s - _nginx/redirects.conf; then
  echo "Redirects unchanged."
else
  scp -q _nginx/redirects.conf "$HOST:$REDIRECTS"
  ssh -t "$HOST" "sudo nginx -t && sudo systemctl reload nginx"
fi

echo "Deployed to https://$HOST/"
