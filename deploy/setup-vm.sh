#!/bin/bash
# One-time bootstrap for the GCP e2-micro VM. Run with: sudo bash deploy/setup-vm.sh
set -euo pipefail

APP_DIR=/opt/rambo-bot

curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs curl

id -u rambo-bot >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin rambo-bot
mkdir -p "$APP_DIR"
chown rambo-bot:rambo-bot "$APP_DIR"

cp "$(dirname "$0")/rambo-bot.service" /etc/systemd/system/rambo-bot.service
systemctl daemon-reload
systemctl enable rambo-bot

mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/size.conf <<EOF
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

echo "Done. Extract app tarball to $APP_DIR and run install.sh"
