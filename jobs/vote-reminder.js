import { EmbedBuilder } from 'discord.js';
import { CronJob } from 'cron';
import { readTournamentData, updateMatch } from '../db/matches.js';
import { readPlayers } from '../db/players.js';
import { readMatchVotes } from '../db/votes.js';
import { getChannelId } from '../utils/command.js';
import logger from '../utils/logger.js';

const VOTE_REMINDER_BEFORE_MS = (parseInt(process.env.VOTE_REMINDER_BEFORE_MINS) || 30) * 60 * 1000;

/**
 * @param {import('discord.js').Client} client
 * @returns {import('cron').CronJob}
 */
export function voteReminderJob(client) {
  return CronJob.from({
    cronTime: '0 */15 * * * *',
    onTick: async () => {
      try {
        const allMatches = await readTournamentData('matches');
        if (!allMatches) return;
        const now = Date.now();

        const matches = allMatches.filter((match) => {
          if (!match.messageId || match.reminded) return false;
          const kickoff = Date.parse(match.date);
          const timeUntil = kickoff - now;
          return timeUntil > 0 && timeUntil <= VOTE_REMINDER_BEFORE_MS;
        });

        if (matches.length === 0) return;

        const players = await readPlayers();
        if (!players) return;

        const channelId = await getChannelId();
        const channel = await client.channels.fetch(channelId);
        const allPlayerIds = Object.keys(players);

        for (const match of matches) {
          const votes = await readMatchVotes(match.id, match.messageId);
          const votedIds = votes ? Object.keys(votes) : [];
          const unvoted = allPlayerIds.filter((id) => !votedIds.includes(id));

          if (unvoted.length === 0) {
            await updateMatch(match.id - 1, { reminded: true });
            continue;
          }

          const mentions = unvoted.map((id) => `<@${id}>`).join(' ');
          const ts = Math.floor(Date.parse(match.date) / 1000);

          const embed = new EmbedBuilder()
            .setTitle(`⏰  Nhắc vote — Trận #${match.id}`)
            .setDescription(
              `**${match.home.toUpperCase()} vs ${match.away.toUpperCase()}**\n` +
              `Còn <t:${ts}:R> là đá — vote đi không thì bị gán **đội ít vote nhất**!`,
            )
            .setColor(0xFEE75C);

          await channel.send({
            content: mentions,
            embeds: [embed],
            reply: { messageReference: match.messageId, failIfNotExists: false },
          });
          await updateMatch(match.id - 1, { reminded: true });
          logger.info(`Sent vote reminder for match ${match.id} to ${unvoted.length} player(s)`);
        }
      } catch (err) {
        logger.error(err);
      }
    },
    start: true,
    timeZone: 'utc',
  });
}
