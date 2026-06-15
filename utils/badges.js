import { getWinner, getMatchDay, getMatchVote, getMatchVotes } from './helper.js';
import { awardBadge } from './firebase.js';
import logger from './logger.js';

export const BADGE_DEFS = [
  { id: 'first_blood', icon: '🩸', name: 'Máu Đầu', desc: 'Đúng ngay lần đầu tiên' },
  { id: 'facepalm', icon: '🤦', name: 'Úi Dồi Ôi', desc: 'Sai dự đoán lần đầu' },
  { id: 'lucky_draw', icon: '🍀', name: 'Hoà Có Lời', desc: 'Đoán đúng 1 trận hoà' },
  { id: 'draw_addict', icon: '🧃', name: 'Nghiện Hoà', desc: 'Chọn hoà 5 lần' },
  { id: 'allergic_to_draws', icon: '🤧', name: 'Dị Ứng Hoà', desc: 'Không chọn hoà trong 10 trận' },
  { id: 'oracle', icon: '🔮', name: 'Thầy Bói', desc: 'Đúng 5 trận liền' },
  { id: 'on_fire', icon: '🔥', name: 'Cháy', desc: 'Đúng 3 trận liền' },
  { id: 'mini_streak', icon: '✨', name: 'Vào Nhịp', desc: 'Đúng 2 trận liền' },
  { id: 'sharpshooter', icon: '🎯', name: 'Thiện Xạ', desc: 'Dự đoán đúng 10 trận' },
  { id: 'draw_whisperer', icon: '🤝', name: 'Thánh Hoà', desc: 'Đoán đúng 3 trận hoà' },
  { id: 'legendary_streak', icon: '👑', name: 'Bất Bại', desc: 'Đúng 7 trận liền' },
  { id: 'underdog', icon: '🐺', name: 'Sói Đơn Độc', desc: 'Đúng 3 lần khi ít người chọn' },
  { id: 'brave_call', icon: '🦊', name: 'Dám Chọn', desc: 'Đúng 1 lần khi ít người chọn' },
  { id: 'hipster', icon: '🕶️', name: 'Không Theo Trend', desc: 'Chọn cửa ít người 5 lần' },
  { id: 'bandwagon', icon: '🚌', name: 'Xe Buýt Đông Người', desc: 'Chọn theo số đông 5 lần' },
  { id: 'fan_club', icon: '📣', name: 'Hội Cổ Động Viên', desc: 'Chọn cùng một đội 3 lần' },
  { id: 'bounce_back', icon: '🔁', name: 'Trở Lại', desc: 'Đúng ngay sau một trận sai' },
  { id: 'all_in_rookie', icon: '🎲', name: 'Tập Tất Tay', desc: 'Xài double-down lần đầu' },
  { id: 'clutch_player', icon: '⚡', name: 'Đánh Là Trúng', desc: 'Double-down đúng 3 lần' },
  { id: 'double_oops', icon: '🫠', name: 'Gấp Đôi Nỗi Đau', desc: 'Double-down sai 1 lần' },
  { id: 'hex_master', icon: '🧿', name: 'Bùa Linh', desc: 'Nguyền trúng 1 lần' },
  { id: 'karma_boomerang', icon: '🪃', name: 'Nghiệp Quật', desc: 'Nguyền bị phản damage 1 lần' },
  { id: 'curse_magnet', icon: '🧲', name: 'Nam Châm Tâm Linh', desc: 'Bị nguyền 3 lần' },
  { id: 'clean_escape', icon: '🕊️', name: 'Né Bùa', desc: 'Bị nguyền nhưng vẫn đoán đúng' },
  { id: 'voodoo_doll', icon: '🪆', name: 'Búp Bê Voodoo', desc: 'Nguyền cùng một người 3 lần' },
  { id: 'friendly_fire', icon: '🤝', name: 'Bắn Nhầm Đồng Đội', desc: 'Nguyền người chọn giống mình' },
  { id: 'bankrupt', icon: '💀', name: 'Vỡ Nợ', desc: 'Âm điểm' },
  { id: 'comeback', icon: '🦅', name: 'Hồi Sinh', desc: 'Từ âm điểm leo lên dương' },
  { id: 'perfect_day', icon: '💎', name: 'Ngày Hoàn Hảo', desc: 'Đúng hết mọi trận trong ngày' },
  { id: 'double_trouble', icon: '⏫', name: 'Double Trouble', desc: 'Xài double-down 5 lần' },
  { id: 'high_roller', icon: '💸', name: 'Tất Tay', desc: 'Xài double-down 10 lần' },
  { id: 'streak_breaker', icon: '💔', name: 'Gãy Chuỗi', desc: 'Sai sau khi đúng 3+ trận liền' },
  { id: 'rough_patch', icon: '🌧️', name: 'Ngày Mưa', desc: 'Sai 3 trận liền' },
  { id: 'free_fall', icon: '🕳️', name: 'Rơi Tự Do', desc: 'Sai 5 trận liền' },
  { id: 'anti_oracle', icon: '🙃', name: 'Thầy Bói Ngược', desc: 'Sai 5 trận tổng cộng' },
  { id: 'draw_bait', icon: '🪤', name: 'Bẫy Hoà', desc: 'Chọn hoà sai 3 lần' },
  { id: 'homebody', icon: '🏠', name: 'Đội Nhà Là Nhất', desc: 'Chọn đội sân nhà 5 lần' },
  { id: 'tourist', icon: '🧳', name: 'Khách Ruột', desc: 'Chọn đội sân khách 5 lần' },
  { id: 'ping_pong', icon: '🏓', name: 'Tâm Lý Bất Ổn', desc: 'Đúng sai xen kẽ 4 trận liền' },
  { id: 'coin_tosser', icon: '🪙', name: 'Tung Đồng Xu', desc: 'Đúng ít nhất 5 và sai ít nhất 5 trận' },
];

