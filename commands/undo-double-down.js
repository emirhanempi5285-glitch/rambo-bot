import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { readUserWagers, removePlayerWager } from '../utils/firebase.js';
import { requirePlayer, requireMatches, findActiveEntry, withErrorHandler } from '../utils/command.js';
import { pickLine } from '../utils/flavor.js';

export const data = new SlashCommandBuilder()
  .setName('undo-double-down')
  .setDescription('Sợ rồi hả? Huỷ double-down trước giờ đá')
  .addIntegerOption(option => option.setName('match-id')
    .setDescription('ID trận muốn huỷ double-down, nếu không chọn sẽ tự động chọn trận sắp tới nhất')
    .setRequired(false));

const pendingUsers = new Set();

export const execute = withErrorHandler(async (interaction) => {
  const userId = interaction.user.id;

  if (pendingUsers.has(userId)) {
    await interaction.reply({ content: '⏳ Đang xử lý, đợi xíu...', flags: MessageFlags.Ephemeral });
    return;
  }
  pendingUsers.add(userId);

  try {
    const players = await requirePlayer(interaction, userId);
    if (!players) return;

    const allMatches = await requireMatches(interaction);
    if (!allMatches) return;

    const requestedMatchId = interaction.options.get('match-id')?.value;
    const myWagers = await readUserWagers(userId);

    let found = null;
    if (requestedMatchId !== undefined && requestedMatchId !== null) {
      const matchId = Number(requestedMatchId);
      const entry = myWagers?.[matchId];
      const match = allMatches.find((item) => item.id === matchId);

      if (entry?.doubleDown && match && Date.parse(match.date) > Date.now()) {
        found = { matchId, match, entry };
      }
    } else {
      found = findActiveEntry(myWagers, allMatches, (wager) => wager.doubleDown);
    }

    if (!found) {
      const embed = new EmbedBuilder()
        .setTitle('🤷  Không có Double-Down')
        .setDescription('Đang không có double-down nào để huỷ cả.')
        .setColor(0xFEE75C);
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    const activeMatchId = found.matchId;
    const activeMatch = found.match;

    await removePlayerWager(userId, activeMatchId, 'doubleDown');

    const chickenLine = await pickLine('chicken');

    const embed = new EmbedBuilder()
      .setTitle('🐔  HUỶ DOUBLE-DOWN')
      .setDescription(
        `**${interaction.user}** ${chickenLine}\n\n` +
        `⏫ Huỷ double-down Trận #${activeMatchId} ` +
        `(${activeMatch.home.toUpperCase()} vs ${activeMatch.away.toUpperCase()}).\n` +
        'Quay về mức cược bình thường.'
      )
      .setColor(0xFEE75C)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  } finally {
    pendingUsers.delete(userId);
  }
});
