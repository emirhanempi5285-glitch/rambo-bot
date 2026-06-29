/** @import { Match } from '../db/matches.js' */
/** @import { GroupTeam } from '../db/groups.js' */
import { getGroupStandings, getThirdPlaceRanking, findR32BlockingTies } from './standings.js';
import { readGroups } from '../db/groups.js';
import { getWinner } from './scoring.js';

export const FIRST_PLAYOFF_ID = 73;
export const LAST_GROUP_ID = 72;
export const R32_MATCH_IDS = Array.from({ length: 16 }, (_, i) => FIRST_PLAYOFF_ID + i);

const BRACKET_CODE_RE = /^([WL])(\d+)$|^([1-3])([A-L])$|^3(?:rd|[A-L]+)$/i;

const THIRD_PLACE_COLUMNS = ['1A', '1B', '1D', '1E', '1G', '1I', '1K', '1L'];
const THIRD_PLACE_ANNEX_C = [
  'EJIFHGLK', 'HGIDJFLK', 'EJIDHGLK', 'EJIDHFLK', 'EGIDJFLK',
  'EGJDHFLK', 'EGIDHFLK', 'EGJDHFLI', 'EGJDHFIK', 'HGICJFLK',
  'EJICHGLK', 'EJICHFLK', 'EGICJFLK', 'EGJCHFLK', 'EGICHFLK',
  'EGJCHFLI', 'EGJCHFIK', 'HGICJDLK', 'CJIDHFLK', 'CGIDJFLK',
  'CGJDHFLK', 'CGIDHFLK', 'CGJDHFLI', 'CGJDHFIK', 'EJICHDLK',
  'EGICJDLK', 'EGJCHDLK', 'EGICHDLK', 'EGJCHDLI', 'EGJCHDIK',
  'CJEDIFLK', 'CJEDHFLK', 'CEIDHFLK', 'CJEDHFLI', 'CJEDHFIK',
  'CGEDJFLK', 'CGEDIFLK', 'CGEDJFLI', 'CGEDJFIK', 'CGEDHFLK',
  'CGJDHFLE', 'CGJDHFEK', 'CGEDHFLI', 'CGEDHFIK', 'CGJDHFEI',
  'HJBFIGLK', 'EJIBHGLK', 'EJBFIHLK', 'EJBFIGLK', 'EJBFHGLK',
  'EGBFIHLK', 'EJBFHGLI', 'EJBFHGIK', 'HJBDIGLK', 'HJBDIFLK',
  'IGBDJFLK', 'HGBDJFLK', 'HGBDIFLK', 'HGBDJFLI', 'HGBDJFIK',
  'EJBDIHLK', 'EJBDIGLK', 'EJBDHGLK', 'EGBDIHLK', 'EJBDHGLI',
  'EJBDHGIK', 'EJBDIFLK', 'EJBDHFLK', 'EIBDHFLK', 'EJBDHFLI',
  'EJBDHFIK', 'EGBDJFLK', 'EGBDIFLK', 'EGBDJFLI', 'EGBDJFIK',
  'EGBDHFLK', 'HGBDJFLE', 'HGBDJFEK', 'EGBDHFLI', 'EGBDHFIK',
  'HGBDJFEI', 'HJBCIGLK', 'HJBCIFLK', 'IGBCJFLK', 'HGBCJFLK',
  'HGBCIFLK', 'HGBCJFLI', 'HGBCJFIK', 'EJBCIHLK', 'EJBCIGLK',
  'EJBCHGLK', 'EGBCIHLK', 'EJBCHGLI', 'EJBCHGIK', 'EJBCIFLK',
  'EJBCHFLK', 'EIBCHFLK', 'EJBCHFLI', 'EJBCHFIK', 'EGBCJFLK',
  'EGBCIFLK', 'EGBCJFLI', 'EGBCJFIK', 'EGBCHFLK', 'HGBCJFLE',
  'HGBCJFEK', 'EGBCHFLI', 'EGBCHFIK', 'HGBCJFEI', 'HJBCIDLK',
  'IGBCJDLK', 'HGBCJDLK', 'HGBCIDLK', 'HGBCJDLI', 'HGBCJDIK',
  'CJBDIFLK', 'CJBDHFLK', 'CIBDHFLK', 'CJBDHFLI', 'CJBDHFIK',
  'CGBDJFLK', 'CGBDIFLK', 'CGBDJFLI', 'CGBDJFIK', 'CGBDHFLK',
  'CGBDHFLJ', 'HGBCJFDK', 'CGBDHFLI', 'CGBDHFIK', 'HGBCJFDI',
  'EJBCIDLK', 'EJBCHDLK', 'EIBCHDLK', 'EJBCHDLI', 'EJBCHDIK',
  'EGBCJDLK', 'EGBCIDLK', 'EGBCJDLI', 'EGBCJDIK', 'EGBCHDLK',
  'HGBCJDLE', 'HGBCJDEK', 'EGBCHDLI', 'EGBCHDIK', 'HGBCJDEI',
  'CJBDEFLK', 'CEBDIFLK', 'CJBDEFLI', 'CJBDEFIK', 'CEBDHFLK',
  'CJBDHFLE', 'CJBDHFEK', 'CEBDHFLI', 'CEBDHFIK', 'CJBDHFEI',
  'CGBDEFLK', 'CGBDJFLE', 'CGBDJFEK', 'CGBDEFLI', 'CGBDEFIK',
  'CGBDJFEI', 'CGBDHFLE', 'CGBDHFEK', 'HGBCJFDE', 'CGBDHFEI',
  'HJIFAGLK', 'EJIAHGLK', 'EJIFAHLK', 'EJIFAGLK', 'EGJFAHLK',
  'EGIFAHLK', 'EGJFAHLI', 'EGJFAHIK', 'HJIDAGLK', 'HJIDAFLK',
  'IGJDAFLK', 'HGJDAFLK', 'HGIDAFLK', 'HGJDAFLI', 'HGJDAFIK',
  'EJIDAHLK', 'EJIDAGLK', 'EGJDAHLK', 'EGIDAHLK', 'EGJDAHLI',
  'EGJDAHIK', 'EJIDAFLK', 'HJEDAFLK', 'HEIDAFLK', 'HJEDAFLI',
  'HJEDAFIK', 'EGJDAFLK', 'EGIDAFLK', 'EGJDAFLI', 'EGJDAFIK',
  'HGEDAFLK', 'HGJDAFLE', 'HGJDAFEK', 'HGEDAFLI', 'HGEDAFIK',
  'HGJDAFEI', 'HJICAGLK', 'HJICAFLK', 'IGJCAFLK', 'HGJCAFLK',
  'HGICAFLK', 'HGJCAFLI', 'HGJCAFIK', 'EJICAHLK', 'EJICAGLK',
  'EGJCAHLK', 'EGICAHLK', 'EGJCAHLI', 'EGJCAHIK', 'EJICAFLK',
  'HJECAFLK', 'HEICAFLK', 'HJECAFLI', 'HJECAFIK', 'EGJCAFLK',
  'EGICAFLK', 'EGJCAFLI', 'EGJCAFIK', 'HGECAFLK', 'HGJCAFLE',
  'HGJCAFEK', 'HGECAFLI', 'HGECAFIK', 'HGJCAFEI', 'HJICADLK',
  'IGJCADLK', 'HGJCADLK', 'HGICADLK', 'HGJCADLI', 'HGJCADIK',
  'CJIDAFLK', 'HJFCADLK', 'HFICADLK', 'HJFCADLI', 'HJFCADIK',
  'CGJDAFLK', 'CGIDAFLK', 'CGJDAFLI', 'CGJDAFIK', 'HGFCADLK',
  'CGJDAFLH', 'HGJCAFDK', 'HGFCADLI', 'HGFCADIK', 'HGJCAFDI',
  'EJICADLK', 'HJECADLK', 'HEICADLK', 'HJECADLI', 'HJECADIK',
  'EGJCADLK', 'EGICADLK', 'EGJCADLI', 'EGJCADIK', 'HGECADLK',
  'HGJCADLE', 'HGJCADEK', 'HGECADLI', 'HGECADIK', 'HGJCADEI',
  'CJEDAFLK', 'CEIDAFLK', 'CJEDAFLI', 'CJEDAFIK', 'HEFCADLK',
  'HJFCADLE', 'HJECAFDK', 'HEFCADLI', 'HEFCADIK', 'HJECAFDI',
  'CGEDAFLK', 'CGJDAFLE', 'CGJDAFEK', 'CGEDAFLI', 'CGEDAFIK',
  'CGJDAFEI', 'HGFCADLE', 'HGECAFDK', 'HGJCAFDE', 'HGECAFDI',
  'HJBAIGLK', 'HJBAIFLK', 'IJBFAGLK', 'HJBFAGLK', 'HGBAIFLK',
  'HJBFAGLI', 'HJBFAGIK', 'EJBAIHLK', 'EJBAIGLK', 'EJBAHGLK',
  'EGBAIHLK', 'EJBAHGLI', 'EJBAHGIK', 'EJBAIFLK', 'EJBFAHLK',
  'EIBFAHLK', 'EJBFAHLI', 'EJBFAHIK', 'EJBFAGLK', 'EGBAIFLK',
  'EJBFAGLI', 'EJBFAGIK', 'EGBFAHLK', 'HJBFAGLE', 'HJBFAGEK',
  'EGBFAHLI', 'EGBFAHIK', 'HJBFAGEI', 'IJBDAHLK', 'IJBDAGLK',
  'HJBDAGLK', 'IGBDAHLK', 'HJBDAGLI', 'HJBDAGIK', 'IJBDAFLK',
  'HJBDAFLK', 'HIBDAFLK', 'HJBDAFLI', 'HJBDAFIK', 'FJBDAGLK',
  'IGBDAFLK', 'FJBDAGLI', 'FJBDAGIK', 'HGBDAFLK', 'HGBDAFLJ',
  'HGBDAFJK', 'HGBDAFLI', 'HGBDAFIK', 'HGBDAFIJ', 'EJBAIDLK',
  'EJBDAHLK', 'EIBDAHLK', 'EJBDAHLI', 'EJBDAHIK', 'EJBDAGLK',
  'EGBAIDLK', 'EJBDAGLI', 'EJBDAGIK', 'EGBDAHLK', 'HJBDAGLE',
  'HJBDAGEK', 'EGBDAHLI', 'EGBDAHIK', 'HJBDAGEI', 'EJBDAFLK',
  'EIBDAFLK', 'EJBDAFLI', 'EJBDAFIK', 'HEBDAFLK', 'HJBDAFLE',
  'HJBDAFEK', 'HEBDAFLI', 'HEBDAFIK', 'HJBDAFEI', 'EGBDAFLK',
  'EGBDAFLJ', 'EGBDAFJK', 'EGBDAFLI', 'EGBDAFIK', 'EGBDAFIJ',
  'HGBDAFLE', 'HGBDAFEK', 'HGBDAFEJ', 'HGBDAFEI', 'IJBCAHLK',
  'IJBCAGLK', 'HJBCAGLK', 'IGBCAHLK', 'HJBCAGLI', 'HJBCAGIK',
  'IJBCAFLK', 'HJBCAFLK', 'HIBCAFLK', 'HJBCAFLI', 'HJBCAFIK',
  'CJBFAGLK', 'IGBCAFLK', 'CJBFAGLI', 'CJBFAGIK', 'HGBCAFLK',
  'HGBCAFLJ', 'HGBCAFJK', 'HGBCAFLI', 'HGBCAFIK', 'HGBCAFIJ',
  'EJBAICLK', 'EJBCAHLK', 'EIBCAHLK', 'EJBCAHLI', 'EJBCAHIK',
  'EJBCAGLK', 'EGBAICLK', 'EJBCAGLI', 'EJBCAGIK', 'EGBCAHLK',
  'HJBCAGLE', 'HJBCAGEK', 'EGBCAHLI', 'EGBCAHIK', 'HJBCAGEI',
  'EJBCAFLK', 'EIBCAFLK', 'EJBCAFLI', 'EJBCAFIK', 'HEBCAFLK',
  'HJBCAFLE', 'HJBCAFEK', 'HEBCAFLI', 'HEBCAFIK', 'HJBCAFEI',
  'EGBCAFLK', 'EGBCAFLJ', 'EGBCAFJK', 'EGBCAFLI', 'EGBCAFIK',
  'EGBCAFIJ', 'HGBCAFLE', 'HGBCAFEK', 'HGBCAFEJ', 'HGBCAFEI',
  'IJBCADLK', 'HJBCADLK', 'HIBCADLK', 'HJBCADLI', 'HJBCADIK',
  'CJBDAGLK', 'IGBCADLK', 'CJBDAGLI', 'CJBDAGIK', 'HGBCADLK',
  'HGBCADLJ', 'HGBCADJK', 'HGBCADLI', 'HGBCADIK', 'HGBCADIJ',
  'CJBDAFLK', 'CIBDAFLK', 'CJBDAFLI', 'CJBDAFIK', 'HFBCADLK',
  'CJBDAFLH', 'HJBCAFDK', 'HFBCADLI', 'HFBCADIK', 'HJBCAFDI',
  'CGBDAFLK', 'CGBDAFLJ', 'CGBDAFJK', 'CGBDAFLI', 'CGBDAFIK',
  'CGBDAFIJ', 'CGBDAFLH', 'HGBCAFDK', 'HGBCAFDJ', 'HGBCAFDI',
  'EJBCADLK', 'EIBCADLK', 'EJBCADLI', 'EJBCADIK', 'HEBCADLK',
  'HJBCADLE', 'HJBCADEK', 'HEBCADLI', 'HEBCADIK', 'HJBCADEI',
  'EGBCADLK', 'EGBCADLJ', 'EGBCADJK', 'EGBCADLI', 'EGBCADIK',
  'EGBCADIJ', 'HGBCADLE', 'HGBCADEK', 'HGBCADEJ', 'HGBCADEI',
  'CEBDAFLK', 'CJBDAFLE', 'CJBDAFEK', 'CEBDAFLI', 'CEBDAFIK',
  'CJBDAFEI', 'HFBCADLE', 'HEBCAFDK', 'HJBCAFDE', 'HEBCAFDI',
  'CGBDAFLE', 'CGBDAFEK', 'CGBDAFEJ', 'CGBDAFEI', 'HGBCAFDE',
];

