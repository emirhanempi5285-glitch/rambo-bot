import logger from './logger.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, StringSelectMenuBuilder } from 'discord.js';
import { readTournamentData, readTournamentConfig, updateMatch, readMatchVotes, readAllVotes, readPlayers, readPlayerWagers, readCurses, readAllBadges, finalizeGroupStandingsUpdate, finalizeMatchCalculations } from './firebase.js';
import { getWinner, getMatchDay, getMatchVotes } from './helper.js';
import { checkAndAwardBadges } from './badges.js';
import { getChannelId, getTournamentName } from './command.js';
import { pickLine } from './flavor.js';
import { CronJob } from 'cron';

export const CURSE_PTS = 5;

const STAGE_STAKES = [
  { minId: 1, maxId: 72, stake: 10 },
  { minId: 73, maxId: 88, stake: 10 },
  { minId: 89, maxId: 96, stake: 15 },
  { minId: 97, maxId: 100, stake: 20 },
  { minId: 101, maxId: 102, stake: 30 },
  { minId: 103, maxId: 104, stake: 50 },
];

export function getMatchStake(matchId) {
  const entry = STAGE_STAKES.find((s) => matchId >= s.minId && matchId <= s.maxId);
  return entry?.stake || 10;
}

const MATCH_POST_BEFORE_MS = (parseInt(process.env.MATCH_POST_BEFORE_MINS) || 720) * 60 * 1000;
const VOTE_REMINDER_BEFORE_MS = (parseInt(process.env.VOTE_REMINDER_BEFORE_MINS) || 30) * 60 * 1000;
const RESULT_REMINDER_AFTER_MS = 3 * 60 * 60 * 1000;

const BRACKET_CODE_RE = /^([WL])(\d+)$|^([1-3])([A-L])$|^3(?:rd|[A-L]+)$/i;
const FIRST_PLAYOFF_ID = 73;
const LAST_GROUP_ID = 72;
const R32_MATCH_IDS = Array.from({ length: 16 }, (_, i) => FIRST_PLAYOFF_ID + i);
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


const KNOCKOUT_ROUNDS = [
  { name: 'Vòng 32', prerequisite: { min: 1, max: LAST_GROUP_ID }, targets: { min: 73, max: 88 } },
  { name: 'Vòng 16', prerequisite: { min: 73, max: 88 }, targets: { min: 89, max: 96 } },
  { name: 'Tứ kết', prerequisite: { min: 89, max: 96 }, targets: { min: 97, max: 100 } },
  { name: 'Bán kết', prerequisite: { min: 97, max: 100 }, targets: { min: 101, max: 102 } },
  { name: 'Tranh 3 & Chung kết', prerequisite: { min: 101, max: 102 }, targets: { min: 103, max: 104 } },
];

function manualRank(team) {
  return Number.isFinite(team.manualRank) ? team.manualRank : Number.MAX_SAFE_INTEGER;
}

function thirdPlaceManualRank(team) {
  return Number.isFinite(team.thirdPlaceManualRank) ? team.thirdPlaceManualRank : Number.MAX_SAFE_INTEGER;
}

function compareGroupTeams(a, b) {
  return b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.for - a.for ||
    manualRank(a) - manualRank(b);
}

function compareThirdPlaceTeams(a, b) {
  return b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.for - a.for ||
    thirdPlaceManualRank(a) - thirdPlaceManualRank(b);
}

function getGroupStandings(groups) {
  const standings = {};
  for (const [key, teams] of Object.entries(groups)) {
    standings[key] = Object.entries(teams)
      .map(([name, s]) => ({ name, ...s }))
      .sort(compareGroupTeams);
  }
  return standings;
}

function getThirdPlaceRanking(standings) {
  return Object.entries(standings)
    .filter(([, teams]) => teams.length >= 3)
    .map(([group, teams]) => ({ group: group.toUpperCase(), ...teams[2] }))
    .sort(compareThirdPlaceTeams);
}

function groupRankTieKey(team) {
  return [team.points, team.goalDifference, team.for].join('|');
}

function thirdPlaceRankTieKey(team) {
  return [team.points, team.goalDifference, team.for].join('|');
}

function hasResolvedManualRanks(teams, field) {
  const ranks = teams.map((team) => team[field]);
  return ranks.every(Number.isFinite) && new Set(ranks).size === ranks.length;
}

