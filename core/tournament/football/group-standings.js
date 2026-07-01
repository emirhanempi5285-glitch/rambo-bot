/** @import { Match } from '../../../db/matches.js' */
/** @import { GroupTeam } from '../../../db/groups.js' */

/**
 * @param {Record<string, Record<string, GroupTeam>>} groups
 * @param {Match} match
 * @returns {string|null}
 */
export function findGroupKey(groups, match) {
  for (const [key, teams] of Object.entries(groups)) {
    if (match.home in teams && match.away in teams) {
      return key;
    }
  }
  return null;
}

/**
 * @param {GroupTeam} homeTeam
 * @param {GroupTeam} awayTeam
 * @param {{ home: number, away: number }} result
 * @returns {{ home: GroupTeam, away: GroupTeam }}
 */
export function computeGroupTeamUpdates(homeTeam, awayTeam, result) {
  const homeGoals = result.home;
  const awayGoals = result.away;
  const homeWon = homeGoals > awayGoals ? 1 : 0;
  const awayWon = awayGoals > homeGoals ? 1 : 0;
  const drawn = homeGoals === awayGoals ? 1 : 0;

  return {
    home: {
      played: homeTeam.played + 1,
      won: homeTeam.won + homeWon,
      drawn: homeTeam.drawn + drawn,
      lost: homeTeam.lost + awayWon,
      for: homeTeam.for + homeGoals,
      against: homeTeam.against + awayGoals,
      goalDifference: homeTeam.goalDifference + homeGoals - awayGoals,
      points: homeTeam.points + (homeWon ? 3 : drawn ? 1 : 0),
    },
    away: {
      played: awayTeam.played + 1,
      won: awayTeam.won + awayWon,
      drawn: awayTeam.drawn + drawn,
      lost: awayTeam.lost + homeWon,
      for: awayTeam.for + awayGoals,
      against: awayTeam.against + homeGoals,
      goalDifference: awayTeam.goalDifference + awayGoals - homeGoals,
      points: awayTeam.points + (awayWon ? 3 : drawn ? 1 : 0),
    },
  };
}
