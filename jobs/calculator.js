/** @import { Match } from '../db/matches.js' */
/** @import { Player } from '../db/players.js' */
/** @import { Client } from 'discord.js' */
/** @import { CronJob } from 'cron' */
import { EmbedBuilder } from 'discord.js';
import { CronJob } from 'cron';
import { readTournamentData, updateMatch } from '../db/matches.js';
import { readPlayers, finalizeMatchCalculations } from '../db/players.js';
import { readAllVotes } from '../db/votes.js';
import { readPlayerWagers } from '../db/wagers.js';
import { readCurses } from '../db/curses.js';
import { readAllBadges } from '../db/badges.js';
import { readGroups, finalizeGroupStandingsUpdate } from '../db/groups.js';
import { getChannelId, getTournamentName } from '../utils/command.js';
import { getWinner, calculatePlayerPoints, resolveCurses, resolveMatchPicksWithStored, computeDeltas, CURSE_PTS } from '../core/scoring.js';
import { getGroupStandings, getThirdPlaceRanking, findR32BlockingTies, findUnresolvedGroupTies, findThirdPlaceCutoffTies } from '../core/standings.js';
import { buildBracket, isBracketCode, resolveExistingOrWinnerLoser, FIRST_PLAYOFF_ID, LAST_GROUP_ID } from '../core/bracket.js';
import { checkAndAwardBadges } from '../features/badges.js';
import { pickLine } from '../features/flavor.js';
import { getMatchDay, getMatchVotes } from '../utils/helper.js';
import { buildTieBreakerComponents, largeTieNote } from './tie-breaker.js';
import logger from '../utils/logger.js';

export { CURSE_PTS };

const KNOCKOUT_ROUNDS = [
  { name: 'Vòng 32', prerequisite: { min: 1, max: LAST_GROUP_ID }, targets: { min: 73, max: 88 } },
  { name: 'Vòng 16', prerequisite: { min: 73, max: 88 }, targets: { min: 89, max: 96 } },
  { name: 'Tứ kết', prerequisite: { min: 89, max: 96 }, targets: { min: 97, max: 100 } },
  { name: 'Bán kết', prerequisite: { min: 97, max: 100 }, targets: { min: 101, max: 102 } },
  { name: 'Tranh 3 & Chung kết', prerequisite: { min: 101, max: 102 }, targets: { min: 103, max: 104 } },
];

const calculationLock = new Set();
let calculationQueue = Promise.resolve();
const RESULT_REMINDER_AFTER_MS = 3 * 60 * 60 * 1000;

/**
 * @param {Match[]} matches
 * @param {Client|null} client
 * @returns {Promise<Record<number, Record<string, import('../core/scoring.js').PlayerDelta>>>}
 */
export async function calculateMatches(matches, client) {
  const previous = calculationQueue;
  let releaseQueue;
  calculationQueue = new Promise((resolve) => {
    releaseQueue = resolve;
  });

  await previous.catch(() => {});
  try {
    return await calculateMatchesOnce(matches, client);
  } finally {
    releaseQueue();
  }
}

