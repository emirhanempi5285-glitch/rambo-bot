import { jest } from '@jest/globals';

jest.unstable_mockModule('../utils/firebase.js', () => ({
  readTournamentData: jest.fn(),
}));

jest.unstable_mockModule('../utils/command.js', () => ({
  getTournamentName: jest.fn().mockResolvedValue('World Cup 2026'),
  withErrorHandler: (fn) => fn,
}));

const embedInstances = [];

jest.unstable_mockModule('discord.js', () => ({
  SlashCommandBuilder: jest.fn().mockImplementation(() => {
    const builder = {
      setName: jest.fn().mockReturnThis(),
      setDescription: jest.fn().mockReturnThis(),
      addStringOption: jest.fn((fn) => {
      fn({
        setName: jest.fn().mockReturnThis(),
        setDescription: jest.fn().mockReturnThis(),
        setRequired: jest.fn().mockReturnThis(),
      });
        return builder;
      }),
    };
    return builder;
  }),
  EmbedBuilder: jest.fn().mockImplementation(() => {
    const embed = {
      title: null,
      description: null,
      color: null,
      setTitle: jest.fn(function setTitle(title) {
        this.title = title;
        return this;
      }),
      setDescription: jest.fn(function setDescription(description) {
        this.description = description;
        return this;
      }),
      setColor: jest.fn(function setColor(color) {
        this.color = color;
        return this;
      }),
      setTimestamp: jest.fn().mockReturnThis(),
    };
    embedInstances.push(embed);
    return embed;
  }),
  MessageFlags: { Ephemeral: 64 },
}));

const { readTournamentData } = await import('../utils/firebase.js');
const { execute } = await import('../commands/group.js');

beforeEach(() => {
  jest.clearAllMocks();
  embedInstances.length = 0;
});

describe('/group command', () => {
  test('uses manualRank to display resolved ties in final order', async () => {
    readTournamentData.mockResolvedValue({
      a: {
        Brazil: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 2 },
        Argentina: { played: 3, won: 2, drawn: 1, lost: 0, for: 5, against: 2, goalDifference: 3, points: 7, manualRank: 1 },
        Croatia: { played: 3, won: 1, drawn: 0, lost: 2, for: 2, against: 4, goalDifference: -2, points: 3 },
        Japan: { played: 3, won: 0, drawn: 0, lost: 3, for: 1, against: 5, goalDifference: -4, points: 0 },
      },
    });

    const interaction = {
      options: { get: jest.fn().mockReturnValue({ value: 'A' }) },
      reply: jest.fn().mockResolvedValue(),
    };

    await execute(interaction);

    expect(interaction.reply).toHaveBeenCalledWith(expect.objectContaining({ flags: 64 }));
    const [embed] = interaction.reply.mock.calls[0][0].embeds;
    expect(embed.description.indexOf('ARGENTINA')).toBeLessThan(embed.description.indexOf('BRAZIL'));
  });
});
