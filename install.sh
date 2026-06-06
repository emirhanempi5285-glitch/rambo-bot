#!/bin/sh
# Install app deps and restart. Called by deploy.sh after each extract.
set -e

APP_DIR=/opt/rambo-bot

chown -R rambo-bot:rambo-bot "$APP_DIR"
su -s /bin/sh rambo-bot -c "cd $APP_DIR && npm ci --omit=dev"
systemctl restart rambo-bot
