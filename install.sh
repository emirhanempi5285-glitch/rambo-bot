#!/bin/sh
# Run on the VM as root after extracting the deploy tarball to /opt/rambo-bot.
set -e

APP_DIR=/opt/rambo-bot

chown -R rambo-bot:rambo-bot "$APP_DIR"
su -s /bin/sh rambo-bot -c "cd $APP_DIR && npm ci --omit=dev"
systemctl restart rambo-bot
systemctl status rambo-bot --no-pager
