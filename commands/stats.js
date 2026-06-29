import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';
import { categorizeHighestBadges, formatBadgesDetailed, MILESTONE_TYPES, SINGLE_BADGES_DEFS } from '../features/badges.js';
import { getTournamentName, withErrorHandler } from '../utils/command.js';
import { readPlayerBadges } from '../db/badges.js';
import { readTournamentData } from '../db/matches.js';
import { readPlayers } from '../db/players.js';
import { readAllVotes } from '../db/votes.js';
import { readUserWagers } from '../db/wagers.js';
import { getMatchVote, getWinner, VND_FORMATTER } from '../utils/helper.js';

export const data = new SlashCommandBuilder()
  .setName('stats')
  .setDescription('Thống kê cá nhân — đối mặt sự thật đi')
  .addUserOption(option => option.setName('user')
    .setDescription('Soi ai (bỏ trống = soi mình)')
    .setRequired(false));

export const execute = withErrorHandler(async (interaction) => {
  const targetUser = interaction.options.get('user')?.user || interaction.user;
  const userId = targetUser.id;

  const players = await readPlayers();
  if (!players || !players[userId]) {
    const embed = new EmbedBuilder()
      .setTitle('❌  Chưa đăng ký')
      .setDescription(
        targetUser.id === interaction.user.id
          ? 'Chưa đăng ký kìa. `/register` đi rồi chơi!'
          : `${targetUser} chưa đăng ký.`
      )
      .setColor(0xED4245);
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply();
  const tournamentName = await getTournamentName();

  const player = players[userId];
  const [allMatches, votes, userWagers] = await Promise.all([
    readTournamentData('matches'),
    readAllVotes(),
    readUserWagers(userId),
  ]);

  let correctCount = 0;
  let votedCount = 0;
  const recentResults = [];

  const completedMatches = (allMatches || [])
    .filter((m) => m.hasResult && m.isCalculated)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

  for (const match of completedMatches) {
    const key = `${match.id - 1}`;
    const userVote = getMatchVote(votes, key, match.messageId, userId);
    const winner = getWinner(match);
    const voted = userVote !== null;
    const isCorrect = voted && userVote === winner;

    if (voted) votedCount++;
    if (isCorrect) correctCount++;

    recentResults.push({
      matchId: match.id,
      home: match.home,
      away: match.away,
      vote: voted ? userVote : null,
      correct: isCorrect,
      auto: !voted,
      hasRandom: userWagers[match.id]?.random || false,
    });
  }

  const winRate = votedCount > 0 ? ((correctCount / votedCount) * 100).toFixed(0) : '—';
  const nickname = interaction.client.cachedUsers[userId]?.nickname || targetUser.displayName;

  const embed = new EmbedBuilder()
    .setTitle(`📊  Thống kê ${nickname}`)
    .setDescription(`**${tournamentName}**`)
    .setColor(0x5865F2)
    .setThumbnail(targetUser.displayAvatarURL())
    .addFields(
      { name: '💰 Tài khoản', value: VND_FORMATTER.format(player.points * 1000), inline: true },
      { name: '🎮 Đã chơi', value: `${player.matches} trận`, inline: true },
      { name: '🎯 Tỉ lệ đúng', value: votedCount > 0 ? `${winRate}% (${correctCount}/${votedCount})` : 'Chưa vote', inline: true },
    )
    .setTimestamp();

  const recent = recentResults.slice(-5).reverse();
  if (recent.length > 0) {
    const lines = recent.map((r) => {
      const icon = r.correct ? '👑' : '🤡';
      const autoLabel = r.hasRandom ? ' — 🎲 random' : ' — 🤖 auto';
      const labelVote = (team) => (team === r.vote ? `**${team.toUpperCase()}**` : team.toUpperCase());
      return `${icon} #${r.matchId} ${labelVote(r.home)} vs ${labelVote(r.away)}${r.auto ? autoLabel : ''}`;
    });
    embed.addFields({ name: '🕐 Gần đây', value: lines.join('\n'), inline: false });
  }

  const storedBadges = await readPlayerBadges(userId);
  const { singleBadges, milestoneBadges } = categorizeHighestBadges(storedBadges);
  embed.addFields({
    name: `🏅 Huy hiệu (${singleBadges.length}/${SINGLE_BADGES_DEFS.length})`,
    value: formatBadgesDetailed(singleBadges),
    inline: false,
  });
  embed.addFields({
    name: `⛰️ Cột mốc (${milestoneBadges.length}/${MILESTONE_TYPES.length})`,
    value: formatBadgesDetailed(milestoneBadges),
    inline: false,
  });

  await interaction.editReply({ embeds: [embed] });
});
