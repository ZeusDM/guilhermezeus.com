#!/bin/sh
# Build the site from scratch and copy it to the server.
# The web root is replaced exactly: files not in the build are deleted.
# The redirects go along as .redirects.conf; the server applies them (see server/).
# GitHub Actions runs this same script, with a key limited to the web root.
set -eu

HOST=${DEPLOY_HOST:-guilhermezeus.com}
# With the limited key, paths are relative to the web root, so CI sets this to /.
ROOT=${DEPLOY_ROOT:-/var/www/guilhermezeus/}

cd "$(dirname "$0")/.."
rm -rf _site _nginx
npm run build
cp _nginx/redirects.conf _site/.redirects.conf

rsync -rlptz --delete _site/ "${DEPLOY_USER:+$DEPLOY_USER@}$HOST:$ROOT"

echo "Deployed to https://$HOST/"
