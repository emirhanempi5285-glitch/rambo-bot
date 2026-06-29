import { getWinner, getMatchDay, getMatchVote, getMatchVotes } from '../utils/helper.js';
import { awardBadge } from '../db/badges.js';
import logger from '../utils/logger.js';

/**
 * @typedef {{ id: string, icon: string, name: string, desc: string }} BadgeDef
 * @typedef {{ type: 'milestone'|'single', milestone?: string, threshold?: number }} BadgeContext
 */

const MILESTONE_BADGES = {
  win_count: {
    10: { id: 'sharpshooter', icon: '🎯', name: 'Thiện Xạ', desc: 'Đúng 10 trận' },
    40: { id: 'prediction_master', icon: '🧠', name: 'Bậc Thầy', desc: 'Đúng 40 trận' },
    50: { id: 'high_prophet', icon: '🧙', name: 'Tiên Tri', desc: 'Đúng 50 trận' },
    60: { id: 'predictor_champion', icon: '🏆', name: 'Vua Dự Đoán', desc: 'Đúng 60 trận' },
    70: { id: 'predictor_god', icon: '👼', name: 'Thần Thánh', desc: 'Đúng 70 trận' },
  },
  win_streak: {
    1: { id: 'first_blood', icon: '🩸', name: 'Máu Đầu', desc: 'Đúng lần đầu tiên' },
    2: { id: 'mini_streak', icon: '✨', name: 'Vào Nhịp', desc: 'Đúng 2 trận liền' },
    3: { id: 'on_fire', icon: '🔥', name: 'Cháy', desc: 'Đúng 3 trận liền' },
    5: { id: 'oracle', icon: '🔮', name: 'Thầy Bói', desc: 'Đúng 5 trận liền' },
    7: { id: 'legendary_streak', icon: '👑', name: 'Bất Bại', desc: 'Đúng 7 trận liền' },
    10: { id: 'immortal_run', icon: '🌪️', name: 'Bất Tử', desc: 'Đúng 10 trận liền' },
  },
  loss_count: {
    5: { id: 'anti_oracle', icon: '🙃', name: 'Thầy Bói Ngược', desc: 'Sai 5 trận' },
    40: { id: 'harbinger', icon: '🌑', name: 'Điềm Gở', desc: 'Sai 40 trận' },
    50: { id: 'bane', icon: '💊', name: 'Tai Ương', desc: 'Sai 50 trận' },
    60: { id: 'doomsayer', icon: '💥', name: 'Thảm Hoạ', desc: 'Sai 60 trận' },
    70: { id: 'reaper', icon: '😈', name: 'Thần Chết', desc: 'Sai 70 trận' },
  },
  loss_streak: {
    1: { id: 'facepalm', icon: '🤦', name: 'Úi Dồi Ôi', desc: 'Sai lần đầu tiên' },
    3: { id: 'rough_patch', icon: '🌧️', name: 'Ngày Mưa', desc: 'Sai 3 trận liền' },
    5: { id: 'free_fall', icon: '🕳️', name: 'Rơi Tự Do', desc: 'Sai 5 trận liền' },
    7: { id: 'comet', icon: '☄️', name: 'Sao Chổi', desc: 'Sai 7 trận liền' },
    10: { id: 'extinction', icon: '🦖', name: 'Tuyệt Chủng', desc: 'Sai 10 trận liền' },
  },
  switch_streak: {
    2: { id: 'bounce_back', icon: '🔁', name: 'Trở Lại', desc: 'Đúng ngay sau một trận sai' },
    4: { id: 'ping_pong', icon: '🏓', name: 'Tâm Lý Bất Ổn', desc: 'Đúng sai xen kẽ 4 trận liền' },
    8: { id: 'mood_swings', icon: '🛝', name: 'Thất Thường', desc: 'Đúng sai xen kẽ 8 trận liền' },
    10: { id: 'glider', icon: '🎢', name: 'Tàu Lượn', desc: 'Đúng sai xen kẽ 10 trận liền' },
  },
  draw_count: {
    5: { id: 'draw_addict', icon: '🧃', name: 'Nghiện Hoà', desc: 'Chọn hoà 5 lần' },
    20: { id: 'peacekeeper', icon: '🕊️', name: 'Sứ Giả Hoà Bình', desc: 'Chọn hoà 20 lần' },
    30: { id: 'diplomat', icon: '🤵‍♂️', name: 'Nhà Ngoại Giao', desc: 'Chọn hoà 30 lần' },
    50: { id: 'switzerland', icon: '🇨🇭', name: 'Thuỵ Sĩ', desc: 'Chọn hoà 50 lần' },
  },
  draw_win_count: {
    1: { id: 'lucky_draw', icon: '🍀', name: 'Hoà Có Lời', desc: 'Đúng 1 trận hoà' },
    3: { id: 'draw_whisperer', icon: '🟰', name: 'Thánh Hoà', desc: 'Đúng 3 trận hoà' },
    10: { id: 'draw_specialist', icon: '🫂', name: 'Bậc Thầy Hoà Giải', desc: 'Đúng 10 trận hoà' },
    20: { id: 'draw_master', icon: '⚖️', name: 'Luật Sư', desc: 'Đúng 20 trận hoà' },
    30: { id: 'draw_oracle', icon: '☮️', name: 'Nobel Hoà Bình', desc: 'Đúng 30 trận hoà' },
  },
  draw_loss_count: {
    3: { id: 'draw_bait', icon: '🪤', name: 'Bẫy Hoà', desc: 'Sai 3 trận hoà' },
    10: { id: 'draw_copium', icon: '🤞', name: 'Người Tích Cực', desc: 'Sai 10 trận hoà' },
    20: { id: 'draw_hopeless', icon: '🪨', name: 'Cố Chấp', desc: 'Sai 20 trận hoà' },
    30: { id: 'draw_delusion', icon: '🫧', name: 'Ảo Tưởng', desc: 'Sai 30 trận hoà' },
  },
  majority_count: {
    5: { id: 'bandwagon', icon: '🚌', name: 'Xe Buýt Đông Người', desc: 'Chọn theo số đông 5 lần' },
    30: { id: 'copycat', icon: '🦜', name: 'Bắt Chước', desc: 'Chọn theo số đông 30 lần' },
    50: { id: 'crowd_favorite', icon: '🏛️', name: 'Ý Dân', desc: 'Chọn theo số đông 50 lần' },
    70: { id: 'npc', icon: '🤖', name: 'NPC', desc: 'Chọn theo số đông 70 lần' },
  },
  minority_count: {
    5: { id: 'hipster', icon: '🕶️', name: 'Không Theo Trend', desc: 'Chọn cửa ít người 5 lần' },
    30: { id: 'maverick', icon: '🦨', name: 'Kẻ Phá Cách', desc: 'Chọn cửa ít người 30 lần' },
    40: { id: 'black_sheep', icon: '🐑', name: 'Cừu Đen', desc: 'Chọn cửa ít người 40 lần' },
    50: { id: 'rebel', icon: '🛡️', name: 'Phản Động', desc: 'Chọn cửa ít người 50 lần' },
  },
  minority_win_count: {
    1: { id: 'brave_call', icon: '🦊', name: 'Dám Chọn', desc: 'Đúng 1 lần khi ít người chọn' },
    3: { id: 'underdog', icon: '🐺', name: 'Sói Đơn Độc', desc: 'Đúng 3 lần khi ít người chọn' },
    20: { id: 'phoenix_pick', icon: '🐦‍🔥', name: 'Phượng Hoàng', desc: 'Đúng 20 lần khi ít người chọn' },
    30: { id: 'unicorn', icon: '🦄', name: 'Kỳ Lân', desc: 'Đúng 30 lần khi ít người chọn' },
  },
  double_down_count: {
    1: { id: 'all_in_rookie', icon: '🎲', name: 'Tập Tất Tay', desc: 'Double-down lần đầu' },
    5: { id: 'double_trouble', icon: '⏫', name: 'Double Trouble', desc: 'Double-down 5 lần' },
    10: { id: 'high_roller', icon: '💸', name: 'Tất Tay', desc: 'Double-down 10 lần' },
    20: { id: 'jackpot', icon: '🍯', name: 'Nổ Hũ', desc: 'Double-down 20 lần' },
  },
  double_down_win_count: {
    3: { id: 'clutch_player', icon: '⚡', name: 'Đánh Là Trúng', desc: 'Double-down đúng 3 lần' },
    5: { id: 'poker_face', icon: '♠️', name: 'Quách Tỉnh', desc: 'Double-down đúng 5 lần' },
    10: { id: 'casino_king', icon: '🎰', name: 'Vua Bài', desc: 'Double-down đúng 10 lần' },
  },
  double_down_loss_count: {
    1: { id: 'double_oops', icon: '🫠', name: 'Gấp Đôi Nỗi Đau', desc: 'Double-down sai 1 lần' },
    5: { id: 'broken_bankroll', icon: '📉', name: 'Cháy Tài Khoản', desc: 'Double-down sai 5 lần' },
    10: { id: 'penniless', icon: '🪦', name: 'Bay Màu', desc: 'Double-down sai 10 lần' },
  },
  curse_received_count: {
    3: { id: 'curse_magnet', icon: '🧲', name: 'Nam Châm Tâm Linh', desc: 'Bị nguyền 3 lần' },
    7: { id: 'jinxed', icon: '🐈‍⬛', name: 'Vía Nặng', desc: 'Bị nguyền 7 lần' },
    15: { id: 'haunted', icon: '👻', name: 'Ma Ám', desc: 'Bị nguyền 15 lần' },
  },
  curse_sent_count: {
    3: { id: 'voodoo_doll', icon: '🪆', name: 'Búp Bê Voodoo', desc: 'Nguyền một người 3 lần' },
    7: { id: 'professional_hater', icon: '🗣️', name: 'Cà Khịa', desc: 'Nguyền một người 7 lần' },
    15: { id: 'arch_nemesis', icon: '🥷', name: 'Kẻ Thù Truyền Kiếp', desc: 'Nguyền một người 15 lần' },
  },
  curse_success_count: {
    1: { id: 'hex_master', icon: '🧿', name: 'Bùa Linh', desc: 'Nguyền trúng 1 lần' },
    7: { id: 'miraculous', icon: '🧞‍♂️', name: 'Linh Ứng', desc: 'Nguyền trúng 7 lần' },
    15: { id: 'dark_sorcerer', icon: '👹', name: 'Phù Thủy Hắc Ám', desc: 'Nguyền trúng 15 lần' },
  },
  curse_fail_count: {
    1: { id: 'karma_boomerang', icon: '🪃', name: 'Nghiệp Quật', desc: 'Nguyền bị phản damage 1 lần' },
    7: { id: 'curse_backfire', icon: '💫', name: 'Phản Phệ', desc: 'Nguyền bị phản damage 7 lần' },
    15: { id: 'skill_issue', icon: '🦽', name: 'Vấn Đề Kỹ Năng', desc: 'Nguyền bị phản damage 15 lần' },
  },
  team_pick_count: {
    3: { id: 'fan_club', icon: '📣', name: 'Hội Cổ Động Viên', desc: 'Chọn một đội 3 lần' },
    5: { id: 'super_fan', icon: '🪭', name: 'Fan Cứng', desc: 'Chọn một đội 5 lần' },
    8: { id: 'loyal_fan', icon: '🥅', name: 'Trung Thành', desc: 'Chọn một đội 8 lần' },
  },
  money_count: {
    1: { id: 'bankrupt', icon: '💀', name: 'Vỡ Nợ', desc: 'Âm điểm' },
    2: { id: 'comeback', icon: '🦅', name: 'Hồi Sinh', desc: 'Từ âm điểm leo lên dương' }
  },
};