function findUnresolvedGroupTies(groupKey, teams) {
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

function findThirdPlaceCutoffTies(groups) {
  const standings = getGroupStandings(groups);
  const sorted = getThirdPlaceRanking(standings);
  const ties = [];
  let block = [sorted[0]];

  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current && thirdPlaceRankTieKey(current) === thirdPlaceRankTieKey(previous)) {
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

function findR32BlockingTies(groups) {
  const ties = [];
  for (const [groupKey, teams] of Object.entries(groups || {})) {
    if (!Object.values(teams).every((team) => team.played >= 3)) continue;
    ties.push(...findUnresolvedGroupTies(groupKey, teams));
  }
  return [...ties, ...findThirdPlaceCutoffTies(groups)];
}

function truncateOptionText(value, maxLength) {
  return value.length <= maxLength ? value : `${value.slice(0, maxLength - 1)}…`;
}

function getLimitedPermutations(items, limit = 25) {
  const result = [];

  function visit(prefix, rest) {
    if (result.length >= limit) return;
    if (rest.length === 0) {
      result.push(prefix);
      return;
    }

    for (let i = 0; i < rest.length && result.length < limit; i++) {
      visit([...prefix, rest[i]], [...rest.slice(0, i), ...rest.slice(i + 1)]);
    }
  }

  visit([], items);
  return result;
}

function buildTieBreakerComponents(ties) {
  return ties.slice(0, 5).map((tie) => {
    const options = getLimitedPermutations(tie.teams.map((_, i) => i), 25).map((order) => {
      const label = truncateOptionText(order.map((i) => tie.teams[i].name.toUpperCase()).join(' > '), 100);
      return {
        label,
        value: order.join(','),
      };
    });

    const customId = tie.kind === 'thirdPlace'
      ? `tiebreak3|${tie.start}`
      : `tiebreak|${tie.group.toLowerCase()}|${tie.start}`;
    const select = new StringSelectMenuBuilder()
      .setCustomId(customId)
      .setPlaceholder(`Group ${tie.group} positions ${tie.positions}`)
      .addOptions(options);

    return new ActionRowBuilder().addComponents(select);
  });
}

function largeTieNote(ties) {
  return ties.some((tie) => tie.teams.length > 4)
    ? '\n\nNote: Discord dropdowns can show at most 25 order options. For very large tie blocks, set the manual rank fields directly if the needed order is not listed.'
    : '';
}

async function sendTieBreakerAlert(client, title, description, ties) {
  const devChannelId = process.env.DEV_CHANNEL_ID;
  if (!client || !devChannelId || ties.length === 0) return false;

  try {
    const channel = await client.channels.fetch(devChannelId);
    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(0xFEE75C)
      .setTimestamp();
    await channel.send({ embeds: [embed], components: buildTieBreakerComponents(ties) });
    return true;
  } catch (err) {
    logger.error('Failed to send tie-breaker notification:', err);
    return false;
  }
}

async function alertUnresolvedGroupTies(client, groupKey, teams) {
  if (!Object.values(teams).every((team) => team.played >= 3)) return false;

  const ties = findUnresolvedGroupTies(groupKey, teams);
  if (ties.length === 0) return false;

  const lines = ties.map((tie) => {
    const teamLines = tie.teams.map((team) => {
      const gd = team.goalDifference >= 0 ? `+${team.goalDifference}` : `${team.goalDifference}`;
      return `• **${team.name.toUpperCase()}** — ${team.points} pts, ${gd} GD, ${team.for} GF`;
    });
    return `**Group ${tie.group}, positions ${tie.positions}**\n${teamLines.join('\n')}`;
  });

  return sendTieBreakerAlert(
    client,
    '⚖️  Manual group order needed',
    'Automatic ranking is still tied after points, goal difference, and goals for.\n' +
      'Please confirm the final order before knockout bracket resolution. Set unique `manualRank` values for the tied teams if the stats remain identical.\n\n' +
      lines.join('\n\n') +
      largeTieNote(ties),
    ties,
  );
}

async function alertThirdPlaceCutoffTies(client, groups) {
  const ties = findThirdPlaceCutoffTies(groups);
  if (ties.length === 0) return false;

  const lines = ties.map((tie) => {
    const teamLines = tie.teams.map((team) => {
      const gd = team.goalDifference >= 0 ? `+${team.goalDifference}` : `${team.goalDifference}`;
      return `• **${team.name.toUpperCase()}** (${team.group}) — ${team.points} pts, ${gd} GD, ${team.for} GF`;
    });
    return `**Best 3rd-place positions ${tie.positions}**\n${teamLines.join('\n')}`;
  });

  return sendTieBreakerAlert(
    client,
    '⚖️  Manual 3rd-place order needed',
    'The best-third-place ranking is tied across the qualification cutoff.\n' +
      'Please choose the final order so the Round of 32 Annex C groups can be resolved.\n\n' +
      lines.join('\n\n') +
      largeTieNote(ties),
    ties,
  );
}

async function alertBlockingGroupTies(client, ties) {
  const groupTies = ties.filter((tie) => tie.kind === 'group');
  if (groupTies.length === 0) return false;

  const lines = groupTies.map((tie) => {
    const teamLines = tie.teams.map((team) => {
      const gd = team.goalDifference >= 0 ? `+${team.goalDifference}` : `${team.goalDifference}`;
      return `• **${team.name.toUpperCase()}** — ${team.points} pts, ${gd} GD, ${team.for} GF`;
    });
    return `**Group ${tie.group}, positions ${tie.positions}**\n${teamLines.join('\n')}`;
  });

  return sendTieBreakerAlert(
    client,
    '⚖️  Manual group order still needed',
    'Round of 32 resolution is blocked by unresolved group ranking ties.\n\n' +
      lines.join('\n\n') +
      largeTieNote(groupTies),
    groupTies,
  );
}

async function alertR32BlockingTies(client, groups, blockingTies) {
  await alertBlockingGroupTies(client, blockingTies);
  await alertThirdPlaceCutoffTies(client, groups);
}

function resolveTeam(code, standings) {
  const match = code.match(/^([1-3])([A-L])$/i);
  if (!match) return null;
  const pos = parseInt(match[1]) - 1;
  const group = match[2].toLowerCase();
  return standings[group]?.[pos]?.name || null;
}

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

const THIRD_PLACE_COMBINATION_INDEX = new Map(
  generateThirdPlaceCombinations().map((groups, i) => [groups, i]),
);

function getAnnexThirdPlaceAssignments(thirdPlace) {
  const qualified = thirdPlace.slice(0, 8);
  if (qualified.length < 8) return null;

  const key = qualified.map((t) => t.group.toUpperCase()).sort().join('');
  const index = THIRD_PLACE_COMBINATION_INDEX.get(key);
  const row = index == null ? null : THIRD_PLACE_ANNEX_C[index];
  if (!row) return null;

  return new Map(THIRD_PLACE_COLUMNS.map((slot, i) => [slot, row[i]]));
}

function isThirdPlacePlaceholder(code) {
  return /^3(?:rd|[A-L]+)$/i.test(code);
}

function resolveThirdPlaceSlot(code, match, standings, assignments) {
  const winnerSlot = [match.home, match.away].find((slot) => /^1[A-L]$/i.test(slot));
  const group = winnerSlot ? assignments?.get(winnerSlot.toUpperCase()) : null;
  if (!group) return { label: code, team: null };

  const choices = code.match(/^3([A-L]+)$/i)?.[1]?.toUpperCase();
  if (choices && !choices.includes(group)) return { label: `3${group}`, team: null };

  return { label: `3${group}`, team: resolveTeam(`3${group}`, standings) };
}

function buildBracket(matches, standings) {
  const r32 = matches.filter((m) => R32_MATCH_IDS.includes(m.id));
  const thirdPlace = getThirdPlaceRanking(standings);
  const assignments = getAnnexThirdPlaceAssignments(thirdPlace);

  return r32.map((m) => {
    const resolveSlot = (code) => {
      if (!isBracketCode(code)) {
        return { label: code, team: code };
      }
      if (isThirdPlacePlaceholder(code)) {
        return resolveThirdPlaceSlot(code, m, standings, assignments);
      }
      return { label: code, team: resolveTeam(code, standings) };
    };

    const home = resolveSlot(m.home);
    const away = resolveSlot(m.away);
    return { id: m.id, home, away };
  });
}

function isBracketCode(value) {
  return BRACKET_CODE_RE.test(value);
}

async function getR32Bracket(allMatches) {
  const groupMatches = allMatches.filter((m) => m.id <= LAST_GROUP_ID);
  if (groupMatches.length < LAST_GROUP_ID || !groupMatches.every((m) => m.isCalculated)) return null;

  const groups = await readTournamentData('groups');
  if (!groups) return null;
  if (findR32BlockingTies(groups).length > 0) return null;

  const standings = getGroupStandings(groups);
  const bracket = buildBracket(allMatches, standings);
  return new Map(bracket.map((p) => [p.id, { home: p.home.team, away: p.away.team }]));
}

function resolveWinnerLoser(code, allMatches) {
  const wlMatch = code.match(/^([WL])(\d+)$/i);
  if (!wlMatch) return null;
  const type = wlMatch[1].toUpperCase();
  const refId = parseInt(wlMatch[2]);
  const refMatch = allMatches.find((m) => m.id === refId);
  if (!refMatch?.hasResult) return null;
  const winner = refMatch.advancingTeam || getWinner(refMatch);
  if (!winner || winner === 'draw') return null;
  if (winner !== refMatch.home && winner !== refMatch.away) return null;
  return type === 'W'
    ? winner
    : (winner === refMatch.home ? refMatch.away : refMatch.home);
}

function resolveExistingOrWinnerLoser(code, allMatches) {
  if (!isBracketCode(code)) {
    return code;
  }
  return resolveWinnerLoser(code, allMatches);
}

async function resolvePlayoffTeams(match, allMatches) {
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

export function matchPostJob(client) {
  return CronJob.from({
    cronTime: '0 */15 * * * *',
    onTick: async () => {
      try {
        const allMatches = await readTournamentData('matches');
        if (!allMatches) return;
        const now = Date.now();

        const matches = allMatches.filter((match) => {
          if (match.messageId) return false;
          const kickoff = Date.parse(match.date);
          const timeUntil = kickoff - now;
          return timeUntil > 0 && timeUntil <= MATCH_POST_BEFORE_MS;
        });

        if (matches.length === 0) return;

        const [config, channelId] = await Promise.all([readTournamentConfig(), getChannelId()]);
        const channel = await client.channels.fetch(channelId);

        for (const match of matches) {
          if (match.id >= FIRST_PLAYOFF_ID && (isBracketCode(match.home) || isBracketCode(match.away))) {
            const resolved = await resolvePlayoffTeams(match, allMatches);
            if (!resolved) {
              logger.warn(`Cannot resolve bracket codes for match #${match.id} (${match.home} vs ${match.away}) — skipping`);
              if (match.id >= FIRST_PLAYOFF_ID && match.id <= 88) {
                await resolveAndAnnounceKnockouts(client, allMatches);
              }
              continue;
            }
            Object.assign(match, resolved);
            await updateMatch(match.id - 1, resolved);
            logger.info(`Resolved playoff match #${match.id}: ${match.home} vs ${match.away}`);
          }

          const message = matchVoteMessageComponent(match, config);
          const msg = await channel.send(message);
          logger.info(`Match between ${match.home} and ${match.away} is sent with message ID [${msg.id}]`);
          await updateMatch(match.id - 1, { 'messageId': msg.id });
        }
      } catch (err) {
        logger.error(err);
      }
    },
    start: true,
    timeZone: 'utc',
  });
}

export function voteReminderJob(client) {
  return CronJob.from({
    cronTime: '0 */15 * * * *',
    onTick: async () => {
      try {
        const allMatches = await readTournamentData('matches');
        if (!allMatches) return;
        const now = Date.now();

        const matches = allMatches.filter((match) => {
          if (!match.messageId || match.reminded) return false;
          const kickoff = Date.parse(match.date);
          const timeUntil = kickoff - now;
          return timeUntil > 0 && timeUntil <= VOTE_REMINDER_BEFORE_MS;
        });

        if (matches.length === 0) return;

        const players = await readPlayers();
        if (!players) return;

        const channelId = await getChannelId();
        const channel = await client.channels.fetch(channelId);
        const allPlayerIds = Object.keys(players);

        for (const match of matches) {
          const votes = await readMatchVotes(match.id, match.messageId);
          const votedIds = votes ? Object.keys(votes) : [];
          const unvoted = allPlayerIds.filter((id) => !votedIds.includes(id));

          if (unvoted.length === 0) {
            await updateMatch(match.id - 1, { reminded: true });
            continue;
          }

          const mentions = unvoted.map((id) => `<@${id}>`).join(' ');
          const ts = Math.floor(Date.parse(match.date) / 1000);

          const embed = new EmbedBuilder()
            .setTitle(`⏰  Nhắc vote — Trận #${match.id}`)
            .setDescription(
              `**${match.home.toUpperCase()} vs ${match.away.toUpperCase()}**\n` +
              `Còn <t:${ts}:R> là đá — vote đi không thì bị gán **đội ít vote nhất**!`,
            )
            .setColor(0xFEE75C);

          await channel.send({
            content: mentions,
            embeds: [embed],
            reply: { messageReference: match.messageId, failIfNotExists: false },
          });
          await updateMatch(match.id - 1, { reminded: true });
          logger.info(`Sent vote reminder for match ${match.id} to ${unvoted.length} player(s)`);
        }
      } catch (err) {
        logger.error(err);
      }
    },
    start: true,
    timeZone: 'utc',
  });
}

const ORPHAN_THRESHOLD_MS = 6 * 60 * 60 * 1000;

async function checkOrphanMatches(client, allMatches, now) {
  const devChannelId = process.env.DEV_CHANNEL_ID;
  if (!devChannelId) return;

  const issues = [];

  for (const match of allMatches) {
    const kickoff = Date.parse(match.date);
    const elapsed = now - kickoff;
    if (elapsed < ORPHAN_THRESHOLD_MS) continue;

    const label = `**#${match.id}** ${match.home.toUpperCase()} vs ${match.away.toUpperCase()}`;
    const elapsedH = Math.floor(elapsed / 3600000);

    if (!match.messageId) {
      issues.push(`📭 ${label} — not posted (${elapsedH}h)`);
    } else if (!match.hasResult) {
      issues.push(`⏳ ${label} — no result (${elapsedH}h)`);
    } else if (!match.isCalculated) {
      issues.push(`🔴 ${label} — not calculated (${elapsedH}h)`);
    } else if (match.id <= MAX_GROUP_STAGE_ID && !match.groupUpdated) {
      issues.push(`📊 ${label} — group standings not updated (${elapsedH}h)`);
    }
  }

  if (issues.length === 0) return;

  try {
    const channel = await client.channels.fetch(devChannelId);
    const embed = new EmbedBuilder()
      .setTitle('🚨  Orphan matches detected')
      .setDescription(issues.join('\n'))
      .setColor(0xED4245)
      .setTimestamp();
    await channel.send({ embeds: [embed] });
    logger.warn(`Orphan match check: ${issues.length} issue(s) found`);
  } catch (err) {
    logger.error('Failed to send orphan match notification:', err);
  }
}

export function calculatingJob(client) {
  return CronJob.from({
    cronTime: '0 0 */2 * * *',
    onTick: async () => {
      try {
        const allMatches = await readTournamentData('matches');
        if (!allMatches) return;
        const now = Date.now();

        const uncalculated = allMatches.filter((m) => m.hasResult && !m.isCalculated);
        if (uncalculated.length > 0) {
          for (const m of uncalculated) {
            await updateGroupStandings(m, client);
          }
          await calculateMatches(uncalculated, client);
          const freshMatches = await readTournamentData('matches');
          await checkMatchdayMVP(client, freshMatches || allMatches, uncalculated);
          await resolveAndAnnounceKnockouts(client, freshMatches || allMatches);
        }

        const pending = allMatches.filter((match) => {
          if (match.hasResult || match.resultReminded) return false;
          const kickoff = Date.parse(match.date);
          return now - kickoff >= RESULT_REMINDER_AFTER_MS;
        });

        if (pending.length > 0) {
          const channelId = await getChannelId();
          const channel = await client.channels.fetch(channelId);

          for (const match of pending) {
            const elapsed = Math.floor((now - Date.parse(match.date)) / 60000);
            const hours = Math.floor(elapsed / 60);
            const mins = elapsed % 60;

            const embed = new EmbedBuilder()
              .setTitle(`🔔  Chờ kết quả — Trận #${match.id}`)
              .setDescription(
                `**${match.home.toUpperCase()} vs ${match.away.toUpperCase()}**\n` +
                `Đá được **${hours}h ${mins}m** rồi — cập nhật kết quả đi!\n\n` +
                `Gõ \`/update-result match-id:${match.id} home-score:? away-score:?\``,
              )
              .setColor(0xED4245);

            await channel.send({ embeds: [embed] });
            await updateMatch(match.id - 1, { resultReminded: true });
            logger.info(`Sent result reminder for match ${match.id}`);
          }
        }

        await checkOrphanMatches(client, allMatches, now);
      } catch (err) {
        logger.error(err);
      }
    },
    start: true,
    timeZone: 'utc',
  });
}

async function checkMatchdayMVP(client, allMatches, justCalculated) {
  try {
    const matchDays = new Set(justCalculated.map((m) => getMatchDay(m.date)));

    for (const day of matchDays) {
      const dayMatches = allMatches.filter((m) => getMatchDay(m.date) === day);
      const allDone = dayMatches.every((m) => m.hasResult && m.isCalculated);
      if (!allDone || dayMatches.length < 2) continue;

      const alreadyAnnounced = dayMatches.some((m) => m.mvpAnnounced);
      if (alreadyAnnounced) continue;

      const [votes, players, wagers, curses, channelId] = await Promise.all([
        readAllVotes(),
        readPlayers(),
        readPlayerWagers(),
        readCurses(),
        getChannelId(),
      ]);
      if (!players) continue;

      const playerIds = Object.keys(players);
      const scores = {};
      for (const userId of playerIds) {
        scores[userId] = 0;
      }

      for (const match of dayMatches) {
        const winner = getWinner(match);
        if (!winner) continue;
        const key = `${match.id - 1}`;
        const matchVotes = getMatchVotes(votes, key, match.messageId);

        const storedRandomPicks = match.randomPicks || {};
        const effectiveVotes = matchVotes
          ? { ...Object.fromEntries(Object.entries(matchVotes).map(([k, v]) => [k, { vote: v.vote }])) }
          : null;

        const { picks, playerStakes } = resolveMatchPicksWithStored(playerIds, effectiveVotes, match, wagers, storedRandomPicks);
        const validPicks = Object.fromEntries(Object.entries(picks).filter(([, v]) => v !== null));
        const deltas = computeDeltas(validPicks, playerStakes, winner);

        for (const [userId, d] of Object.entries(deltas)) {
          scores[userId] += d.delta;
        }

        const matchCurses = curses[match.id];
        if (matchCurses) {
          for (const [curserId, { target }] of Object.entries(matchCurses)) {
            if (!(curserId in scores) || !(target in scores)) continue;
            const targetVote = matchVotes?.[target]?.vote ?? storedRandomPicks[target] ?? null;
            if (targetVote === null) continue;
            const targetCorrect = targetVote === winner;
            scores[curserId] += targetCorrect ? -CURSE_PTS : CURSE_PTS;
            scores[target] += targetCorrect ? CURSE_PTS : -CURSE_PTS;
          }
        }
      }

      const ranked = Object.entries(scores)
        .map(([id, pts]) => ({ id, pts }))
        .sort((a, b) => b.pts - a.pts);

      if (ranked.length === 0 || ranked[0].pts <= 0) continue;

      const mvp = ranked[0];
      const channel = await client.channels.fetch(channelId);
      const users = client.cachedUsers;
      const nickname = users[mvp.id]?.nickname || 'Unknown';

      const embed = new EmbedBuilder()
        .setTitle('⭐  MVP hôm nay')
        .setDescription(
          `**${nickname}** cân hết ${dayMatches.length} trận hôm nay ` +
          `với **+${mvp.pts}** điểm!`,
        )
        .setColor(0xFFD700)
        .setTimestamp();

      if (users[mvp.id]?.avatarURL) {
        embed.setThumbnail(users[mvp.id].avatarURL);
      }

      await channel.send({ embeds: [embed] });

      const rivalryEmbed = await checkRivalry(allMatches, votes, players, users);
      if (rivalryEmbed) {
        await channel.send({ embeds: [rivalryEmbed] });
      }

      for (const match of dayMatches) {
        await updateMatch(match.id - 1, { mvpAnnounced: true });
      }
      logger.info(`Announced matchday MVP for ${day}: ${nickname}`);
    }
  } catch (err) {
    logger.error('Failed to check matchday MVP:', err);
  }
}

async function checkRivalry(allMatches, votes, players, users) {
  try {
    const completed = allMatches.filter((m) => m.hasResult && m.isCalculated);
    if (completed.length < 5) return null;

    const playerIds = Object.keys(players);
    if (playerIds.length < 2) return null;

    const disagreements = {};

    for (const match of completed) {
      const key = `${match.id - 1}`;
      const mv = getMatchVotes(votes, key, match.messageId);
      if (!mv) continue;

      for (let i = 0; i < playerIds.length; i++) {
        for (let j = i + 1; j < playerIds.length; j++) {
          const a = playerIds[i];
          const b = playerIds[j];
          if (!(a in mv) || !(b in mv)) continue;
          const pairKey = [a, b].sort().join('|');
          if (!disagreements[pairKey]) disagreements[pairKey] = { count: 0, total: 0 };
          disagreements[pairKey].total++;
          if (mv[a].vote !== mv[b].vote) disagreements[pairKey].count++;
        }
      }
    }

    let topPair = null;
    let topCount = 0;
    for (const [pair, data] of Object.entries(disagreements)) {
      if (data.total >= 5 && data.count > topCount) {
        topCount = data.count;
        topPair = { ids: pair.split('|'), ...data };
      }
    }

    if (!topPair || topCount < 3) return null;

    const pct = Math.round((topPair.count / topPair.total) * 100);
    if (pct < 50) return null;

    const nameA = users[topPair.ids[0]]?.nickname || 'Unknown';
    const nameB = users[topPair.ids[1]]?.nickname || 'Unknown';

    const rivalLine = await pickLine('rival');
    return new EmbedBuilder()
      .setTitle('⚔️  Kình địch phát hiện')
      .setDescription(
        `**${nameA}** và **${nameB}** bất đồng **${topPair.count}** trong **${topPair.total}** trận (**${pct}%**)!\n\n` +
        rivalLine,
      )
      .setColor(0x9B59B6)
      .setTimestamp();
  } catch (err) {
    logger.error('Failed to check rivalry:', err);
    return null;
  }
}

const calculationLock = new Set();
let calculationQueue = Promise.resolve();

export async function calculateMatches(matches, client) {
  const previous = calculationQueue;
  let releaseQueue;
  calculationQueue = new Promise((resolve) => {
    releaseQueue = resolve;
  });

  await previous.catch(() => {});
  try {
    return await calculateMatchesOnce(matches, client);
  } finally {
    releaseQueue();
  }
}

async function calculateMatchesOnce(matches, client) {
  const toProcess = [];
  for (const m of matches) {
    if (!calculationLock.has(m.id)) {
      calculationLock.add(m.id);
      toProcess.push(m);
    }
  }
  if (toProcess.length === 0) {
    logger.info('All matches already being calculated, skipping');
    return;
  }

  try {
    const [votingObj, wagers, curses] = await Promise.all([
      readAllVotes(),
      readPlayerWagers(),
      readCurses(),
    ]);

    const players = await readPlayers();
    if (!players) {
      logger.warn('No players registered, skipping calculation');
      return {};
    }

    const latestMatches = await readTournamentData('matches') || [];
    const calculatedIds = [];
    const calculatedMatches = [];
    const matchDeltas = {};

    for (const match of toProcess) {
      const freshMatch = latestMatches[match.id - 1];
      if (match.isCalculated || freshMatch?.isCalculated) {
        logger.info(`Match ${match.id} is already calculated, skipping`);
        continue;
      }

      if (!match.messageId) {
        logger.warn(`Match ${match.id} has no message ID — calculating with no votes`);
      }

      const key = `${match.id - 1}`;
      const votes = getMatchVotes(votingObj, key, match.messageId);

      if (!votes) {
        logger.warn(`Match ${match.id} has no votes — all picks will be randomized`);
      }

      const { randomPicks, deltas } = calculatePlayerPoints(players, votes, match, wagers);
      resolveCurses(players, curses, match, votingObj, randomPicks, deltas);

      matchDeltas[match.id] = deltas;

      const matchIndex = match.id - 1;
      calculatedIds.push(matchIndex);
      calculatedMatches.push({ matchIndex, randomPicks });
      logger.info(`Calculated match ${match.id} successfully`);
    }

    if (calculatedIds.length > 0) {
      await finalizeMatchCalculations(calculatedMatches, players);
      logger.info(`Persisted player data after ${calculatedIds.length} match(es)`);

      const freshPlayers = await readPlayers();
      const allMatches = await readTournamentData('matches') || latestMatches;
      const completedMatches = allMatches
        .filter((m) => m.hasResult && (m.isCalculated || calculatedIds.includes(m.id - 1)))
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

      const existingBadges = await readAllBadges();
      const newBadges = await checkAndAwardBadges({
        players: freshPlayers,
        completedMatches,
        votes: votingObj,
        wagers,
        curses,
        existingBadges,
      });

      if (client && Object.keys(newBadges).length > 0) {
        await announceBadges(client, newBadges);
      }
    }

    return matchDeltas;
  } finally {
    for (const m of toProcess) calculationLock.delete(m.id);
  }
}

async function announceBadges(client, newBadges) {
  try {
    const channelId = await getChannelId();
    const channel = await client.channels.fetch(channelId);
    const users = client.cachedUsers;

    const lines = [];
    for (const [userId, badges] of Object.entries(newBadges)) {
      const name = users[userId]?.nickname || 'Unknown';
      for (const badge of badges) {
        lines.push(`${badge.icon} **${name}** mở khoá **${badge.name}**! — *${badge.desc}*`);
      }
    }

    if (lines.length === 0) return;

    const embed = new EmbedBuilder()
      .setTitle('🏅  Achievement mới!')
      .setDescription(lines.join('\n'))
      .setColor(0xFFD700)
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (err) {
    logger.error('Failed to announce badges:', err);
  }
}

export async function resolveAndAnnounceKnockouts(client, allMatches) {
  for (const round of KNOCKOUT_ROUNDS) {
    try {
      await resolveAndAnnounceRound(client, allMatches, round);
    } catch (err) {
      logger.error(`Failed to announce ${round.name}:`, err);
    }
  }
}

async function resolveAndAnnounceRound(client, allMatches, round) {
  const prereqs = allMatches.filter((m) => m.id >= round.prerequisite.min && m.id <= round.prerequisite.max);
  if (prereqs.length === 0) return;
  if (!prereqs.every((m) => m.isCalculated)) return;

  const targets = allMatches.filter((m) => m.id >= round.targets.min && m.id <= round.targets.max);
  const allResolved = targets.every((m) => !isBracketCode(m.home) && !isBracketCode(m.away));
  if (allResolved && targets.every((m) => m.bracketAnnounced)) return;

  const isR32 = round.targets.min === FIRST_PLAYOFF_ID;
  let resolvedPairs;

  if (allResolved) {
    resolvedPairs = targets.map((m) => ({
      id: m.id,
      home: { team: m.home, label: m.home },
      away: { team: m.away, label: m.away },
    }));
  } else if (isR32) {
    const groups = await readTournamentData('groups');
    if (!groups) return;
    const blockingTies = findR32BlockingTies(groups);
    if (blockingTies.length > 0) {
      await alertR32BlockingTies(client, groups, blockingTies);
      logger.warn(`Cannot resolve ${round.name}: ${blockingTies.length} unresolved tie(s) need manual order`);
      return;
    }
    const standings = getGroupStandings(groups);
    resolvedPairs = buildBracket(allMatches, standings);
  } else {
    resolvedPairs = targets.map((m) => {
      const home = resolveExistingOrWinnerLoser(m.home, allMatches);
      const away = resolveExistingOrWinnerLoser(m.away, allMatches);
      return { id: m.id, home: { team: home, label: m.home }, away: { team: away, label: m.away } };
    });
  }

  const unresolved = resolvedPairs.filter((p) => !p.home.team || !p.away.team);
  if (unresolved.length > 0) {
    for (const p of unresolved) {
      logger.warn(`Cannot resolve match #${p.id} for ${round.name} — aborting round announcement`);
    }
    return;
  }

  for (const p of resolvedPairs) {
    const match = targets.find((m) => m.id === p.id);
    if (match.home !== p.home.team || match.away !== p.away.team) {
      await updateMatch(p.id - 1, { home: p.home.team, away: p.away.team });
    }
  }
  logger.info(`Resolved ${round.name} bracket codes (matches ${round.targets.min}-${round.targets.max})`);

  const tournamentName = await getTournamentName();
  const channelId = await getChannelId();
  const channel = await client.channels.fetch(channelId);

  const bracketLines = resolvedPairs.map((p) => {
    const home = p.home.team.toUpperCase();
    const away = p.away.team.toUpperCase();
    const m = allMatches.find((x) => x.id === p.id);
    const kickoff = new Date(m.date);
    const timeStr = kickoff.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const mid = `#${p.id}  ${timeStr}`;
    return [
      `┌ ${home}`,
      `│ ${mid}`,
      `└ ${away}`,
    ].join('\n');
  });

  const embeds = [];

  embeds.push(new EmbedBuilder()
    .setTitle(`🏆  ${tournamentName} — ${round.name}`)
    .setDescription(`**${resolvedPairs.length} cặp đấu** đã được xác định.`)
    .setColor(0xFFD700)
    .setTimestamp());

  const chunkSize = 8;
  for (let i = 0; i < bracketLines.length; i += chunkSize) {
    const chunk = bracketLines.slice(i, i + chunkSize);
    embeds.push(new EmbedBuilder()
      .setDescription('```\n' + chunk.join('\n\n') + '\n```')
      .setColor(0x5865F2));
  }

  if (isR32) {
    const groups = await readTournamentData('groups');
    const standings = getGroupStandings(groups);
    const thirdPlace = getThirdPlaceRanking(standings);
    const qualified = thirdPlace.slice(0, 8);

    if (qualified.length > 0) {
      const thirdLines = qualified.map((t, i) => {
        const rank = `\`${i + 1}.\``;
        const gd = t.goalDifference >= 0 ? `+${t.goalDifference}` : `${t.goalDifference}`;
        return `${rank} **${t.name.toUpperCase()}** (${t.group}) — ${t.points} pts, ${gd} GD`;
      });

      const eliminated = thirdPlace.slice(8);
      const eliminatedLines = eliminated.map((t) => {
        const gd = t.goalDifference >= 0 ? `+${t.goalDifference}` : `${t.goalDifference}`;
        return `~~${t.name.toUpperCase()} (${t.group}) — ${t.points} pts, ${gd} GD~~`;
      });

      embeds.push(new EmbedBuilder()
        .setTitle('📋  Đội xếp thứ 3 tốt nhất')
        .setDescription(
          thirdLines.join('\n') +
          (eliminatedLines.length > 0 ? '\n\n' + eliminatedLines.join('\n') : ''),
        )
        .setColor(0x57F287));
    }
  }

  for (let i = 0; i < embeds.length; i += 10) {
    await channel.send({ embeds: embeds.slice(i, i + 10) });
  }
  for (const target of targets) {
    if (!target.bracketAnnounced) {
      await updateMatch(target.id - 1, { bracketAnnounced: true });
    }
  }

  logger.info(`Announced ${round.name} bracket to channel`);
}

function matchVoteMessageComponent(match, config) {
  const home = new ButtonBuilder()
    .setCustomId(`${match.id}|${match.home}`)
    .setLabel(match.home.toUpperCase())
    .setStyle(ButtonStyle.Success);

  const draw = new ButtonBuilder()
    .setCustomId(`${match.id}|draw`)
    .setLabel('DRAW')
    .setStyle(ButtonStyle.Primary);

  const away = new ButtonBuilder()
    .setCustomId(`${match.id}|${match.away}`)
    .setLabel(match.away.toUpperCase())
    .setStyle(ButtonStyle.Danger);

  const tournamentName = config?.name || 'Tournament';
  const kickoff = new Date(match.date);
  const timeStr = kickoff.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
  const timestamp = Math.floor(kickoff.getTime() / 1000);

  const stake = getMatchStake(match.id);
  const stakeNote = stake > 10 ? `\n💰 **Cược:** ${stake} điểm (vòng knockout nên mức cược cao!)` : '';

  const embed = new EmbedBuilder()
    .setTitle(`⚽  ${match.home.toUpperCase()}  vs  ${match.away.toUpperCase()}`)
    .setDescription(
      `**${tournamentName}** — Match #${match.id}\n\n` +
      `🕐 **Kickoff:** ${timeStr} *(VN)* — <t:${timestamp}:R>\n` +
      `🏟️ **Venue:** ${match.location}` +
      stakeNote,
    )
    .setColor(0x5865F2)
    .setFooter({ text: 'Bấm bên dưới để vote trước giờ đá!' })
    .setTimestamp(kickoff);

  const row = new ActionRowBuilder()
    .addComponents(home, draw, away);

  return {
    embeds: [embed],
    components: [row],
  };
}


function getLeastVotedOutcome(outcomes, picks) {
  const counts = {};
  for (const o of outcomes) counts[o] = 0;
  for (const vote of Object.values(picks)) {
    if (vote in counts) counts[vote]++;
  }
  const minCount = Math.min(...Object.values(counts));
  const leastVoted = outcomes.filter((o) => counts[o] === minCount);
  return leastVoted[Math.floor(Math.random() * leastVoted.length)];
}

export function resolveMatchPicks(playerIds, votes, match, wagers) {
  const outcomes = [match.home, 'draw', match.away];
  const baseStake = getMatchStake(match.id);
  const votedPlayers = [];
  const randomPicks = {};

  const picks = {};
  if (votes) {
    for (const [k, v] of Object.entries(votes)) {
      if (!playerIds.includes(k)) continue;
      votedPlayers.push(k);
      picks[k] = v.vote;
    }
  }

  const unvoted = playerIds.filter((k) => !votedPlayers.includes(k));
  if (unvoted.length > 0) {
    for (const k of unvoted) {
      if (wagers?.[k]?.[match.id]?.random === true) {
        const pick = outcomes[Math.floor(Math.random() * outcomes.length)];
        picks[k] = pick;
        randomPicks[k] = pick;
      }
    }
    const leastPicked = getLeastVotedOutcome(outcomes, picks);
    for (const k of unvoted) {
      if (!(k in picks)) {
        picks[k] = leastPicked;
        randomPicks[k] = leastPicked;
      }
    }
  }

  const playerStakes = {};
  for (const k of Object.keys(picks)) {
    const hasDoubleDown = wagers?.[k]?.[match.id]?.doubleDown === true;
    const multiplier = hasDoubleDown ? 2 : 1;
    playerStakes[k] = baseStake * multiplier;
  }

  return { picks, votedPlayers, randomPicks, playerStakes };
}

/**
 * Like resolveMatchPicks but uses already-saved random picks from Firebase
 * instead of generating new ones. Used for read-only score queries (e.g. MVP)
 * so results stay consistent with what was calculated and persisted.
 */
function resolveMatchPicksWithStored(playerIds, votes, match, wagers, storedRandomPicks) {
  const baseStake = getMatchStake(match.id);
  const picks = {};

  if (votes) {
    for (const [k, v] of Object.entries(votes)) {
      if (playerIds.includes(k)) picks[k] = v.vote;
    }
  }

  for (const k of playerIds) {
    if (!(k in picks)) picks[k] = storedRandomPicks[k] ?? null;
  }

  const playerStakes = {};
  for (const k of Object.keys(picks)) {
    if (picks[k] === null) continue;
    const hasDoubleDown = wagers?.[k]?.[match.id]?.doubleDown === true;
    playerStakes[k] = baseStake * (hasDoubleDown ? 2 : 1);
  }

  return { picks, playerStakes };
}

function computeDeltas(picks, playerStakes, winner) {
  const winnerEntries = Object.entries(picks).filter(([, pick]) => pick === winner);
  const loserEntries = Object.entries(picks).filter(([, pick]) => pick !== winner);

  const allWin = loserEntries.length === 0;
  const allLose = winnerEntries.length === 0;

  const totalLoserStake = loserEntries.reduce((sum, [k]) => sum + playerStakes[k], 0);
  const totalWinnerStake = winnerEntries.reduce((sum, [k]) => sum + playerStakes[k], 0);

  const deltas = {};
  for (const [k, pick] of Object.entries(picks)) {
    const isWinner = pick === winner;
    let delta;
    if (allWin || allLose) {
      delta = 0;
    } else if (isWinner) {
      delta = totalWinnerStake > 0
        ? Math.round(((playerStakes[k] / totalWinnerStake) * totalLoserStake) * 100) / 100
        : 0;
    } else {
      delta = -playerStakes[k];
    }
    deltas[k] = { delta, pick, isWinner, stake: playerStakes[k] };
  }

  if (!allWin && !allLose) {
    const totalDelta = Object.values(deltas).reduce((sum, d) => sum + d.delta, 0);
    const residual = Math.round((0 - totalDelta) * 100) / 100;
    if (residual !== 0 && winnerEntries.length > 0) {
      const [recipient] = winnerEntries
        .map(([k]) => k)
        .sort((a, b) =>
          playerStakes[b] - playerStakes[a] ||
          a.localeCompare(b),
        );
      deltas[recipient].delta = Math.round((deltas[recipient].delta + residual) * 100) / 100;
    }
  }

  return deltas;
}

function calculatePlayerPoints(players, votes, match, wagers) {
  const winner = getWinner(match);
  if (!winner) {
    logger.warn(`Match ${match.id} has no result, skipping point calculation`);
    return { votedPlayers: [], randomPicks: {}, deltas: {} };
  }

  const { picks, votedPlayers, randomPicks, playerStakes } =
    resolveMatchPicks(Object.keys(players), votes, match, wagers);

  const rawDeltas = computeDeltas(picks, playerStakes, winner);

  const deltas = {};
  for (const [k, d] of Object.entries(rawDeltas)) {
    const isAuto = k in randomPicks;
    const usedRandom = isAuto && wagers?.[k]?.[match.id]?.random === true;
    deltas[k] = { ...d, random: isAuto, usedRandom };

    const newPoints = Math.round((players[k].points + d.delta) * 100) / 100;
    players[k] = {
      ...players[k],
      matches: players[k].matches + 1,
      points: newPoints,
      ...(newPoints < 0 && { hadNegativeBalance: true }),
    };
  }

  return { votedPlayers, randomPicks, deltas };
}

const MAX_GROUP_STAGE_ID = 72;
const groupLock = new Set();
let groupUpdateQueue = Promise.resolve();

export async function updateGroupStandings(match, client = null) {
  const previous = groupUpdateQueue;
  let releaseQueue;
  groupUpdateQueue = new Promise((resolve) => {
    releaseQueue = resolve;
  });

  await previous.catch(() => {});
  try {
    return await updateGroupStandingsOnce(match, client);
  } finally {
    releaseQueue();
  }
}

async function updateGroupStandingsOnce(match, client = null) {
  if (match.id > MAX_GROUP_STAGE_ID) return;
  if (!match.hasResult || match.result == null) return;
  if (match.groupUpdated) return;
  if (groupLock.has(match.id)) return;
  groupLock.add(match.id);

  try {
    const freshMatches = await readTournamentData('matches');
    const freshMatch = freshMatches?.[match.id - 1];
    if (freshMatch?.groupUpdated) return;

    const groups = await readTournamentData('groups');
    if (!groups) return;

    let groupKey = null;
    for (const [key, teams] of Object.entries(groups)) {
      if (match.home in teams && match.away in teams) {
        groupKey = key;
        break;
      }
    }

    if (!groupKey) {
      logger.warn(`Could not find group for match ${match.id}: ${match.home} vs ${match.away}`);
      return;
    }

    const homeGoals = match.result.home;
    const awayGoals = match.result.away;
    const homeTeam = groups[groupKey][match.home];
    const awayTeam = groups[groupKey][match.away];

    const homeWon = homeGoals > awayGoals ? 1 : 0;
    const awayWon = awayGoals > homeGoals ? 1 : 0;
    const drawn = homeGoals === awayGoals ? 1 : 0;

    const updatedHome = {
      played: homeTeam.played + 1,
      won: homeTeam.won + homeWon,
      drawn: homeTeam.drawn + drawn,
      lost: homeTeam.lost + awayWon,
      for: homeTeam.for + homeGoals,
      against: homeTeam.against + awayGoals,
      goalDifference: homeTeam.goalDifference + homeGoals - awayGoals,
      points: homeTeam.points + (homeWon ? 3 : drawn ? 1 : 0),
    };

    const updatedAway = {
      played: awayTeam.played + 1,
      won: awayTeam.won + awayWon,
      drawn: awayTeam.drawn + drawn,
      lost: awayTeam.lost + homeWon,
      for: awayTeam.for + awayGoals,
      against: awayTeam.against + homeGoals,
      goalDifference: awayTeam.goalDifference + awayGoals - homeGoals,
      points: awayTeam.points + (awayWon ? 3 : drawn ? 1 : 0),
    };

    const updatedGroup = {
      ...groups[groupKey],
      [match.home]: updatedHome,
      [match.away]: updatedAway,
    };
    const alerted = await alertUnresolvedGroupTies(client, groupKey, updatedGroup);

    await finalizeGroupStandingsUpdate(
      groupKey,
      { [match.home]: updatedHome, [match.away]: updatedAway },
      match.id - 1,
      { groupUpdated: true, ...(alerted && { tieBreakerAlerted: true }) },
    );
    logger.info(`Updated group ${groupKey.toUpperCase()} standings for match ${match.id}`);
  } finally {
    groupLock.delete(match.id);
  }
}

function resolveCurses(players, curses, match, votingObj, randomPicks, deltas) {
  const matchCurses = curses[match.id];
  if (!matchCurses) return;

  const winner = getWinner(match);
  if (!winner) return;
  const key = `${match.id - 1}`;

  for (const [curserId, { target }] of Object.entries(matchCurses)) {
    if (!(curserId in players) || !(target in players)) continue;

    const matchVotes = getMatchVotes(votingObj, key, match.messageId);
    let targetVote = matchVotes?.[target]?.vote ?? null;
    if (targetVote === null) {
      targetVote = randomPicks[target] || null;
    }
    if (targetVote === null) continue;

    const targetCorrect = targetVote === winner;

    if (targetCorrect) {
      applyPointDelta(players, curserId, -CURSE_PTS);
      applyPointDelta(players, target, CURSE_PTS);
    } else {
      applyPointDelta(players, curserId, CURSE_PTS);
      applyPointDelta(players, target, -CURSE_PTS);
    }

    if (deltas[curserId]) deltas[curserId].delta += targetCorrect ? -CURSE_PTS : CURSE_PTS;
    if (deltas[target]) deltas[target].delta += targetCorrect ? CURSE_PTS : -CURSE_PTS;

    logger.info(`Curse resolved: ${curserId} ${targetCorrect ? 'lost' : 'gained'} ${CURSE_PTS} pts (target: ${target}, match: ${match.id})`);
  }
}

function applyPointDelta(players, userId, delta) {
  const newPoints = Math.round((players[userId].points + delta) * 100) / 100;
  players[userId] = {
    ...players[userId],
    points: newPoints,
    ...(newPoints < 0 && { hadNegativeBalance: true }),
  };
}
