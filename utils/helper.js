import logger from './logger.js';
import { EmbedBuilder } from 'discord.js';
import { readTournamentConfig } from '../db/config.js';
import { readMatchVotes } from '../db/votes.js';
import { CronJob } from 'cron';
/** @import { Client, Embed } from 'discord.js' */
/** @import { Match } from '../db/matches.js' */
/** @import { Votes } from '../db/votes.js' */

/**
 * Serialized snapshot of a guild member, cached in `client.cachedUsers`.
 * @typedef {{ id: string, username: string, globalName: string|null, nickname: string|null, avatarURL: string }} DiscordUser
 */

/**
 * @param {Match} match
 * @returns {string|null}
 */
export function getWinner(match) {
  if (!match.result) return null;
  if (match.result.home > match.result.away) return match.home;
  if (match.result.home < match.result.away) return match.away;
  return 'draw';
}

/**
 * @template T
 * @param {T[]} arr
 * @returns {T}
 */
export function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const VND_FORMATTER = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});

const VN_TZ = 'Asia/Ho_Chi_Minh';

/**
 * @param {string} dateStr
 * @returns {string} YYYY-MM-DD in Asia/Ho_Chi_Minh timezone
 */
export function getMatchDay(dateStr) {
  return new Date(dateStr).toLocaleDateString('sv-SE', { timeZone: VN_TZ });
}

/**
 * @param {Votes} votes
 * @param {string} matchIndex
 * @param {string} messageId
 * @param {string} userId
 * @returns {string|null}
 */
export function getMatchVote(votes, matchIndex, messageId, userId) {
  if (!votes || !(matchIndex in votes) || !messageId || !(messageId in votes[matchIndex])) return null;
  return votes[matchIndex][messageId]?.[userId]?.vote ?? null;
}

/**
 * @param {Votes} votes
 * @param {string} matchIndex
 * @param {string} messageId
 * @returns {Record<string, import('../db/votes.js').VoteEntry>|null}
 */
export function getMatchVotes(votes, matchIndex, messageId) {
  if (!votes || !(matchIndex in votes) || !messageId || !(messageId in votes[matchIndex])) return null;
  return votes[matchIndex][messageId] || null;
}

/**
 * @param {Match[]} allMatches
 * @returns {Match|null}
 */
export function findNextMatch(allMatches) {
  const now = Date.now();
  return allMatches
    .filter((m) => !m.hasResult && Date.parse(m.date) > now)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0] || null;
}

const VOTE_SEPARATOR = '\n\n📊 ';

/**
 * @param {Embed} existingEmbed
 * @param {Match} match
 * @param {Record<string, import('../db/votes.js').VoteEntry>|null} votes
 * @returns {import('discord.js').EmbedBuilder}
 */
export function buildPollEmbedUpdate(existingEmbed, match, votes) {
  const voteCount = votes ? Object.keys(votes).length : 0;

  const distribution = { [match.home]: 0, draw: 0, [match.away]: 0 };
  if (votes) {
    for (const v of Object.values(votes)) {
      if (v.vote in distribution) distribution[v.vote]++;
    }
  }
  const pct = (n) => voteCount > 0 ? Math.round((n / voteCount) * 100) : 0;
  const hp = pct(distribution[match.home]);
  const dp = pct(distribution.draw);
  const ap = pct(distribution[match.away]);

  const barText = `${match.home.toUpperCase()} ${hp}%  ·  Hoà ${dp}%  ·  ${match.away.toUpperCase()} ${ap}%`;

  const updatedEmbed = EmbedBuilder.from(existingEmbed)
    .setFooter({ text: `${voteCount} vote · Bấm bên dưới trước giờ đá!` });

  const baseDesc = (existingEmbed.description || '').split(VOTE_SEPARATOR)[0];
  updatedEmbed.setDescription(`${baseDesc}${VOTE_SEPARATOR}${barText}`);

  return updatedEmbed;
}

/**
 * @param {Client} client
 * @param {Match} match
 * @returns {Promise<void>}
 */
export async function updatePollEmbed(client, match) {
  const config = await readTournamentConfig();
  const channelId = config?.channelId || process.env.FOOTBALL_CHANNEL_ID;
  const channel = await client.channels.fetch(channelId);
  const pollMessage = await channel.messages.fetch(match.messageId);

  const votes = await readMatchVotes(match.id, match.messageId);
  const updatedEmbed = buildPollEmbedUpdate(pollMessage.embeds[0], match, votes);
  await pollMessage.edit({ embeds: [updatedEmbed] });
}

/**
 * @param {Client} client
 * @returns {import('cron').CronJob}
 */
export function syncDiscordUsersJob(client) {
  return CronJob.from({
    cronTime: '0 0 2 * * *',
    onTick: async () => {
      client.cachedUsers = await fetchDiscordUsers(client);
    },
    start: true,
    timeZone: 'utc',
  });
}

/**
 * @param {Client} client
 * @returns {Promise<Record<string, DiscordUser>>}
 */
export async function fetchDiscordUsers(client) {
  try {
    const guild = await client.guilds.fetch(process.env.GUILD_ID);
    const userIds = (process.env.AUDITED_USERS || '').split(',').filter(Boolean);
    if (userIds.length === 0) {
      logger.warn('AUDITED_USERS is empty, skipping user fetch');
      return {};
    }
    const guildMembers = await guild.members.fetch({ user: userIds });
    const members = {};
    for (const [key, value] of guildMembers.entries()) {
      members[key] = {
        id: value.user.id,
        username: value.user.username,
        globalName: value.user.globalName,
        nickname: value.nickname,
        avatarURL: value.displayAvatarURL(),
      };
    }
    return members;
  } catch (err) {
    logger.error(`Failed to fetch Discord users — all player names will show as "Unknown". Check GUILD_ID and bot permissions.`);
    logger.error(err);
  }

  return {};
}
