import logger from '../utils/logger.js';
import { Events, EmbedBuilder, MessageFlags } from 'discord.js';
import { updateMatchVote, readMatchVotes, readTournamentData, readPlayers, incrementVoteChange, removePlayerWager, readUserWagers, updateGroupTeamRankFields } from '../utils/firebase.js';
import { buildPollEmbedUpdate } from '../utils/helper.js';
import { handleRandomButton } from '../commands/random.js';
import { pickLine } from '../utils/flavor.js';
import { getChannelId } from '../utils/command.js';
import { resolveAndAnnounceKnockouts } from '../utils/football.js';

function manualRank(team) {
  return Number.isFinite(team.manualRank) ? team.manualRank : Number.MAX_SAFE_INTEGER;
}

function thirdPlaceManualRank(team) {
  return Number.isFinite(team.thirdPlaceManualRank) ? team.thirdPlaceManualRank : Number.MAX_SAFE_INTEGER;
}

function compareGroupTeams(a, b) {
  return b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.for - a.for ||
    manualRank(a) - manualRank(b);
}

function compareThirdPlaceTeams(a, b) {
  return b.points - a.points ||
    b.goalDifference - a.goalDifference ||
    b.for - a.for ||
    thirdPlaceManualRank(a) - thirdPlaceManualRank(b);
}

function rankTieKey(team) {
  return [team.points, team.goalDifference, team.for].join('|');
}

function thirdPlaceRankTieKey(team) {
  return [team.points, team.goalDifference, team.for].join('|');
}

function hasResolvedManualRanks(teams, field) {
  const ranks = teams.map((team) => team[field]);
  return ranks.every(Number.isFinite) && new Set(ranks).size === ranks.length;
}

function findUnresolvedTies(teams) {
  const sorted = Object.entries(teams)
    .map(([name, stats]) => ({ name, ...stats }))
    .sort(compareGroupTeams);
  const ties = [];
  let block = [sorted[0]];

  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current && rankTieKey(current) === rankTieKey(previous)) {
      block.push(current);
      continue;
    }

    if (block.length > 1 && !hasResolvedManualRanks(block, 'manualRank')) {
      ties.push({ start: sorted.indexOf(block[0]) + 1, teams: block });
    }
    block = current ? [current] : [];
  }

  return ties;
}

function getGroupStandings(groups) {
  const standings = {};
  for (const [key, teams] of Object.entries(groups || {})) {
    standings[key] = Object.entries(teams)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort(compareGroupTeams);
  }
  return standings;
}

function findThirdPlaceCutoffTies(groups) {
  const standings = getGroupStandings(groups);
  const sorted = Object.entries(standings)
    .filter(([, teams]) => teams.length >= 3)
    .map(([group, teams]) => ({ group: group.toUpperCase(), ...teams[2] }))
    .sort(compareThirdPlaceTeams);
  const ties = [];
  let block = [sorted[0]];

  for (let i = 1; i <= sorted.length; i++) {
    const current = sorted[i];
    const previous = sorted[i - 1];
    if (current && thirdPlaceRankTieKey(current) === thirdPlaceRankTieKey(previous)) {
      block.push(current);
      continue;
    }

    if (block.length > 1 && !hasResolvedManualRanks(block, 'thirdPlaceManualRank')) {
      const start = sorted.indexOf(block[0]) + 1;
      const end = sorted.indexOf(block[block.length - 1]) + 1;
      if (start <= 8 && end >= 9) {
        ties.push({ start, teams: block });
      }
    }
    block = current ? [current] : [];
  }

  return ties;
}

function isAuditedUser(userId) {
  return new Set((process.env.AUDITED_USERS || '').split(',').filter(Boolean)).has(userId);
}

function removeUsedTieBreakerComponent(message, customId) {
  return (message.components || []).filter((row) =>
    !row.components?.some((component) => component.customId === customId),
  );
}

