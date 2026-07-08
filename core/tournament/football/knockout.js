/** @import { Match } from '../../../db/matches.js' */
/** @import { Client } from 'discord.js' */
import { EmbedBuilder } from 'discord.js';
import { readGroups } from '../../../db/groups.js';
import { updateMatch } from '../../../db/matches.js';
import { getChannelId, getTournamentName } from '../../../utils/command.js';
import {
  getGroupStandings,
  getThirdPlaceRanking,
  findR32BlockingTies,
  findThirdPlaceCutoffTies,
} from './standings.js';
import {
  buildBracket,
  isBracketCode,
  resolveExistingOrWinnerLoser,
} from './bracket.js';
import { FIRST_PLAYOFF_ID, KNOCKOUT_ROUNDS } from './constants.js';
import { buildTieBreakerComponents, largeTieNote } from '../../../jobs/tie-breaker.js';
import logger from '../../../utils/logger.js';

/**
 * @param {Client} client
 * @param {string} title
 * @param {string} description
 * @param {Array<{ kind: string, group: string, positions: string, teams: Array<{ name: string, group?: string, points: number, goalDifference: number, for: number }> }>} ties
 * @returns {Promise<boolean>}
 */
async function sendTieBreakerAlert(client, title, description, ties) {
  const devChannelId = process.env.DEV_CHANNEL_ID;
  if (!client || !devChannelId || ties.length === 0) return false;

  try {
    const channel = await client.channels.fetch(devChannelId);
    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(0xFEE75C)
      .setTimestamp();
    await channel.send({ embeds: [embed], components: buildTieBreakerComponents(ties) });
    return true;
  } catch (err) {
    logger.error('Failed to send tie-breaker notification:', err);
    return false;
  }
}

/**
 * @param {Client} client
 * @param {Record<string, Record<string, import('../../../db/groups.js').GroupTeam>>} groups
 * @returns {Promise<boolean>}
 */
async function alertThirdPlaceCutoffTies(client, groups) {
  const ties = findThirdPlaceCutoffTies(groups);
  if (ties.length === 0) return false;

  const lines = ties.map((tie) => {
    const teamLines = tie.teams.map((team) => {
      const gd = team.goalDifference >= 0 ? `+${team.goalDifference}` : `${team.goalDifference}`;
      return `• **${team.name.toUpperCase()}** (${team.group}) — ${team.points} pts, ${gd} GD, ${team.for} GF`;
    });
    return `**Best 3rd-place positions ${tie.positions}**\n${teamLines.join('\n')}`;
  });

  return sendTieBreakerAlert(
    client,
    '⚖️  Manual 3rd-place order needed',
    'The best-third-place ranking is tied across the qualification cutoff.\n' +
      'Please choose the final order so the Round of 32 Annex C groups can be resolved.\n\n' +
      lines.join('\n\n') +
      largeTieNote(ties),
    ties,
  );
}

/**
 * @param {Client} client
 * @param {Array<{ kind: string, group: string, positions: string, teams: Array<{ name: string, points: number, goalDifference: number, for: number }> }>} ties
 * @returns {Promise<boolean>}
 */
async function alertBlockingGroupTies(client, ties) {
  const groupTies = ties.filter((tie) => tie.kind === 'group');
  if (groupTies.length === 0) return false;

  const lines = groupTies.map((tie) => {
    const teamLines = tie.teams.map((team) => {
      const gd = team.goalDifference >= 0 ? `+${team.goalDifference}` : `${team.goalDifference}`;
      return `• **${team.name.toUpperCase()}** — ${team.points} pts, ${gd} GD, ${team.for} GF`;
    });
    return `**Group ${tie.group}, positions ${tie.positions}**\n${teamLines.join('\n')}`;
  });

  return sendTieBreakerAlert(
    client,
    '⚖️  Manual group order still needed',
    'Round of 32 resolution is blocked by unresolved group ranking ties.\n\n' +
      lines.join('\n\n') +
      largeTieNote(groupTies),
    groupTies,
  );
}

/**
 * @param {Client} client
 * @param {Record<string, Record<string, import('../../../db/groups.js').GroupTeam>>} groups
 * @param {ReturnType<typeof findR32BlockingTies>} blockingTies
 * @returns {Promise<void>}
 */
async function alertR32BlockingTies(client, groups, blockingTies) {
  await alertBlockingGroupTies(client, blockingTies);
  await alertThirdPlaceCutoffTies(client, groups);
}

/**
 * @param {Client} client
 * @param {Match[]} allMatches
 * @param {{ name: string, prerequisite: { min: number, max: number }, targets: { min: number, max: number } }} round
 * @returns {Promise<void>}
 */
