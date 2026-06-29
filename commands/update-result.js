import { SlashCommandBuilder, EmbedBuilder, MessageFlags } from 'discord.js';
import { readCurses } from '../db/curses.js';
import { updateMatchResult, updateMatch, readTournamentData } from '../db/matches.js';
import { readPlayers } from '../db/players.js';
import { calculateMatches, updateGroupStandings, resolveAndAnnounceKnockouts, CURSE_PTS } from '../jobs/calculator.js';
import { getWinner, VND_FORMATTER } from '../utils/helper.js';
import { withErrorHandler } from '../utils/command.js';
import { pickLine } from '../features/flavor.js';
import logger from '../utils/logger.js';

export const data = new SlashCommandBuilder()
  .setName('update-result')
  .setDescription('Cập nhật kết quả trận đấu — quyền sinh sát trong tay')
  .addIntegerOption(option => option.setName('match-id')
    .setDescription('ID trận')
    .setRequired(true))
  .addIntegerOption(option => option.setName('home-score')
    .setDescription('Bàn đội nhà')
    .setMinValue(0)
    .setMaxValue(99)
    .setRequired(true))
  .addIntegerOption(option => option.setName('away-score')
    .setDescription('Bàn đội khách')
    .setMinValue(0)
    .setMaxValue(99)
    .setRequired(true))
  .addStringOption(option => option.setName('advancing-team')
    .setDescription('Knockout hoà sau 90 phút: đội đi tiếp')
    .addChoices(
      { name: 'Đội nhà đi tiếp', value: 'home' },
      { name: 'Đội khách đi tiếp', value: 'away' },
    )
    .setRequired(false));

const ALLOWED_USERS = new Set((process.env.AUDITED_USERS || '').split(',').filter(Boolean));

