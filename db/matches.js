import { db, cachedRead } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {{ home: number, away: number }} MatchScore
 */

/**
 * @typedef {{
 *   id: number,
 *   home: string,
 *   away: string,
 *   date: string,
 *   location: string,
 *   messageId: string | null,
 *   hasResult: boolean,
 *   isCalculated: boolean,
 *   groupUpdated: boolean,
 *   result: MatchScore | null,
 *   randomPicks?: Record<string, string>,
 *   reminded?: boolean,
 *   resultReminded?: boolean,
 *   mvpAnnounced?: boolean,
 *   bracketAnnounced?: boolean,
 *   tieBreakerAlerted?: boolean,
 *   advancingTeam?: string,
 * }} Match
 */

/**
 * @returns {Promise<Match[]|null>}
 */
export async function readMatches() {
  return cachedRead('matches', 'tournament/matches');
}

/**
 * @param {string} path
 * @returns {Promise<any>}
 */
export async function readTournamentData(path) {
  return cachedRead(path, `tournament/${path}`);
}

/**
 * @param {number} matchIndex
 * @param {Partial<Match>} content
 * @returns {Promise<void>}
 */
export async function updateMatch(matchIndex, content) {
  const ref = db.ref(`tournament/matches/${matchIndex}`);
  await ref.update(content);
  bustPrefix('matches');
  logger.info(`Updated match index [${matchIndex}]: ${Object.keys(content).join(', ')}`);
}

/**
 * @param {number} matchIndex
 * @param {number} homeScore
 * @param {number} awayScore
 * @param {Record<string, any>} [extraFields]
 * @returns {Promise<{ success: boolean, error?: string, match?: Match }>}
 */
export async function updateMatchResult(matchIndex, homeScore, awayScore, extraFields = {}) {
  try {
    const ref = db.ref(`tournament/matches/${matchIndex}`);
    const result = await ref.transaction((match) => {
      if (match === null) return match;
      if (match.hasResult) return;
      return {
        ...match,
        hasResult: true,
        isCalculated: false,
        result: {
          home: homeScore,
          away: awayScore,
        },
        ...extraFields,
      };
    });

    const match = result.snapshot.val();
    if (!result.committed) {
      if (match === null) return { success: false, error: 'not_found' };
      return { success: false, error: 'already_exists', match };
    }

    bustPrefix('matches');
    logger.info(`Updated match index [${matchIndex}] with result ${homeScore} - ${awayScore}`);
    return { success: true, match };
  } catch (err) {
    logger.error(err);
    throw err;
  }
}

/**
 * @param {number} matchIndex
 * @param {Record<string, string>} randomPicks
 * @returns {Promise<void>}
 */
export async function saveMatchRandomPicks(matchIndex, randomPicks) {
  if (!randomPicks || Object.keys(randomPicks).length === 0) return;
  const ref = db.ref(`tournament/matches/${matchIndex}/randomPicks`);
  await ref.set(randomPicks);
}
