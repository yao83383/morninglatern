// 《晨灯物语》激励视频奖池（地图右上角「补给」按钮）
// 设计依据见 docs/AD_ECONOMY.md；校验：node tools/check_ad_rewards.js
//
// 规则摘要（v3：宝箱制 + 方案 B）：
//   - 每次看完广告先按 boxes 抽 1~3 个宝箱，每个宝箱独立从当档 pool 抽一件（一个 entry，qty 为件数区间）。
//   - 箱子数 >= 2 时，每个箱子只从 rarity <= multiBoxMaxRarity（rare）的条目抽 → epic 只会出现在「单箱」广告里。
//   - 按 ST.s.chapter 选 chapter <= 当前章节的最高一档。
//   - 上限：单箱广告 <= 当章普通战斗金币 × 8；多箱广告合计（3 × 最贵的 common/rare 条目）<= × 8，
//     即 common / rare 条目单件 <= × 2.67，epic 条目单件 <= × 8。
//   - epic = 启明卷轴 + 1~2 件当章商店（或低一档）的防具 / 饰品；不放攻击装备、宝箱 / 锻造 / Boss 关键装备、
//     对当章 Boss 状态技免疫的饰品，不放伤害道具（holy_water）。
//   - 复活（晨星铃）、群体大回复（万灯露）、全状态解药（清心香）、融石软膏：每箱件数有上限。
module.exports = {
  dailyLimit: 50,         // 每天最多几次（制作人定为 50，配合 decay 递减）
  cooldownSec: 0,         // 两次之间的冷却秒数，0 表示没有冷却
  // 每次广告给几个宝箱：[箱子数, 权重]。期望 1.38 箱；约 30% 的广告会多给箱子
  boxes: [[1, 70], [2, 22], [3, 8]],
  // 箱子数 >= 2 时每个箱子的 rarity 上限
  multiBoxMaxRarity: 'rare',
  // 保底按广告次数计：连续 4 次广告都没有任何一个箱子出 rare 以上，第 5 次广告的第 1 个箱子必定从 rare 以上（且不超过本次上限）抽
  pity: { every: 4, minRarity: 'rare' },
  // 递减奖励：按「今天第几次观看」取第一个 upTo >= 次数的档。
  //   mult：金币 × mult（四舍五入，最少 1）；道具件数 × mult 四舍五入（最少 1 件）；mult < 1 时道具条目权重也 × mult。
  //   maxRarity：本档最高稀有度；boxes：非 null 时覆盖宝箱数分布；保底只在 maxRarity >= rare 的档生效。
  //   goldOnly：true 时本档奖池只保留 type:'gold' 的条目。
  // 约束：第 1~6 次与原来完全一样；每天看满 50 次的总收益 <= 本章收入 80%（tools/check_ad_rewards.js 校验）。
  decay: [
    { upTo: 6,  mult: 1,     maxRarity: 'epic',   boxes: null },                               // 第 1~6 次：完整奖励（多箱、epic、保底）
    { upTo: 10, mult: 0.5,   maxRarity: 'rare',   boxes: [[1, 80], [2, 20]] },                 // 第 7~10 次：半价，可出少量道具和 rare，保底仍生效
    { upTo: 20, mult: 0.2,   maxRarity: 'common', boxes: [[1, 1]], goldOnly: true },           // 第 11~20 次：只给金币 × 0.2
    { upTo: 50, mult: 0.075, maxRarity: 'common', boxes: [[1, 1]], goldOnly: true },           // 第 21~50 次：只给金币 × 0.075
  ],
  tiers: [
    // 第 1 章（普通战斗约 41 金/场 → 多箱可抽条目上限约 110，epic 上限约 331）
    { chapter: 1, pool: [
      { type: 'gold', min: 60, max: 100, w: 30, rarity: 'common' },
      { type: 'item', id: 'herb', qty: [1, 3], w: 22, rarity: 'common' },
      { type: 'item', id: 'ether_drop', qty: [1, 1], w: 12, rarity: 'common' },
      { type: 'item', id: 'antidote', qty: [2, 3], w: 8, rarity: 'common' },
      { type: 'item', id: 'repel_incense', qty: [1, 1], w: 8, rarity: 'common' },
      { type: 'item', id: 'hi_herb', qty: [1, 1], w: 8, rarity: 'rare' },
      { type: 'item', id: 'herb', qty: [4, 5], w: 5, rarity: 'rare' },
      { type: 'gold', min: 100, max: 110, w: 3, rarity: 'rare' },
      { type: 'item', id: 'exp_scroll', qty: [1, 1], w: 3, rarity: 'epic' },
      { type: 'item', id: 'leather_vest', qty: [1, 1], w: 1, rarity: 'epic' },    // 村庄武器店 120
      { type: 'item', id: 'blessed_robe', qty: [1, 1], w: 1, rarity: 'epic' },    // 村庄武器店 260
    ]},
    // 第 2 章（约 204 金/场 → 多箱条目上限约 543，epic 上限约 1629）
    { chapter: 2, pool: [
      { type: 'gold', min: 300, max: 500, w: 26, rarity: 'common' },
      { type: 'item', id: 'hi_herb', qty: [1, 2], w: 18, rarity: 'common' },
      { type: 'item', id: 'ether_drop', qty: [1, 2], w: 12, rarity: 'common' },
      { type: 'item', id: 'voice_leaf', qty: [1, 2], w: 10, rarity: 'common' },
      { type: 'item', id: 'repel_incense', qty: [1, 1], w: 7, rarity: 'common' },
      { type: 'item', id: 'c2_mat_bogwood', qty: [1, 2], w: 6, rarity: 'common' },
      { type: 'item', id: 'c2_mat_ink', qty: [1, 2], w: 6, rarity: 'common' },
      { type: 'item', id: 'revive_feather', qty: [1, 1], w: 6, rarity: 'rare' },
      { type: 'item', id: 'hi_herb', qty: [2, 3], w: 5, rarity: 'rare' },
      { type: 'item', id: 'exp_scroll', qty: [1, 1], w: 3, rarity: 'epic' },
      { type: 'item', id: 'c2_snakebone_charm', qty: [1, 1], w: 1, rarity: 'epic' }, // c2_arms 600
      { type: 'item', id: 'c2_tide_cloak', qty: [1, 1], w: 1, rarity: 'epic' },      // c2_arms 700
    ]},
    // 第 3 章（约 445 金/场 → 多箱条目上限约 1186，epic 上限约 3557）
    { chapter: 3, pool: [
      { type: 'gold', min: 700, max: 1100, w: 26, rarity: 'common' },
      { type: 'item', id: 'hi_herb', qty: [2, 3], w: 16, rarity: 'common' },
      { type: 'item', id: 'ether_drop', qty: [1, 2], w: 12, rarity: 'common' },
      { type: 'item', id: 'mint_drop', qty: [1, 2], w: 9, rarity: 'common' },
      { type: 'item', id: 'repel_incense', qty: [1, 1], w: 7, rarity: 'common' },
      { type: 'item', id: 'c3_mat_copper', qty: [1, 2], w: 7, rarity: 'common' },
      { type: 'item', id: 'c3_mat_sting', qty: [1, 2], w: 6, rarity: 'common' },
      { type: 'item', id: 'c3_mat_pearl', qty: [1, 1], w: 4, rarity: 'rare' },
      { type: 'item', id: 'revive_feather', qty: [1, 1], w: 6, rarity: 'rare' },
      { type: 'item', id: 'exp_scroll', qty: [1, 1], w: 3, rarity: 'epic' },
      { type: 'item', id: 'c3_sand_cloak', qty: [1, 1], w: 1, rarity: 'epic' },      // c3_arms 1800
      { type: 'item', id: 'c3_silk_vestment', qty: [1, 1], w: 1, rarity: 'epic' },   // c3_arms 1900
    ]},
    // 第 4 章（约 964 金/场 → 多箱条目上限约 2570，epic 上限约 7711）
    { chapter: 4, pool: [
      { type: 'gold', min: 1500, max: 2300, w: 24, rarity: 'common' },
      { type: 'item', id: 'hi_herb', qty: [3, 4], w: 16, rarity: 'common' },
      { type: 'item', id: 'ether_drop', qty: [2, 3], w: 12, rarity: 'common' },
      { type: 'item', id: 'soft_salve', qty: [1, 2], w: 10, rarity: 'common' },
      { type: 'item', id: 'repel_incense', qty: [1, 1], w: 6, rarity: 'common' },
      { type: 'item', id: 'c4_mat_frostiron', qty: [1, 2], w: 7, rarity: 'common' },
      { type: 'item', id: 'c4_mat_antler', qty: [1, 1], w: 6, rarity: 'common' },
      { type: 'item', id: 'clear_incense', qty: [1, 1], w: 5, rarity: 'rare' },
      { type: 'item', id: 'revive_feather', qty: [1, 2], w: 5, rarity: 'rare' },
      { type: 'item', id: 'exp_scroll', qty: [1, 1], w: 3, rarity: 'epic' },
      { type: 'item', id: 'c4_frost_cloak', qty: [1, 1], w: 1, rarity: 'epic' },     // c4_arms 3900
      { type: 'item', id: 'c4_guard_ring', qty: [1, 1], w: 1, rarity: 'epic' },      // c4_arms 4000
    ]},
    // 第 5 章（约 1094 金/场 → 多箱条目上限约 2916，epic 上限约 8749）
    { chapter: 5, pool: [
      { type: 'gold', min: 1700, max: 2600, w: 24, rarity: 'common' },
      { type: 'item', id: 'hi_herb', qty: [3, 5], w: 16, rarity: 'common' },
      { type: 'item', id: 'c5_star_ether', qty: [1, 1], w: 9, rarity: 'common' },
      { type: 'item', id: 'clear_incense', qty: [1, 2], w: 8, rarity: 'common' },
      { type: 'item', id: 'repel_incense', qty: [1, 1], w: 6, rarity: 'common' },
      { type: 'item', id: 'c5_mat_coreiron', qty: [1, 2], w: 7, rarity: 'common' },
      { type: 'item', id: 'c5_mat_stardust', qty: [1, 1], w: 5, rarity: 'rare' },
      { type: 'item', id: 'c5_elixir', qty: [1, 1], w: 4, rarity: 'rare' },
      { type: 'item', id: 'revive_feather', qty: [1, 2], w: 5, rarity: 'rare' },
      { type: 'item', id: 'exp_scroll', qty: [1, 1], w: 3, rarity: 'epic' },
      { type: 'item', id: 'c5_mana_pendant', qty: [1, 1], w: 1.4, rarity: 'epic' },  // c5_arms 3000
      { type: 'item', id: 'c5_sky_cloak', qty: [1, 1], w: 0.7, rarity: 'epic' },     // c5_arms 8200
    ]},
  ],
};
