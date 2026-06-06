Rambo — Discord bot
-----

Local development
-----

npm install
npm run dev                   # reads config from .env
npm run deploy:commands       # register slash commands with Discord

Environment variables (.env for local dev, GCP instance metadata for production):

  TOKEN, APP_ID, GUILD_ID, CHANNEL_ID, DEV_CHANNEL_ID,
  FOOTBALL_CHANNEL_ID, VOICE_CHANNEL_ID, AUDITED_USERS, FIREBASE_DB_URL
  MATCH_POST_BEFORE_MINS=720   (optional)
  VOTE_REMINDER_BEFORE_MINS=30 (optional)

Production (GCP e2-micro)
-----

The bot runs under systemd at /opt/rambo-bot.

  start.sh    — loads config from instance metadata, registers commands, starts bot
  install.sh  — npm ci + systemctl restart (called by deploy)

Logs:  journalctl -u rambo-bot -f
        bootstrap caps journal at 200M and runs weekly log cleanup

Prerequisites (one-time)
-----

GCP VM:
  - debian-12, e2-micro
  - scopes: firebase.database, userinfo.email, logging.write
  - VM service account has roles/firebasedatabase.admin
  - instance metadata set (same keys as .env, kebab-case):
    gcloud compute instances add-metadata <INSTANCE> --zone <ZONE> --metadata \
      token=<TOKEN>,app-id=<APP_ID>,guild-id=<GUILD_ID>,channel-id=<CHANNEL_ID>,\
      dev-channel-id=<DEV_CHANNEL_ID>,football-channel-id=<FOOTBALL_CHANNEL_ID>,\
      voice-channel-id=<VOICE_CHANNEL_ID>,audited-users=<IDS>,\
      firebase-db-url=<URL>,match-post-before-mins=720,vote-reminder-before-mins=30

Codeberg:
  - Push to main once so Build publishes the latest release
  - CODEBERG_TOKEN only if repo is private (CI always needs it to publish releases)

Install / update on VM
-----

  curl -fsSL https://codeberg.org/khoan/rambo-bot/raw/branch/main/deploy/deploy.sh | sudo bash -s

First run bootstraps Node/systemd; later runs deploy updates only.
Run after each push to main.

CI/CD (Forgejo Actions)
-----

  build.yaml — test → tarball → publish release (tag: latest), runs on push to main
  Secret: CODEBERG_TOKEN (publish releases from CI)

Releases: https://codeberg.org/khoan/rambo-bot/releases

Tournament data
-----

Lives in Firebase under tournament/.

  firebase database:set /tournament templates/worldcup2026.json --project <PROJECT_ID>
  firebase database:set /tournament templates/worldcup2026-test.json --project <PROJECT_ID>
  node validate-playoff.js   # validate before uploading

Flavor text
-----

Stored in Firebase under flavor/, cached 24 hours.

  firebase database:set /flavor templates/flavor.json --project <PROJECT_ID>

Edit in the Firebase console to update without redeploying.

References
-----

https://discord.js.org/docs/packages/discord.js/14.22.1
https://discordjs.guide
