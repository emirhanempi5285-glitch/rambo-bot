import { db, cachedRead } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {{
 *   points: number,
 *   matches: number,
 *   hadNegativeBalance?: boolean,
 * }} Player
 */

/**
 * @returns {Promise<Record<string, Player>|null>}
 */
export async function readPlayers() {
  return cachedRead('players', 'tournament/players');
}

/**
 * @param {string} userId
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export async function registerPlayer(userId) {
  try {
    const ref = db.ref(`tournament/players/${userId}`);
    const snapshot = await ref.once('value');
    if (snapshot.val() !== null) {
      return { success: false, message: 'Đăng ký rồi mà, vô lại làm gì nữa.' };
    } else {
      await ref.set({ points: 0, matches: 0 });
      bustPrefix('players');
      logger.info(`User [${userId}] successfully set`);
      return { success: true, message: 'Registered successfully.' };
    }
  } catch (err) {
    logger.error(err);
    throw err;
  }
}

/**
 * @param {Record<string, Player>} content
 * @returns {Promise<void>}
 */
export async function updatePlayers(content) {
  const ref = db.ref('tournament/players');
  await ref.update(content);
  bustPrefix('players');
  logger.info(`Updated ${Object.keys(content).length} player(s)`);
}

/**
 * @param {{ matchIndex: number, randomPicks: Record<string, string> }[]} calculatedMatches
 * @param {Record<string, Player>} players
 * @returns {Promise<void>}
 */
export async function finalizeMatchCalculations(calculatedMatches, players) {
  if (!calculatedMatches || calculatedMatches.length === 0) return;

  const updates = {};
  for (const [userId, player] of Object.entries(players)) {
    updates[`players/${userId}`] = player;
  }
  for (const { matchIndex, randomPicks } of calculatedMatches) {
    updates[`matches/${matchIndex}/isCalculated`] = true;
    if (randomPicks && Object.keys(randomPicks).length > 0) {
      updates[`matches/${matchIndex}/randomPicks`] = randomPicks;
    }
  }

  await db.ref('tournament').update(updates);
  bustPrefix('players');
  bustPrefix('matches');
  logger.info(`Finalized ${calculatedMatches.length} match calculation(s) and ${Object.keys(players).length} player(s)`);
}
