import { db, cachedRead } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {Record<number, Record<string, { target: string }>>} Curses
 * matchId -> curserId -> { target: userId }
 */

/**
 * @returns {Promise<Curses>}
 */
export async function readCurses() {
  return (await cachedRead('curses', 'tournament/curses')) || {};
}

/**
 * @param {string} curserId
 * @param {string} targetId
 * @param {number} matchId
 * @returns {Promise<void>}
 */
export async function setCurse(curserId, targetId, matchId) {
  const ref = db.ref(`tournament/curses/${matchId}/${curserId}`);
  await ref.set({ target: targetId });
  bustPrefix('curses');
  logger.info(`Curse set: [${curserId}] cursed [${targetId}] on match [${matchId}]`);
}

/**
 * @param {string} curserId
 * @param {number} matchId
 * @returns {Promise<void>}
 */
export async function removeCurse(curserId, matchId) {
  const ref = db.ref(`tournament/curses/${matchId}/${curserId}`);
  await ref.remove();
  bustPrefix('curses');
  logger.info(`Curse removed: [${curserId}] on match [${matchId}]`);
}
