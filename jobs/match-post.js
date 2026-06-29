/** @import { Match } from '../db/matches.js' */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import { CronJob } from 'cron';
import { readTournamentData, updateMatch } from '../db/matches.js';
import { readTournamentConfig } from '../db/config.js';
import { getChannelId } from '../utils/command.js';
import { isBracketCode, resolvePlayoffTeams, FIRST_PLAYOFF_ID } from '../core/bracket.js';
import { getMatchStake } from '../core/scoring.js';
import { resolveAndAnnounceKnockouts } from './calculator.js';
import logger from '../utils/logger.js';

const MATCH_POST_BEFORE_MS = (parseInt(process.env.MATCH_POST_BEFORE_MINS) || 720) * 60 * 1000;

/**
 * @param {Match} match
 * @param {import('../db/config.js').TournamentConfig|null} config
 * @returns {{ embeds: import('discord.js').EmbedBuilder[], components: import('discord.js').ActionRowBuilder[] }}
 */
function matchVoteMessageComponent(match, config) {
  const home = new ButtonBuilder()
    .setCustomId(`${match.id}|${match.home}`)
    .setLabel(match.home.toUpperCase())
    .setStyle(ButtonStyle.Success);

  const draw = new ButtonBuilder()
    .setCustomId(`${match.id}|draw`)
    .setLabel('DRAW')
    .setStyle(ButtonStyle.Primary);

  const away = new ButtonBuilder()
    .setCustomId(`${match.id}|${match.away}`)
    .setLabel(match.away.toUpperCase())
    .setStyle(ButtonStyle.Danger);

  const tournamentName = config?.name || 'Tournament';
  const kickoff = new Date(match.date);
  const timeStr = kickoff.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const timestamp = Math.floor(kickoff.getTime() / 1000);

  const stake = getMatchStake(match.id);
  const stakeNote = stake > 10 ? `\n💰 **Cược:** ${stake} điểm (vòng knockout nên mức cược cao!)` : '';

  const embed = new EmbedBuilder()
    .setTitle(`⚽  ${match.home.toUpperCase()}  vs  ${match.away.toUpperCase()}`)
    .setDescription(
      `**${tournamentName}** — Match #${match.id}\n\n` +
      `🕐 **Kickoff:** ${timeStr} *(VN)* — <t:${timestamp}:R>\n` +
      `🏟️ **Venue:** ${match.location}` +
      stakeNote,
    )
    .setColor(0x5865F2)
    .setFooter({ text: 'Bấm bên dưới để vote trước giờ đá!' })
    .setTimestamp(kickoff);

  const row = new ActionRowBuilder().addComponents(home, draw, away);
  return { embeds: [embed], components: [row] };
}

/**
 * @param {import('discord.js').Client} client
 * @returns {CronJob}
 */
export function matchPostJob(client) {
  return CronJob.from({
    cronTime: '0 */15 * * * *',
    onTick: async () => {
      try {
        const allMatches = await readTournamentData('matches');
        if (!allMatches) return;
        const now = Date.now();

        const matches = allMatches.filter((match) => {
          if (match.messageId) return false;
          const kickoff = Date.parse(match.date);
          const timeUntil = kickoff - now;
          return timeUntil > 0 && timeUntil <= MATCH_POST_BEFORE_MS;
        });

        if (matches.length === 0) return;

        const [config, channelId] = await Promise.all([readTournamentConfig(), getChannelId()]);
        const channel = await client.channels.fetch(channelId);

        for (const match of matches) {
          if (match.id >= FIRST_PLAYOFF_ID && (isBracketCode(match.home) || isBracketCode(match.away))) {
            const resolved = await resolvePlayoffTeams(match, allMatches);
            if (!resolved) {
              logger.warn(`Cannot resolve bracket codes for match #${match.id} (${match.home} vs ${match.away}) — skipping`);
              if (match.id >= FIRST_PLAYOFF_ID && match.id <= 88) {
                await resolveAndAnnounceKnockouts(client, allMatches);
              }
              continue;
            }
            Object.assign(match, resolved);
            await updateMatch(match.id - 1, resolved);
            logger.info(`Resolved playoff match #${match.id}: ${match.home} vs ${match.away}`);
          }

          const message = matchVoteMessageComponent(match, config);
          const msg = await channel.send(message);
          logger.info(`Match between ${match.home} and ${match.away} is sent with message ID [${msg.id}]`);
          await updateMatch(match.id - 1, { messageId: msg.id });
        }
      } catch (err) {
        logger.error(err);
      }
    },
    start: true,
    timeZone: 'utc',
  });
}