const THIRD_PLACE_COMBINATION_INDEX = new Map(
  generateThirdPlaceCombinations().map((groups, i) => [groups, i]),
);

function generateThirdPlaceCombinations() {
  const groups = 'LKJIHGFEDCBA'.split('');
  const combinations = [];

  function visit(start, picked) {
    if (picked.length === 8) {
      combinations.push([...picked].sort().join(''));
      return;
    }
    for (let i = start; i < groups.length; i++) {
      visit(i + 1, [...picked, groups[i]]);
    }
  }

  visit(0, []);
  return combinations;
}

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isBracketCode(value) {
  return BRACKET_CODE_RE.test(value);
}

/**
 * @param {(GroupTeam & { name: string, group: string })[]} thirdPlace
 * @returns {Map<string, string>|null}
 */
export function getAnnexThirdPlaceAssignments(thirdPlace) {
  const qualified = thirdPlace.slice(0, 8);
  if (qualified.length < 8) return null;

  const key = qualified.map((t) => t.group.toUpperCase()).sort().join('');
  const index = THIRD_PLACE_COMBINATION_INDEX.get(key);
  const row = index == null ? null : THIRD_PLACE_ANNEX_C[index];
  if (!row) return null;

  return new Map(THIRD_PLACE_COLUMNS.map((slot, i) => [slot, row[i]]));
}

