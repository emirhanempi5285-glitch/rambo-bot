import { EmbedBuilder, MessageFlags } from 'discord.js';
import { readTournamentConfig } from '../db/config.js';
import { readTournamentData } from '../db/matches.js';
import { readPlayers } from '../db/players.js';
import logger from './logger.js';
import { findNextMatch } from './helper.js';
/** @import { ChatInputCommandInteraction, Client } from 'discord.js' */
/** @import { Match } from '../db/matches.js' */
/** @import { Players } from '../db/players.js' */

/**
 * @param {(interaction: ChatInputCommandInteraction) => Promise<void>} fn
 * @returns {(interaction: ChatInputCommandInteraction) => Promise<void>}
 */
export function withErrorHandler(fn) {
  return async (interaction) => {
    try {
      await fn(interaction);
    } catch (err) {
      logger.error(err);
      const content = '❌ Có lỗi xảy ra.';
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        await interaction.editReply({ content }).catch(() => {});
      }
    }
  };
}

/**
 * @param {ChatInputCommandInteraction} interaction
 * @param {string} userId
 * @returns {Promise<Players|null>}
 */
export async function requirePlayer(interaction, userId) {
  const players = await readPlayers();
  if (!players || !players[userId]) {
    const embed = new EmbedBuilder()
      .setTitle('❌  Chưa đăng ký')
      .setDescription('Bạn cần `/register` trước.')
      .setColor(0xED4245);
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    return null;
  }
  return players;
}

/**
 * @param {ChatInputCommandInteraction} interaction
 * @returns {Promise<Match[]|null>}
 */
export async function requireMatches(interaction) {
  const allMatches = await readTournamentData('matches');
  if (!allMatches) {
    await interaction.reply({ content: '❌ Không có dữ liệu trận đấu.', flags: MessageFlags.Ephemeral });
    return null;
  }
  return allMatches;
}

/**
 * @returns {Promise<string>}
 */
export async function getChannelId() {
  const config = await readTournamentConfig();
  return config?.channelId || process.env.FOOTBALL_CHANNEL_ID;
}

/**
 * @returns {Promise<string>}
 */
export async function getTournamentName() {
  const config = await readTournamentConfig();
  return config?.name || 'Tournament';
}

/**
 * @param {Match[]} allMatches
 * @param {number|undefined} requestedMatchId
 * @returns {Match|null}
 */
export function resolveMatchSelection(allMatches, requestedMatchId) {
  const matches = Array.isArray(allMatches) ? allMatches : [];

  if (Number.isInteger(requestedMatchId)) {
    const match = matches.find((item) => item.id === requestedMatchId);
    if (!match) return null;

    const now = Date.now();
    if (match.hasResult || Date.parse(match.date) <= now) {
      return null;
    }

    return match;
  }

  return findNextMatch(matches);
}

/**
 * @template T
 * @param {Record<string, T>} entries
 * @param {Match[]} allMatches
 * @param {(entry: T) => boolean} filterFn
 * @returns {{ matchId: number, match: Match, entry: T }|null}
 */
export function findActiveEntry(entries, allMatches, filterFn) {
  const now = Date.now();
  for (const [matchId, entry] of Object.entries(entries)) {
    if (!filterFn(entry)) continue;
    const match = allMatches.find((m) => m.id === Number(matchId));
    if (match && Date.parse(match.date) > now) {
      return { matchId: Number(matchId), match, entry };
    }
  }
  return null;
}