const BADGE_MAP = Object.fromEntries(BADGE_DEFS.map((b) => [b.id, b]));

/**
 * Check and award new badges for all players after match calculation.
 * Returns a map of userId -> array of newly earned badge defs.
 */
// Badges only count explicit votes — randomized picks are excluded since the player
// didn't actually make a prediction. This is intentional: badges reward active participation.
export async function checkAndAwardBadges({ players, completedMatches, votes, wagers, curses, existingBadges }) {
  const newBadges = {};

  for (const userId of Object.keys(players)) {
    const playerBadges = existingBadges[userId] || {};
    const has = (id) => id in playerBadges;

    const results = [];
    const matchDays = {};
    const userWagers = wagers?.[userId] || {};

    for (const match of completedMatches) {
      const key = `${match.id - 1}`;
      const winner = getWinner(match);
      const userVote = getMatchVote(votes, key, match.messageId, userId);
      if (userVote === null) continue;

      const isCorrect = userVote === winner;
      const minorityPick = isMinorityPick(votes, key, match.messageId, userVote);
      results.push({
        matchId: match.id,
        isCorrect,
        winner,
        vote: userVote,
        home: match.home,
        away: match.away,
        minorityPick,
        majorityPick: isMajorityPick(votes, key, match.messageId, userVote),
        doubleDown: userWagers?.[match.id]?.doubleDown === true,
        date: match.date,
      });

      if (isCorrect && minorityPick) {
        results[results.length - 1].minorityWin = true;
      }

      const day = getMatchDay(match.date);
      if (!matchDays[day]) matchDays[day] = [];
      matchDays[day].push(isCorrect);
    }

    const earned = [];

    if (!has('first_blood') && results.some((r) => r.isCorrect)) {
      earned.push('first_blood');
    }

    if (!has('facepalm') && results.some((r) => !r.isCorrect)) {
      earned.push('facepalm');
    }

    const maxWinStreak = longestStreak(results, true);
    if (!has('legendary_streak') && maxWinStreak >= 7) earned.push('legendary_streak');
    if (!has('oracle') && maxWinStreak >= 5) earned.push('oracle');
    if (!has('on_fire') && maxWinStreak >= 3) earned.push('on_fire');
    if (!has('mini_streak') && maxWinStreak >= 2) earned.push('mini_streak');

    const maxLossStreak = longestStreak(results, false);
    if (!has('free_fall') && maxLossStreak >= 5) earned.push('free_fall');
    if (!has('rough_patch') && maxLossStreak >= 3) earned.push('rough_patch');

    if (!has('streak_breaker') && hasStreakThenLoss(results, 3)) {
      earned.push('streak_breaker');
    }

    if (!has('bounce_back') && hasLossThenWin(results)) {
      earned.push('bounce_back');
    }

    if (!has('ping_pong') && hasAlternatingResults(results, 4)) {
      earned.push('ping_pong');
    }

    const correctPicks = results.filter((r) => r.isCorrect).length;
    if (!has('sharpshooter') && correctPicks >= 10) earned.push('sharpshooter');

    const wrongPicks = results.filter((r) => !r.isCorrect).length;
    if (!has('anti_oracle') && wrongPicks >= 5) earned.push('anti_oracle');
    if (!has('coin_tosser') && correctPicks >= 5 && wrongPicks >= 5) earned.push('coin_tosser');

    const correctDraws = results.filter((r) => r.isCorrect && r.winner === 'draw').length;
    if (!has('lucky_draw') && correctDraws >= 1) earned.push('lucky_draw');
    if (!has('draw_whisperer') && correctDraws >= 3) earned.push('draw_whisperer');

    const drawPicks = results.filter((r) => r.vote === 'draw').length;
    if (!has('draw_addict') && drawPicks >= 5) earned.push('draw_addict');
    if (!has('allergic_to_draws') && results.length >= 10 && drawPicks === 0) earned.push('allergic_to_draws');

    const wrongDraws = results.filter((r) => !r.isCorrect && r.vote === 'draw').length;
    if (!has('draw_bait') && wrongDraws >= 3) earned.push('draw_bait');

    const homePicks = results.filter((r) => r.vote === r.home).length;
    if (!has('homebody') && homePicks >= 5) earned.push('homebody');

    const awayPicks = results.filter((r) => r.vote === r.away).length;
    if (!has('tourist') && awayPicks >= 5) earned.push('tourist');

    const maxSameTeamPicks = mostCommonVoteCount(results);
    if (!has('fan_club') && maxSameTeamPicks >= 3) earned.push('fan_club');

    const correctDoubleDowns = results.filter((r) => r.isCorrect && r.doubleDown).length;
    if (!has('clutch_player') && correctDoubleDowns >= 3) earned.push('clutch_player');

    const wrongDoubleDowns = results.filter((r) => !r.isCorrect && r.doubleDown).length;
    if (!has('double_oops') && wrongDoubleDowns >= 1) earned.push('double_oops');

    const ddCount = Object.values(userWagers).filter((w) => w.doubleDown).length;
    if (!has('high_roller') && ddCount >= 10) earned.push('high_roller');

    const minorityWins = results.filter((r) => r.minorityWin).length;
    if (!has('brave_call') && minorityWins >= 1) earned.push('brave_call');
    if (!has('underdog') && minorityWins >= 3) earned.push('underdog');

    const minorityPicks = results.filter((r) => r.minorityPick).length;
    if (!has('hipster') && minorityPicks >= 5) earned.push('hipster');

    const majorityPicks = results.filter((r) => r.majorityPick).length;
    if (!has('bandwagon') && majorityPicks >= 5) earned.push('bandwagon');

    const curseStats = getCurseStats(userId, players, completedMatches, votes, curses);
    if (!has('hex_master') && curseStats.wins >= 1) earned.push('hex_master');
    if (!has('karma_boomerang') && curseStats.backfires >= 1) earned.push('karma_boomerang');
    if (!has('curse_magnet') && curseStats.received >= 3) earned.push('curse_magnet');
    if (!has('clean_escape') && curseStats.survived >= 1) earned.push('clean_escape');
    if (!has('voodoo_doll') && curseStats.maxSameTarget >= 3) earned.push('voodoo_doll');
    if (!has('friendly_fire') && curseStats.samePickCurses >= 1) earned.push('friendly_fire');

    if (!has('bankrupt') && players[userId].points < 0) {
      earned.push('bankrupt');
    }

    if (!has('comeback') && players[userId].hadNegativeBalance && players[userId].points > 0) {
      earned.push('comeback');
    }

    if (!has('perfect_day')) {
      for (const dayResults of Object.values(matchDays)) {
        if (dayResults.length >= 2 && dayResults.every(Boolean)) {
          earned.push('perfect_day');
          break;
        }
      }
    }

    if (!has('double_trouble') && ddCount >= 5) {
      earned.push('double_trouble');
    }

    if (!has('all_in_rookie') && ddCount >= 1) {
      earned.push('all_in_rookie');
    }

    if (earned.length > 0) {
      newBadges[userId] = [];
      for (const badgeId of earned) {
        const matchId = completedMatches[completedMatches.length - 1]?.id;
        const awarded = await awardBadge(userId, badgeId, { matchId });
        if (awarded) {
          newBadges[userId].push(BADGE_MAP[badgeId]);
          logger.info(`New badge [${badgeId}] for user [${userId}]`);
        }
      }
      if (newBadges[userId].length === 0) delete newBadges[userId];
    }
  }

  return newBadges;
}