/**
 * @param {string} code
 * @returns {boolean}
 */
function isThirdPlacePlaceholder(code) {
  return /^3(?:rd|[A-L]+)$/i.test(code);
}

/**
 * @param {string} code
 * @param {Record<string, (GroupTeam & { name: string })[]>} standings
 * @returns {string|null}
 */
function resolveTeam(code, standings) {
  const match = code.match(/^([1-3])([A-L])$/i);
  if (!match) return null;
  const pos = parseInt(match[1]) - 1;
  const group = match[2].toLowerCase();
  return standings[group]?.[pos]?.name || null;
}

/**
 * @param {string} code
 * @param {Match} match
 * @param {Record<string, (GroupTeam & { name: string })[]>} standings
 * @param {Map<string, string>|null} assignments
 * @returns {{ label: string, team: string|null }}
 */
function resolveThirdPlaceSlot(code, match, standings, assignments) {
  const winnerSlot = [match.home, match.away].find((slot) => /^1[A-L]$/i.test(slot));
  const group = winnerSlot ? assignments?.get(winnerSlot.toUpperCase()) : null;
  if (!group) return { label: code, team: null };

  const choices = code.match(/^3([A-L]+)$/i)?.[1]?.toUpperCase();
  if (choices && !choices.includes(group)) return { label: `3${group}`, team: null };

  return { label: `3${group}`, team: resolveTeam(`3${group}`, standings) };
}

