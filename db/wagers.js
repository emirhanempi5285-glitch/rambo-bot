import { db, cachedRead, getSubkey, setCached, getCached, getGeneration } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {Record<string, Record<number, { doubleDown?: boolean, random?: boolean }>>} Wagers
 * userId -> matchId -> wager flags
 */

/**
 * @returns {Promise<Wagers>}
 */
export async function readPlayerWagers() {
  return (await cachedRead('wagers', 'tournament/wagers')) || {};
}

/**
 * @param {string} userId
 * @returns {Promise<Record<number, { doubleDown?: boolean, random?: boolean }>>}
 */
export async function readUserWagers(userId) {
  const cacheKey = `wagers/${userId}`;
  const hit = getCached(cacheKey);
  if (hit !== undefined) return hit || {};
  const parentHit = getSubkey('wagers', userId);
  if (parentHit !== undefined && parentHit !== null) {
    setCached(cacheKey, parentHit);
    return parentHit;
  }
  const gen = getGeneration(cacheKey);
  const snapshot = await db.ref(`tournament/wagers/${userId}`).once('value');
  const val = snapshot.val();
  setCached(cacheKey, val, gen);
  return val || {};
}

/**
 * @param {string} userId
 * @param {number} matchId
 * @param {string} flag
 * @returns {Promise<void>}
 */
export async function setPlayerWager(userId, matchId, flag) {
  const ref = db.ref(`tournament/wagers/${userId}/${matchId}/${flag}`);
  await ref.set(true);
  bustPrefix('wagers');
  logger.info(`Set ${flag} wager for user [${userId}] on match [${matchId}]`);
}

/**
 * @param {string} userId
 * @param {number} matchId
 * @param {string} [flag]
 * @returns {Promise<void>}
 */
export async function removePlayerWager(userId, matchId, flag) {
  const ref = flag
    ? db.ref(`tournament/wagers/${userId}/${matchId}/${flag}`)
    : db.ref(`tournament/wagers/${userId}/${matchId}`);
  await ref.remove();
  bustPrefix('wagers');
  logger.info(`Removed ${flag || 'all'} wager(s) for user [${userId}] on match [${matchId}]`);
}