export function formatBadges(storedBadges) {
  if (!storedBadges || Object.keys(storedBadges).length === 0) return '';
  return Object.keys(storedBadges)
    .filter((id) => id in BADGE_MAP)
    .map((id) => BADGE_MAP[id].icon)
    .join(' ');
}

export function formatBadgesDetailed(storedBadges) {
  if (!storedBadges || Object.keys(storedBadges).length === 0) return '*Chưa có gì cả*';
  return Object.keys(storedBadges)
    .filter((id) => id in BADGE_MAP)
    .map((id) => `${BADGE_MAP[id].icon} **${BADGE_MAP[id].name}** — ${BADGE_MAP[id].desc}`)
    .join('\n');
}

function isMinorityPick(votes, key, messageId, userVote) {
  const matchVotes = getMatchVotes(votes, key, messageId);
  if (!matchVotes) return false;
  const allVotes = Object.values(matchVotes).map((v) => v.vote);
  const count = allVotes.filter((v) => v === userVote).length;
  return count < allVotes.length / 2;
}

function isMajorityPick(votes, key, messageId, userVote) {
  const matchVotes = getMatchVotes(votes, key, messageId);
  if (!matchVotes) return false;
  const allVotes = Object.values(matchVotes).map((v) => v.vote);
  if (allVotes.length < 2) return false;
  const count = allVotes.filter((v) => v === userVote).length;
  return count > allVotes.length / 2;
}

