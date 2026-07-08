/** @import { GroupTeam } from '../../../db/groups.js' */

/**
 * @param {GroupTeam & { name: string }} a
 * @param {GroupTeam & { name: string }} b
 * @returns {number}
 */
function compareGroupTeams(a, b) {
  return b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.for - a.for ||
    manualRank(a) - manualRank(b);
}

/**
 * @param {GroupTeam & { name: string }} a
 * @param {GroupTeam & { name: string }} b
 * @returns {number}
 */
function compareThirdPlaceTeams(a, b) {
  return b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.for - a.for ||
    thirdPlaceManualRank(a) - thirdPlaceManualRank(b);
}

/**
 * @param {GroupTeam & { name: string }} team
 * @returns {number}
 */
function manualRank(team) {
  return Number.isFinite(team.manualRank) ? team.manualRank : Number.MAX_SAFE_INTEGER;
}

/**
 * @param {GroupTeam & { name: string }} team
 * @returns {number}
 */
function thirdPlaceManualRank(team) {
  return Number.isFinite(team.thirdPlaceManualRank) ? team.thirdPlaceManualRank : Number.MAX_SAFE_INTEGER;
}

/**
 * @param {Record<string, GroupTeam>} groups
 * @returns {Record<string, (GroupTeam & { name: string })[]>}
 */
export function getGroupStandings(groups) {
  const standings = {};
  for (const [key, teams] of Object.entries(groups)) {
    standings[key] = Object.entries(teams)
      .map(([name, s]) => ({ name, ...s }))
      .sort(compareGroupTeams);
  }
  return standings;
}

/**
 * @param {Record<string, (GroupTeam & { name: string })[]>} standings
 * @returns {(GroupTeam & { name: string, group: string })[]}
 */
export function getThirdPlaceRanking(standings) {
  return Object.entries(standings)
    .filter(([, teams]) => teams.length >= 3)
    .map(([group, teams]) => ({ group: group.toUpperCase(), ...teams[2] }))
    .sort(compareThirdPlaceTeams);
}

/**
 * @param {GroupTeam & { name: string }} team
 * @returns {string}
 */
function groupRankTieKey(team) {
  return [team.points, team.goalDifference, team.for].join('|');
}

/**
 * @param {(GroupTeam & { name: string })[]} teams
 * @param {string} field
 * @returns {boolean}
 */
function hasResolvedManualRanks(teams, field) {
  const ranks = teams.map((team) => team[field]);
  return ranks.every(Number.isFinite) && new Set(ranks).size === ranks.length;
}

/**
 * @param {string} groupKey
 * @param {Record<string, GroupTeam>} teams
 * @returns {{ kind: 'group', group: string, start: number, positions: string, teams: (GroupTeam & { name: string })[] }[]}
 */
export function findUnresolvedGroupTies(groupKey, teams) {
  const sorted = Object.entries(teams)
    .map(([name, s]) => ({ name, ...s }))
    .sort(compareGroupTeams);

  const ties = [];
  let block = [sorted[0]];
  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current && groupRankTieKey(current) === groupRankTieKey(previous)) {
      block.push(current);
      continue;
    }

    if (block.length > 1 && !hasResolvedManualRanks(block, 'manualRank')) {
      const start = sorted.indexOf(block[0]) + 1;
      const end = sorted.indexOf(block[block.length - 1]) + 1;
      ties.push({
        kind: 'group',
        group: groupKey.toUpperCase(),
        start,
        positions: `${start}-${end}`,
        teams: block,
      });
    }
    block = current ? [current] : [];
  }

  return ties;
}

/**
 * @param {Record<string, Record<string, GroupTeam>>} groups
 * @returns {{ kind: 'thirdPlace', group: string, start: number, positions: string, teams: (GroupTeam & { name: string, group: string })[] }[]}
 */
export function findThirdPlaceCutoffTies(groups) {
  const standings = getGroupStandings(groups);
  const sorted = getThirdPlaceRanking(standings);
  const ties = [];
  let block = [sorted[0]];

  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current && groupRankTieKey(current) === groupRankTieKey(previous)) {
      block.push(current);
      continue;
    }

    if (block.length > 1 && !hasResolvedManualRanks(block, 'thirdPlaceManualRank')) {
      const start = sorted.indexOf(block[0]) + 1;
      const end = sorted.indexOf(block[block.length - 1]) + 1;
      if (start <= 8 && end >= 9) {
        ties.push({
          kind: 'thirdPlace',
          group: '3RD',
          start,
          positions: `${start}-${end}`,
          teams: block,
        });
      }
    }
    block = current ? [current] : [];
  }

  return ties;
}

/**
 * @param {Record<string, Record<string, GroupTeam>>} groups
 * @returns {Array<ReturnType<typeof findUnresolvedGroupTies>[number] | ReturnType<typeof findThirdPlaceCutoffTies>[number]>}
 */
export function findR32BlockingTies(groups) {
  const ties = [];
  for (const [groupKey, teams] of Object.entries(groups || {})) {
    if (!Object.values(teams).every((team) => team.played >= 3)) continue;
    ties.push(...findUnresolvedGroupTies(groupKey, teams));
  }
  return [...ties, ...findThirdPlaceCutoffTies(groups)];
}
