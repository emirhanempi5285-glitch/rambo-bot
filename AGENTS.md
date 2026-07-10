# AGENT.md

Guidance for AI coding agents working in this repo.

## What this is

Rambo is a casual Discord bot (discord.js v14, ESM, Node.js) a group of friends uses to run
prediction games for major tournaments: match schedules, betting/wagers, standings, curses, badges,
etc. Data is stored in Firebase Realtime Database. Deployed to a GCP VM via GitHub Actions (see
README.md for the full deploy flow).

"Rambo" is the group's mascot/persona, not just a project codename — the bot talks *as* Rambo, with a
cheeky, informal, trash-talking tone (see `features/flavor.js` + `templates/flavor.json`, and copy in
`commands/curse.js`, `commands/wall-of-shame.js`, `commands/spam.js`). All user-facing text is
Vietnamese and casual/banter-y, not a neutral assistant voice. When adding new user-facing copy (new
commands, embeds, error messages, or content for the Dota 2 expansion), match this personality and
language rather than defaulting to generic/neutral bot phrasing.

Originally built for football (World Cup, Euro), the bot is being extended to also support Dota 2
(The International). Game-specific tournament logic lives under `core/tournament/<game>/` (currently
only `core/tournament/football/` exists) — see "Multi-game support" below. Note the football logic is
generic to the tournament format (group stage + knockout), not tied to one specific tournament, so the
same `core/tournament/football/` code already serves both World Cup and Euro.

## Scale and philosophy

This bot runs in a single Discord server for one friend group — not a multi-tenant/public product.
Keep that in mind when making design decisions:

- Optimize for simplicity and readability over generality, scalability, or configurability. A handful
  of users, one server, one tournament at a time — don't add abstractions (plugin systems, per-guild
  config, multi-tenancy, feature flags) to solve problems this bot doesn't have.
- It's fine to hardcode things that are true for this specific group (channel roles, Vietnamese copy,
  known player list conventions) rather than generalizing for hypothetical other servers/audiences.
- Prefer the smallest change that works over a "proper" enterprise-grade solution. E.g. adding Dota 2
  support should reuse existing patterns (`db/`, `core/tournament/<game>/`) rather than introducing a
  new framework/plugin layer for "games" in general.
- Trust level is high (audited friends), so heavy authz/permission systems, rate limiting, or
  input-hardening beyond basic error handling are usually unnecessary unless a task specifically calls
  for it.
- When a task has multiple viable approaches, prefer the one a small side-project would take, and ask
  the user if unsure — don't default to the most "scalable" architecture.

## Workflow rules

- Code must be kept clean and simple — see "Scale and philosophy" above. Prefer readability over
  cleverness; avoid unnecessary abstraction.
- Never commit or push automatically. All commits/pushes are done by the user, not the agent, even if
  changes look complete and tests pass.
- Changes must be validated before considering a task done: run the relevant tests (`npm test`) and
  linter (`npx eslint .`), and report the results — don't assume code works without checking.
- Never commit, log, or hardcode credentials/secrets (`.env` values, Firebase service account keys,
  Discord tokens, etc.).
- Every new feature must be planned first: propose the approach (what it does, how it fits existing
  commands/data, any trade-offs) and get explicit confirmation from the user before implementing.
  Don't jump straight to code for anything beyond a trivial fix.

## Documentation

- Keep `AGENTS.md` and `README.md` up to date as part of development, not as an afterthought. If a
  change adds/removes a directory, convention, env var, deploy step, or workflow rule described here,
  update the relevant doc in the same change.
- `README.md` is for the dev team's setup/operations reference: local dev, env vars, deploy flow, VM
  setup, CI config, tournament/flavor data upload. Keep it short and concise — only what's necessary
  to run, deploy, and operate the bot. Don't add architecture explanations, conventions, or AI-agent
  guidance there — that belongs in `AGENTS.md`.
