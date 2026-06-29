import { afterEach, beforeAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

jest.unstable_mockModule('../db/_client.js', () => ({
  db: {},
  cachedRead: jest.fn(),
  clearCache: jest.fn(),
}));

jest.unstable_mockModule('../db/groups.js', () => ({
  readGroups: jest.fn(),
  updateGroupTeamRankFields: jest.fn(),
}));
jest.unstable_mockModule('../db/matches.js', () => ({
  updateMatchVote: jest.fn(),
  readTournamentData: jest.fn(),
}));
jest.unstable_mockModule('../db/players.js', () => ({
  readPlayers: jest.fn(),
}));
jest.unstable_mockModule('../db/votes.js', () => ({
  updateMatchVote: jest.fn(),
  readMatchVotes: jest.fn(),
  incrementVoteChange: jest.fn(),
}));
jest.unstable_mockModule('../db/wagers.js', () => ({
  removePlayerWager: jest.fn(),
  readUserWagers: jest.fn(),
}));

jest.unstable_mockModule('../utils/helper.js', () => ({
  buildPollEmbedUpdate: jest.fn(),
}));

jest.unstable_mockModule('../commands/random.js', () => ({
  handleRandomButton: jest.fn(),
}));

jest.unstable_mockModule('../features/flavor.js', () => ({
  pickLine: jest.fn(),
}));

jest.unstable_mockModule('../utils/command.js', () => ({
  getChannelId: jest.fn(),
}));

jest.unstable_mockModule('../jobs/calculator.js', () => ({
  resolveAndAnnounceKnockouts: jest.fn().mockResolvedValue(),
}));

jest.unstable_mockModule('../utils/logger.js', () => ({
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.unstable_mockModule('discord.js', () => ({
  Events: { InteractionCreate: 'interactionCreate' },
  EmbedBuilder: jest.fn().mockImplementation(() => ({
    setDescription: jest.fn().mockReturnThis(),
    setColor: jest.fn().mockReturnThis(),
  })),
  MessageFlags: { Ephemeral: 64 },
}));

let execute;
let firebaseMock;
let footballMock;

function makeTieBreakerInteraction({ userId = 'admin', customId = 'tiebreak|a|1', value = '1,0', components = [] } = {}) {
  return {
    isStringSelectMenu: jest.fn().mockReturnValue(true),
    customId,
    values: [value],
    user: { id: userId, toString: () => '@admin' },
    client: { channels: { fetch: jest.fn() } },
    deferReply: jest.fn().mockResolvedValue(),
    editReply: jest.fn().mockResolvedValue(),
    reply: jest.fn().mockResolvedValue(),
    message: {
      components,
      edit: jest.fn().mockResolvedValue(),
    },
  };
}

describe('interaction-create tie-breaker select', () => {
  beforeAll(async () => {
    ({ execute } = await import('../events/interaction-create.js'));
    const matchesMock = await import('../db/matches.js');
    const groupsMock = await import('../db/groups.js');
    firebaseMock = { ...matchesMock, ...groupsMock };
    footballMock = await import('../jobs/calculator.js');
  });

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.AUDITED_USERS = 'admin';
  });

  afterEach(() => {
    delete process.env.AUDITED_USERS;
  });

  test('writes manualRank values for the selected final order', async () => {
    const groups = {
      a: {
        Brazil: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7 },
        Argentina: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7 },
        Croatia: { played: 3, won: 1, drawn: 0, lost: 2, for: 2, against: 4, goalDifference: -2, points: 3 },
        Japan: { played: 3, won: 0, drawn: 0, lost: 3, for: 1, against: 5, goalDifference: -4, points: 0 },
      },
    };
    const matches = [{ id: 73, home: '1A', away: '2B' }];
    firebaseMock.readTournamentData.mockResolvedValue(matches);
    firebaseMock.readGroups.mockResolvedValue(groups);
    firebaseMock.updateGroupTeamRankFields.mockResolvedValue();

    const interaction = makeTieBreakerInteraction({ value: '1,0' });
    await execute(interaction);

    expect(interaction.deferReply).toHaveBeenCalledWith({ flags: 64 });
    expect(firebaseMock.updateGroupTeamRankFields).toHaveBeenCalledWith([
      { groupKey: 'a', teamName: 'Argentina', field: 'manualRank', value: 1 },
      { groupKey: 'a', teamName: 'Brazil', field: 'manualRank', value: 2 },
    ]);
    expect(interaction.message.edit).toHaveBeenCalledWith(expect.objectContaining({ components: [] }));
    expect(footballMock.resolveAndAnnounceKnockouts).toHaveBeenCalledWith(interaction.client, matches);
    expect(interaction.editReply).toHaveBeenCalledWith(expect.stringContaining('Đã chốt Group A'));
  });

  test('only removes the dropdown that was used when multiple tie blocks exist', async () => {
    const remainingRow = { components: [{ customId: 'tiebreak|a|3' }] };
    const groups = {
      a: {
        Brazil: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7 },
        Argentina: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7 },
        Croatia: { played: 3, won: 0, drawn: 1, lost: 2, for: 1, against: 4, goalDifference: -3, points: 1 },
        Japan: { played: 3, won: 0, drawn: 1, lost: 2, for: 1, against: 4, goalDifference: -3, points: 1 },
      },
    };
    firebaseMock.readGroups.mockResolvedValue(groups);
    firebaseMock.readTournamentData.mockResolvedValue([]);
    firebaseMock.updateGroupTeamRankFields.mockResolvedValue();

    const interaction = makeTieBreakerInteraction({
      value: '1,0',
      components: [
        { components: [{ customId: 'tiebreak|a|1' }] },
        remainingRow,
      ],
    });
    await execute(interaction);

    expect(interaction.message.edit).toHaveBeenCalledWith(expect.objectContaining({
      components: [remainingRow],
    }));
  });

  test('can still resolve a remaining same-group tie after an earlier tie block was resolved', async () => {
    const groups = {
      a: {
        Brazil: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 1 },
        Argentina: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 2 },
        Croatia: { played: 3, won: 0, drawn: 1, lost: 2, for: 1, against: 4, goalDifference: -3, points: 1 },
        Japan: { played: 3, won: 0, drawn: 1, lost: 2, for: 1, against: 4, goalDifference: -3, points: 1 },
      },
    };
    firebaseMock.readGroups.mockResolvedValue(groups);
    firebaseMock.readTournamentData.mockResolvedValue([]);
    firebaseMock.updateGroupTeamRankFields.mockResolvedValue();

    const interaction = makeTieBreakerInteraction({
      customId: 'tiebreak|a|3',
      value: '1,0',
    });
    await execute(interaction);

    expect(firebaseMock.updateGroupTeamRankFields).toHaveBeenCalledWith([
      { groupKey: 'a', teamName: 'Japan', field: 'manualRank', value: 3 },
      { groupKey: 'a', teamName: 'Croatia', field: 'manualRank', value: 4 },
    ]);
    expect(interaction.editReply).toHaveBeenCalledWith(expect.stringContaining('Đã chốt Group A'));
  });

  test('does not treat a partially ranked tie block as resolved', async () => {
    const groups = {
      a: {
        Brazil: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 1 },
        Argentina: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7 },
        Croatia: { played: 3, won: 1, drawn: 0, lost: 2, for: 2, against: 4, goalDifference: -2, points: 3 },
        Japan: { played: 3, won: 0, drawn: 0, lost: 3, for: 1, against: 5, goalDifference: -4, points: 0 },
      },
    };
    firebaseMock.readGroups.mockResolvedValue(groups);
    firebaseMock.readTournamentData.mockResolvedValue([]);
    firebaseMock.updateGroupTeamRankFields.mockResolvedValue();

    const interaction = makeTieBreakerInteraction({ customId: 'tiebreak|a|1', value: '1,0' });
    await execute(interaction);

    expect(firebaseMock.updateGroupTeamRankFields).toHaveBeenCalledWith([
      { groupKey: 'a', teamName: 'Argentina', field: 'manualRank', value: 1 },
      { groupKey: 'a', teamName: 'Brazil', field: 'manualRank', value: 2 },
    ]);
  });

  test('uses manualRank to decide whether a group tie is already resolved', async () => {
    const groups = {
      a: {
        Brazil: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 1 },
        Argentina: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 2 },
        Croatia: { played: 3, won: 1, drawn: 0, lost: 2, for: 2, against: 4, goalDifference: -2, points: 3 },
        Japan: { played: 3, won: 0, drawn: 0, lost: 3, for: 1, against: 5, goalDifference: -4, points: 0 },
      },
    };
    firebaseMock.readGroups.mockResolvedValue(groups);
    firebaseMock.readTournamentData.mockResolvedValue([]);

    const interaction = makeTieBreakerInteraction({ value: '1,0' });
    await execute(interaction);

    expect(firebaseMock.updateGroupTeamRankFields).not.toHaveBeenCalled();
    expect(interaction.editReply).toHaveBeenCalledWith(expect.stringContaining('không còn hợp lệ'));
  });

  test('rejects non-audited users', async () => {
    const interaction = makeTieBreakerInteraction({ userId: 'not-admin' });

    await execute(interaction);

    expect(firebaseMock.updateGroupTeamRankFields).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledWith(expect.objectContaining({ flags: 64 }));
  });

  test('writes manualRank values for best third-place cutoff ties across groups', async () => {
    const stat = (points, gd, gf) => ({ played: 3, won: 0, drawn: 0, lost: 0, for: gf, against: gf - gd, goalDifference: gd, points });
    const groups = Object.fromEntries('abcdefghijkl'.split('').map((group, index) => [group, {
      [`${group}1`]: stat(9, 6, 8),
      [`${group}2`]: stat(6, 3, 5),
      [`${group}3`]: stat(index < 7 ? 4 : index < 9 ? 3 : 1, index < 7 ? 1 : index < 9 ? 0 : -3, index < 7 ? 4 : index < 9 ? 3 : 1),
      [`${group}4`]: stat(0, -6, 1),
    }]));
    firebaseMock.readGroups.mockResolvedValue(groups);
    firebaseMock.updateGroupTeamRankFields.mockResolvedValue();

    const interaction = makeTieBreakerInteraction({
      customId: 'tiebreak3|8',
      value: '1,0',
    });
    await execute(interaction);

    expect(firebaseMock.updateGroupTeamRankFields).toHaveBeenCalledWith([
      { groupKey: 'i', teamName: 'i3', field: 'thirdPlaceManualRank', value: 8 },
      { groupKey: 'h', teamName: 'h3', field: 'thirdPlaceManualRank', value: 9 },
    ]);
    expect(interaction.editReply).toHaveBeenCalledWith(expect.stringContaining('best 3rd-place ranking'));
  });

  test('uses thirdPlaceManualRank to decide whether third-place cutoff tie is already resolved', async () => {
    const stat = (points, gd, gf, thirdPlaceManualRank) => ({
      played: 3,
      won: 0,
      drawn: 0,
      lost: 0,
      for: gf,
      against: gf - gd,
      goalDifference: gd,
      points,
      ...(thirdPlaceManualRank && { thirdPlaceManualRank }),
    });
    const groups = Object.fromEntries('abcdefghijkl'.split('').map((group, index) => [group, {
      [`${group}1`]: stat(9, 6, 8),
      [`${group}2`]: stat(6, 3, 5),
      [`${group}3`]: stat(
        index < 7 ? 4 : index < 9 ? 3 : 1,
        index < 7 ? 1 : index < 9 ? 0 : -3,
        index < 7 ? 4 : index < 9 ? 3 : 1,
        index === 7 ? 8 : index === 8 ? 9 : undefined,
      ),
      [`${group}4`]: stat(0, -6, 1),
    }]));
    firebaseMock.readGroups.mockResolvedValue(groups);

    const interaction = makeTieBreakerInteraction({
      customId: 'tiebreak3|8',
      value: '1,0',
    });
    await execute(interaction);

    expect(firebaseMock.updateGroupTeamRankFields).not.toHaveBeenCalled();
    expect(interaction.editReply).toHaveBeenCalledWith(expect.stringContaining('không còn hợp lệ'));
  });
});