async function handleTieBreakerSelect(interaction) {
  if (!isAuditedUser(interaction.user.id)) {
    await interaction.reply({ content: '❌ Bạn không có quyền chốt thứ tự bảng.', flags: MessageFlags.Ephemeral });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const isThirdPlaceTie = interaction.customId.startsWith('tiebreak3|');
  const [, groupKeyOrTieStart, tieStartStr] = interaction.customId.split('|');
  const groupKey = isThirdPlaceTie ? null : groupKeyOrTieStart;
  const tieStart = parseInt(isThirdPlaceTie ? groupKeyOrTieStart : tieStartStr, 10);
  const order = interaction.values[0].split(',').map((v) => parseInt(v, 10));
  const groups = await readTournamentData('groups');
  const teams = groupKey ? groups?.[groupKey] : null;

  if (!isThirdPlaceTie && !teams) {
    await interaction.editReply(`❌ Không tìm thấy Group ${groupKey.toUpperCase()}.`);
    return;
  }

  const tie = isThirdPlaceTie
    ? findThirdPlaceCutoffTies(groups).find((candidate) => candidate.start === tieStart)
    : findUnresolvedTies(teams).find((candidate) => candidate.start === tieStart);
  const hasInvalidOrder = order.length !== tie?.teams.length ||
    new Set(order).size !== order.length ||
    order.some((i) => !Number.isInteger(i) || i < 0 || i >= tie.teams.length);
  if (!tie || hasInvalidOrder) {
    await interaction.editReply('❌ Tie-breaker này không còn hợp lệ. Hãy chạy lại sau khi standings được cập nhật.');
    return;
  }

  const applied = [];
  const rankUpdates = [];
  for (let rankOffset = 0; rankOffset < order.length; rankOffset++) {
    const team = tie.teams[order[rankOffset]];
    const manualRankValue = tie.start + rankOffset;
    const targetGroup = isThirdPlaceTie ? team.group.toLowerCase() : groupKey;
    const manualRankField = isThirdPlaceTie ? 'thirdPlaceManualRank' : 'manualRank';
    rankUpdates.push({
      groupKey: targetGroup,
      teamName: team.name,
      field: manualRankField,
      value: manualRankValue,
    });
    applied.push(`${manualRankValue}. ${team.name.toUpperCase()}${isThirdPlaceTie ? ` (${team.group})` : ''}`);
  }
  await updateGroupTeamRankFields(rankUpdates);

  await interaction.message.edit({
    content: `✅ Manual order selected by ${interaction.user}: ${applied.join(' / ')}`,
    components: removeUsedTieBreakerComponent(interaction.message, interaction.customId),
  }).catch(() => null);
  const allMatches = await readTournamentData('matches');
  if (allMatches) {
    await resolveAndAnnounceKnockouts(interaction.client, allMatches);
  }
  const scope = isThirdPlaceTie ? 'best 3rd-place ranking' : `Group ${groupKey.toUpperCase()}`;
  await interaction.editReply(`✅ Đã chốt ${scope}:\n${applied.join('\n')}`);
}

export const name = Events.InteractionCreate;
export async function execute(interaction) {
  if (interaction.isStringSelectMenu?.() && /^(tiebreak|tiebreak3)\|/.test(interaction.customId)) {
    try {
      await handleTieBreakerSelect(interaction);
    } catch (err) {
      logger.error(err);
      const content = '❌ Có lỗi xảy ra khi chốt thứ tự bảng.';
      if (interaction.replied || interaction.deferred) {
        await interaction.editReply(content).catch(() => null);
      } else {
        await interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => null);
      }
    }
    return;
  }

  if (interaction.isButton()) {
    if (interaction.customId.startsWith('random-')) {
      return handleRandomButton(interaction);
    }

    const [matchIdStr, teamId] = interaction.customId.split('|');
    const matchId = parseInt(matchIdStr);

    try {
      await interaction.deferUpdate();

      const [allMatches, players, userWagers] = await Promise.all([
        readTournamentData('matches'),
        readPlayers(),
        readUserWagers(interaction.user.id),
      ]);
      const match = allMatches?.find((m) => m.id === matchId);

      if (!match || Date.parse(match.date) < Date.now()) {
        const embed = new EmbedBuilder()
          .setDescription('⏰ Bóng lăn rồi — hết giờ vote!')
          .setColor(0xFEE75C);
        await interaction.followUp({ embeds: [embed], flags: MessageFlags.Ephemeral });
        return;
      }

      if (!players || !players[interaction.user.id]) {
        const embed = new EmbedBuilder()
          .setDescription('❌ `/register` đi rồi mới vote được nha.')
          .setColor(0xED4245);
        await interaction.followUp({ embeds: [embed], flags: MessageFlags.Ephemeral });
        return;
      }

      await updateMatchVote(matchId, interaction.user.id, teamId, interaction.message.id);

      const hadRandom = userWagers[matchId]?.random;
      if (hadRandom) {
        await removePlayerWager(interaction.user.id, matchId, 'random');
      }

      const votes = await readMatchVotes(matchId, interaction.message.id);
      const updatedEmbed = buildPollEmbedUpdate(interaction.message.embeds[0], match, votes);

      await interaction.editReply({ embeds: [updatedEmbed] });

      const embed = new EmbedBuilder()
        .setDescription(`✅ Vote của bạn: **${teamId.toUpperCase()}**`)
        .setColor(0x57F287);
      await interaction.followUp({ embeds: [embed], flags: MessageFlags.Ephemeral });

      if (hadRandom) {
        const cancelEmbed = new EmbedBuilder()
          .setDescription(`🎲❌ **${interaction.user}** đã vote — random bị huỷ.`)
          .setColor(0xFEE75C);
        await interaction.followUp({ embeds: [cancelEmbed] });
      }

      const changeCount = await incrementVoteChange(matchId, interaction.user.id);
      const minsUntilKickoff = (Date.parse(match.date) - Date.now()) / 60000;
      const needsChannel = changeCount >= 3 || (minsUntilKickoff <= 5 && minsUntilKickoff > 0);

      let channel = null;
      if (needsChannel) {
        const channelId = await getChannelId();
        channel = await interaction.client.channels.fetch(channelId);
      }

      if (changeCount >= 3 && channel) {
        const drunkLine = await pickLine('drunk');
        const drunkEmbed = new EmbedBuilder()
          .setDescription(`🍺 **${interaction.user}** ${drunkLine} *(${changeCount} lần đổi vote trận #${matchId})*`)
          .setColor(0xE67E22);
        await channel.send({ embeds: [drunkEmbed] });
      }

      if (minsUntilKickoff <= 5 && minsUntilKickoff > 0 && channel) {
        const lastSecLine = await pickLine('last_sec');
        const lateEmbed = new EmbedBuilder()
          .setDescription(`⏰ **${interaction.user}** ${lastSecLine} *(trận #${matchId})*`)
          .setColor(0xFEE75C);
        await channel.send({ embeds: [lateEmbed] });
      }
    } catch (err) {
      logger.error(err);
      await interaction.followUp({ content: '❌ Có lỗi xảy ra với vote của bạn.', flags: MessageFlags.Ephemeral }).catch(() => null);
    }

    return;
  }

  if (interaction.isChatInputCommand()) {
    const command = interaction.client.commands.get(interaction.commandName);

    if (!command) {
      logger.error(`No command matching ${interaction.commandName} was found.`);
      return;
    }

    try {
      await command.execute(interaction);
    } catch (error) {
      logger.error(`Error executing ${interaction.commandName}`);
      logger.error(error);
      const content = '❌ Có lỗi xảy ra.';
      if (interaction.replied) {
        await interaction.followUp({ content, flags: MessageFlags.Ephemeral }).catch(() => null);
      } else if (interaction.deferred) {
        await interaction.editReply({ content }).catch(() => null);
      } else {
        await interaction.reply({ content, flags: MessageFlags.Ephemeral }).catch(() => null);
      }
    }

    return;
  }
}
