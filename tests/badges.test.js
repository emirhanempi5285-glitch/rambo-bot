import { jest } from '@jest/globals';

jest.unstable_mockModule('../db/badges.js', () => ({
  awardBadge: jest.fn(),
}));

jest.unstable_mockModule('../utils/helper.js', () => ({
  getWinner: jest.fn(),
  getMatchDay: jest.fn(),
  getMatchVote: jest.fn(),
  getMatchVotes: jest.fn(),
}));

jest.unstable_mockModule('../utils/logger.js', () => ({
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const { awardBadge } = await import('../db/badges.js');
const helperMock = await import('../utils/helper.js');

const {
  BADGE_DEFS,
  BADGE_MAP,
  SINGLE_BADGES_DEFS,
  MILESTONE_TYPES,
  checkAndAwardBadges,
  formatBadges,
  formatBadgesDetailed,
  categorizeHighestBadges,
} = await import('../features/badges.js');

beforeEach(() => {
  jest.clearAllMocks();
  awardBadge.mockResolvedValue(true);
});

describe('BADGE_DEFS', () => {
  test('contains expected badge ids', () => {
    const ids = BADGE_DEFS.map((b) => b.id);
    // win_count
    expect(ids).toContain('sharpshooter');
    expect(ids).toContain('prediction_master');
    expect(ids).toContain('high_prophet');
    expect(ids).toContain('predictor_champion');
    expect(ids).toContain('predictor_god');
    // win_streak
    expect(ids).toContain('first_blood');
    expect(ids).toContain('mini_streak');
    expect(ids).toContain('on_fire');
    expect(ids).toContain('oracle');
    expect(ids).toContain('legendary_streak');
    expect(ids).toContain('immortal_run');
    // loss_count
    expect(ids).toContain('anti_oracle');
    expect(ids).toContain('harbinger');
    expect(ids).toContain('bane');
    expect(ids).toContain('doomsayer');
    expect(ids).toContain('reaper');
    // loss_streak
    expect(ids).toContain('facepalm');
    expect(ids).toContain('rough_patch');
    expect(ids).toContain('free_fall');
    expect(ids).toContain('comet');
    expect(ids).toContain('extinction');
    // switch_streak
    expect(ids).toContain('bounce_back');
    expect(ids).toContain('ping_pong');
    expect(ids).toContain('mood_swings');
    expect(ids).toContain('glider');
    // draw_count
    expect(ids).toContain('draw_addict');
    expect(ids).toContain('peacekeeper');
    expect(ids).toContain('diplomat');
    expect(ids).toContain('switzerland');
    // draw_win_count
    expect(ids).toContain('lucky_draw');
    expect(ids).toContain('draw_whisperer');
    expect(ids).toContain('draw_specialist');
    expect(ids).toContain('draw_master');
    expect(ids).toContain('draw_oracle');
    // draw_loss_count
    expect(ids).toContain('draw_bait');
    expect(ids).toContain('draw_copium');
    expect(ids).toContain('draw_hopeless');
    expect(ids).toContain('draw_delusion');
    // majority_count
    expect(ids).toContain('bandwagon');
    expect(ids).toContain('copycat');
    expect(ids).toContain('crowd_favorite');
    expect(ids).toContain('npc');
    // minority_count
    expect(ids).toContain('hipster');
    expect(ids).toContain('maverick');
    expect(ids).toContain('black_sheep');
    expect(ids).toContain('rebel');
    // minority_win_count
    expect(ids).toContain('brave_call');
    expect(ids).toContain('underdog');
    expect(ids).toContain('phoenix_pick');
    expect(ids).toContain('unicorn');
    // double_down_count
    expect(ids).toContain('all_in_rookie');
    expect(ids).toContain('double_trouble');
    expect(ids).toContain('high_roller');
    expect(ids).toContain('jackpot');
    // double_down_win_count
    expect(ids).toContain('clutch_player');
    expect(ids).toContain('poker_face');
    expect(ids).toContain('casino_king');
    // double_down_loss_count
    expect(ids).toContain('double_oops');
    expect(ids).toContain('broken_bankroll');
    expect(ids).toContain('penniless');
    // curse_received_count
    expect(ids).toContain('curse_magnet');
    expect(ids).toContain('jinxed');
    expect(ids).toContain('haunted');
    // curse_sent_count
    expect(ids).toContain('voodoo_doll');
    expect(ids).toContain('professional_hater');
    expect(ids).toContain('arch_nemesis');
    // curse_success_count
    expect(ids).toContain('hex_master');
    expect(ids).toContain('miraculous');
    expect(ids).toContain('dark_sorcerer');
    // curse_fail_count
    expect(ids).toContain('karma_boomerang');
    expect(ids).toContain('curse_backfire');
    expect(ids).toContain('skill_issue');
    // team_pick_count
    expect(ids).toContain('fan_club');
    expect(ids).toContain('super_fan');
    expect(ids).toContain('loyal_fan');
    // money_count
    expect(ids).toContain('bankrupt');
    expect(ids).toContain('comeback');
    // single badges
    expect(ids).toContain('perfect_day');
    expect(ids).toContain('clean_escape');
    expect(ids).toContain('friendly_fire');
    expect(ids).toContain('streak_breaker');
  });

  test('milestone badges have type and rank', () => {
    const milestoneBadge = BADGE_DEFS.find((b) => b.id === 'sharpshooter');
    expect(milestoneBadge.type).toBe('win_count');
    expect(milestoneBadge.rank).toBeDefined();
  });

  test('single badges do not have a type', () => {
    const singleBadge = BADGE_DEFS.find((b) => b.id === 'perfect_day');
    expect(singleBadge.type).toBeUndefined();
  });

  test('SINGLE_BADGES_DEFS contains exactly the single badges', () => {
    const ids = SINGLE_BADGES_DEFS.map((b) => b.id);
    expect(ids).toContain('perfect_day');
    expect(ids).toContain('clean_escape');
    expect(ids).toContain('friendly_fire');
    expect(ids).toContain('streak_breaker');
  });

  test('MILESTONE_TYPES lists all milestone category keys', () => {
    expect(MILESTONE_TYPES).toContain('win_count');
    expect(MILESTONE_TYPES).toContain('win_streak');
    expect(MILESTONE_TYPES).toContain('loss_count');
    expect(MILESTONE_TYPES).toContain('loss_streak');
    expect(MILESTONE_TYPES).toContain('switch_streak');
    expect(MILESTONE_TYPES).toContain('draw_count');
    expect(MILESTONE_TYPES).toContain('draw_win_count');
    expect(MILESTONE_TYPES).toContain('draw_loss_count');
    expect(MILESTONE_TYPES).toContain('majority_count');
    expect(MILESTONE_TYPES).toContain('minority_count');
    expect(MILESTONE_TYPES).toContain('minority_win_count');
    expect(MILESTONE_TYPES).toContain('double_down_count');
    expect(MILESTONE_TYPES).toContain('double_down_win_count');
    expect(MILESTONE_TYPES).toContain('double_down_loss_count');
    expect(MILESTONE_TYPES).toContain('curse_received_count');
    expect(MILESTONE_TYPES).toContain('curse_sent_count');
    expect(MILESTONE_TYPES).toContain('curse_success_count');
    expect(MILESTONE_TYPES).toContain('curse_fail_count');
    expect(MILESTONE_TYPES).toContain('team_pick_count');
    expect(MILESTONE_TYPES).toContain('money_count');
    expect(MILESTONE_TYPES).toHaveLength(20);
  });

  test('BADGE_MAP allows lookup by id', () => {
    expect(BADGE_MAP['sharpshooter']).toBeDefined();
    expect(BADGE_MAP['sharpshooter'].icon).toBe('🎯');
    expect(BADGE_MAP['perfect_day']).toBeDefined();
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
    expect(formatBadgesDetailed([])).toBe('*Chưa có gì cả*');
    expect(formatBadgesDetailed(null)).toBe('*Chưa có gì cả*');
  });

  test('includes badge name and desc for known badges', () => {
    const result = formatBadgesDetailed([{ id: 'first_blood' }]);
    expect(result).toContain('Máu Đầu');
    expect(result).toContain('🩸');
  });

  test('returns empty string when all badge ids are unknown', () => {
    const result = formatBadgesDetailed([{ id: 'unknown_badge' }]);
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
      existingBadges: { user1: { first_blood: { id: 'first_blood' } } },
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
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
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
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('double_trouble');
  });

  test('awards high_roller when 10+ double-downs used', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const wagers = {
      user1: Object.fromEntries(
        Array.from({ length: 10 }, (_, i) => [i + 1, { doubleDown: true }]),
      ),
    };

    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: {},
    });

    expect(result.user1?.map((b) => b.id)).toContain('high_roller');
  });

  test('awards all_in_rookie when first double-down is used', async () => {
    const match = makeMatch(1, 'Brazil', 'Arg', { home: 0, away: 1 }, '2026-06-14T10:00:00Z', 'msg1');
    const votes = makeVotes('0', 'msg1', { user1: { vote: 'Brazil' } });
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: [match],
      votes,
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

  test('awards ping_pong badge for alternating correct and wrong picks (switch_streak >= 4)', async () => {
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

  test('awards immortal_run badge for 10-win streak', async () => {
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

    expect(result.user1?.map((b) => b.id)).toContain('immortal_run');
  });

  test('awards anti_oracle at loss_count milestone rank 5', async () => {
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

  test('awards mood_swings badge for 8 alternating results', async () => {
    const pattern = [true, false, true, false, true, false, true, false]; // WLWLWLWL
    const matches = pattern.map((win, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', win ? { home: 1, away: 0 } : { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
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

    expect(result.user1?.map((b) => b.id)).toContain('mood_swings');
  });

  // ── win_count higher ranks ──────────────────────────────────────────────────

  test('awards prediction_master badge for 40 correct votes', async () => {
    const matches = Array.from({ length: 40 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 400 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: {},
    });
    expect(result.user1?.map((b) => b.id)).toContain('prediction_master');
  });

  test('awards high_prophet badge for 50 correct votes', async () => {
    const matches = Array.from({ length: 50 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 500 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { prediction_master: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('high_prophet');
  });

  test('awards predictor_champion badge for 60 correct votes', async () => {
    const matches = Array.from({ length: 60 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 600 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { high_prophet: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('predictor_champion');
  });

  test('awards predictor_god badge for 70 correct votes', async () => {
    const matches = Array.from({ length: 70 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 700 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { predictor_champion: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('predictor_god');
  });

  // ── loss_count higher ranks ─────────────────────────────────────────────────

  test('awards harbinger badge for 40 total wrong votes', async () => {
    const matches = Array.from({ length: 40 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -400 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { anti_oracle: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('harbinger');
  });

  test('awards bane badge for 50 total wrong votes', async () => {
    const matches = Array.from({ length: 50 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -500 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { harbinger: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('bane');
  });

  test('awards doomsayer badge for 60 total wrong votes', async () => {
    const matches = Array.from({ length: 60 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -600 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { bane: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('doomsayer');
  });

  test('awards reaper badge for 70 total wrong votes', async () => {
    const matches = Array.from({ length: 70 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -700 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { doomsayer: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('reaper');
  });

  // ── loss_streak higher ranks ────────────────────────────────────────────────

  test('awards comet badge for 7-loss streak', async () => {
    const matches = Array.from({ length: 7 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -70 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { free_fall: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('comet');
  });

  test('awards extinction badge for 10-loss streak', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -100 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { comet: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('extinction');
  });

  // ── switch_streak higher rank ───────────────────────────────────────────────

  test('awards glider badge for 10 alternating results', async () => {
    const pattern = [true, false, true, false, true, false, true, false, true, false];
    const matches = pattern.map((win, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', win ? { home: 1, away: 0 } : { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { mood_swings: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('glider');
  });

  // ── draw_count higher ranks ─────────────────────────────────────────────────

  test('awards peacekeeper badge for 20 draw picks', async () => {
    const matches = Array.from({ length: 20 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -200 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_addict: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('peacekeeper');
  });

  test('awards diplomat badge for 30 draw picks', async () => {
    const matches = Array.from({ length: 30 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -300 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { peacekeeper: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('diplomat');
  });

  test('awards switzerland badge for 50 draw picks', async () => {
    const matches = Array.from({ length: 50 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -500 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { diplomat: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('switzerland');
  });

  // ── draw_win_count higher ranks ─────────────────────────────────────────────

  test('awards draw_specialist badge for 10 correct draw votes', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 100 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_whisperer: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('draw_specialist');
  });

  test('awards draw_master badge for 20 correct draw votes', async () => {
    const matches = Array.from({ length: 20 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 200 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_specialist: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('draw_master');
  });

  test('awards draw_oracle badge for 30 correct draw votes', async () => {
    const matches = Array.from({ length: 30 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 300 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_master: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('draw_oracle');
  });

  // ── draw_loss_count higher ranks ────────────────────────────────────────────

  test('awards draw_copium badge for 10 wrong draw votes', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -100 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_bait: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('draw_copium');
  });

  test('awards draw_hopeless badge for 20 wrong draw votes', async () => {
    const matches = Array.from({ length: 20 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -200 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_copium: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('draw_hopeless');
  });

  test('awards draw_delusion badge for 30 wrong draw votes', async () => {
    const matches = Array.from({ length: 30 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -300 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { draw_hopeless: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('draw_delusion');
  });

  // ── majority_count higher ranks ─────────────────────────────────────────────

  test('awards copycat badge for 30 majority picks', async () => {
    const matches = Array.from({ length: 30 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: 300 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { bandwagon: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('copycat');
  });

  test('awards crowd_favorite badge for 50 majority picks', async () => {
    const matches = Array.from({ length: 50 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: 500 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { copycat: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('crowd_favorite');
  });

  test('awards npc badge for 70 majority picks', async () => {
    const matches = Array.from({ length: 70 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: 700 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { crowd_favorite: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('npc');
  });

  // ── minority_count higher ranks ─────────────────────────────────────────────

  test('awards maverick badge for 30 minority picks', async () => {
    const matches = Array.from({ length: 30 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: -300 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { hipster: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('maverick');
  });

  test('awards black_sheep badge for 40 minority picks', async () => {
    const matches = Array.from({ length: 40 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: -400 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { maverick: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('black_sheep');
  });

  test('awards rebel badge for 50 minority picks', async () => {
    const matches = Array.from({ length: 50 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: -500 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { black_sheep: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('rebel');
  });

  // ── minority_win_count higher ranks ────────────────────────────────────────

  test('awards phoenix_pick badge for 20 minority wins', async () => {
    const matches = Array.from({ length: 20 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: 200 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { underdog: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('phoenix_pick');
  });

  test('awards unicorn badge for 30 minority wins', async () => {
    const matches = Array.from({ length: 30 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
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
      players: { user1: { points: 300 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { phoenix_pick: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('unicorn');
  });

  // ── double_down_count higher rank ───────────────────────────────────────────

  test('awards jackpot badge for 20 double-downs', async () => {
    const matches = Array.from({ length: 20 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 1 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'draw' } } }]),
    );
    const wagers = { user1: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, { doubleDown: true }])) };
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: { user1: { high_roller: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('jackpot');
  });

  // ── double_down_win_count higher ranks ──────────────────────────────────────

  test('awards poker_face badge for 5 correct double-downs', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const wagers = { user1: Object.fromEntries(Array.from({ length: 5 }, (_, i) => [i + 1, { doubleDown: true }])) };
    const result = await checkAndAwardBadges({
      players: { user1: { points: 100 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: { user1: { clutch_player: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('poker_face');
  });

  test('awards casino_king badge for 10 correct double-downs', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const wagers = { user1: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { doubleDown: true }])) };
    const result = await checkAndAwardBadges({
      players: { user1: { points: 200 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: { user1: { poker_face: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('casino_king');
  });

  // ── double_down_loss_count higher ranks ─────────────────────────────────────

  test('awards broken_bankroll badge for 5 wrong double-downs', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const wagers = { user1: Object.fromEntries(Array.from({ length: 5 }, (_, i) => [i + 1, { doubleDown: true }])) };
    const result = await checkAndAwardBadges({
      players: { user1: { points: -100 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: { user1: { double_oops: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('broken_bankroll');
  });

  test('awards penniless badge for 10 wrong double-downs', async () => {
    const matches = Array.from({ length: 10 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 0, away: 1 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const wagers = { user1: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { doubleDown: true }])) };
    const result = await checkAndAwardBadges({
      players: { user1: { points: -200 } },
      completedMatches: matches,
      votes,
      wagers,
      existingBadges: { user1: { broken_bankroll: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('penniless');
  });

  // ── curse_received_count higher ranks ───────────────────────────────────────

  test('awards jinxed badge when player is cursed 7 times', async () => {
    const matches = Array.from({ length: 7 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { [`curser${i}`]: { target: 'user1' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 }, ...Object.fromEntries(matches.map((_, i) => [`curser${i}`, { points: 5 }])) },
      completedMatches: matches,
      votes: {},
      wagers: {},
      curses,
      existingBadges: { user1: { curse_magnet: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('jinxed');
  });

  test('awards haunted badge when player is cursed 15 times', async () => {
    const matches = Array.from({ length: 15 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { [`curser${i}`]: { target: 'user1' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 }, ...Object.fromEntries(matches.map((_, i) => [`curser${i}`, { points: 5 }])) },
      completedMatches: matches,
      votes: {},
      wagers: {},
      curses,
      existingBadges: { user1: { jinxed: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('haunted');
  });

  // ── curse_sent_count higher ranks ───────────────────────────────────────────

  test('awards professional_hater badge for cursing the same target 7 times', async () => {
    const matches = Array.from({ length: 7 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { user1: { target: 'target' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 }, target: { points: 0 } },
      completedMatches: matches,
      votes: {},
      wagers: {},
      curses,
      existingBadges: { user1: { voodoo_doll: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('professional_hater');
  });

  test('awards arch_nemesis badge for cursing the same target 15 times', async () => {
    const matches = Array.from({ length: 15 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { user1: { target: 'target' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 }, target: { points: 0 } },
      completedMatches: matches,
      votes: {},
      wagers: {},
      curses,
      existingBadges: { user1: { professional_hater: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('arch_nemesis');
  });

  // ── curse_success_count higher ranks ────────────────────────────────────────

  test('awards miraculous badge for 7 successful curses', async () => {
    const matches = Array.from({ length: 7 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { target: { vote: 'Arg' } } }]),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { user1: { target: 'target' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 }, target: { points: -70 } },
      completedMatches: matches,
      votes,
      wagers: {},
      curses,
      existingBadges: { user1: { hex_master: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('miraculous');
  });

  test('awards dark_sorcerer badge for 15 successful curses', async () => {
    const matches = Array.from({ length: 15 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { target: { vote: 'Arg' } } }]),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { user1: { target: 'target' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 0 }, target: { points: -150 } },
      completedMatches: matches,
      votes,
      wagers: {},
      curses,
      existingBadges: { user1: { miraculous: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('dark_sorcerer');
  });

  // ── curse_fail_count higher ranks ───────────────────────────────────────────

  test('awards curse_backfire badge for 7 backfired curses', async () => {
    const matches = Array.from({ length: 7 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { target: { vote: 'Brazil' } } }]),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { user1: { target: 'target' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -70 }, target: { points: 70 } },
      completedMatches: matches,
      votes,
      wagers: {},
      curses,
      existingBadges: { user1: { karma_boomerang: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('curse_backfire');
  });

  test('awards skill_issue badge for 15 backfired curses', async () => {
    const matches = Array.from({ length: 15 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${String(14 + (i % 16)).padStart(2, '0')}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { target: { vote: 'Brazil' } } }]),
    );
    const curses = Object.fromEntries(
      matches.map((m, i) => [i + 1, { user1: { target: 'target' } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: -150 }, target: { points: 150 } },
      completedMatches: matches,
      votes,
      wagers: {},
      curses,
      existingBadges: { user1: { curse_backfire: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('skill_issue');
  });

  // ── team_pick_count higher ranks ────────────────────────────────────────────

  test('awards super_fan badge for 5 picks on the same team', async () => {
    const matches = Array.from({ length: 5 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', `Away${i}`, { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 50 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { fan_club: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('super_fan');
  });

  test('awards loyal_fan badge for 8 picks on the same team', async () => {
    const matches = Array.from({ length: 8 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', `Away${i}`, { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );
    const result = await checkAndAwardBadges({
      players: { user1: { points: 80 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { super_fan: {} } },
    });
    expect(result.user1?.map((b) => b.id)).toContain('loyal_fan');
  });

  test('does not award milestone badge if player already has a higher rank', async () => {
    // user already has oracle (win_streak rank 5); after a 3-win streak, on_fire (rank 3) should NOT be awarded
    const matches = Array.from({ length: 3 }, (_, i) =>
      makeMatch(i + 1, 'Brazil', 'Arg', { home: 1, away: 0 }, `2026-06-${14 + i}T10:00:00Z`, `msg${i + 1}`),
    );
    const votes = Object.fromEntries(
      matches.map((m, i) => [`${i}`, { [`msg${i + 1}`]: { user1: { vote: 'Brazil' } } }]),
    );

    const result = await checkAndAwardBadges({
      players: { user1: { points: 30 } },
      completedMatches: matches,
      votes,
      wagers: {},
      existingBadges: { user1: { oracle: { id: 'oracle', type: 'win_streak', rank: 5 } } },
    });

    const ids = result.user1?.map((b) => b.id) || [];
    expect(ids).not.toContain('on_fire');
    expect(ids).not.toContain('oracle');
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

describe('categorizeHighestBadges', () => {
  test('separates single badges from milestone badges', () => {
    const storedBadges = {
      perfect_day: {},
      sharpshooter: {},
    };

    const result = categorizeHighestBadges(storedBadges);
    const singleIds = result.singleBadges.map((b) => b.id);
    const milestoneIds = result.milestoneBadges.map((b) => b.id);

    expect(singleIds).toContain('perfect_day');
    expect(milestoneIds).toContain('sharpshooter');
    expect(singleIds).not.toContain('sharpshooter');
    expect(milestoneIds).not.toContain('perfect_day');
  });

  test('returns only the highest milestone per type', () => {
    // oracle (rank 5) and legendary_streak (rank 7) are both win_streak — should keep legendary_streak
    const storedBadges = {
      oracle: {},
      legendary_streak: {},
    };

    const result = categorizeHighestBadges(storedBadges);
    const milestoneIds = result.milestoneBadges.map((b) => b.id);

    expect(milestoneIds).toContain('legendary_streak');
    expect(milestoneIds).not.toContain('oracle');
  });

  test('returns empty arrays for empty input', () => {
    const result = categorizeHighestBadges({});
    expect(result.singleBadges).toEqual([]);
    expect(result.milestoneBadges).toEqual([]);
  });

  test('ignores unknown badge ids', () => {
    const result = categorizeHighestBadges({ unknown_badge: {} });
    expect(result.singleBadges).toEqual([]);
    expect(result.milestoneBadges).toEqual([]);
  });

  test('milestone badges are sorted by MILESTONE_TYPES order', () => {
    const storedBadges = {
      facepalm: {},      // loss_streak
      first_blood: {},   // win_streak
      sharpshooter: {},  // win_count
    };

    const result = categorizeHighestBadges(storedBadges);
    const types = result.milestoneBadges.map((b) => b.type);
    const winCountIdx = MILESTONE_TYPES.indexOf('win_count');
    const winStreakIdx = MILESTONE_TYPES.indexOf('win_streak');
    const lossStreakIdx = MILESTONE_TYPES.indexOf('loss_streak');

    expect(types.indexOf('win_count')).toBeLessThan(types.indexOf('win_streak'));
    expect(winCountIdx).toBeLessThan(winStreakIdx);
    expect(winStreakIdx).toBeLessThan(lossStreakIdx);
  });

  test('handles multiple single badges', () => {
    const storedBadges = {
      perfect_day: {},
      clean_escape: {},
      friendly_fire: {},
      streak_breaker: {},
    };

    const result = categorizeHighestBadges(storedBadges);
    const singleIds = result.singleBadges.map((b) => b.id);

    expect(singleIds).toContain('perfect_day');
    expect(singleIds).toContain('clean_escape');
    expect(singleIds).toContain('friendly_fire');
    expect(singleIds).toContain('streak_breaker');
    expect(result.milestoneBadges).toEqual([]);
  });
});
