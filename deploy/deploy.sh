#!/bin/bash
# Bootstrap or update on the VM. Run as root.
#   curl -fsSL https://codeberg.org/khoan/rambo-bot/raw/branch/main/deploy/deploy.sh | sudo bash -s
# Private repo: export CODEBERG_TOKEN=<token> && curl ... | sudo -E bash -s
# Pin a release: ... | sudo bash -s <tag>
set -euo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Run as root: curl ... | sudo bash -s" >&2; exit 1; }

TAG=${1:-latest}
APP_DIR=/opt/rambo-bot
URL="https://codeberg.org/khoan/rambo-bot/releases/download/$TAG/rambo-bot.tgz"

tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT
tgz="$tmpdir/rambo-bot.tgz"

curl_args=(-fsSL)
[ -n "${CODEBERG_TOKEN:-}" ] && curl_args+=(-H "Authorization: token $CODEBERG_TOKEN")
curl "${curl_args[@]}" -o "$tgz" "$URL"

if [ ! -f /etc/systemd/system/rambo-bot.service ]; then
  echo "Bootstrapping..."
  tar xzf "$tgz" -C "$tmpdir"
  bash "$tmpdir/deploy/setup-vm.sh"
fi

mkdir -p "$APP_DIR"
tar xzf "$tgz" -C "$APP_DIR"
"$APP_DIR/install.sh"

echo "Done. Logs: journalctl -u rambo-bot -f"