/**
 * @param {Match[]} matches
 * @param {Record<string, (GroupTeam & { name: string })[]>} standings
 * @returns {{ id: number, home: { label: string, team: string|null }, away: { label: string, team: string|null } }[]}
 */
export function buildBracket(matches, standings) {
  const r32 = matches.filter((m) => R32_MATCH_IDS.includes(m.id));
  const thirdPlace = getThirdPlaceRanking(standings);
  const assignments = getAnnexThirdPlaceAssignments(thirdPlace);

  return r32.map((m) => {
    const resolveSlot = (code) => {
      if (!isBracketCode(code)) return { label: code, team: code };
      if (isThirdPlacePlaceholder(code)) return resolveThirdPlaceSlot(code, m, standings, assignments);
      return { label: code, team: resolveTeam(code, standings) };
    };

    return { id: m.id, home: resolveSlot(m.home), away: resolveSlot(m.away) };
  });
}

/**
 * @param {Match[]} allMatches
 * @returns {Promise<Map<number, { home: string, away: string }>|null>}
 */
export async function getR32Bracket(allMatches) {
  const groupMatches = allMatches.filter((m) => m.id <= LAST_GROUP_ID);
  if (groupMatches.length < LAST_GROUP_ID || !groupMatches.every((m) => m.isCalculated)) return null;

  const groups = await readGroups();
  if (!groups) return null;
  if (findR32BlockingTies(groups).length > 0) return null;

  const standings = getGroupStandings(groups);
  const bracket = buildBracket(allMatches, standings);
  return new Map(bracket.map((p) => [p.id, { home: p.home.team, away: p.away.team }]));
}

