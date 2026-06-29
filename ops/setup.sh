#!/bin/bash
# Provider-agnostic host setup: installs systemd service, configures journald, sets up log cleanup.
# Run once on the host after the app directory and user already exist.
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"

cp "$DIR/rambo-bot.service" /etc/systemd/system/rambo-bot.service
systemctl daemon-reload
systemctl enable rambo-bot

mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/size.conf <<CONF
[Journal]
SystemMaxUse=200M
SystemMaxFileSize=20M
MaxRetentionSec=2week
CONF
systemctl restart systemd-journald

cat > /etc/cron.weekly/rambo-log-cleanup <<'CRON'
#!/bin/sh
journalctl --vacuum-size=200M
find /var/log -name '*.gz' -mtime +30 -delete 2>/dev/null || true
CRON
chmod +x /etc/cron.weekly/rambo-log-cleanup
