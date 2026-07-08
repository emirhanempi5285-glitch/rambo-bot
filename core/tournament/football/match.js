/** @import { Match } from '../../../db/matches.js' */
/** @import { ScoringAdapter } from '../../prediction-scoring.js' */
import { STAGE_STAKES } from './constants.js';

/**
 * @param {number} matchId
 * @returns {number}
 */
export function getMatchStake(matchId) {
  const entry = STAGE_STAKES.find((s) => matchId >= s.minId && matchId <= s.maxId);
  return entry?.stake || 10;
}

/**
 * @param {Match} match
 * @returns {string[]}
 */
export function getOutcomes(match) {
  return [match.home, 'draw', match.away];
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

/** @type {ScoringAdapter} */
export const scoringAdapter = {
  getWinner,
  getOutcomes,
  getMatchStake,
};
