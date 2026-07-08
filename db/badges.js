import { db, cachedRead, getSubkey, setCached, getCached, getGeneration } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {Record<string, Record<string, { earnedAt: number, matchId?: number }>>} Badges
 * userId -> badgeId -> badge metadata
 */

/**
 * @param {string} userId
 * @returns {Promise<Record<string, { earnedAt: number, matchId?: number }>>}
 */
export async function readPlayerBadges(userId) {
  const cacheKey = `badges/${userId}`;
  const hit = getCached(cacheKey);
  if (hit !== undefined) return hit || {};
  const parentHit = getSubkey('badges', userId);
  if (parentHit !== undefined && parentHit !== null) {
    setCached(cacheKey, parentHit);
    return parentHit;
  }
  const gen = getGeneration(cacheKey);
  const snapshot = await db.ref(`tournament/badges/${userId}`).once('value');
  const val = snapshot.val();
  setCached(cacheKey, val, gen);
  return val || {};
}

/**
 * @returns {Promise<Badges>}
 */
export async function readAllBadges() {
  return (await cachedRead('badges', 'tournament/badges')) || {};
}

/**
 * @param {string} userId
 * @param {string} badgeId
 * @param {Record<string, any>} [meta]
 * @returns {Promise<boolean>} true if newly awarded, false if already had it
 */
export async function awardBadge(userId, badgeId, meta = {}) {
  const ref = db.ref(`tournament/badges/${userId}/${badgeId}`);
  const existing = (await ref.once('value')).val();
  if (existing) return false;
  await ref.set({ earnedAt: Date.now(), ...meta });
  bustPrefix('badges');
  logger.info(`Badge awarded: [${badgeId}] to user [${userId}]`);
  return true;
}
