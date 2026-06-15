import { jest } from '@jest/globals';

jest.unstable_mockModule('./firebase.js', () => ({
  awardBadge: jest.fn(),
}));

jest.unstable_mockModule('./helper.js', () => ({
  getWinner: jest.fn(),
  getMatchDay: jest.fn(),
  getMatchVote: jest.fn(),
  getMatchVotes: jest.fn(),
}));

jest.unstable_mockModule('./logger.js', () => ({
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { awardBadge } = await import('./firebase.js');
const helperMock = await import('./helper.js');

const {
  BADGE_DEFS,
  checkAndAwardBadges,
  formatBadges,
  formatBadgesDetailed,
} = await import('./badges.js');

beforeEach(() => {
  jest.clearAllMocks();
  awardBadge.mockResolvedValue(true);
});

describe('BADGE_DEFS', () => {
  test('contains expected badge ids', () => {
    const ids = BADGE_DEFS.map((b) => b.id);
    expect(ids).toContain('first_blood');
    expect(ids).toContain('facepalm');
    expect(ids).toContain('lucky_draw');
    expect(ids).toContain('draw_addict');
    expect(ids).toContain('allergic_to_draws');
    expect(ids).toContain('oracle');
    expect(ids).toContain('on_fire');
    expect(ids).toContain('mini_streak');
    expect(ids).toContain('sharpshooter');
    expect(ids).toContain('draw_whisperer');
    expect(ids).toContain('legendary_streak');
    expect(ids).toContain('brave_call');
    expect(ids).toContain('hipster');
    expect(ids).toContain('bandwagon');
    expect(ids).toContain('fan_club');
    expect(ids).toContain('bounce_back');
    expect(ids).toContain('all_in_rookie');
    expect(ids).toContain('clutch_player');
    expect(ids).toContain('double_oops');
    expect(ids).toContain('hex_master');
    expect(ids).toContain('karma_boomerang');
    expect(ids).toContain('curse_magnet');
    expect(ids).toContain('clean_escape');
    expect(ids).toContain('voodoo_doll');
    expect(ids).toContain('friendly_fire');
    expect(ids).toContain('high_roller');
    expect(ids).toContain('rough_patch');
    expect(ids).toContain('free_fall');
    expect(ids).toContain('anti_oracle');
    expect(ids).toContain('draw_bait');
    expect(ids).toContain('homebody');
    expect(ids).toContain('tourist');
    expect(ids).toContain('ping_pong');
    expect(ids).toContain('coin_tosser');
    expect(ids).toContain('bankrupt');
  });
});

describe('formatBadges', () => {
  test('returns empty string when no badges', () => {
    expect(formatBadges({})).toBe('');
    expect(formatBadges(null)).toBe('');
  });

  test('returns icons for known badges', () => {
    const result = formatBadges({ first_blood: true, oracle: true });
    expect(result).toContain('🩸');
    expect(result).toContain('🔮');
  });

  test('ignores unknown badge ids', () => {
    const result = formatBadges({ unknown_badge: true });
    expect(result).toBe('');
  });
});

describe('formatBadgesDetailed', () => {
  test('returns placeholder when no badges', () => {
    expect(formatBadgesDetailed({})).toBe('*Chưa có gì cả*');
    expect(formatBadgesDetailed(null)).toBe('*Chưa có gì cả*');
  });

  test('includes badge name and desc for known badges', () => {
    const result = formatBadgesDetailed({ first_blood: true });
    expect(result).toContain('Máu Đầu');
    expect(result).toContain('🩸');
  });

  test('returns empty string when all badge ids are unknown', () => {
    const result = formatBadgesDetailed({ unknown_badge: true });
    expect(result).toBe('');
  });
});

describe('checkAndAwardBadges', () => {
  const makeMatch = (id, home, away, result, date = '2026-06-14T17:00:00Z', messageId = `msg${id}`) => ({
    id,
    home,
    away,
    result,
    date,
    messageId,
  });

  const makeVotes = (matchIndex, messageId, userVotes) => ({
    [matchIndex]: { [messageId]: userVotes },
  });

  beforeEach(() => {
    helperMock.getWinner.mockImplementation((match) => {
      if (!match.result) return null;
      if (match.result.home > match.result.away) return match.home;
      if (match.result.home < match.result.away) return match.away;
      return 'draw';
    });

    helperMock.getMatchVote.mockImplementation((votes, key, messageId, userId) => {
      if (!votes || !(key in votes) || !messageId || !(messageId in votes[key])) return null;
      return votes[key][messageId]?.[userId]?.vote ?? null;
    });

    helperMock.getMatchVotes.mockImplementation((votes, key, messageId) => {
      if (!votes || !(key in votes) || !messageId || !(messageId in votes[key])) return null;
      return votes[key][messageId] || null;
    });

    helperMock.getMatchDay.mockImplementation((dateStr) => {
      return new Date(dateStr).toISOString().slice(0, 10);
    });
  });

  test('awards first_blood badge on first correct vote', async () => {
    const match = makeMatch(1, 'Brazil', 'Argentina', { home: 2, away: 1 });
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'Brazil' } });

    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: [match],
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1).toBeDefined();
    expect(result.user1.map((b) => b.id)).toContain('first_blood');
  });

  test('awards facepalm badge on first wrong vote', async () => {
    const match = makeMatch(1, 'Brazil', 'Argentina', { home: 0, away: 1 });
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'Brazil' } });

    const result = await checkAndAwardBadges({
      players: { user1: { points: -10 } },
      completedMatches: [match],
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('facepalm');
  });

  test('does not re-award existing badge', async () => {
    const match = makeMatch(1, 'Brazil', 'Argentina', { home: 2, away: 1 });
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'Brazil' } });

    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: [match],
      votes,
      wagers: {},
      existingBadges: { user1: { first_blood: true } },
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).not.toContain('first_blood');
  });

  test('awards bankrupt badge when points < 0', async () => {
    const result = await checkAndAwardBadges({
      players: { user1: { points: -5 } },
      completedMatches: [],
      votes: {},
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('bankrupt');
  });

  test('awards comeback badge when positive after negative balance', async () => {
    const result = await checkAndAwardBadges({
      players: { user1: { points: 5, hadNegativeBalance: true } },
      completedMatches: [],
      votes: {},
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('comeback');
  });

  test('awards on_fire badge for 3-win streak', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-15T10:00:00Z', 'msg2'),
      makeMatch(3, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-16T10:00:00Z', 'msg3'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'Brazil' } } },
      '2': { 'msg3': { user1: { vote: 'Brazil' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('on_fire');
  });

  test('awards mini_streak badge for 2-win streak', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'France', 'Spain', { home: 1, away: 0 }, '2026-06-15T10:00:00Z', 'msg2'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'France' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 20 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('mini_streak');
  });

  test('awards oracle badge for 5-win streak', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).toContain('oracle');
  });

  test('awards double_trouble when 5+ double-downs used', async () => {
    const wagers = {
      user1: {
        1: { doubleDown: true },
        2: { doubleDown: true },
        3: { doubleDown: true },
        4: { doubleDown: true },
        5: { doubleDown: true },
      },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: [],
      votes: {},
      wagers,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('double_trouble');
  });

  test('awards high_roller when 10+ double-downs used', async () => {
    const wagers = {
      user1: Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [i + 1, { doubleDown: true }]),
      ),
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: [],
      votes: {},
      wagers,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('high_roller');
  });

  test('awards all_in_rookie when first double-down is used', async () => {
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: [],
      votes: {},
      wagers: { user1: { 1: { doubleDown: true } } },
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('all_in_rookie');
  });

  test('awards double_oops badge for a wrong double-down', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 0, away: 1 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'Brazil' } });
    const wagers = { user1: { 1: { doubleDown: true } } };

    const result = await checkAndAwardBadges({
      players: { user1: { points: -20 } },
      completedMatches: [match],
      votes,
      wagers,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('double_oops');
  });

  test('awards clutch_player badge for 3 correct double-downs', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const wagers = {
      user1: {
        1: { doubleDown: true },
        2: { doubleDown: true },
        3: { doubleDown: true },
      },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 60 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('clutch_player');
  });

  test('awards sharpshooter badge for 10 correct votes', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 100 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('sharpshooter');
  });

  test('awards draw_whisperer badge for 3 correct draw votes', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('draw_whisperer');
  });

  test('awards lucky_draw badge for 1 correct draw vote', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 1 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'draw' } });

    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: [match],
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('lucky_draw');
  });

  test('awards draw_bait badge for 3 wrong draw votes', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: -30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('draw_bait');
  });

  test('awards draw_addict badge for 5 draw picks', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: -50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('draw_addict');
  });

  test('awards allergic_to_draws badge for 10 non-draw picks', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 100 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('allergic_to_draws');
  });

  test('awards homebody badge for 5 home-team picks', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, `Home${i}`, `Away${i}`, { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: m.home } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('homebody');
  });

  test('awards tourist badge for 5 away-team picks', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, `Home${i}`, `Away${i}`, { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: m.away } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('tourist');
  });

  test('awards fan_club badge for 3 picks on the same team', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', `Away${i}`, { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('fan_club');
  });

  test('awards legendary_streak badge for 7-win streak', async () => {
    const matches = Array.from({ length: 7 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 70 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('legendary_streak');
  });

  test('awards free_fall badge for 5-loss streak', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: -50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('free_fall');
  });

  test('awards anti_oracle badge for 5 total wrong votes', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: -50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('anti_oracle');
  });

  test('awards rough_patch badge for 3-loss streak', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 0, away: 1 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'France', 'Spain', { home: 0, away: 1 }, '2026-06-15T10:00:00Z', 'msg2'),
      makeMatch(3, 'England', 'Germany', { home: 0, away: 1 }, '2026-06-16T10:00:00Z', 'msg3'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'France' } } },
      '2': { 'msg3': { user1: { vote: 'England' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: -30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('rough_patch');
  });

  test('awards bounce_back badge for correct vote after a miss', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 0, away: 1 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'France', 'Spain', { home: 1, away: 0 }, '2026-06-15T10:00:00Z', 'msg2'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'France' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('bounce_back');
  });

  test('awards ping_pong badge for alternating correct and wrong picks', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'France', 'Spain', { home: 0, away: 1 }, '2026-06-15T10:00:00Z', 'msg2'),
      makeMatch(3, 'England', 'Germany', { home: 1, away: 0 }, '2026-06-16T10:00:00Z', 'msg3'),
      makeMatch(4, 'Japan', 'Korea', { home: 0, away: 1 }, '2026-06-17T10:00:00Z', 'msg4'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'France' } } },
      '2': { 'msg3': { user1: { vote: 'England' } } },
      '3': { 'msg4': { user1: { vote: 'Japan' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('ping_pong');
  });

  test('awards coin_tosser badge for 5 correct and 5 wrong picks', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: i < 5 ? 1 : 0, away: i < 5 ? 0 : 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('coin_tosser');
  });

  test('awards streak_breaker badge', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-15T10:00:00Z', 'msg2'),
      makeMatch(3, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-16T10:00:00Z', 'msg3'),
      makeMatch(4, 'Brazil', 'Arg', { home: 0, away: 1 }, '2026-06-17T10:00:00Z', 'msg4'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'Brazil' } } },
      '2': { 'msg3': { user1: { vote: 'Brazil' } } },
      '3': { 'msg4': { user1: { vote: 'Brazil' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).toContain('streak_breaker');
  });

  test('awards perfect_day when all matches in a day are correct', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
      makeMatch(2, 'France', 'Spain', { home: 2, away: 1 }, '2026-06-14T14:00:00Z', 'msg2'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
      '1': { 'msg2': { user1: { vote: 'France' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 20 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).toContain('perfect_day');
  });

  test('does not award perfect_day for single-match days', async () => {
    const matches = [
      makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
    ];
    const votes = {
      '0': { 'msg1': { user1: { vote: 'Brazil' } } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).not.toContain('perfect_day');
  });

  test('awards underdog badge for 3 minority wins', async () => {
    const makeMinoritySetup = (matchIdx, msgId, winner, userVote, otherVotes) => {
      const voteMap = { user1: { vote: userVote } };
      for (const [uid, v] of Object.entries(otherVotes)) {
        voteMap[uid] = { vote: v };
      }
      return { matchIdx, msgId, voteMap, winner };
    };

    const scenarios = [
      makeMinoritySetup('0', 'msg1', 'Brazil', 'Brazil', { u2: 'Arg', u3: 'Arg', u4: 'Arg' }),
      makeMinoritySetup('1', 'msg2', 'France', 'France', { u2: 'Spain', u3: 'Spain', u4: 'Spain' }),
      makeMinoritySetup('2', 'msg3', 'England', 'England', { u2: 'draw', u3: 'draw', u4: 'draw' }),
    ];

    const matches = scenarios.map((s, i) => {
      const [home, ...rest] = s.winner === 'draw' ? ['England', 'Germany'] : [s.winner, 'Opponent'];
      return makeMatch(i + 1, home, rest[0], { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, s.msgId);
    });

    const votes = {};
    for (const s of scenarios) {
      votes[s.matchIdx] = { [s.msgId]: s.voteMap };
    }

    const result = await checkAndAwardBadges({
      players: { user1: { points: 30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).toContain('underdog');
  });

  test('awards brave_call badge for 1 minority win', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', {
      user1: { vote: 'Brazil' },
      u2: { vote: 'Arg' },
      u3: { vote: 'Arg' },
      u4: { vote: 'Arg' },
    });

    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: [match],
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('brave_call');
  });

  test('awards hipster badge for 5 minority picks', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, {
        [`msg${i + 1}`]: {
          user1: { vote: 'Brazil' },
          u2: { vote: 'Arg' },
          u3: { vote: 'Arg' },
          u4: { vote: 'Arg' },
        },
      }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: -50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('hipster');
  });

  test('awards bandwagon badge for 5 majority picks', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, {
        [`msg${i + 1}`]: {
          user1: { vote: 'Brazil' },
          u2: { vote: 'Brazil' },
          u3: { vote: 'Brazil' },
          u4: { vote: 'Arg' },
        },
      }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('bandwagon');
  });

  test('does not award bandwagon for solo votes', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id) || []).not.toContain('bandwagon');
  });

  test('awards hex_master badge when curse target is wrong', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', { target: { vote: 'Arg' } });
    const curses = { 1: { user1: { target: 'target' } } };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 5 }, target: { points: -5 } },
      completedMatches: [match],
      votes,
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('hex_master');
  });

  test('awards hex_master badge when random curse target pick is wrong', async () => {
    const match = {
      ...makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1'),
      randomPicks: { target: 'Arg' },
    };
    const curses = { 1: { user1: { target: 'target' } } };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 5 }, target: { points: -5 } },
      completedMatches: [match],
      votes: {},
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('hex_master');
  });

  test('awards karma_boomerang badge when curse target is correct', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', { target: { vote: 'Brazil' } });
    const curses = { 1: { user1: { target: 'target' } } };

    const result = await checkAndAwardBadges({
      players: { user1: { points: -5 }, target: { points: 5 } },
      completedMatches: [match],
      votes,
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('karma_boomerang');
  });

  test('awards clean_escape badge when cursed player predicts correctly', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'Brazil' } });
    const curses = { 1: { curser: { target: 'user1' } } };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 5 }, curser: { points: -5 } },
      completedMatches: [match],
      votes,
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('clean_escape');
  });

  test('awards curse_magnet badge when player is cursed 3 times', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Arg' } } }]),
    );
    const curses = {
      1: { curser1: { target: 'user1' } },
      2: { curser2: { target: 'user1' } },
      3: { curser3: { target: 'user1' } },
    };

    const result = await checkAndAwardBadges({
      players: {
        user1: { points: -15 },
        curser1: { points: 5 },
        curser2: { points: 5 },
        curser3: { points: 5 },
      },
      completedMatches: matches,
      votes,
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('curse_magnet');
  });

  test('awards curse_magnet badge even when cursed player did not vote', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const curses = {
      1: { curser1: { target: 'user1' } },
      2: { curser2: { target: 'user1' } },
      3: { curser3: { target: 'user1' } },
    };

    const result = await checkAndAwardBadges({
      players: {
        user1: { points: -15 },
        curser1: { points: 5 },
        curser2: { points: 5 },
        curser3: { points: 5 },
      },
      completedMatches: matches,
      votes: {},
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('curse_magnet');
  });

  test('awards voodoo_doll badge for cursing the same target 3 times', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { target: { vote: 'Arg' } } }]),
    );
    const curses = {
      1: { user1: { target: 'target' } },
      2: { user1: { target: 'target' } },
      3: { user1: { target: 'target' } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 15 }, target: { points: -15 } },
      completedMatches: matches,
      votes,
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('voodoo_doll');
  });

  test('awards voodoo_doll badge even when target did not vote', async () => {
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const curses = {
      1: { user1: { target: 'target' } },
      2: { user1: { target: 'target' } },
      3: { user1: { target: 'target' } },
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 15 }, target: { points: -15 } },
      completedMatches: matches,
      votes: {},
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('voodoo_doll');
  });

  test('awards friendly_fire badge when cursing someone with the same pick', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 1, away: 0 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', {
      user1: { vote: 'Brazil' },
      target: { vote: 'Brazil' },
    });
    const curses = { 1: { user1: { target: 'target' } } };

    const result = await checkAndAwardBadges({
      players: { user1: { points: -5 }, target: { points: 5 } },
      completedMatches: [match],
      votes,
      wagers: {},
      curses,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('friendly_fire');
  });

  test('returns empty object when no badges earned', async () => {
    const result = await checkAndAwardBadges({
      players: { user1: { points: 10 } },
      completedMatches: [],
      votes: {},
      wagers: {},
      existingBadges: {},
    });

    expect(result).toEqual({});
  });

  test('handles awardBadge returning false (already awarded externally)', async () => {
    awardBadge.mockResolvedValue(false);
    const result = await checkAndAwardBadges({
      players: { user1: { points: -5 } },
      completedMatches: [],
      votes: {},
      wagers: {},
      existingBadges: {},
    });

    expect(result).toEqual({});
  });
});