- `AGENTS.md` is for AI-agent-facing context: architecture, conventions, philosophy, workflow rules.
  Don't duplicate README content here beyond what's needed for the agent to orient itself (link/refer
  to README instead of copying).

## Feature design principles

New features (commands, jobs, game mechanics) should be judged against these:

- **Fun and practical.** Members are busy with work/life — features should deliver a quick laugh or a
  useful bit of info, not demand ongoing attention or setup. Avoid anything that feels like a chore.
- **Straightforward and easy to use.** Minimal required input, sensible defaults, clear/short command
  names and descriptions, predictable behavior. If a feature needs an explanation to use, simplify it.
- **Chainable.** Design features to combine with existing ones rather than as isolated silos — e.g.
  curses interact with wagers/points, badges react to stats/history, flavor text reacts to voting
  behavior. When adding something new, look for a natural hook into existing systems (`db/`, `core/`,
  `features/badges.js`, `features/flavor.js`) instead of building a disconnected feature.

## Project layout

- `index.js` — entrypoint; dynamically loads all `commands/` and `events/` files, logs in, handles shutdown.
- `commands/` — one file per slash command. Each exports `data` (a `SlashCommandBuilder`) and `execute`.
- `events/` — discord.js event handlers (`interaction-create.js`, `message-create.js`, `ready.js`).
- `core/` — pure game logic: scoring, standings, bracket, tournament rules. No Discord/Firebase deps.
  `core/standings.js`, `core/scoring.js`, `core/bracket.js` are thin re-export shims that currently
  point at `core/tournament/football/*` (e.g. `export * from './tournament/football/scoring.js';`).
  `core/tournament/<game>/` holds the actual per-game rules (constants, standings, bracket/knockout,
  scoring, match helpers).
- `db/` — Firebase read/write access, one file per data domain (`players.js`, `matches.js`, `votes.js`, `wagers.js`, `curses.js`, `groups.js`, `badges.js`, `config.js`). `_client.js` holds the Firebase app + generic `cachedRead` helper.
- `features/` — higher-level feature logic built on `db/` + `core/` (e.g. `badges.js`, `flavor.js`).
- `jobs/` — scheduled `cron` jobs (match posting, vote reminders, tie-breaker, calculator).
- `utils/` — cross-cutting helpers: `command.js` (shared command helpers like `withErrorHandler`), `cache.js`, `logger.js`, `notify.js`, `helper.js`.
- `ops/` — deployment scripts/config for the GCP VM (not app runtime code).
- `templates/` — seed JSON uploaded to Firebase (tournament data, flavor text). One tournament is
  active at a time; switching tournaments (e.g. World Cup → Euro) means uploading a new template
  file (see README.md `Tournament data` section), not running two tournaments concurrently. Name new
  templates `<tournament><year>.json` (e.g. `euro2028.json`), matching `worldcup2026.json`.
- `tests/` — Jest tests, one `*.test.js` per module under test.

## Conventions

- ESM only (`"type": "module"` in `package.json`) — use `import`/`export`, no `require`.
- Commands follow the pattern: `export const data = new SlashCommandBuilder()...` and
  `export const execute = withErrorHandler(async (interaction) => { ... })`. Wrap command logic in
  `withErrorHandler` (from `utils/command.js`) rather than hand-rolling try/catch.
- User-facing strings (embed titles/descriptions, replies) are in Vietnamese and in Rambo's voice —
  see "What this is" above for tone/persona guidance.
- Types are documented via JSDoc `@param`/`@returns`/`@import` comments (see `utils/command.js`),
  not TypeScript. Follow this style for new exported functions.
- Keep `core/` free of Discord.js and Firebase imports — it should stay pure/testable game logic.
- All Firebase access goes through `db/*.js`; don't call `db/_client.js` directly from commands/features.
- Linting: ESLint with `eslint:recommended` + custom rules (2-space indent, single quotes, semicolons,
  no inline comments, trailing comma on multiline). Run `npx eslint .` and fix violations before finishing.

