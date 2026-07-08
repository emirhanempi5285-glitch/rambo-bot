import { db, cachedRead } from './_client.js';
import { bustPrefix } from '../utils/cache.js';
import logger from '../utils/logger.js';

/**
 * @typedef {{
 *   played: number,
 *   won: number,
 *   drawn: number,
 *   lost: number,
 *   for: number,
 *   against: number,
 *   goalDifference: number,
 *   points: number,
 *   manualRank?: number,
 *   thirdPlaceManualRank?: number,
 * }} GroupTeam
 */

/**
 * @returns {Promise<Record<string, Record<string, GroupTeam>>|null>}
 */
export async function readGroups() {
  return cachedRead('groups', 'tournament/groups');
}

/**
 * @param {string} groupKey
 * @param {Record<string, Partial<GroupTeam>>} teamStatsByName
 * @param {number} matchIndex
 * @param {Record<string, any>} matchFields
 * @returns {Promise<void>}
 */
export async function finalizeGroupStandingsUpdate(groupKey, teamStatsByName, matchIndex, matchFields) {
  const updates = {};
  for (const [teamName, stats] of Object.entries(teamStatsByName)) {
    for (const [field, value] of Object.entries(stats)) {
      updates[`groups/${groupKey}/${teamName}/${field}`] = value;
    }
  }
  for (const [field, value] of Object.entries(matchFields)) {
    updates[`matches/${matchIndex}/${field}`] = value;
  }

  await db.ref('tournament').update(updates);
  bustPrefix('groups');
  bustPrefix('matches');
  logger.info(`Finalized group ${groupKey.toUpperCase()} standings and match index [${matchIndex}]`);
}

/**
 * @param {{ groupKey: string, teamName: string, field: string, value: any }[]} rankUpdates
 * @returns {Promise<void>}
 */
export async function updateGroupTeamRankFields(rankUpdates) {
  if (!rankUpdates || rankUpdates.length === 0) return;

  const updates = {};
  for (const { groupKey, teamName, field, value } of rankUpdates) {
    updates[`groups/${groupKey}/${teamName}/${field}`] = value;
  }

  await db.ref('tournament').update(updates);
  bustPrefix('groups');
  logger.info(`Updated ${rankUpdates.length} group ranking field(s)`);
}

/**
 * @param {string} groupKey
 * @param {string} teamName
 * @param {Partial<GroupTeam>} stats
 * @returns {Promise<void>}
 */
export async function updateGroupTeam(groupKey, teamName, stats) {
  const ref = db.ref(`tournament/groups/${groupKey}/${teamName}`);
  await ref.update(stats);
  bustPrefix('groups');
  logger.info(`Updated group ${groupKey.toUpperCase()} team [${teamName}]: P${stats.played} W${stats.won} D${stats.drawn} L${stats.lost} GD${stats.goalDifference} Pts${stats.points}`);
}
