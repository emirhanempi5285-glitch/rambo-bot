#!/bin/bash
# GCP/Debian-specific VM setup: installs Node.js, creates the app user, then delegates to ops/setup.sh.
# Run once on a fresh GCP Debian VM as root.
set -euo pipefail

APP_DIR=/opt/rambo-bot
OPS_DIR="$(cd "$(dirname "$0")/../../.." && pwd)/ops"

curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs curl

id -u rambo-bot >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin rambo-bot
mkdir -p "$APP_DIR"
chown rambo-bot:rambo-bot "$APP_DIR"

"$OPS_DIR/setup.sh"