/**
 * @param {string} code
 * @param {Match[]} allMatches
 * @returns {string|null}
 */
export function resolveWinnerLoser(code, allMatches) {
  const wlMatch = code.match(/^([WL])(\d+)$/i);
  if (!wlMatch) return null;
  const type = wlMatch[1].toUpperCase();
  const refId = parseInt(wlMatch[2]);
  const refMatch = allMatches.find((m) => m.id === refId);
  if (!refMatch?.hasResult) return null;
  const winner = refMatch.advancingTeam || getWinner(refMatch);
  if (!winner || winner === 'draw') return null;
  if (winner !== refMatch.home && winner !== refMatch.away) return null;
  return type === 'W' ? winner : (winner === refMatch.home ? refMatch.away : refMatch.home);
}

/**
 * @param {string} code
 * @param {Match[]} allMatches
 * @returns {string|null}
 */
export function resolveExistingOrWinnerLoser(code, allMatches) {
  if (!isBracketCode(code)) return code;
  return resolveWinnerLoser(code, allMatches);
}

/**
 * @param {Match} match
 * @param {Match[]} allMatches
 * @returns {Promise<{ home: string, away: string }|null>}
 */
export async function resolvePlayoffTeams(match, allMatches) {
  if (match.id >= FIRST_PLAYOFF_ID && match.id <= 88) {
    const bracket = await getR32Bracket(allMatches);
    if (!bracket) return null;
    const pair = bracket.get(match.id);
    if (!pair?.home || !pair?.away) return null;
    return { home: pair.home, away: pair.away };
  }

  const resolved = {};
  for (const side of ['home', 'away']) {
    const code = match[side];
    if (!isBracketCode(code)) continue;
    const team = resolveWinnerLoser(code, allMatches);
    if (!team) return null;
    resolved[side] = team;
  }
  return Object.keys(resolved).length > 0 ? resolved : null;
}
