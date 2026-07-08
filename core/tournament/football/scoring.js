import * as genericScoring from '../../prediction-scoring.js';
import { scoringAdapter, getWinner, getOutcomes, getMatchStake } from './match.js';

export const CURSE_PTS = genericScoring.CURSE_PTS;

export { getWinner, getOutcomes, getMatchStake };

export function resolveMatchPicks(playerIds, votes, match, wagers) {
  return genericScoring.resolveMatchPicks(playerIds, votes, match, wagers, scoringAdapter);
}

export function resolveMatchPicksWithStored(playerIds, votes, match, wagers, storedRandomPicks) {
  return genericScoring.resolveMatchPicksWithStored(playerIds, votes, match, wagers, storedRandomPicks, scoringAdapter);
}

export function calculatePlayerPoints(players, votes, match, wagers) {
  return genericScoring.calculatePlayerPoints(players, votes, match, wagers, scoringAdapter);
}

export function resolveCurses(players, curses, match, votingObj, randomPicks, deltas) {
  return genericScoring.resolveCurses(players, curses, match, votingObj, randomPicks, deltas, scoringAdapter);
}

export const { computeDeltas, applyPointDelta } = genericScoring;
