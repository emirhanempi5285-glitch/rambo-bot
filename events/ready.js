import { Events } from 'discord.js';
/** @import { Client } from 'discord.js' */
import logger, { discordTransport } from '../utils/logger.js';
import { fetchDiscordUsers, syncDiscordUsersJob } from '../utils/helper.js';
import { calculatingJob } from '../jobs/calculator.js';
import { matchPostJob } from '../jobs/match-post.js';
import { voteReminderJob } from '../jobs/vote-reminder.js';
import { notifyDev } from '../utils/notify.js';

export const name = Events.ClientReady;
export const once = true;
/** @param {Client} client */
export async function execute(client) {
  logger.info(`Ready! Logged in as ${client.user.tag}`);

  discordTransport.setClient(client);

  logger.info('Pre-fetch audited users');
  client.cachedUsers = await fetchDiscordUsers(client);

  logger.info('Starting match post job');
  matchPostJob(client);

  logger.info('Starting vote reminder job');
  voteReminderJob(client);

  logger.info('Starting calculating job');
  calculatingJob(client);

  logger.info('Starting sync Discord users job');
  syncDiscordUsersJob(client);

  await notifyDev(client, 'start');
}