async function calculateMatchesOnce(matches, client) {
  const toProcess = [];
  for (const m of matches) {
    if (!calculationLock.has(m.id)) {
      calculationLock.add(m.id);
      toProcess.push(m);
    }
  }
  if (toProcess.length === 0) {
    logger.info('All matches already being calculated, skipping');
    return;
  }

  try {
    const [votingObj, wagers, curses] = await Promise.all([
      readAllVotes(),
      readPlayerWagers(),
      readCurses(),
    ]);

    const players = await readPlayers();
    if (!players) {
      logger.warn('No players registered, skipping calculation');
      return {};
    }

    const latestMatches = await readTournamentData('matches') || [];
    const calculatedIds = [];
    const calculatedMatches = [];
    const matchDeltas = {};

    for (const match of toProcess) {
      const freshMatch = latestMatches[match.id - 1];
      if (match.isCalculated || freshMatch?.isCalculated) {
        logger.info(`Match ${match.id} is already calculated, skipping`);
        continue;
      }

      if (!match.messageId) {
        logger.warn(`Match ${match.id} has no message ID — calculating with no votes`);
      }

      const key = `${match.id - 1}`;
      const votes = getMatchVotes(votingObj, key, match.messageId);

      if (!votes) {
        logger.warn(`Match ${match.id} has no votes — all picks will be randomized`);
      }

      const { randomPicks, deltas } = calculatePlayerPoints(players, votes, match, wagers);
      resolveCurses(players, curses, match, votingObj, randomPicks, deltas);

      matchDeltas[match.id] = deltas;

      const matchIndex = match.id - 1;
      calculatedIds.push(matchIndex);
      calculatedMatches.push({ matchIndex, randomPicks });
      logger.info(`Calculated match ${match.id} successfully`);
    }

    if (calculatedIds.length > 0) {
      await finalizeMatchCalculations(calculatedMatches, players);
      logger.info(`Persisted player data after ${calculatedIds.length} match(es)`);

      const freshPlayers = await readPlayers();
      const allMatches = await readTournamentData('matches') || latestMatches;
      const completedMatches = allMatches
        .filter((m) => m.hasResult && (m.isCalculated || calculatedIds.includes(m.id - 1)))
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

      const existingBadges = await readAllBadges();
      const newBadges = await checkAndAwardBadges({
        players: freshPlayers,
        completedMatches,
        votes: votingObj,
        wagers,
        curses,
        existingBadges,
      });

      if (client && Object.keys(newBadges).length > 0) {
        await announceBadges(client, newBadges);
      }
    }

    return matchDeltas;
  } finally {
    for (const m of toProcess) calculationLock.delete(m.id);
  }
}

