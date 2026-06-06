#!/bin/bash
# Bootstrap (first run) or deploy (updates) on the VM. Run as root.
# Usage:
#   curl -fsSL https://codeberg.org/khoan/rambo-bot/raw/branch/main/deploy/deploy.sh | sudo bash -s
# Private repo: export CODEBERG_TOKEN=<token> first, then use sudo -E bash -s
# Optional tag (default: latest): ... | sudo -E bash -s <tag>
set -euo pipefail

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root, e.g. curl ... | sudo bash -s" >&2
  exit 1
fi

TAG=${1:-latest}
OWNER=khoan
REPO=rambo-bot
CODEBERG_URL=https://codeberg.org
APP_DIR=/opt/rambo-bot

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT

url="$CODEBERG_URL/$OWNER/$REPO/releases/download/$TAG/rambo-bot.tgz"
if [ -n "${CODEBERG_TOKEN:-}" ]; then
  curl -fsSL -H "Authorization: token $CODEBERG_TOKEN" -o "$tmpdir/rambo-bot.tgz" "$url"
else
  curl -fsSL -o "$tmpdir/rambo-bot.tgz" "$url"
fi
tar xzf "$tmpdir/rambo-bot.tgz" -C "$tmpdir"

if [ ! -f /etc/systemd/system/rambo-bot.service ]; then
  echo "Bootstrapping (first install)..."
  bash "$tmpdir/deploy/setup-vm.sh"
else
  echo "Deploying update..."
fi

mkdir -p "$APP_DIR"
tar xzf "$tmpdir/rambo-bot.tgz" -C "$APP_DIR"
sh "$APP_DIR/install.sh"

echo "Done. Logs: journalctl -u rambo-bot -f"