async function resolveAndAnnounceRound(client, allMatches, round) {
  const prereqs = allMatches.filter((m) => m.id >= round.prerequisite.min && m.id <= round.prerequisite.max);
  if (prereqs.length === 0) return;
  if (!prereqs.every((m) => m.isCalculated)) return;

  const targets = allMatches.filter((m) => m.id >= round.targets.min && m.id <= round.targets.max);
  const allResolved = targets.every((m) => !isBracketCode(m.home) && !isBracketCode(m.away));
  if (allResolved && targets.every((m) => m.bracketAnnounced)) return;

  const isR32 = round.targets.min === FIRST_PLAYOFF_ID;
  let resolvedPairs;

  if (allResolved) {
    resolvedPairs = targets.map((m) => ({
      id: m.id,
      home: { team: m.home, label: m.home },
      away: { team: m.away, label: m.away },
    }));
  } else if (isR32) {
    const groups = await readGroups();
    if (!groups) return;
    const blockingTies = findR32BlockingTies(groups);
    if (blockingTies.length > 0) {
      await alertR32BlockingTies(client, groups, blockingTies);
      logger.warn(`Cannot resolve ${round.name}: ${blockingTies.length} unresolved tie(s) need manual order`);
      return;
    }
    const standings = getGroupStandings(groups);
    resolvedPairs = buildBracket(allMatches, standings);
  } else {
    resolvedPairs = targets.map((m) => {
      const home = resolveExistingOrWinnerLoser(m.home, allMatches);
      const away = resolveExistingOrWinnerLoser(m.away, allMatches);
      return { id: m.id, home: { team: home, label: m.home }, away: { team: away, label: m.away } };
    });
  }

  const unresolved = resolvedPairs.filter((p) => !p.home.team || !p.away.team);
  if (unresolved.length > 0) {
    for (const p of unresolved) {
      logger.warn(`Cannot resolve match #${p.id} for ${round.name} — aborting round announcement`);
    }
    return;
  }

  for (const p of resolvedPairs) {
    const match = targets.find((m) => m.id === p.id);
    if (match.home !== p.home.team || match.away !== p.away.team) {
      await updateMatch(p.id - 1, { home: p.home.team, away: p.away.team });
    }
  }
  logger.info(`Resolved ${round.name} bracket codes (matches ${round.targets.min}-${round.targets.max})`);

  const tournamentName = await getTournamentName();
  const channelId = await getChannelId();
  const channel = await client.channels.fetch(channelId);

  const bracketLines = resolvedPairs.map((p) => {
    const home = p.home.team.toUpperCase();
    const away = p.away.team.toUpperCase();
    const m = allMatches.find((x) => x.id === p.id);
    const kickoff = new Date(m.date);
    const timeStr = kickoff.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const mid = `#${p.id}  ${timeStr}`;
    return [
      `┌ ${home}`,
      `│ ${mid}`,
      `└ ${away}`,
    ].join('\n');
  });

  const embeds = [];

  embeds.push(new EmbedBuilder()
    .setTitle(`🏆  ${tournamentName} — ${round.name}`)
    .setDescription(`**${resolvedPairs.length} cặp đấu** đã được xác định.`)
    .setColor(0xFFD700)
    .setTimestamp());

  const chunkSize = 8;
  for (let i = 0; i < bracketLines.length; i += chunkSize) {
    const chunk = bracketLines.slice(i, i + chunkSize);
    embeds.push(new EmbedBuilder()
      .setDescription('```\n' + chunk.join('\n\n') + '\n```')
      .setColor(0x5865F2));
  }

  if (isR32) {
    const groups = await readGroups();
    const standings = getGroupStandings(groups || {});
    const thirdPlace = getThirdPlaceRanking(standings);
    const qualified = thirdPlace.slice(0, 8);

    if (qualified.length > 0) {
      const thirdLines = qualified.map((t, i) => {
        const rank = `\`${i + 1}.\``;
        const gd = t.goalDifference >= 0 ? `+${t.goalDifference}` : `${t.goalDifference}`;
        return `${rank} **${t.name.toUpperCase()}** (${t.group}) — ${t.points} pts, ${gd} GD`;
      });

      const eliminated = thirdPlace.slice(8);
      const eliminatedLines = eliminated.map((t) => {
        const gd = t.goalDifference >= 0 ? `+${t.goalDifference}` : `${t.goalDifference}`;
        return `~~${t.name.toUpperCase()} (${t.group}) — ${t.points} pts, ${gd} GD~~`;
      });

      embeds.push(new EmbedBuilder()
        .setTitle('📋  Đội xếp thứ 3 tốt nhất')
        .setDescription(
          thirdLines.join('\n') +
          (eliminatedLines.length > 0 ? '\n\n' + eliminatedLines.join('\n') : ''),
        )
        .setColor(0x57F287));
    }
  }

  for (let i = 0; i < embeds.length; i += 10) {
    await channel.send({ embeds: embeds.slice(i, i + 10) });
  }
  for (const target of targets) {
    if (!target.bracketAnnounced) {
      await updateMatch(target.id - 1, { bracketAnnounced: true });
    }
  }

  logger.info(`Announced ${round.name} bracket to channel`);
}

/**
 * @param {Client} client
 * @param {Match[]} allMatches
 * @returns {Promise<void>}
 */
export async function resolveAndAnnounceKnockouts(client, allMatches) {
  for (const round of KNOCKOUT_ROUNDS) {
    try {
      await resolveAndAnnounceRound(client, allMatches, round);
    } catch (err) {
      logger.error(`Failed to announce ${round.name}:`, err);
    }
  }
}
