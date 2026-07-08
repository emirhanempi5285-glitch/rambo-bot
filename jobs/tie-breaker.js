import { ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';

function getLimitedPermutations(items, limit = 25) {
  const result = [];
  function visit(prefix, rest) {
    if (result.length >= limit) return;
    if (rest.length === 0) { result.push(prefix); return; }
    for (let i = 0; i < rest.length && result.length < limit; i++) {
      visit([...prefix, rest[i]], [...rest.slice(0, i), ...rest.slice(i + 1)]);
    }
  }
  visit([], items);
  return result;
}

function truncateOptionText(value, maxLength) {
  return value.length <= maxLength ? value : value.slice(0, maxLength - 1) + '\u2026';
}

export function buildTieBreakerComponents(ties) {
  return ties.slice(0, 5).map((tie) => {
    const options = getLimitedPermutations(tie.teams.map((_, i) => i), 25).map((order) => {
      const label = truncateOptionText(order.map((i) => tie.teams[i].name.toUpperCase()).join(' > '), 100);
      return { label, value: order.join(',') };
    });

    const customId = tie.kind === 'thirdPlace'
      ? 'tiebreak3|' + tie.start
      : 'tiebreak|' + tie.group.toLowerCase() + '|' + tie.start;

    const select = new StringSelectMenuBuilder()
      .setCustomId(customId)
      .setPlaceholder('Group ' + tie.group + ' positions ' + tie.positions)
      .addOptions(options);

    return new ActionRowBuilder().addComponents(select);
  });
}

export function largeTieNote(ties) {
  return ties.some((tie) => tie.teams.length > 4)
    ? '\n\nNote: Discord dropdowns can show at most 25 order options. For very large tie blocks, set the manual rank fields directly if the needed order is not listed.'
    : '';
}