export const SINGLE_BADGES_DEFS = [
  { id: 'perfect_day', icon: '💎', name: 'Ngày Hoàn Hảo', desc: 'Đúng hết mọi trận trong ngày' },
  { id: 'clean_escape', icon: '🕊️', name: 'Né Bùa', desc: 'Bị nguyền nhưng vẫn đoán đúng' },
  { id: 'friendly_fire', icon: '🤝', name: 'Bắn Nhầm Đồng Đội', desc: 'Nguyền người chọn giống mình' },
  { id: 'streak_breaker', icon: '💔', name: 'Gãy Chuỗi', desc: 'Sai sau khi đúng 3+ trận liền' },
];

export const MILESTONE_TYPES = Object.keys(MILESTONE_BADGES)
const MILESTONE_BADGE_DEFS = Object.entries(MILESTONE_BADGES).flatMap(([type, ranks]) => Object.entries(ranks).flatMap(([r, badge]) => ({ ...badge, type, rank: +r })));
export const BADGE_DEFS = [...MILESTONE_BADGE_DEFS, ...SINGLE_BADGES_DEFS];
export const BADGE_MAP = Object.fromEntries(BADGE_DEFS.map((b) => [b.id, b]));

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

    const milestones = Object.fromEntries(MILESTONE_TYPES.map((type) => [type, 0]));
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
      const majorityPick = isMajorityPick(votes, key, match.messageId, userVote);
      const doubleDown = userWagers?.[match.id]?.doubleDown === true;
      results.push({
        matchId: match.id,
        isCorrect,
        winner,
        vote: userVote,
      });

      const day = getMatchDay(match.date);
      if (!matchDays[day]) matchDays[day] = [];
      matchDays[day].push(isCorrect);

      const addMilestone = (prefix = "") => {
        milestones[prefix + 'count']++
        milestones[prefix + 'win_count'] += +isCorrect;
        milestones[prefix + 'loss_count'] += +!isCorrect;
      }
      addMilestone();
      if (userVote === 'draw') addMilestone('draw_');
      if (minorityPick) addMilestone('minority_');
      if (majorityPick) addMilestone('majority_');
      if (doubleDown) addMilestone('double_down_');
    }

    const earned = [];

    const curseStats = getCurseStats(userId, players, completedMatches, votes, curses);
    milestones.curse_received_count = curseStats.received;
    milestones.curse_sent_count = curseStats.maxSameTarget;
    milestones.curse_success_count = curseStats.wins;
    milestones.curse_fail_count = curseStats.backfires;
    milestones.win_streak = longestStreak(results, true);
    milestones.loss_streak = longestStreak(results, false);
    milestones.switch_streak = longestAlternating(results);
    milestones.team_pick_count = mostCommonVoteCount(results);
    milestones.money_count = getMoneyMilestoneRank(players[userId]);

    const userHighest = getPlayerHighestMilestone(playerBadges);
    for (const type of Object.keys(MILESTONE_BADGES)) {
      const rank = milestones[type] || 0;
      const badge = MILESTONE_BADGES[type]?.[rank];
      const currentHighest = userHighest[type] || 0
      if (badge && currentHighest < rank && !playerBadges[badge.id]) earned.push(badge.id);
    }

    // single badges
    if (!has('clean_escape') && curseStats.survived >= 1) earned.push('clean_escape');
    if (!has('friendly_fire') && curseStats.samePickCurses >= 1) earned.push('friendly_fire');
    if (!has('streak_breaker') && hasStreakThenLoss(results, 3)) {
      earned.push('streak_breaker');
    }
    if (!has('perfect_day')) {
      for (const dayResults of Object.values(matchDays)) {
        if (dayResults.length >= 2 && dayResults.every(Boolean)) {
          earned.push('perfect_day');
          break;
        }
      }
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
  if (!storedBadges?.length) return '*Chưa có gì cả*';
  return storedBadges
    .filter(({ id }) => id in BADGE_MAP)
    .map(({ id }) => `${BADGE_MAP[id].icon} **${BADGE_MAP[id].name}** — ${BADGE_MAP[id].desc}`)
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


function longestAlternating(results) {
  let max = 0;
  let streak = 0;
  let previous = null;
  for (const result of results) {
    if (previous === null || result.isCorrect !== previous) {
      streak += 1;
    } else {
      streak = 1;
    }
    previous = result.isCorrect;
    if (streak > max) max = streak;
  }
  return max;
}

function getPlayerHighestMilestone(playerBadges) {
  const result = {}
  for (const id in playerBadges) {
    if (!(id in BADGE_MAP)) continue
    const { type, rank } = BADGE_MAP[id]
    if (!type) continue
    result[type] = Math.max(result[type] || 0, rank || 0);
  }
  return result;
}

function getMoneyMilestoneRank({ hadNegativeBalance, points }) {
  switch (true) {
    case hadNegativeBalance && points > 0:
      return 2;
    case points < 0:
      return 1;
    default:
      return 0;
  }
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

export function categorizeHighestBadges(storedBadges) {
  const result = { singleBadges: [], milestoneBadges: [] }
  const highestMilestones = {}
  for (const id in storedBadges) {
    if (!(id in BADGE_MAP)) continue
    const { type, rank } = BADGE_MAP[id]
    if (!type) result.singleBadges.push(BADGE_MAP[id])
    else if (rank > (highestMilestones[type]?.rank ?? 0)) highestMilestones[type] = BADGE_MAP[id]
  }
  result.milestoneBadges = Object.values(highestMilestones).sort((a, b) => (MILESTONE_TYPES.indexOf(a.type) - MILESTONE_TYPES.indexOf(b.type)))

  return result;
}
