#!/bin/bash
# One-time VM bootstrap: fetches release tarball, installs Node/systemd, deploys app.
# Usage:
#   export CODEBERG_TOKEN=<token>
#   curl -fsSL https://codeberg.org/khoan/rambo-bot/raw/branch/main/deploy/bootstrap.sh | sudo -E bash -s
# Optional tag (default: latest): ... | sudo -E bash -s <tag>
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root, e.g. curl ... | sudo -E bash -s" >&2
  exit 1
fi

TAG=${1:-latest}
OWNER=khoan
REPO=rambo-bot
CODEBERG_URL=https://codeberg.org
APP_DIR=/opt/rambo-bot
TOKEN=${CODEBERG_TOKEN:?set CODEBERG_TOKEN}

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

url="$CODEBERG_URL/$OWNER/$REPO/releases/download/$TAG/rambo-bot.tgz"
curl -fsSL -H "Authorization: token $TOKEN" -o "$tmpdir/rambo-bot.tgz" "$url"
tar xzf "$tmpdir/rambo-bot.tgz" -C "$tmpdir"

bash "$tmpdir/deploy/setup-vm.sh"
mkdir -p "$APP_DIR"
tar xzf "$tmpdir/rambo-bot.tgz" -C "$APP_DIR"
sh "$APP_DIR/install.sh"

echo "Done. Logs: journalctl -u rambo-bot -f"