export const execute = withErrorHandler(async (interaction) => {
  if (!ALLOWED_USERS.has(interaction.user.id)) {
    await interaction.reply({ content: '❌ Bạn không có quyền cập nhật kết quả trận đấu.', flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply();

  const matchId = interaction.options.get('match-id').value - 1;
  const homeScore = interaction.options.get('home-score').value;
  const awayScore = interaction.options.get('away-score').value;
  const advancingSide = interaction.options.get('advancing-team')?.value;

  const allMatches = await readTournamentData('matches');
  const matchData = allMatches?.[matchId];
  const isKnockout = matchData?.id > 72;
  const selectedAdvancingTeam = isKnockout && homeScore === awayScore && advancingSide
    ? matchData?.[advancingSide]
    : null;
  if (matchData && !matchData.messageId) {
    const embed = new EmbedBuilder()
      .setTitle('⚠️  Trận chưa được đăng')
      .setDescription(`Trận \`#${matchId + 1}\` chưa được đăng lên channel — chưa ai vote được thì cập nhật kết quả làm gì?`)
      .setColor(0xFEE75C)
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (matchData?.date) {
    const kickoff = Date.parse(matchData.date);
    const elapsed = Date.now() - kickoff;
    const MIN_90 = 90 * 60 * 1000;
    if (elapsed < MIN_90) {
      const remaining = Math.ceil((MIN_90 - elapsed) / 60000);
      const embed = new EmbedBuilder()
        .setTitle('⏳  Chưa đủ 90 phút')
        .setDescription(`Trận \`#${matchId + 1}\` mới đá được chút xíu — chờ thêm **${remaining} phút** nữa rồi hãy cập nhật.`)
        .setColor(0xFEE75C)
        .setTimestamp();
      await interaction.editReply({ embeds: [embed] });
      return;
    }
  }

  if (advancingSide && !isKnockout) {
    const embed = new EmbedBuilder()
      .setTitle('⚠️  Không cần đội đi tiếp')
      .setDescription(`Trận \`#${matchId + 1}\` là vòng bảng. Không được chọn \`advancing-team\`.`)
      .setColor(0xFEE75C)
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (isKnockout && homeScore !== awayScore && advancingSide) {
    const embed = new EmbedBuilder()
      .setTitle('⚠️  Không cần đội đi tiếp')
      .setDescription(`Trận \`#${matchId + 1}\` đã có đội thắng sau 90 phút. Chỉ chọn \`advancing-team\` khi tỉ số hoà.`)
      .setColor(0xFEE75C)
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  if (isKnockout && homeScore === awayScore && !advancingSide) {
    const embed = new EmbedBuilder()
      .setTitle('⚠️  Cần đội đi tiếp')
      .setDescription(`Trận \`#${matchId + 1}\` hoà sau 90 phút. Chọn \`advancing-team\` để bracket biết đội nào đi tiếp.`)
      .setColor(0xFEE75C)
      .setTimestamp();
    await interaction.editReply({ embeds: [embed] });
    return;
  }

  const result = await updateMatchResult(
    matchId,
    homeScore,
    awayScore,
    selectedAdvancingTeam ? { advancingTeam: selectedAdvancingTeam } : {},
  );

  if (!result.success) {
    if (
      result.error === 'already_exists' &&
      selectedAdvancingTeam &&
      result.match?.result?.home === result.match?.result?.away &&
      !result.match.advancingTeam
    ) {
      await updateMatch(matchId, { advancingTeam: selectedAdvancingTeam });
      const embed = new EmbedBuilder()
        .setTitle('✅  Đã cập nhật đội đi tiếp')
        .setDescription(`Trận \`#${matchId + 1}\` đã có tỉ số hoà. Đã bổ sung đội đi tiếp: **${selectedAdvancingTeam.toUpperCase()}**.`)
        .setColor(0x57F287)
        .setTimestamp();
      await interaction.editReply({ embeds: [embed] });

      const freshMatches = await readTournamentData('matches');
      await resolveAndAnnounceKnockouts(interaction.client, freshMatches || allMatches);
      return;
    }

    const embed = new EmbedBuilder().setTimestamp();

    if (result.error === 'not_found') {
      embed
        .setTitle('❌  Không tìm thấy trận')
        .setDescription(`Không tìm thấy trận đấu với ID \`${matchId + 1}\`.`)
        .setColor(0xED4245);
    } else if (result.error === 'already_exists') {
      const m = result.match;
      embed
        .setTitle('⚠️  Kết quả đã tồn tại')
        .setDescription(`**${m.home.toUpperCase()}** ${m.result.home} - ${m.result.away} **${m.away.toUpperCase()}**`)
        .setColor(0xFEE75C);
    }

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  const m = result.match;
  const advancingTeam = selectedAdvancingTeam;

  const updatedMatch = {
    ...m,
    hasResult: true,
    result: { home: homeScore, away: awayScore },
    ...(advancingTeam && { advancingTeam }),
  };
  await updateGroupStandings(updatedMatch, interaction.client);
  const matchDeltas = await calculateMatches([updatedMatch], interaction.client);
  const freshMatches = await readTournamentData('matches');
  await resolveAndAnnounceKnockouts(interaction.client, freshMatches || allMatches);
  logger.info(`Immediate calculation triggered for match ${matchId + 1}`);

  const breakdown = await buildMatchBreakdown(matchDeltas?.[updatedMatch.id], interaction.client.cachedUsers);
  const description = [
    `**${m.home.toUpperCase()}** ${homeScore} - ${awayScore} **${m.away.toUpperCase()}**`,
    ...(breakdown ? ['', '**💰 Sổ sách**', breakdown.description] : []),
  ].join('\n');

  const embed = new EmbedBuilder()
    .setTitle('✅  Đã cập nhật kết quả')
    .setDescription(description)
    .setColor(breakdown?.color || 0x57F287)
    .setFooter({ text: `Cập nhật bởi ${interaction.user.displayName}` })
    .setTimestamp();

  await interaction.editReply({ embeds: [embed] });

  await postCurseResults(interaction, updatedMatch, matchDeltas?.[updatedMatch.id]);
  await postStandings(interaction);
});

async function buildMatchBreakdown(deltas, users = {}) {
  try {
    if (!deltas || Object.keys(deltas).length === 0) return null;

    const entries = Object.entries(deltas)
      .map(([userId, d]) => ({
        name: users[userId]?.nickname || 'Unknown',
        ...d,
        delta: Math.round(d.delta * 100) / 100,
      }))
      .sort((a, b) => b.delta - a.delta);

    const allWin = entries.every((e) => e.isWinner);
    const allLose = entries.every((e) => !e.isWinner);

    let roastsAdded = 0;
    const lines = [];
    for (const e of entries) {
      const sign = e.delta >= 0 ? '+' : '';
      const icon = e.isWinner ? '👑' : '🤡';
      const tag = e.random ? (e.usedRandom ? ' 🎲' : ' 🤖') : '';
      const roastLine = !e.isWinner && roastsAdded < 3 ? await pickLine('roast') : '';
      const roast = roastLine ? ` — ${roastLine}` : '';
      if (roastLine) roastsAdded++;
      lines.push(`${icon} **${e.name}** — ${e.pick.toUpperCase()}${tag} → **${sign}${e.delta}** pts${roast}`);
    }

    if (allWin) {
      lines.push('', await pickLine('all_win'));
    } else if (allLose) {
      lines.push('', await pickLine('all_lose'));
    }

    return {
      description: lines.join('\n'),
      color: allWin ? 0x57F287 : allLose ? 0xED4245 : 0x5865F2,
    };
  } catch (err) {
    logger.error('Failed to build match breakdown:', err);
    return null;
  }
}

async function postCurseResults(interaction, match, deltas) {
  try {
    const curses = await readCurses();
    const matchCurses = curses[match.id];
    if (!matchCurses || Object.keys(matchCurses).length === 0) return;

    const winner = getWinner(match);
    if (!winner) return;

    const users = interaction.client.cachedUsers;

    const lines = [];
    for (const [curserId, { target }] of Object.entries(matchCurses)) {
      const curserName = users[curserId]?.nickname || 'Unknown';
      const targetName = users[target]?.nickname || 'Unknown';

      const targetPick = deltas?.[target]?.pick ?? null;
      if (targetPick === null) continue;

      const targetCorrect = targetPick === winner;
      const autoTag = deltas?.[target]?.random
        ? (deltas[target].usedRandom ? ' *(random)*' : ' *(auto)*')
        : '';
      if (targetCorrect) {
        lines.push(`🧿 **${curserName}** nguyền **${targetName}**${autoTag} — người đó đúng! **${curserName}** mất **${CURSE_PTS}** pts. ${await pickLine('curse_lose')}`);
      } else {
        lines.push(`🧿 **${curserName}** nguyền **${targetName}**${autoTag} — người đó sai! **${curserName}** ăn **${CURSE_PTS}** pts. ${await pickLine('curse_win')}`);
      }
    }

    if (lines.length === 0) return;

    const embed = new EmbedBuilder()
      .setTitle(`🧿  Bùa chú trận #${match.id}`)
      .setDescription(lines.join('\n'))
      .setColor(0x9B59B6)
      .setTimestamp();

    await interaction.followUp({ embeds: [embed] });
  } catch (err) {
    logger.error('Failed to post curse results:', err);
  }
}

async function postStandings(interaction) {
  try {
    const players = await readPlayers();
    if (!players) return;
    const users = interaction.client.cachedUsers;

    const ranked = [];
    for (const [key, value] of Object.entries(players)) {
      ranked.push({
        id: key,
        nickname: users[key]?.nickname || 'Unknown',
        points: value.points,
      });
    }
    ranked.sort((a, b) => b.points - a.points);

    if (ranked.length < 2) return;

    const leader = ranked[0];
    if (leader.points <= 0) return;

    const leaderLine = await pickLine('leader');
    const bottomLine = await pickLine('bottom');

    const lines = ranked.map((player, index) => {
      const points = VND_FORMATTER.format(player.points * 1000);
      if (index === 0) {
        return `👑 **${player.nickname}** ${leaderLine} (${points})`;
      }
      if (index === ranked.length - 1) {
        return `💀 **${player.nickname}** ${bottomLine} (${points})`;
      }
      return `**#${index + 1} ${player.nickname}** (${points})`;
    });

    const embed = new EmbedBuilder()
      .setTitle('📊  BXH sau trận')
      .setDescription(lines.join('\n'))
      .setColor(0xFFD700)
      .setTimestamp();

    await interaction.followUp({ embeds: [embed] });
  } catch (err) {
    logger.error('Failed to post standings:', err);
  }
}
