/** @import { Match } from '../db/matches.js' */
/** @import { Player } from '../db/players.js' */
/** @import { Votes, VoteEntry } from '../db/votes.js' */
/** @import { Wagers } from '../db/wagers.js' */
/** @import { Curses } from '../db/curses.js' */

export const CURSE_PTS = 5;

const STAGE_STAKES = [
  { minId: 1, maxId: 72, stake: 10 },
  { minId: 73, maxId: 88, stake: 10 },
  { minId: 89, maxId: 96, stake: 15 },
  { minId: 97, maxId: 100, stake: 20 },
  { minId: 101, maxId: 102, stake: 30 },
  { minId: 103, maxId: 104, stake: 50 },
];

/**
 * @param {number} matchId
 * @returns {number}
 */
export function getMatchStake(matchId) {
  const entry = STAGE_STAKES.find((s) => matchId >= s.minId && matchId <= s.maxId);
  return entry?.stake || 10;
}

/**
 * @typedef {{
 *   delta: number,
 *   pick: string,
 *   isWinner: boolean,
 *   stake: number,
 *   random?: boolean,
 *   usedRandom?: boolean,
 * }} PlayerDelta
 */

/**
 * @param {string[]} playerIds
 * @param {Record<string, VoteEntry>|null} votes
 * @param {Match} match
 * @param {Wagers} wagers
 * @returns {{ picks: Record<string, string>, votedPlayers: string[], randomPicks: Record<string, string>, playerStakes: Record<string, number> }}
 */
export function resolveMatchPicks(playerIds, votes, match, wagers) {
  const outcomes = [match.home, 'draw', match.away];
  const baseStake = getMatchStake(match.id);
  const votedPlayers = [];
  const randomPicks = {};

  const picks = {};
  if (votes) {
    for (const [k, v] of Object.entries(votes)) {
      if (!playerIds.includes(k)) continue;
      votedPlayers.push(k);
      picks[k] = v.vote;
    }
  }

  const unvoted = playerIds.filter((k) => !votedPlayers.includes(k));
  if (unvoted.length > 0) {
    for (const k of unvoted) {
      if (wagers?.[k]?.[match.id]?.random === true) {
        const pick = outcomes[Math.floor(Math.random() * outcomes.length)];
        picks[k] = pick;
        randomPicks[k] = pick;
      }
    }
    const leastPicked = getLeastVotedOutcome(outcomes, picks);
    for (const k of unvoted) {
      if (!(k in picks)) {
        picks[k] = leastPicked;
        randomPicks[k] = leastPicked;
      }
    }
  }

  const playerStakes = {};
  for (const k of Object.keys(picks)) {
    const hasDoubleDown = wagers?.[k]?.[match.id]?.doubleDown === true;
    playerStakes[k] = baseStake * (hasDoubleDown ? 2 : 1);
  }

  return { picks, votedPlayers, randomPicks, playerStakes };
}

/**
 * @param {string[]} outcomes
 * @param {Record<string, string>} picks
 * @returns {string}
 */
function getLeastVotedOutcome(outcomes, picks) {
  const counts = {};
  for (const o of outcomes) counts[o] = 0;
  for (const vote of Object.values(picks)) {
    if (vote in counts) counts[vote]++;
  }
  const minCount = Math.min(...Object.values(counts));
  const leastVoted = outcomes.filter((o) => counts[o] === minCount);
  return leastVoted[Math.floor(Math.random() * leastVoted.length)];
}

/**
 * Like resolveMatchPicks but uses already-saved random picks from Firebase
 * instead of generating new ones. Used for read-only score queries (e.g. MVP)
 * so results stay consistent with what was calculated and persisted.
 *
 * @param {string[]} playerIds
 * @param {Record<string, VoteEntry>|null} votes
 * @param {Match} match
 * @param {Wagers} wagers
 * @param {Record<string, string>} storedRandomPicks
 * @returns {{ picks: Record<string, string|null>, playerStakes: Record<string, number> }}
 */
export function resolveMatchPicksWithStored(playerIds, votes, match, wagers, storedRandomPicks) {
  const baseStake = getMatchStake(match.id);
  const picks = {};

  if (votes) {
    for (const [k, v] of Object.entries(votes)) {
      if (playerIds.includes(k)) picks[k] = v.vote;
    }
  }

  for (const k of playerIds) {
    if (!(k in picks)) picks[k] = storedRandomPicks[k] ?? null;
  }

  const playerStakes = {};
  for (const k of Object.keys(picks)) {
    if (picks[k] === null) continue;
    const hasDoubleDown = wagers?.[k]?.[match.id]?.doubleDown === true;
    playerStakes[k] = baseStake * (hasDoubleDown ? 2 : 1);
  }

  return { picks, playerStakes };
}

/**
 * @param {Record<string, string>} picks
 * @param {Record<string, number>} playerStakes
 * @param {string} winner
 * @returns {Record<string, PlayerDelta>}
 */
