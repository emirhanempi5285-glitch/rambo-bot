import { beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

process.env.AUDITED_USERS = 'admin';

jest.unstable_mockModule('../db/curses.js', () => ({
  readCurses: jest.fn(),
}));
jest.unstable_mockModule('../db/matches.js', () => ({
  updateMatchResult: jest.fn(),
  updateMatch: jest.fn(),
  readTournamentData: jest.fn(),
}));
jest.unstable_mockModule('../db/players.js', () => ({
  readPlayers: jest.fn(),
}));
jest.unstable_mockModule('../db/votes.js', () => ({
  readMatchVotes: jest.fn(),
}));

jest.unstable_mockModule('../jobs/calculator.js', () => ({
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

jest.unstable_mockModule('../features/flavor.js', () => ({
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
let flavorMock;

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
    const matchesMock = await import('../db/matches.js');
    const playersMock = await import('../db/players.js');
    const votesMock = await import('../db/votes.js');
    const cursesMock = await import('../db/curses.js');
    firebaseMock = { ...matchesMock, ...playersMock, ...votesMock, ...cursesMock };
    footballMock = await import('../jobs/calculator.js');
    flavorMock = await import('../features/flavor.js');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    firebaseMock.readCurses.mockResolvedValue({});
    firebaseMock.readPlayers.mockResolvedValue(null);
    firebaseMock.readMatchVotes.mockResolvedValue(null);
    flavorMock.pickLine.mockResolvedValue('');
    footballMock.calculateMatches.mockResolvedValue({});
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

  test('returns result and breakdown together without stadium or match id fields', async () => {
    const match = { id: 1, home: 'A', away: 'B', messageId: 'msg1', date: oldDate, location: 'Stadium' };
    firebaseMock.readTournamentData
      .mockResolvedValueOnce([match])
      .mockResolvedValueOnce([match]);
    firebaseMock.updateMatchResult.mockResolvedValue({ success: true, match });
    footballMock.calculateMatches.mockResolvedValue({
      1: {
        u1: { pick: 'A', delta: 10, isWinner: true },
        u2: { pick: 'B', delta: -10, isWinner: false },
      },
    });
    flavorMock.pickLine.mockResolvedValue('roast line');

    const interaction = makeInteraction({ matchId: 1, homeScore: 2, awayScore: 1 });
    interaction.client.cachedUsers = {
      u1: { nickname: 'Alice' },
      u2: { nickname: 'Bob' },
    };

    await execute(interaction);

    const [reply] = interaction.editReply.mock.calls.at(-1);
    expect(reply.embeds[0].description).toContain('**A** 2 - 1 **B**');
    expect(reply.embeds[0].description).toContain('**💰 Sổ sách**');
    expect(reply.embeds[0].description).toContain('**Alice**');
    expect(reply.embeds[0].description).toContain('**Bob**');
    expect(reply.embeds[0].description).toContain('roast line');
    expect(reply.embeds[0].description).not.toContain('Stadium');
    expect(reply.embeds[0].description).not.toContain('Match ID');
    expect(interaction.followUp).not.toHaveBeenCalled();
  });

  test('post-result standings include all players with flavor only for first and last', async () => {
    const match = { id: 1, home: 'A', away: 'B', messageId: 'msg1', date: oldDate, location: 'Stadium' };
    firebaseMock.readTournamentData
      .mockResolvedValueOnce([match])
      .mockResolvedValueOnce([match]);
    firebaseMock.updateMatchResult.mockResolvedValue({ success: true, match });
    firebaseMock.readPlayers.mockResolvedValue({
      u1: { points: 30 },
      u2: { points: 20 },
      u3: { points: 10 },
    });
    flavorMock.pickLine
      .mockResolvedValueOnce('đang ngồi mâm trên')
      .mockResolvedValueOnce('đội sổ rồi');

    const interaction = makeInteraction({ matchId: 1, homeScore: 2, awayScore: 1 });
    interaction.client.cachedUsers = {
      u1: { nickname: 'Alice' },
      u2: { nickname: 'Bob' },
      u3: { nickname: 'Carol' },
    };

    await execute(interaction);

    const [standings] = interaction.followUp.mock.calls[0];
    expect(standings.embeds[0].description).toContain('👑 **Alice** đang ngồi mâm trên');
    expect(standings.embeds[0].description).toContain('**#2 Bob**');
    expect(standings.embeds[0].description).toContain('💀 **Carol** đội sổ rồi');
    expect(standings.embeds[0].description).not.toContain('**Bob** đang ngồi mâm trên');
    expect(standings.embeds[0].description).not.toContain('**Bob** đội sổ rồi');
    expect(flavorMock.pickLine).toHaveBeenCalledTimes(2);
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