async function announceBadges(client, newBadges) {
  try {
    const channelId = await getChannelId();
    const channel = await client.channels.fetch(channelId);
    const users = client.cachedUsers;

    const lines = [];
    for (const [userId, badges] of Object.entries(newBadges)) {
      const name = users[userId]?.nickname || 'Unknown';
      for (const badge of badges) {
        lines.push(`${badge.icon} **${name}** mở khoá **${badge.name}**! — *${badge.desc}*`);
      }
    }

    if (lines.length === 0) return;

    const embed = new EmbedBuilder()
      .setTitle('🏅  Achievement mới!')
      .setDescription(lines.join('\n'))
      .setColor(0xFFD700)
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (err) {
    logger.error('Failed to announce badges:', err);
  }
}

const MAX_GROUP_STAGE_ID = 72;
const groupLock = new Set();
let groupUpdateQueue = Promise.resolve();

export function _clearGroupLockForTesting() {
  groupLock.clear();
  groupUpdateQueue = Promise.resolve();
}

/**
 * @param {Match} match
 * @param {Client|null} [client]
 * @returns {Promise<void>}
 */
export async function updateGroupStandings(match, client = null) {
  const previous = groupUpdateQueue;
  let releaseQueue;
  groupUpdateQueue = new Promise((resolve) => {
    releaseQueue = resolve;
  });

  await previous.catch(() => {});
  try {
    return await updateGroupStandingsOnce(match, client);
  } finally {
    releaseQueue();
  }
}

async function updateGroupStandingsOnce(match, client = null) {
  if (match.id > MAX_GROUP_STAGE_ID) return;
  if (!match.hasResult || match.result == null) return;
  if (match.groupUpdated) return;
  if (groupLock.has(match.id)) return;
  groupLock.add(match.id);

  try {
    const freshMatches = await readTournamentData('matches');
    const freshMatch = freshMatches?.[match.id - 1];
    if (freshMatch?.groupUpdated) return;

    const groups = await readGroups();
    if (!groups) return;

    let groupKey = null;
    for (const [key, teams] of Object.entries(groups)) {
      if (match.home in teams && match.away in teams) {
        groupKey = key;
        break;
      }
    }

    if (!groupKey) {
      logger.warn(`Could not find group for match ${match.id}: ${match.home} vs ${match.away}`);
      return;
    }

    const homeGoals = match.result.home;
    const awayGoals = match.result.away;
    const homeTeam = groups[groupKey][match.home];
    const awayTeam = groups[groupKey][match.away];

    const homeWon = homeGoals > awayGoals ? 1 : 0;
    const awayWon = awayGoals > homeGoals ? 1 : 0;
    const drawn = homeGoals === awayGoals ? 1 : 0;

    const updatedHome = {
      played: homeTeam.played + 1,
      won: homeTeam.won + homeWon,
      drawn: homeTeam.drawn + drawn,
      lost: homeTeam.lost + awayWon,
      for: homeTeam.for + homeGoals,
      against: homeTeam.against + awayGoals,
      goalDifference: homeTeam.goalDifference + homeGoals - awayGoals,
      points: homeTeam.points + (homeWon ? 3 : drawn ? 1 : 0),
    };

    const updatedAway = {
      played: awayTeam.played + 1,
      won: awayTeam.won + awayWon,
      drawn: awayTeam.drawn + drawn,
      lost: awayTeam.lost + homeWon,
      for: awayTeam.for + awayGoals,
      against: awayTeam.against + homeGoals,
      goalDifference: awayTeam.goalDifference + awayGoals - homeGoals,
      points: awayTeam.points + (awayWon ? 3 : drawn ? 1 : 0),
    };

    const updatedGroup = {
      ...groups[groupKey],
      [match.home]: updatedHome,
      [match.away]: updatedAway,
    };
    const alerted = await alertUnresolvedGroupTies(client, groupKey, updatedGroup);

    await finalizeGroupStandingsUpdate(
      groupKey,
      { [match.home]: updatedHome, [match.away]: updatedAway },
      match.id - 1,
      { groupUpdated: true, ...(alerted && { tieBreakerAlerted: true }) },
    );
    logger.info(`Updated group ${groupKey.toUpperCase()} standings for match ${match.id}`);
  } finally {
    groupLock.delete(match.id);
  }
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
    const standings = getGroupStandings(groups);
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

async function alertUnresolvedGroupTies(client, groupKey, teams) {
  if (!Object.values(teams).every((team) => team.played >= 3)) return false;

  const ties = findUnresolvedGroupTies(groupKey, teams);
  if (ties.length === 0) return false;

  const lines = ties.map((tie) => {
    const teamLines = tie.teams.map((team) => {
      const gd = team.goalDifference >= 0 ? `+${team.goalDifference}` : `${team.goalDifference}`;
      return `• **${team.name.toUpperCase()}** — ${team.points} pts, ${gd} GD, ${team.for} GF`;
    });
    return `**Group ${tie.group}, positions ${tie.positions}**\n${teamLines.join('\n')}`;
  });

  return sendTieBreakerAlert(
    client,
    '⚖️  Manual group order needed',
    'Automatic ranking is still tied after points, goal difference, and goals for.\n' +
      'Please confirm the final order before knockout bracket resolution. Set unique `manualRank` values for the tied teams if the stats remain identical.\n\n' +
      lines.join('\n\n') +
      largeTieNote(ties),
    ties,
  );
}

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

async function alertR32BlockingTies(client, groups, blockingTies) {
  await alertBlockingGroupTies(client, blockingTies);
  await alertThirdPlaceCutoffTies(client, groups);
}

const ORPHAN_THRESHOLD_MS = 6 * 60 * 60 * 1000;

async function checkOrphanMatches(client, allMatches, now) {
  const devChannelId = process.env.DEV_CHANNEL_ID;
  if (!devChannelId) return;

  const issues = [];

  for (const match of allMatches) {
    const kickoff = Date.parse(match.date);
    const elapsed = now - kickoff;
    if (elapsed < ORPHAN_THRESHOLD_MS) continue;

    const label = `**#${match.id}** ${match.home.toUpperCase()} vs ${match.away.toUpperCase()}`;
    const elapsedH = Math.floor(elapsed / 3600000);

    if (!match.messageId) {
      issues.push(`📭 ${label} — not posted (${elapsedH}h)`);
    } else if (!match.hasResult) {
      issues.push(`⏳ ${label} — no result (${elapsedH}h)`);
    } else if (!match.isCalculated) {
      issues.push(`🔴 ${label} — not calculated (${elapsedH}h)`);
    } else if (match.id <= MAX_GROUP_STAGE_ID && !match.groupUpdated) {
      issues.push(`📊 ${label} — group standings not updated (${elapsedH}h)`);
    }
  }

  if (issues.length === 0) return;

  try {
    const channel = await client.channels.fetch(devChannelId);
    const embed = new EmbedBuilder()
      .setTitle('🚨  Orphan matches detected')
      .setDescription(issues.join('\n'))
      .setColor(0xED4245)
      .setTimestamp();
    await channel.send({ embeds: [embed] });
    logger.warn(`Orphan match check: ${issues.length} issue(s) found`);
  } catch (err) {
    logger.error('Failed to send orphan match notification:', err);
  }
}

async function checkMatchdayMVP(client, allMatches, justCalculated) {
  try {
    const matchDays = new Set(justCalculated.map((m) => getMatchDay(m.date)));

    for (const day of matchDays) {
      const dayMatches = allMatches.filter((m) => getMatchDay(m.date) === day);
      const allDone = dayMatches.every((m) => m.hasResult && m.isCalculated);
      if (!allDone || dayMatches.length < 2) continue;

      const alreadyAnnounced = dayMatches.some((m) => m.mvpAnnounced);
      if (alreadyAnnounced) continue;

      const [votes, players, wagers, curses, channelId] = await Promise.all([
        readAllVotes(),
        readPlayers(),
        readPlayerWagers(),
        readCurses(),
        getChannelId(),
      ]);
      if (!players) continue;

      const playerIds = Object.keys(players);
      const scores = {};
      for (const userId of playerIds) {
        scores[userId] = 0;
      }

      for (const match of dayMatches) {
        const winner = getWinner(match);
        if (!winner) continue;
        const key = `${match.id - 1}`;
        const matchVotes = getMatchVotes(votes, key, match.messageId);

        const storedRandomPicks = match.randomPicks || {};
        const effectiveVotes = matchVotes
          ? { ...Object.fromEntries(Object.entries(matchVotes).map(([k, v]) => [k, { vote: v.vote }])) }
          : null;

        const { picks, playerStakes } = resolveMatchPicksWithStored(playerIds, effectiveVotes, match, wagers, storedRandomPicks);
        const validPicks = Object.fromEntries(Object.entries(picks).filter(([, v]) => v !== null));
        const deltas = computeDeltas(validPicks, playerStakes, winner);

        for (const [userId, d] of Object.entries(deltas)) {
          scores[userId] += d.delta;
        }

        const matchCurses = curses[match.id];
        if (matchCurses) {
          for (const [curserId, { target }] of Object.entries(matchCurses)) {
            if (!(curserId in scores) || !(target in scores)) continue;
            const targetVote = matchVotes?.[target]?.vote ?? storedRandomPicks[target] ?? null;
            if (targetVote === null) continue;
            const targetCorrect = targetVote === winner;
            scores[curserId] += targetCorrect ? -CURSE_PTS : CURSE_PTS;
            scores[target] += targetCorrect ? CURSE_PTS : -CURSE_PTS;
          }
        }
      }

      const ranked = Object.entries(scores)
        .map(([id, pts]) => ({ id, pts }))
        .sort((a, b) => b.pts - a.pts);

      if (ranked.length === 0 || ranked[0].pts <= 0) continue;

      const mvp = ranked[0];
      const channel = await client.channels.fetch(channelId);
      const users = client.cachedUsers;
      const nickname = users[mvp.id]?.nickname || 'Unknown';

      const embed = new EmbedBuilder()
        .setTitle('⭐  MVP hôm nay')
        .setDescription(
          `**${nickname}** cân hết ${dayMatches.length} trận hôm nay ` +
          `với **+${mvp.pts}** điểm!`,
        )
        .setColor(0xFFD700)
        .setTimestamp();

      if (users[mvp.id]?.avatarURL) {
        embed.setThumbnail(users[mvp.id].avatarURL);
      }

      await channel.send({ embeds: [embed] });

      const rivalryEmbed = await checkRivalry(allMatches, votes, players, users);
      if (rivalryEmbed) {
        await channel.send({ embeds: [rivalryEmbed] });
      }

      for (const match of dayMatches) {
        await updateMatch(match.id - 1, { mvpAnnounced: true });
      }
      logger.info(`Announced matchday MVP for ${day}: ${nickname}`);
    }
  } catch (err) {
    logger.error('Failed to check matchday MVP:', err);
  }
}

async function checkRivalry(allMatches, votes, players, users) {
  try {
    const completed = allMatches.filter((m) => m.hasResult && m.isCalculated);
    if (completed.length < 5) return null;

    const playerIds = Object.keys(players);
    if (playerIds.length < 2) return null;

    const disagreements = {};

    for (const match of completed) {
      const key = `${match.id - 1}`;
      const mv = getMatchVotes(votes, key, match.messageId);
      if (!mv) continue;

      for (let i = 0; i < playerIds.length; i++) {
        for (let j = i + 1; j < playerIds.length; j++) {
          const a = playerIds[i];
          const b = playerIds[j];
          if (!(a in mv) || !(b in mv)) continue;
          const pairKey = [a, b].sort().join('|');
          if (!disagreements[pairKey]) disagreements[pairKey] = { count: 0, total: 0 };
          disagreements[pairKey].total++;
          if (mv[a].vote !== mv[b].vote) disagreements[pairKey].count++;
        }
      }
    }

    let topPair = null;
    let topCount = 0;
    for (const [pair, data] of Object.entries(disagreements)) {
      if (data.total >= 5 && data.count > topCount) {
        topCount = data.count;
        topPair = { ids: pair.split('|'), ...data };
      }
    }

    if (!topPair || topCount < 3) return null;

    const pct = Math.round((topPair.count / topPair.total) * 100);
    if (pct < 50) return null;

    const nameA = users[topPair.ids[0]]?.nickname || 'Unknown';
    const nameB = users[topPair.ids[1]]?.nickname || 'Unknown';

    const rivalLine = await pickLine('rival');
    return new EmbedBuilder()
      .setTitle('⚔️  Kình địch phát hiện')
      .setDescription(
        `**${nameA}** và **${nameB}** bất đồng **${topPair.count}** trong **${topPair.total}** trận (**${pct}%**)!\n\n` +
        rivalLine,
      )
      .setColor(0x9B59B6)
      .setTimestamp();
  } catch (err) {
    logger.error('Failed to check rivalry:', err);
    return null;
  }
}

/**
 * @param {Client} client
 * @returns {CronJob}
 */
export function calculatingJob(client) {
  return CronJob.from({
    cronTime: '0 0 */2 * * *',
    onTick: async () => {
      try {
        const allMatches = await readTournamentData('matches');
        if (!allMatches) return;
        const now = Date.now();

        const uncalculated = allMatches.filter((m) => m.hasResult && !m.isCalculated);
        if (uncalculated.length > 0) {
          for (const m of uncalculated) {
            await updateGroupStandings(m, client);
          }
          await calculateMatches(uncalculated, client);
          const freshMatches = await readTournamentData('matches');
          await checkMatchdayMVP(client, freshMatches || allMatches, uncalculated);
          await resolveAndAnnounceKnockouts(client, freshMatches || allMatches);
        }

        const pending = allMatches.filter((match) => {
          if (match.hasResult || match.resultReminded) return false;
          const kickoff = Date.parse(match.date);
          return now - kickoff >= RESULT_REMINDER_AFTER_MS;
        });

        if (pending.length > 0) {
          const channelId = await getChannelId();
          const channel = await client.channels.fetch(channelId);

          for (const match of pending) {
            const elapsed = Math.floor((now - Date.parse(match.date)) / 60000);
            const hours = Math.floor(elapsed / 60);
            const mins = elapsed % 60;

            const embed = new EmbedBuilder()
              .setTitle(`🔔  Chờ kết quả — Trận #${match.id}`)
              .setDescription(
                `**${match.home.toUpperCase()} vs ${match.away.toUpperCase()}**\n` +
                `Đá được **${hours}h ${mins}m** rồi — cập nhật kết quả đi!\n\n` +
                `Gõ \`/update-result match-id:${match.id} home-score:? away-score:?\``,
              )
              .setColor(0xED4245);

            await channel.send({ embeds: [embed] });
            await updateMatch(match.id - 1, { resultReminded: true });
            logger.info(`Sent result reminder for match ${match.id}`);
          }
        }

        await checkOrphanMatches(client, allMatches, now);
      } catch (err) {
        logger.error(err);
      }
    },
    start: true,
    timeZone: 'utc',
  });
}
