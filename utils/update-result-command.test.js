import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

process.env.AUDITED_USERS = 'admin';

jest.unstable_mockModule('../utils/firebase.js', () => ({
  updateMatchResult: jest.fn(),
  updateMatch: jest.fn(),
  readPlayers: jest.fn(),
  readMatchVotes: jest.fn(),
  readTournamentData: jest.fn(),
  readCurses: jest.fn(),
}));

jest.unstable_mockModule('../utils/football.js', () => ({
  calculateMatches: jest.fn().mockResolvedValue({}),
  updateGroupStandings: jest.fn().mockResolvedValue(),
  resolveAndAnnounceKnockouts: jest.fn().mockResolvedValue(),
  CURSE_PTS: 5,
}));

jest.unstable_mockModule('../utils/helper.js', () => ({
  getWinner: jest.fn((match) => {
    if (!match.result) return null;
    if (match.result.home > match.result.away) return match.home;
    if (match.result.home < match.result.away) return match.away;
    return 'draw';
  }),
  VND_FORMATTER: new Intl.NumberFormat('vi-VN'),
}));

jest.unstable_mockModule('../utils/command.js', () => ({
  withErrorHandler: (fn) => fn,
}));

jest.unstable_mockModule('../utils/flavor.js', () => ({
  pickLine: jest.fn().mockResolvedValue(''),
}));