function longestStreak(results, correctValue) {
  let max = 0;
  let current = 0;
  for (const r of results) {
    if (r.isCorrect === correctValue) {
      current++;
      if (current > max) max = current;
    } else {
      current = 0;
    }
  }
  return max;
}

function hasStreakThenLoss(results, minStreak) {
  let streak = 0;
  for (const r of results) {
    if (r.isCorrect) {
      streak++;
    } else {
      if (streak >= minStreak) return true;
      streak = 0;
    }
  }
  return false;
}

function hasLossThenWin(results) {
  for (let i = 1; i < results.length; i++) {
    if (!results[i - 1].isCorrect && results[i].isCorrect) return true;
  }
  return false;
}

function hasAlternatingResults(results, minLength) {
  let streak = 1;
  for (let i = 1; i < results.length; i++) {
    if (results[i].isCorrect !== results[i - 1].isCorrect) {
      streak++;
      if (streak >= minLength) return true;
    } else {
      streak = 1;
    }
  }
  return false;
}

function mostCommonVoteCount(results) {
  const counts = {};
  let max = 0;
  for (const result of results) {
    if (result.vote === 'draw') continue;
    counts[result.vote] = (counts[result.vote] || 0) + 1;
    if (counts[result.vote] > max) max = counts[result.vote];
  }
  return max;
}

function getCurseStats(userId, players, completedMatches, votes, curses = {}) {
  const stats = {
    wins: 0,
    backfires: 0,
    received: 0,
    survived: 0,
    maxSameTarget: 0,
    samePickCurses: 0,
  };
  const targetCounts = {};

  for (const match of completedMatches) {
    const matchCurses = curses?.[match.id];
    if (!matchCurses) continue;

    const winner = getWinner(match);
    if (!winner) continue;

    const key = `${match.id - 1}`;
    for (const [curserId, entry] of Object.entries(matchCurses)) {
      const target = entry?.target;
      if (!target || !(curserId in players) || !(target in players)) continue;

      let targetVote = getMatchVote(votes, key, match.messageId, target);
      if (targetVote === null) {
        targetVote = match.randomPicks?.[target] || null;
      }
      const curserVote = getMatchVote(votes, key, match.messageId, curserId);

      if (curserId === userId) {
        targetCounts[target] = (targetCounts[target] || 0) + 1;
        if (targetCounts[target] > stats.maxSameTarget) stats.maxSameTarget = targetCounts[target];
        if (targetVote !== null) {
          if (targetVote === winner) stats.backfires++;
          else stats.wins++;
          if (curserVote !== null && curserVote === targetVote) stats.samePickCurses++;
        }
      }

      if (target === userId) {
        stats.received++;
        if (targetVote === winner) stats.survived++;
      }
    }
  }

  return stats;
}
