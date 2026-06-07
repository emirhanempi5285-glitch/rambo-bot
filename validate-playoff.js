import { readFileSync } from 'node:fs';

const R32_MATCH_IDS = Array.from({ length: 16 }, (_, i) => 73 + i);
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

const TEMPLATES = [
  'templates/worldcup2026.json',
];

let allPassed = true;

for (const path of TEMPLATES) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Validating: ${path}`);
  console.log('='.repeat(60));

  const data = JSON.parse(readFileSync(path, 'utf-8'));
  const { groups, matches } = data;
  let errors = 0;

  const standings = getGroupStandings(groups);
  const groupKeys = Object.keys(standings).sort();
  console.log(`\nGroups found: ${groupKeys.map((g) => g.toUpperCase()).join(', ')} (${groupKeys.length})`);

  if (groupKeys.length !== 12) {
    console.error(`FAIL: Expected 12 groups, got ${groupKeys.length}`);
    console.log(`\n${path}: FAIL (structural)`);
    allPassed = false;
    continue;
  }

  for (const key of groupKeys) {
    const teams = standings[key];
    if (teams.length !== 4) {
      console.error(`FAIL: Group ${key.toUpperCase()} has ${teams.length} teams, expected 4`);
      errors++;
    }
  }

  const thirdPlace = getThirdPlaceRanking(standings);
  console.log(`Third-place teams: ${thirdPlace.length}`);
  if (thirdPlace.length !== 12) {
    console.error(`FAIL: Expected 12 third-place teams, got ${thirdPlace.length}`);
    errors++;
  }

  const r32 = matches.filter((m) => m.id >= 73 && m.id <= 88);
  console.log(`R32 matches found: ${r32.length}`);
  if (r32.length !== 16) {
    console.error(`FAIL: Expected 16 R32 matches (IDs 73-88), got ${r32.length}`);
    console.log(`\n${path}: FAIL (structural)`);
    allPassed = false;
    continue;
  }

  for (const m of r32) {
    for (const side of ['home', 'away']) {
      const code = m[side];
      if (code === '3rd' || /^3[A-L]+$/i.test(code)) continue;
      if (!/^[12][A-L]$/i.test(code)) {
        console.error(`FAIL: Match #${m.id} ${side} has invalid bracket code '${code}'`);
        errors++;
      }
    }
  }

  const thirdSlotCount = r32.reduce(
    (n, m) => n + (isThirdPlacePlaceholder(m.home) ? 1 : 0) + (isThirdPlacePlaceholder(m.away) ? 1 : 0),
    0,
  );
  console.log(`Third-place slots in R32: ${thirdSlotCount}`);
  if (thirdSlotCount !== 8) {
    console.error(`FAIL: Expected 8 third-place slots, got ${thirdSlotCount}`);
    errors++;
  }

  const pairs = buildBracket(matches, standings);
  console.log(`Bracket pairs generated: ${pairs.length}`);
  if (pairs.length !== 16) {
    console.error(`FAIL: Expected 16 bracket pairs, got ${pairs.length}`);
    errors++;
  }

  for (const g of groupKeys) {
    if (!resolveTeam(`1${g.toUpperCase()}`, standings)) {
      console.error(`FAIL: Could not resolve 1${g.toUpperCase()}`);
      errors++;
    }
    if (!resolveTeam(`2${g.toUpperCase()}`, standings)) {
      console.error(`FAIL: Could not resolve 2${g.toUpperCase()}`);
      errors++;
    }
  }

  const allTeamsInBracket = new Set();
  for (const p of pairs) {
    if (p.home.team) {
      allTeamsInBracket.add(p.home.team);
    } else {
      console.error(`FAIL: Match #${p.id} home (${p.home.label}) resolved to null`);
      errors++;
    }
    if (p.away.team) {
      allTeamsInBracket.add(p.away.team);
    } else {
      console.error(`FAIL: Match #${p.id} away (${p.away.label}) resolved to null`);
      errors++;
    }
  }

  console.log(`Unique teams in bracket: ${allTeamsInBracket.size}`);
  if (allTeamsInBracket.size !== 32) {
    console.error(`FAIL: Expected 32 unique teams in bracket, got ${allTeamsInBracket.size}`);
    errors++;
  }

  const duplicates = [...allTeamsInBracket].filter((t) => {
    let count = 0;
    for (const p of pairs) {
      if (p.home.team === t) count++;
      if (p.away.team === t) count++;
    }
    return count > 1;
  });
  if (duplicates.length > 0) {
    console.error(`FAIL: Duplicate teams in bracket: ${duplicates.join(', ')}`);
    errors++;
  }

  console.log('\nBracket:');
  for (const p of pairs) {
    const home = (p.home.team || 'TBD').toUpperCase();
    const away = (p.away.team || 'TBD').toUpperCase();
    console.log(`  #${p.id}  ${home.padEnd(25)} vs  ${away.padEnd(25)}  (${p.home.label} vs ${p.away.label})`);
  }

  if (errors > 0) allPassed = false;
  console.log(`\n${path}: ${errors === 0 ? 'PASS' : `FAIL (${errors} error(s))`}`);
}

console.log(`\n${'='.repeat(60)}`);
console.log(allPassed ? 'ALL VALIDATIONS PASSED' : 'SOME VALIDATIONS FAILED');
console.log('='.repeat(60));
process.exit(allPassed ? 0 : 1);