jest.unstable_mockModule('../utils/logger.js', () => ({
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.unstable_mockModule('discord.js', () => ({
  SlashCommandBuilder: jest.fn().mockImplementation(() => {
    const optionBuilder = {
      setName: jest.fn().mockReturnThis(),
      setDescription: jest.fn().mockReturnThis(),
      setRequired: jest.fn().mockReturnThis(),
      setMinValue: jest.fn().mockReturnThis(),
      setMaxValue: jest.fn().mockReturnThis(),
      addChoices: jest.fn().mockReturnThis(),
    };
    const builder = {
      setName: jest.fn().mockReturnThis(),
      setDescription: jest.fn().mockReturnThis(),
      addIntegerOption: jest.fn((fn) => {
        fn(optionBuilder);
        return builder;
      }),
      addStringOption: jest.fn((fn) => {
        fn(optionBuilder);
        return builder;
      }),
    };
    return builder;
  }),
  EmbedBuilder: jest.fn().mockImplementation(() => ({
    title: null,
    description: null,
    setTitle: jest.fn(function setTitle(title) {
      this.title = title;
      return this;
    }),
    setDescription: jest.fn(function setDescription(description) {
      this.description = description;
      return this;
    }),
    setColor: jest.fn().mockReturnThis(),
    addFields: jest.fn().mockReturnThis(),
    setFooter: jest.fn().mockReturnThis(),
    setTimestamp: jest.fn().mockReturnThis(),
  })),
  MessageFlags: { Ephemeral: 64 },
}));

let execute;
let firebaseMock;
let footballMock;

const oldDate = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

function makeInteraction({ matchId, homeScore, awayScore, advancingTeam }) {
  const values = {
    'match-id': matchId,
    'home-score': homeScore,
    'away-score': awayScore,
    'advancing-team': advancingTeam,
  };

  return {
    user: { id: 'admin', displayName: 'Admin' },
    options: {
      get: jest.fn((name) => values[name] == null ? undefined : { value: values[name] }),
    },
    client: { cachedUsers: {} },
    deferReply: jest.fn().mockResolvedValue(),
    editReply: jest.fn().mockResolvedValue(),
    followUp: jest.fn().mockResolvedValue(),
  };
}

describe('/update-result advancing-team validation', () => {
  beforeAll(async () => {
    ({ execute } = await import('../commands/update-result.js'));
    firebaseMock = await import('../utils/firebase.js');
    footballMock = await import('../utils/football.js');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    firebaseMock.readCurses.mockResolvedValue({});
    firebaseMock.readPlayers.mockResolvedValue(null);
    firebaseMock.readMatchVotes.mockResolvedValue(null);
  });

  test('rejects advancing-team for group-stage matches before writing the result', async () => {
    const match = { id: 1, home: 'A', away: 'B', messageId: 'msg1', date: oldDate, location: 'Stadium' };
    firebaseMock.readTournamentData.mockResolvedValueOnce([match]);

    const interaction = makeInteraction({ matchId: 1, homeScore: 1, awayScore: 1, advancingTeam: 'home' });
    await execute(interaction);

    expect(firebaseMock.updateMatchResult).not.toHaveBeenCalled();
    expect(firebaseMock.updateMatch).not.toHaveBeenCalled();
    const [reply] = interaction.editReply.mock.calls[0];
    expect(reply.embeds[0].title).toContain('Không cần đội đi tiếp');
  });

  test('rejects drawn knockout results without advancing-team before writing the result', async () => {
    const match = { id: 73, home: 'A', away: 'B', messageId: 'msg73', date: oldDate, location: 'Stadium' };
    firebaseMock.readTournamentData.mockResolvedValueOnce(Array(72).fill(null).concat(match));

    const interaction = makeInteraction({ matchId: 73, homeScore: 1, awayScore: 1 });
    await execute(interaction);

    expect(firebaseMock.updateMatchResult).not.toHaveBeenCalled();
    expect(firebaseMock.updateMatch).not.toHaveBeenCalled();
    const [reply] = interaction.editReply.mock.calls[0];
    expect(reply.embeds[0].title).toContain('Cần đội đi tiếp');
  });

  test('rejects advancing-team for knockout matches that are not drawn', async () => {
    const match = { id: 73, home: 'A', away: 'B', messageId: 'msg73', date: oldDate, location: 'Stadium' };
    firebaseMock.readTournamentData.mockResolvedValueOnce(Array(72).fill(null).concat(match));

    const interaction = makeInteraction({ matchId: 73, homeScore: 2, awayScore: 1, advancingTeam: 'away' });
    await execute(interaction);

    expect(firebaseMock.updateMatchResult).not.toHaveBeenCalled();
    expect(firebaseMock.updateMatch).not.toHaveBeenCalled();
    const [reply] = interaction.editReply.mock.calls[0];
    expect(reply.embeds[0].description).toContain('Chỉ chọn `advancing-team` khi tỉ số hoà');
  });

  test('stores selected advancing team for drawn knockout results', async () => {
    const match = { id: 73, home: 'A', away: 'B', messageId: 'msg73', date: oldDate, location: 'Stadium' };
    const matches = Array(72).fill(null).concat(match);
    firebaseMock.readTournamentData
      .mockResolvedValueOnce(matches)
      .mockResolvedValueOnce(matches);
    firebaseMock.updateMatchResult.mockResolvedValue({ success: true, match });

    const interaction = makeInteraction({ matchId: 73, homeScore: 1, awayScore: 1, advancingTeam: 'away' });
    await execute(interaction);

    expect(firebaseMock.updateMatchResult).toHaveBeenCalledWith(72, 1, 1, { advancingTeam: 'B' });
    expect(firebaseMock.updateMatch).not.toHaveBeenCalledWith(72, { advancingTeam: 'B' });
    expect(footballMock.calculateMatches).toHaveBeenCalledWith([
      expect.objectContaining({ advancingTeam: 'B', result: { home: 1, away: 1 } }),
    ], interaction.client);
  });

  test('can fill missing advancing team when a drawn knockout result already exists', async () => {
    const match = {
      id: 73,
      home: 'A',
      away: 'B',
      messageId: 'msg73',
      date: oldDate,
      location: 'Stadium',
      hasResult: true,
      result: { home: 1, away: 1 },
    };
    const matches = Array(72).fill(null).concat(match);
    firebaseMock.readTournamentData
      .mockResolvedValueOnce(matches)
      .mockResolvedValueOnce(matches);
    firebaseMock.updateMatchResult.mockResolvedValue({ success: false, error: 'already_exists', match });

    const interaction = makeInteraction({ matchId: 73, homeScore: 1, awayScore: 1, advancingTeam: 'away' });
    await execute(interaction);

    expect(firebaseMock.updateMatch).toHaveBeenCalledWith(72, { advancingTeam: 'B' });
    expect(footballMock.resolveAndAnnounceKnockouts).toHaveBeenCalledWith(interaction.client, matches);
    const [reply] = interaction.editReply.mock.calls[0];
    expect(reply.embeds[0].title).toContain('Đã cập nhật đội đi tiếp');
  });
});
