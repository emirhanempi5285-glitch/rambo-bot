# Rambo — Discord bot

## Local development

```sh
npm install
npm run dev                  # reads config from .env
npm run deploy:commands      # register slash commands with Discord
```

Environment variables (`.env` for local dev, GCP instance metadata for production):

```
TOKEN, APP_ID, GUILD_ID, CHANNEL_ID, DEV_CHANNEL_ID,
FOOTBALL_CHANNEL_ID, VOICE_CHANNEL_ID, AUDITED_USERS, FIREBASE_DB_URL
MATCH_POST_BEFORE_MINS=720   (optional)
VOTE_REMINDER_BEFORE_MINS=30 (optional)
```

## Deploy

Push to `main` → GitHub Actions tests, packages a tarball, and deploys to the GCP instance.
Manual deploy (without a new build): trigger the Deploy workflow from the GitHub Actions UI.

```sh
journalctl -u rambo-bot -f   # logs on the VM
```

Flow: build tarball → publish release → VM curls release asset → extract to `/opt/rambo-bot` → `npm ci` → restart.

## VM prerequisites (one-time)

- debian-12 e2-micro
- scopes: `firebase.database`, `userinfo.email`, `logging.write`
- VM service account: `roles/firebasedatabase.admin`
- Instance metadata (kebab-case keys matching `.env`):

```sh
gcloud compute instances add-metadata <INSTANCE> --zone <ZONE> --metadata \
  token=<TOKEN>,app-id=<APP_ID>,guild-id=<GUILD_ID>,channel-id=<CHANNEL_ID>,\
  dev-channel-id=<DEV_CHANNEL_ID>,football-channel-id=<FOOTBALL_CHANNEL_ID>,\
  voice-channel-id=<VOICE_CHANNEL_ID>,audited-users=<IDS>,\
  firebase-db-url=<URL>,match-post-before-mins=720,vote-reminder-before-mins=30
```

## GitHub Actions configuration

| Name | Type | Description |
|---|---|---|
| `GCP_SA_KEY` | Secret | Service account JSON key (see below) |
| `GCP_INSTANCE` | Variable | VM name (e.g. `rambo-bot-vm`) |
| `GCP_ZONE` | Variable | VM zone (e.g. `asia-southeast1-b`) |

### Create the service account and key (one-time)

```sh
gcloud iam service-accounts create github-deploy \
  --display-name "GitHub Actions deploy"

gcloud projects add-iam-policy-binding <PROJECT_ID> \
  --member "serviceAccount:github-deploy@<PROJECT_ID>.iam.gserviceaccount.com" \
  --role roles/compute.instanceAdmin.v1

gcloud iam service-accounts add-iam-policy-binding \
  <PROJECT_NUMBER>-compute@developer.gserviceaccount.com \
  --member "serviceAccount:github-deploy@<PROJECT_ID>.iam.gserviceaccount.com" \
  --role roles/iam.serviceAccountUser

gcloud iam service-accounts keys create sa-key.json \
  --iam-account github-deploy@<PROJECT_ID>.iam.gserviceaccount.com

# Copy the contents of sa-key.json into the GCP_SA_KEY GitHub secret, then delete the file.
rm sa-key.json
```

## Tournament data

Lives in Firebase under `tournament/`.

```sh
firebase database:set /tournament templates/worldcup2026.json --project <PROJECT_ID>
node validate-playoff.js   # validate before uploading
```

## Flavor text

Stored in Firebase under `flavor/`, cached 24 hours.

```sh
firebase database:set /flavor templates/flavor.json --project <PROJECT_ID>
```

Edit in the Firebase console to update without redeploying.

## References

- [discord.js docs](https://discord.js.org/docs/packages/discord.js/14.22.1)
- [discord.js guide](https://discordjs.guide)