## Multi-game support (football + Dota 2)

This is a small bot for a group of friends, running one tournament at a time (World Cup, Euro — both
football, sharing the same `core/tournament/football/` logic). It's moving to also support Dota 2 (The
International) as a separate game type. Keep this in mind when touching tournament logic:

- Game-specific rules (constants, group standings, knockout/bracket structure, scoring) belong under
  `core/tournament/<game>/`, mirroring the existing `core/tournament/football/` layout. Don't add a
  new game's rules directly into the football files or into `core/*.js`.
- `core/*.js` (`standings.js`, `scoring.js`, `bracket.js`) currently hard-export the football
  implementation. Since only one tournament runs at a time, the simplest fix when Dota 2 support lands
  is likely a small switch based on a `game` field in the tournament config (`db/config.js`) — no need
  for a generic plugin/registry system. Expect to touch call sites in `jobs/calculator.js` and wherever
  `core/standings.js` / `core/scoring.js` / `core/bracket.js` are imported.
- `commands/`, `db/matches.js`, `db/wagers.js`, etc. were written assuming one active tournament at a
  time with football-shaped match data (score, group/knockout stage by numeric match ID ranges). Dota 2
  matches (best-of-N series, no "score" in the football sense) will likely need their own shape —
  check `core/tournament/football/match.js` and `db/matches.js` for what's currently
  football-specific vs. generic before assuming a field applies to all games.
- `FOOTBALL_CHANNEL_ID` (env var, used in `utils/helper.js` and `utils/command.js`) is a
  football-specific fallback channel. A Dota 2 tournament will need its own channel — prefer reading
  from the tournament config (`readTournamentConfig()`) rather than adding more hardcoded per-game env
  vars, and ask before introducing new env vars.
- Vietnamese user-facing strings and emoji (⚽, 🏆, etc.) in `commands/` and `core/tournament/football/`
  are football-flavored; don't assume the same copy/emoji fits Dota 2 when adding parallel commands or
  messages.

## Testing

- Tests use Jest with native ESM (`node --experimental-vm-modules`), configured in `package.json`.
- Mock dependencies with `jest.unstable_mockModule(...)` *before* importing the module under test via
  dynamic `await import(...)` (see `tests/helper.test.js` for the pattern).
- Run tests: `npm test`. Coverage: `npm run test:coverage` (80% line threshold enforced globally over
  `utils/*.js`, `core/**/*.js`, `features/*.js`, `db/*.js`, `jobs/*.js` — see `collectCoverageFrom` in
  `package.json`).
- Tests must focus on correctness of important features/logic, not just chasing the coverage number.
  Prioritize scoring/standings/bracket math (`core/`), points/wager resolution (`db/wagers.js`,
  `jobs/calculator.js`), and other crucial functionality over trivial getters or wrappers.
- At minimum, ensure at least 60% test coverage on crucial functionality (the game/scoring logic in
  `core/`, points and wager resolution, curses) even where it's not otherwise required — the global
  80% threshold is a floor for the whole covered set, not a substitute for testing the important parts
  well.
- Add/update tests under `tests/` for any non-trivial change to the covered directories above.

## Running locally

```sh
npm install
npm run dev                  # requires .env with TOKEN, APP_ID, GUILD_ID, etc. (see README.md)
npm run deploy:commands      # register/update slash commands with Discord
```

## Things to avoid

- Don't commit `.env`, service account keys, or other secrets.
- Don't touch `ops/` deploy scripts or GitHub Actions workflows unless the task is specifically about
  deployment/CI.
- Don't modify `templates/*.json` (seed tournament/flavor data) unless asked — it's uploaded manually
  to Firebase, not read at runtime from the repo.
- Don't introduce TypeScript or a build step — this is plain ESM Node.js by design.
