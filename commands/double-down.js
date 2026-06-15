import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { readUserWagers, setPlayerWager } from '../utils/firebase.js';
import { requirePlayer, requireMatches, resolveMatchSelection, withErrorHandler } from '../utils/command.js';
import { pickLine } from '../utils/flavor.js';
import { getMatchStake } from '../utils/football.js';
import { findNextMatch, getMatchDay } from '../utils/helper.js';

export const data = new SlashCommandBuilder()
  .setName('double-down')
  .setDescription('Nhân đôi cược — gan thì bấm, mỗi ngày 1 lần')
  .addIntegerOption(option => option.setName('match-id')
    .setDescription('ID trận muốn double-down, nếu không chọn sẽ tự động chọn trận sắp tới nhất')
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
    const match = requestedMatchId === undefined || requestedMatchId === null
      ? findNextMatch(allMatches)
      : resolveMatchSelection(allMatches, Number(requestedMatchId));

    if (!match) {
      const message = requestedMatchId !== undefined && requestedMatchId !== null
        ? `❌ Không tìm thấy trận #${requestedMatchId} đang chờ đá.`
        : '❌ Không có trận nào sắp tới.';
      await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
      return;
    }

    if (requestedMatchId && !match.messageId) {
      await interaction.reply({ content: '❌ Trận này chưa được vote', flags: MessageFlags.Ephemeral });
      return;
    }

    const matchId = match.id;

    const matchDay = getMatchDay(match.date);
    const sameDayMatchIds = allMatches
      .filter((m) => getMatchDay(m.date) === matchDay)
      .map((m) => m.id);

    const myWagers = await readUserWagers(userId);

    if (myWagers[matchId]?.doubleDown) {
      const embed = new EmbedBuilder()
        .setTitle('⚠️  Đã dùng rồi')
        .setDescription(`Trận \`#${matchId}\` đã double-down rồi!`)
        .setColor(0xFEE75C);
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    const alreadyThisDay = sameDayMatchIds.some((id) => myWagers[id]?.doubleDown);
    if (alreadyThisDay) {
      const usedId = sameDayMatchIds.find((id) => myWagers[id]?.doubleDown);
      const embed = new EmbedBuilder()
        .setTitle('⚠️  Đã dùng rồi')
        .setDescription(`Xài double-down cho trận \`#${usedId}\` rồi. Mỗi ngày một phát thôi, tham quá!`)
        .setColor(0xFEE75C);
      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
      return;
    }

    const stake = getMatchStake(match.id);
    await setPlayerWager(userId, matchId, 'doubleDown');

    const hypeLine = await pickLine('hype');

    const embed = new EmbedBuilder()
      .setTitle('⏫  DOUBLE DOWN!')
      .setDescription(
        `**${interaction.user}** ${hypeLine}\n\n` +
        `⚽ **Trận #${matchId}:** ${match.home.toUpperCase()} vs ${match.away.toUpperCase()}\n` +
        `💰 Mức cược: ${stake} → **${stake * 2} pts**\n\n` +
        '✅ Đúng → **ăn gấp đôi**\n' +
        '❌ Sai → **mất gấp đôi**'
      )
      .setColor(0x57F287)
      .setThumbnail(interaction.user.displayAvatarURL())
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  } finally {
    pendingUsers.delete(userId);
  }
});