export function computeDeltas(picks, playerStakes, winner) {
  const winnerEntries = Object.entries(picks).filter(([, pick]) => pick === winner);
  const loserEntries = Object.entries(picks).filter(([, pick]) => pick !== winner);

  const allWin = loserEntries.length === 0;
  const allLose = winnerEntries.length === 0;

  const totalLoserStake = loserEntries.reduce((sum, [k]) => sum + playerStakes[k], 0);
  const totalWinnerStake = winnerEntries.reduce((sum, [k]) => sum + playerStakes[k], 0);

  const deltas = {};
  for (const [k, pick] of Object.entries(picks)) {
    const isWinner = pick === winner;
    let delta;
    if (allWin || allLose) {
      delta = 0;
    } else if (isWinner) {
      delta = totalWinnerStake > 0
        ? Math.round(((playerStakes[k] / totalWinnerStake) * totalLoserStake) * 100) / 100
        : 0;
    } else {
      delta = -playerStakes[k];
    }
    deltas[k] = { delta, pick, isWinner, stake: playerStakes[k] };
  }

  if (!allWin && !allLose) {
    const totalDelta = Object.values(deltas).reduce((sum, d) => sum + d.delta, 0);
    const residual = Math.round((0 - totalDelta) * 100) / 100;
    if (residual !== 0 && winnerEntries.length > 0) {
      const [recipient] = winnerEntries
        .map(([k]) => k)
        .sort((a, b) => playerStakes[b] - playerStakes[a] || a.localeCompare(b));
      deltas[recipient].delta = Math.round((deltas[recipient].delta + residual) * 100) / 100;
    }
  }

  return deltas;
}

/**
 * @param {Record<string, Player>} players
 * @param {Record<string, VoteEntry>|null} votes
 * @param {Match} match
 * @param {Wagers} wagers
 * @returns {{ votedPlayers: string[], randomPicks: Record<string, string>, deltas: Record<string, PlayerDelta> }}
 */
export function calculatePlayerPoints(players, votes, match, wagers) {
  const winner = getWinner(match);
  if (!winner) {
    return { votedPlayers: [], randomPicks: {}, deltas: {} };
  }

  const { picks, votedPlayers, randomPicks, playerStakes } =
    resolveMatchPicks(Object.keys(players), votes, match, wagers);

  const rawDeltas = computeDeltas(picks, playerStakes, winner);

  const deltas = {};
  for (const [k, d] of Object.entries(rawDeltas)) {
    const isAuto = k in randomPicks;
    const usedRandom = isAuto && wagers?.[k]?.[match.id]?.random === true;
    deltas[k] = { ...d, random: isAuto, usedRandom };

    const newPoints = Math.round((players[k].points + d.delta) * 100) / 100;
    players[k] = {
      ...players[k],
      matches: players[k].matches + 1,
      points: newPoints,
      ...(newPoints < 0 && { hadNegativeBalance: true }),
    };
  }

  return { votedPlayers, randomPicks, deltas };
}

/**
 * @param {Record<string, Player>} players
 * @param {Curses} curses
 * @param {Match} match
 * @param {Votes} votingObj
 * @param {Record<string, string>} randomPicks
 * @param {Record<string, PlayerDelta>} deltas
 * @returns {void}
 */
export function resolveCurses(players, curses, match, votingObj, randomPicks, deltas) {
  const matchCurses = curses[match.id];
  if (!matchCurses) return;

  const winner = getWinner(match);
  if (!winner) return;
  const key = `${match.id - 1}`;

  for (const [curserId, { target }] of Object.entries(matchCurses)) {
    if (!(curserId in players) || !(target in players)) continue;

    const matchVotes = getMatchVotesFromObj(votingObj, key, match.messageId);
    let targetVote = matchVotes?.[target]?.vote ?? null;
    if (targetVote === null) targetVote = randomPicks[target] || null;
    if (targetVote === null) continue;

    const targetCorrect = targetVote === winner;

    if (targetCorrect) {
      applyPointDelta(players, curserId, -CURSE_PTS);
      applyPointDelta(players, target, CURSE_PTS);
    } else {
      applyPointDelta(players, curserId, CURSE_PTS);
      applyPointDelta(players, target, -CURSE_PTS);
    }

    if (deltas[curserId]) deltas[curserId].delta += targetCorrect ? -CURSE_PTS : CURSE_PTS;
    if (deltas[target]) deltas[target].delta += targetCorrect ? CURSE_PTS : -CURSE_PTS;
  }
}

/**
 * @param {Record<string, Player>} players
 * @param {string} userId
 * @param {number} delta
 * @returns {void}
 */
export function applyPointDelta(players, userId, delta) {
  const newPoints = Math.round((players[userId].points + delta) * 100) / 100;
  players[userId] = {
    ...players[userId],
    points: newPoints,
    ...(newPoints < 0 && { hadNegativeBalance: true }),
  };
}

/**
 * @param {Match} match
 * @returns {string|null} winner team name, 'draw', or null
 */
export function getWinner(match) {
  if (!match.result) return null;
  if (match.result.home > match.result.away) return match.home;
  if (match.result.home < match.result.away) return match.away;
  return 'draw';
}

/**
 * @param {Votes} votes
 * @param {string} matchIndex
 * @param {string} messageId
 * @returns {Record<string, VoteEntry>|null}
 */
function getMatchVotesFromObj(votes, matchIndex, messageId) {
  if (!votes || !(matchIndex in votes) || !messageId || !(messageId in votes[matchIndex])) return null;
  return votes[matchIndex][messageId] || null;
}
