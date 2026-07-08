import { db, cachedRead, getSubkey, setCached, getCached, getGeneration } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {{ vote: string }} VoteEntry
 */

/**
 * @typedef {Record<string, Record<string, Record<string, VoteEntry>>>} Votes
 * matchIndex -> messageId -> userId -> VoteEntry
 */

/**
 * @returns {Promise<Votes|null>}
 */
export async function readAllVotes() {
  return cachedRead('votes', 'tournament/votes');
}

/**
 * @param {number} matchId
 * @param {string} messageId
 * @returns {Promise<Record<string, VoteEntry>|null>}
 */
export async function readMatchVotes(matchId, messageId) {
  const cacheKey = `votes/${matchId}/${messageId}`;
  const hit = getCached(cacheKey);
  if (hit !== undefined) return hit;
  const parentHit = getSubkey('votes', `${matchId - 1}/${messageId}`);
  if (parentHit !== undefined && parentHit !== null) {
    setCached(cacheKey, parentHit);
    return parentHit;
  }
  const gen = getGeneration(cacheKey);
  const ref = db.ref(`tournament/votes/${matchId - 1}/${messageId}`);
  const snapshot = await ref.once('value');
  const val = snapshot.val();
  setCached(cacheKey, val, gen);
  return val;
}

/**
 * @param {number} matchId
 * @param {string} userId
 * @param {string} vote
 * @param {string} messageId
 * @returns {Promise<void>}
 */
export async function updateMatchVote(matchId, userId, vote, messageId) {
  const ref = db.ref(`tournament/votes/${matchId - 1}/${messageId}/${userId}`);
  await ref.update({ vote });
  bustPrefix('votes');
  logger.info(`Updated votes match ID [${matchId}] with message ID [${messageId}] of user ${userId}`);
}

/**
 * @param {number} matchId
 * @param {string} userId
 * @param {string} messageId
 * @returns {Promise<void>}
 */
export async function removeMatchVote(matchId, userId, messageId) {
  const ref = db.ref(`tournament/votes/${matchId - 1}/${messageId}/${userId}`);
  await ref.remove();
  bustPrefix('votes');
  logger.info(`Removed vote for match ID [${matchId}] message ID [${messageId}] of user ${userId}`);
}

/**
 * @param {number} matchId
 * @param {string} userId
 * @returns {Promise<number>}
 */
export async function incrementVoteChange(matchId, userId) {
  const ref = db.ref(`tournament/voteChanges/${matchId}/${userId}`);
  const result = await ref.transaction((current) => (current || 0) + 1);
  return result.snapshot.val();
}
