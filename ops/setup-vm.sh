#!/bin/bash
# Provider-agnostic host setup: installs Node.js, creates app user, registers systemd service,
# configures journald, and sets up log cleanup.
# Run once on the host as root.
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR=/opt/rambo-bot

apt-get update -y
apt-get install -y curl

curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

id -u rambo-bot >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin rambo-bot
mkdir -p "$APP_DIR"
chown rambo-bot:rambo-bot "$APP_DIR"

cp "$DIR/rambo-bot.service" /etc/systemd/system/rambo-bot.service
systemctl daemon-reload
systemctl enable rambo-bot

mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/size.conf <<'EOF'
[Journal]
SystemMaxUse=200M
SystemMaxFileSize=20M
MaxRetentionSec=2week
EOF
systemctl restart systemd-journald

cat > /etc/cron.weekly/rambo-log-cleanup <<'EOF'
#!/bin/sh
journalctl --vacuum-size=200M
find /var/log -name '*.gz' -mtime +30 -delete 2>/dev/null || true
EOF
chmod +x /etc/cron.weekly/rambo-log-cleanup
