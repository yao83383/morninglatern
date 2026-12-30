#!/usr/bin/env node
// 激励视频奖池校验 + 数值报表：node tools/check_ad_rewards.js
// 校验 js/data/ad_rewards.js 的格式、id、进度约束，并打印每档概率 / 期望 / 上限 / Boss 压力对照。
// 设计依据见 docs/AD_ECONOMY.md。错误 → 退出码 1；警告只打印。
'use strict';
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'js/data');
const DB = require(path.join(DATA, 'db.js'));
const MAPS1 = require(path.join(DATA, 'maps.js'));
const AD = require(path.join(DATA, 'ad_rewards.js'));

const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

// ------------------------------------------------------------------
// 设计假设（与 docs/AD_ECONOMY.md 保持一致）
// ------------------------------------------------------------------
// 每章普通战斗场数：第 1 章见 db.js 开头注释（~30），2~5 章见 STORY 8.1
const BATTLES = { 1: 30, 2: 40, 3: 45, 4: 50, 5: 55 };
// 每章预计游玩天数：看广告的多是中重度玩家，按每天约 60 分钟、各章时长 0.5/1.7/2/2.6/3 小时估算
const DAYS = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 3 };
// 单次奖励等价金币上限 = 当章普通战斗金币 × MAX_RATIO
const MAX_RATIO = 8;
// 平衡目标：满额看广告的额外价值 / 本章正常收入
const TARGET = [0.15, 0.30];
// 每天看满 dailyLimit 次时的占比：目标区间 [下限, 上限]，超过上限报错，低于下限警告
const TARGET_MAX_RANGE = [0.70, 0.80];
const TARGET_MAX = TARGET_MAX_RANGE[1];
// 敏感道具单次件数上限（复活、大回复、全解、融石）
const CAPS = {
  revive_feather: { 1: 1, 2: 1, 3: 1, 4: 2, 5: 2 },
  c5_elixir: 1,
  clear_incense: 2,
  soft_salve: 2,
  hi_herb: 6,
  exp_scroll: 1,
  c5_star_ether: 1,
};
// Boss 战时队伍（STORY 8.3 装备阶梯；第 1 章取 db.js 宝箱/商店最好的一套）
const PARTY = {
  1: { lv: 8, heroes: { silas: ['echo_blade', 'chain_mail'], mira: ['silver_rod', 'starlace_robe'], bran: ['war_axe', 'chain_mail'] } },
  2: { lv: 15, heroes: { silas: ['c2_tide_sword', 'c2_shark_mail'], mira: ['c2_tide_rod', 'c2_scholar_robe'], bran: ['c2_anchor_axe', 'c2_tar_leather'], eileen: ['c2_ink_wand', 'c2_tide_cloak'] } },
  3: { lv: 23, heroes: { silas: ['c3_sunsand_sword', 'c3_copper_scale'], mira: ['c3_sun_staff', 'c3_silk_vestment'], bran: ['c3_storm_axe', 'c3_studded_plate'], eileen: ['c3_mirage_wand', 'c3_sand_cloak'] } },
  4: { lv: 31, heroes: { silas: ['c4_frost_sword', 'c4_wolf_plate'], mira: ['c4_bell_staff', 'c4_snow_robe'], bran: ['c4_icebreaker', 'c4_bear_plate'], eileen: ['c4_cold_star_wand', 'c4_frost_cloak'] } },
  5: { lv: 40, heroes: { silas: ['c5_oath_sword', 'c5_star_plate'], mira: ['c5_chart_staff', 'c5_dawn_vestment'], bran: ['c5_forged_axe', 'c5_master_plate'], eileen: ['c5_resonance_wand', 'c5_sky_cloak'] } },
};
const BOSSES = { 1: ['golem'], 2: ['c2_tome_boss'], 3: ['c3_mirage_boss'], 4: ['c4_greycrown'], 5: ['c5_vesta', 'c5_fallen', 'c5_maw'] };

// ------------------------------------------------------------------
// 载入各章数据（逐章保留归属）
// ------------------------------------------------------------------
const CH = { 1: { items: DB.items, shops: DB.shops, enemies: DB.enemies, groups: DB.groups, recipes: {}, maps: MAPS1 } };
for (const c of [2, 3, 4, 5]) {
  try {
    CH[c] = require(path.join(DATA, 'chapters', 'ch' + c + '.js'));
  } catch (e) {
    err('第 ' + c + ' 章数据加载失败：' + e.message);
    CH[c] = {};
  }
}
const ITEMS = {}, SKILLS = Object.assign({}, DB.skills), ENEMIES = {};
for (const c in CH) {
  Object.assign(ITEMS, CH[c].items || {});
  Object.assign(SKILLS, CH[c].skills || {});
  Object.assign(ENEMIES, CH[c].enemies || {});
}

// 每章：商店货、宝箱内容、锻造产物、Boss 掉落、敌人掉落、普通战斗金币
const info = {};
function walkChests(o, out) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) return o.forEach((x) => walkChests(x, out));
  if (o.type === 'chest') out.push(o);
  for (const k in o) walkChests(o[k], out);
}
for (const c of [1, 2, 3, 4, 5]) {
  const m = CH[c];
  const I = (info[c] = { shop: new Set(), chest: new Set(), chestGold: 0, chestValue: 0, recipe: new Set(), bossDrop: new Set(), drop: new Set() });
  for (const k in m.shops || {}) (m.shops[k] || []).forEach((id) => I.shop.add(id));
  const chests = [];
  walkChests(m.maps, chests);
  for (const ch of chests) {
    if (ch.gold) I.chestGold += ch.gold;
    if (ch.item) {
      I.chest.add(ch.item);
      const it = ITEMS[ch.item];
      if (it && it.type !== 'key' && ['use', 'material'].includes(it.type)) I.chestValue += (it.price || 0) * (ch.qty || 1);
    }
  }
  for (const k in m.recipes || {}) I.recipe.add(m.recipes[k].result);
  // 普通战斗：排除 Boss / 剧情 / 精英群
  let gold = 0, n = 0, dropV = 0;
  for (const gid in m.groups || {}) {
    const g = m.groups[gid];
    const es = g.enemies.map((e) => ENEMIES[e]).filter(Boolean);
    if (es.some((e) => e.boss) || /boss|ambush|cultists|vesta|fallen|maw/.test(gid)) continue;
    gold += es.reduce((s, e) => s + (e.gold || 0), 0);
    dropV += es.reduce((s, e) => s + (e.drops || []).reduce((a, d) => a + ((ITEMS[d[0]] && ITEMS[d[0]].price) || 0) * d[1], 0), 0);
    n++;
  }
  I.battleGold = n ? gold / n : 0;
  I.dropValue = n ? dropV / n : 0;
  I.bossGold = 0;
  for (const eid in m.enemies || {}) {
    const e = m.enemies[eid];
    (e.drops || []).forEach((d) => (e.boss ? I.bossDrop : I.drop).add(d[0]));
    if (e.boss) I.bossGold += e.gold || 0;
  }
  // 精英剧情战（第 3 章灰衣执事群）按一次计入
  for (const gid in m.groups || {}) if (/cultists|ambush/.test(gid)) I.bossGold += m.groups[gid].enemies.reduce((s, e) => s + ((ENEMIES[e] && ENEMIES[e].gold) || 0), 0);
  I.income = BATTLES[c] * (I.battleGold + I.dropValue) + I.bossGold + I.chestGold + I.chestValue;
  // Boss 状态技
  I.bossStatus = new Set();
  for (const bid of BOSSES[c]) for (const [sid] of ENEMIES[bid] ? ENEMIES[bid].skills : []) if (SKILLS[sid] && SKILLS[sid].status) I.bossStatus.add(SKILLS[sid].status);
}
// 道具最早可获得章节（商店 / 宝箱 / 掉落 / 锻造）
function firstChapter(id) {
  for (const c of [1, 2, 3, 4, 5]) {
    const I = info[c];
    if (I.shop.has(id) || I.chest.has(id) || I.drop.has(id) || I.bossDrop.has(id) || I.recipe.has(id)) return c;
  }
  return null;
}
function firstShopChapter(id) {
  for (const c of [1, 2, 3, 4, 5]) if (info[c].shop.has(id)) return c;
  return null;
}

// ------------------------------------------------------------------
// 价值
// ------------------------------------------------------------------
function unitValue(id, c) {
  const it = ITEMS[id];
  if (!it) return 0;
  // 启明卷轴：3 场双倍经验 ≈ 省下 3 场战斗；按「3 场战斗金币」与标价取高者
  if (id === 'exp_scroll') return Math.max(it.price, 3 * info[c].battleGold);
  return it.price || 0;
}
const avgQty = (e) => (e.qty[0] + e.qty[1]) / 2;
function entryValue(e, c) {
  return e.type === 'gold' ? (e.min + e.max) / 2 : unitValue(e.id, c) * avgQty(e);
}
function entryMax(e, c) {
  return e.type === 'gold' ? e.max : unitValue(e.id, c) * e.qty[1];
}

// ------------------------------------------------------------------
// 格式校验
// ------------------------------------------------------------------
const RAR = ['common', 'rare', 'epic'];
const isNum = (x) => typeof x === 'number' && isFinite(x);
const isInt = (x) => Number.isInteger(x);
if (!isInt(AD.dailyLimit) || AD.dailyLimit < 1) err('dailyLimit 必须是正整数');
if (!isNum(AD.cooldownSec) || AD.cooldownSec < 0) err('cooldownSec 必须是 >= 0 的数');
if (!AD.pity || !isInt(AD.pity.every) || AD.pity.every < 1 || RAR.indexOf(AD.pity.minRarity) < 0) err('pity 格式应为 { every: 正整数, minRarity: common|rare|epic }');
if (!Array.isArray(AD.tiers) || !AD.tiers.length) err('tiers 必须是非空数组');
// boxes: [[箱子数, 权重], ...]，箱子数为正整数且不重复
const BOXES = Array.isArray(AD.boxes) ? AD.boxes : [];
if (!BOXES.length) err('boxes 必须是非空数组，如 [[1, 70], [2, 22], [3, 8]]');
{
  const seen = new Set();
  BOXES.forEach((b, i) => {
    if (!Array.isArray(b) || b.length !== 2 || !isInt(b[0]) || b[0] < 1 || !isNum(b[1]) || b[1] <= 0) err('boxes[' + i + '] 格式应为 [正整数箱子数, 正权重]');
    else if (seen.has(b[0])) err('boxes 中箱子数 ' + b[0] + ' 重复');
    else seen.add(b[0]);
  });
}
// multiBoxMaxRarity：箱子数 >= 2 时，每个箱子只从 rarity <= 该值的条目抽（方案 B）
const MULTI_CAP = AD.multiBoxMaxRarity == null ? 'epic' : AD.multiBoxMaxRarity;
if (RAR.indexOf(MULTI_CAP) < 0) err('multiBoxMaxRarity 只能是 common / rare / epic');
const BW = BOXES.reduce((s, b) => s + (b[1] || 0), 0) || 1;
const BOX_P = BOXES.map((b) => [b[0], (b[1] || 0) / BW]);          // [n, 概率]
const BOX_E = BOX_P.reduce((s, [n, p]) => s + n * p, 0);            // 期望箱子数
const BOX_MAX = BOX_P.reduce((m, [n]) => Math.max(m, n), 1);       // 最多箱子数
const tiers = AD.tiers || [];
let prevCh = 0;
const allowedKeys = { gold: ['type', 'min', 'max', 'w', 'rarity'], item: ['type', 'id', 'qty', 'w', 'rarity'] };
tiers.forEach((t, ti) => {
  const tag = 'tiers[' + ti + ']';
  if (!isInt(t.chapter) || t.chapter < 1 || t.chapter > 5) err(tag + '.chapter 必须是 1~5 的整数');
  if (t.chapter <= prevCh) err(tag + '.chapter 必须严格递增');
  prevCh = t.chapter;
  if (ti === 0 && t.chapter !== 1) err('第一档必须是 chapter: 1，否则第 1 章取不到奖池');
  if (!Array.isArray(t.pool) || !t.pool.length) return err(tag + '.pool 必须是非空数组');
  if (t.pool.length < 8 || t.pool.length > 12) warn(tag + ' 有 ' + t.pool.length + ' 项（建议 8~12）');
  const c = t.chapter;
  let epicEquip = 0;
  t.pool.forEach((e, ei) => {
    const et = tag + '.pool[' + ei + ']' + (e.id ? '(' + e.id + ')' : '');
    if (e.type !== 'gold' && e.type !== 'item') return err(et + ' type 只能是 gold / item');
    for (const k in e) if (allowedKeys[e.type].indexOf(k) < 0) err(et + ' 多余字段 ' + k);
    if (!isNum(e.w) || e.w <= 0) err(et + ' w 必须 > 0');
    if (RAR.indexOf(e.rarity) < 0) err(et + ' rarity 只能是 common / rare / epic');
    if (e.type === 'gold') {
      if (!isInt(e.min) || !isInt(e.max) || e.min <= 0 || e.max < e.min) err(et + ' 金币 min/max 必须是正整数且 min <= max');
      return;
    }
    if (!Array.isArray(e.qty) || e.qty.length !== 2 || !isInt(e.qty[0]) || !isInt(e.qty[1]) || e.qty[0] < 1 || e.qty[1] < e.qty[0]) err(et + ' qty 必须是 [min, max] 正整数');
    const it = ITEMS[e.id];
    if (!it) return err(et + ' 道具 id 不存在');
    // 类型限制
    if (it.type === 'key' || it.type === 'tome') err(et + ' 不能发放关键道具 / 魔导书');
    if (it.effect && it.effect.damage) err(et + ' 不能发放伤害道具（会直接削 Boss 血）');
    if (!it.price) err(et + ' price 为 0 的道具（宝箱 / 剧情专属）不能进奖池');
    // 进度：最早获得章节不能晚于本档
    const fc = firstChapter(e.id);
    if (fc == null) {
      if (!(e.id in DB.items)) err(et + ' 在任何章节都拿不到');
      else if (e.id !== 'exp_scroll') warn(et + ' 全局道具但没有任何商店 / 宝箱 / 掉落来源');
    } else if (fc > c) err(et + ' 最早在第 ' + fc + ' 章才能获得，不能出现在第 ' + c + ' 档');
    // 件数上限
    if (CAPS[e.id] != null && Array.isArray(e.qty)) {
      const cap = typeof CAPS[e.id] === 'object' ? CAPS[e.id][c] : CAPS[e.id];
      if (e.qty[1] > cap) err(et + ' 单次最多 ' + cap + ' 个（当前 ' + e.qty[1] + '）');
    }
    // 装备
    const isEquip = ['weapon', 'armor', 'accessory'].includes(it.type);
    if (isEquip) {
      if (e.rarity !== 'epic') err(et + ' 装备只能是 epic');
      epicEquip++;
      const sc = firstShopChapter(e.id);
      if (sc == null) err(et + ' 不在任何商店出售（宝箱 / 锻造 / Boss 专属装备不能进奖池）');
      else if (sc > c) err(et + ' 第 ' + sc + ' 章商店才有，晚于第 ' + c + ' 档');
      else if (sc < c - 1 && it.type !== 'accessory') warn(et + ' 是第 ' + sc + ' 章商店装备，比第 ' + c + ' 档低两档以上，可能没人要');
      if (info[c].chest.has(e.id)) err(et + ' 是本章宝箱装备');
      if (info[c].recipe.has(e.id)) err(et + ' 是本章锻造产物');
      if (info[c].bossDrop.has(e.id)) err(et + ' 是本章 Boss 掉落');
      for (const s of it.immune || []) if (info[c].bossStatus.has(s)) err(et + ' 免疫「' + s + '」，是本章 Boss 的关键对策装备');
      if (it.atk && it.type !== 'weapon') warn(et + ' 带 atk 加成');
      if (it.type === 'weapon' && it.atk > 0 && sc === c) warn(et + ' 是当章攻击武器，会缩短 Boss 战，请确认');
    }
  });
  if (epicEquip > 2) err(tag + ' epic 装备 ' + epicEquip + ' 件（最多 2 件）');
});

// ------------------------------------------------------------------
// 概率（含保底）与期望
// ------------------------------------------------------------------
const rankOf = (r) => RAR.indexOf(r);
// 以「一次广告」为单位：先按 boxes 抽箱子数 n。
//   n = 1：从整个 pool 抽；n >= 2：每个箱子只从 rarity <= multiBoxMaxRarity 的条目抽（方案 B）。
// 保底按广告次数计：一次广告里任一箱子 rare+ 即命中；连续 every 次未命中，下一次广告的第 1 个箱子
//   从「rare+ 且在本次允许范围内」的条目抽，其余箱子正常抽。
// 周期分析（Wald 恒等式）：自然广告数 = (1 - Q^N) / P_hit，强制广告数 = Q^N；条目期望次数线性叠加。
function analyze(t) {
  const c = t.chapter;
  const minR = rankOf(AD.pity.minRarity), capR = rankOf(MULTI_CAP);
  const isHi = (e) => rankOf(e.rarity) >= minR;
  const full = t.pool.map(() => true);
  const multi = t.pool.map((e) => rankOf(e.rarity) <= capR);
  // 某个可选集合下的单箱分布
  const dist = (mask) => {
    const W = t.pool.reduce((s, e, i) => s + (mask[i] ? e.w : 0), 0);
    return t.pool.map((e, i) => (mask[i] && W > 0 ? e.w / W : 0));
  };
  const dFull = dist(full), dMulti = dist(multi);
  const dFullHi = dist(t.pool.map((e) => isHi(e)));
  const dMultiHi = dist(t.pool.map((e, i) => multi[i] && isHi(e)));
  const missOf = (d) => 1 - t.pool.reduce((s, e, i) => s + (isHi(e) ? d[i] : 0), 0);
  const qFull = missOf(dFull), qMulti = missOf(dMulti);
  const Pmiss = BOX_P.reduce((s, [n, pn]) => s + pn * (n === 1 ? qFull : Math.pow(qMulti, n)), 0);
  const Phit = 1 - Pmiss, N = AD.pity.every;
  const natural = Phit > 0 ? (1 - Math.pow(Pmiss, N)) / Phit : N;
  const forced = Phit > 0 ? Math.pow(Pmiss, N) : 0;
  const L = natural + forced;
  const perAd = t.pool.map((e, i) => {
    let nat = 0, frc = 0;
    for (const [n, pn] of BOX_P) {
      if (n === 1) {
        nat += pn * dFull[i];
        frc += pn * dFullHi[i];
      } else {
        nat += pn * n * dMulti[i];
        frc += pn * (dMultiHi[i] + (n - 1) * dMulti[i]);
      }
    }
    return (natural * nat + forced * frc) / L;
  });
  const boxesPerAd = perAd.reduce((s, x) => s + x, 0); // = BOX_E
  const byR = { common: [0, 0], rare: [0, 0], epic: [0, 0] };
  t.pool.forEach((e, i) => {
    byR[e.rarity][0] += dFull[i];
    byR[e.rarity][1] += perAd[i] / boxesPerAd;
  });
  const evAd = t.pool.reduce((s, e, i) => s + perAd[i] * entryValue(e, c), 0);
  const evBoxNat = t.pool.reduce((s, e, i) => s + dFull[i] * entryValue(e, c), 0);
  const evAdNat = BOX_P.reduce((s, [n, pn]) => s + pn * n * t.pool.reduce((a, e, i) => a + (n === 1 ? dFull[i] : dMulti[i]) * entryValue(e, c), 0), 0);
  const maxIn = (mask) => {
    let v = 0, best = null;
    t.pool.forEach((e, i) => {
      if (!mask[i]) return;
      const x = entryMax(e, c);
      if (x > v) (v = x), (best = e);
    });
    return [v, best];
  };
  const [maxSingle, maxSingleE] = maxIn(full);
  const [maxMultiEntry, maxMultiE] = maxIn(multi);
  const multiN = BOX_P.filter(([n]) => n >= 2).reduce((m, [n]) => Math.max(m, n), 0);
  const maxMulti = maxMultiEntry * multiN;
  // 一次广告出 epic 的概率
  const pEpicAd = t.pool.reduce((s, e, i) => s + (e.rarity === 'epic' ? perAd[i] : 0), 0);
  return { byR, evAd, evAdNat, evBoxNat, maxSingle, maxSingleE, maxMultiEntry, maxMultiE, maxMulti, multiN, maxAd: Math.max(maxSingle, maxMulti),
    perAd, boxesPerAd, Phit, PhitEff: 1 / L, pForcedAd: forced / L, pEpicAd, multiHasHi: dMultiHi.some((x) => x > 0) };
}

// ------------------------------------------------------------------
// 递减奖励 decay（引擎规则）：
//   按「今天第几次观看」k 找第一个 upTo >= k 的档；
//   mult：金币 × mult；道具件数 × mult 后四舍五入、最少 1 件；mult < 1 时道具条目的权重也 × mult；
//   maxRarity：本档最高稀有度；boxes：非 null 时覆盖宝箱数分布；保底只在 maxRarity >= pity.minRarity 的档生效
//   （其余档不触发、也不推进保底计数）。
//   goldOnly：true 时本档奖池只保留 type:'gold' 的条目（金币 × mult，四舍五入，最少 1）。
//   金币 × mult 一律按「四舍五入、最少 1」计算。
// ------------------------------------------------------------------
const FULL_UPTO = 6; // 「看 6 次的玩家体验不变」
const DECAY = Array.isArray(AD.decay) && AD.decay.length ? AD.decay : [{ upTo: AD.dailyLimit, mult: 1, maxRarity: 'epic', boxes: null }];
const normBoxes = (list) => {
  const W = list.reduce((s, b) => s + b[1], 0) || 1;
  return list.map((b) => [b[0], b[1] / W]);
};
{
  if (AD.decay != null && !Array.isArray(AD.decay)) err('decay 必须是数组');
  let prev = 0;
  DECAY.forEach((d, i) => {
    const tag = 'decay[' + i + ']';
    if (!isInt(d.upTo) || d.upTo <= prev) err(tag + '.upTo 必须是严格递增的正整数');
    prev = d.upTo;
    if (!isNum(d.mult) || d.mult <= 0 || d.mult > 1) err(tag + '.mult 必须在 (0, 1]');
    if (RAR.indexOf(d.maxRarity) < 0) err(tag + '.maxRarity 只能是 common / rare / epic');
    if (d.goldOnly != null && typeof d.goldOnly !== 'boolean') err(tag + '.goldOnly 必须是 true / false');
    for (const t of tiers) {
      if (d.goldOnly && !t.pool.some((e) => e.type === 'gold' && rankOf(e.rarity) <= rankOf(d.maxRarity)))
        err(tag + ' goldOnly，但第 ' + t.chapter + ' 档没有 rarity <= ' + d.maxRarity + ' 的金币条目');
    }
    if (d.boxes != null) {
      if (!Array.isArray(d.boxes) || !d.boxes.length) err(tag + '.boxes 必须是 null 或非空数组');
      else d.boxes.forEach((b, j) => {
        if (!Array.isArray(b) || b.length !== 2 || !isInt(b[0]) || b[0] < 1 || !isNum(b[1]) || b[1] <= 0) err(tag + '.boxes[' + j + '] 格式应为 [正整数箱子数, 正权重]');
      });
    }
  });
  if (prev < AD.dailyLimit) err('decay 最后一档 upTo=' + prev + ' 小于 dailyLimit=' + AD.dailyLimit + '（第 ' + (prev + 1) + ' 次之后无档可用）');
  const d0 = DECAY[0];
  if (AD.dailyLimit >= FULL_UPTO && !(d0.upTo >= FULL_UPTO && d0.mult === 1 && d0.maxRarity === 'epic' && d0.boxes == null))
    err('decay 第一档必须覆盖第 1~' + FULL_UPTO + ' 次且为完整奖励（mult 1、maxRarity epic、boxes null），否则「看 6 次」的体验会变');
}
const decayAt = (k) => DECAY.find((d) => d.upTo >= k) || DECAY[DECAY.length - 1];
const qtyAvgM = (e, m) => {
  let s = 0, n = 0;
  for (let q = e.qty[0]; q <= e.qty[1]; q++) (s += Math.max(1, Math.round(q * m))), n++;
  return s / n;
};
const goldM = (g, m) => (m === 1 ? g : Math.max(1, Math.round(g * m)));
const goldAvgM = (e, m) => {
  if (m === 1) return (e.min + e.max) / 2;
  let s = 0;
  for (let g = e.min; g <= e.max; g++) s += goldM(g, m);
  return s / (e.max - e.min + 1);
};
const valM = (e, c, m) => (e.type === 'gold' ? goldAvgM(e, m) : unitValue(e.id, c) * qtyAvgM(e, m));
const maxM = (e, c, m) => (e.type === 'gold' ? goldM(e.max, m) : unitValue(e.id, c) * Math.max(1, Math.round(e.qty[1] * m)));
const wM = (e, m) => (e.type === 'item' && m < 1 ? e.w * m : e.w);
// 某档 decay 在某个奖池下的单次广告模型
function playModel(t, d) {
  const c = t.chapter, m = d.mult;
  const maxR = rankOf(d.maxRarity), capR = rankOf(MULTI_CAP), minR = rankOf(AD.pity.minRarity);
  const bx = d.boxes ? normBoxes(d.boxes) : BOX_P;
  const vals = t.pool.map((e) => valM(e, c, m));
  const isHi = (e) => rankOf(e.rarity) >= minR;
  let natEV = 0, frcEV = 0, natMiss = 0, frcMiss = 0, maxSingle = 0, maxMulti = 0, maxN = 0;
  for (const [n, pn] of bx) {
    const ok = t.pool.map((e) => rankOf(e.rarity) <= maxR && (n === 1 || rankOf(e.rarity) <= capR) && (!d.goldOnly || e.type === 'gold'));
    const W = t.pool.reduce((a, e, i) => a + (ok[i] ? wM(e, m) : 0), 0);
    const Wh = t.pool.reduce((a, e, i) => a + (ok[i] && isHi(e) ? wM(e, m) : 0), 0);
    const ev1 = W ? t.pool.reduce((a, e, i) => a + (ok[i] ? (wM(e, m) / W) * vals[i] : 0), 0) : 0;
    const q = W ? 1 - Wh / W : 1;
    const evh = Wh ? t.pool.reduce((a, e, i) => a + (ok[i] && isHi(e) ? (wM(e, m) / Wh) * vals[i] : 0), 0) : ev1;
    natEV += pn * n * ev1;
    frcEV += pn * (evh + (n - 1) * ev1);
    natMiss += pn * Math.pow(q, n);
    frcMiss += pn * (Wh ? 0 : Math.pow(q, n));
    const mx = t.pool.reduce((a, e, i) => (ok[i] ? Math.max(a, maxM(e, c, m)) : a), 0);
    if (n === 1) maxSingle = Math.max(maxSingle, mx);
    else (maxMulti = Math.max(maxMulti, n * mx)), (maxN = Math.max(maxN, n));
  }
  return { natEV, frcEV, natMiss, frcMiss, maxSingle, maxMulti, maxN, pityOn: rankOf(d.maxRarity) >= minR };
}
// 每天看 K 次的期望价值（保底计数跨天保留：迭代到稳态）；同时返回第 1..K 次各自的期望
function dayValue(t, K) {
  const N = AD.pity.every, models = new Map();
  const M = (k) => {
    const d = decayAt(k);
    if (!models.has(d)) models.set(d, playModel(t, d));
    return models.get(d);
  };
  let pi = new Array(N + 1).fill(0);
  pi[0] = 1;
  let ev = 0, per = [];
  for (let day = 0; day < 80; day++) {
    ev = 0;
    per = [];
    for (let k = 1; k <= K; k++) {
      const md = M(k), next = new Array(N + 1).fill(0);
      let e = 0;
      for (let st = 0; st <= N; st++) {
        const p = pi[st];
        if (!p) continue;
        if (!md.pityOn) {
          e += p * md.natEV;
          next[st] += p;
          continue;
        }
        const forced = st >= N;
        const miss = forced ? md.frcMiss : md.natMiss;
        e += p * (forced ? md.frcEV : md.natEV);
        next[0] += p * (1 - miss);
        next[Math.min(st + 1, N)] += p * miss;
      }
      pi = next;
      per.push(e);
      ev += e;
    }
  }
  return { ev, per };
}

const pct = (x) => (x * 100).toFixed(1) + '%';
const r0 = (x) => Math.round(x).toLocaleString('en-US');
const pad = (s, n) => {
  s = String(s);
  let w = 0;
  for (const ch of s) w += ch.charCodeAt(0) > 255 ? 2 : 1;
  return s + ' '.repeat(Math.max(0, n - w));
};

console.log('激励视频奖池报表  dailyLimit=' + AD.dailyLimit + '  cooldown=' + AD.cooldownSec + 's  保底: 连续 ' + AD.pity.every + ' 次广告未出 ' + AD.pity.minRarity + '+ → 下一次广告第 1 个箱子必出');
console.log('箱子数分布：' + BOX_P.map(([n, p]) => n + ' 个 ' + pct(p)).join('，') + '；期望 ' + BOX_E.toFixed(2) + ' 个 / 次，最多 ' + BOX_MAX + ' 个\n');
const summary = [];
for (const t of tiers) {
  if (!Array.isArray(t.pool) || !t.pool.length || !info[t.chapter]) continue;
  const c = t.chapter, I = info[c];
  const A = analyze(t);
  const ratioMax = A.maxAd / I.battleGold;
  const rSingle = A.maxSingle / I.battleGold, rMulti = A.maxMulti / I.battleGold;
  if (rSingle > MAX_RATIO) err('第 ' + c + ' 档 单箱广告最大价值 ' + r0(A.maxSingle) + ' = 普通战斗 ×' + rSingle.toFixed(2) + '，超过 ×' + MAX_RATIO);
  if (rMulti > MAX_RATIO) err('第 ' + c + ' 档 多箱广告最大价值 ' + A.multiN + ' 箱 × ' + r0(A.maxMultiEntry) + ' = ' + r0(A.maxMulti) + ' = 普通战斗 ×' + rMulti.toFixed(2) + '，超过 ×' + MAX_RATIO +
    '（多箱可抽条目上限 ' + r0(I.battleGold * MAX_RATIO / Math.max(1, A.multiN)) + '）');
  if (A.multiN && rankOf(AD.pity.minRarity) <= rankOf(MULTI_CAP) && !A.multiHasHi) err('第 ' + c + ' 档 多箱时没有 ' + AD.pity.minRarity + '+ 条目可供保底');
  t.pool.forEach((e) => {
    if (e.type === 'gold') {
      const lo = e.min / I.battleGold, hi = e.max / I.battleGold;
      // 单箱金币：下限约 1.4 场，上限受单箱条目上限（8 / 最多箱子数）约束；一次广告按期望箱子数合计约 2~3.5 场
      if (e.rarity === 'common' && (lo < 1.4 || hi > MAX_RATIO / Math.max(1, BOX_MAX))) warn('第 ' + c + ' 档 common 金币 ' + e.min + '~' + e.max + ' = ' + lo.toFixed(1) + '~' + hi.toFixed(1) + ' 场战斗（单箱建议 1.4~' + (MAX_RATIO / Math.max(1, BOX_MAX)).toFixed(2) + ' 场）');
    }
  });
  const days = DAYS[c];
  const Ks = Array.from(new Set([Math.min(FULL_UPTO, AD.dailyLimit), Math.min(20, AD.dailyLimit), AD.dailyLimit]));
  const shares = Ks.map((K) => {
    const dv = dayValue(t, K);
    return { K, ev: dv.ev, per: dv.per, share: (days * dv.ev) / I.income };
  });
  const s6 = shares[0], sMax = shares[shares.length - 1];
  if (s6.share > TARGET[1]) err('第 ' + c + ' 章 每天看 ' + s6.K + ' 次的额外价值占比 ' + pct(s6.share) + '，超过 ' + pct(TARGET[1]));
  else if (s6.share < TARGET[0]) warn('第 ' + c + ' 章 每天看 ' + s6.K + ' 次的额外价值占比 ' + pct(s6.share) + '，低于 ' + pct(TARGET[0]));
  if (sMax.share > TARGET_MAX) err('第 ' + c + ' 章 每天看满 ' + sMax.K + ' 次的额外价值占比 ' + pct(sMax.share) + '，超过 ' + pct(TARGET_MAX));
  else if (sMax.share < TARGET_MAX_RANGE[0]) warn('第 ' + c + ' 章 每天看满 ' + sMax.K + ' 次的额外价值占比 ' + pct(sMax.share) + '，低于目标 ' + pct(TARGET_MAX_RANGE[0]));
  // 递减各档的单次上限
  DECAY.forEach((d, di) => {
    const md = playModel(t, d);
    if (md.maxSingle / I.battleGold > MAX_RATIO + 1e-9) err('第 ' + c + ' 档 decay[' + di + '] 单箱最大 ' + r0(md.maxSingle) + ' 超过 ×' + MAX_RATIO);
    if (md.maxMulti / I.battleGold > MAX_RATIO + 1e-9) err('第 ' + c + ' 档 decay[' + di + '] 多箱最大 ' + r0(md.maxMulti) + ' 超过 ×' + MAX_RATIO);
  });
  summary.push({ c, A, I, shares });

  console.log('━━ 第 ' + c + ' 档（chapter >= ' + c + '；下列概率 / 期望为第 1~' + FULL_UPTO + ' 次的完整奖励）  普通战斗金币 ≈ ' + r0(I.battleGold) + '/场  一次广告上限 ×' + MAX_RATIO + ' = ' + r0(I.battleGold * MAX_RATIO) + '  → 多箱可抽条目上限 ' + r0(I.battleGold * MAX_RATIO / Math.max(1, BOX_MAX)));
  console.log('   每箱 rarity 概率（自然 → 含保底）：' + RAR.map((r) => r + ' ' + pct(A.byR[r][0]) + ' → ' + pct(A.byR[r][1])).join('  |  '));
  console.log('   一次广告至少 1 箱 rare+：自然 ' + pct(A.Phit) + ' → 含保底 ' + pct(A.PhitEff) + '（每次广告触发保底的概率 ' + pct(A.pForcedAd) + '）；一次广告出 epic ' + pct(A.pEpicAd) + '（约每 ' + (1 / Math.max(A.pEpicAd, 1e-9)).toFixed(0) + ' 次）');
  t.pool.forEach((e, i) => {
    const name = e.type === 'gold' ? '金币 ' + e.min + '~' + e.max : (ITEMS[e.id] ? ITEMS[e.id].name : e.id) + ' ×' + (e.qty[0] === e.qty[1] ? e.qty[0] : e.qty[0] + '~' + e.qty[1]);
    console.log('   ' + pad(e.rarity, 7) + pad(name, 22) + ' w' + pad(e.w, 5) + '每箱 ' + pad(pct(A.perAd[i] / A.boxesPerAd), 7) + ' 均值 ' + pad(r0(entryValue(e, c)), 7) + ' 最大 ' + pad(r0(entryMax(e, c)), 7) + ' ×' + (entryMax(e, c) / I.battleGold).toFixed(2));
  });
  console.log('   每箱期望 ' + r0(A.evBoxNat) + '（自然）；一次广告期望 ' + r0(A.evAd) + '（不含保底 ' + r0(A.evAdNat) + '）= 普通战斗 ×' + (A.evAd / I.battleGold).toFixed(2) +
    '\n   最大：单箱 ' + r0(A.maxSingle) + '（' + (A.maxSingleE.type === 'gold' ? '金币' : ITEMS[A.maxSingleE.id].name) + '）×' + rSingle.toFixed(2) +
    '；多箱 ' + A.multiN + ' × ' + r0(A.maxMultiEntry) + '（' + (A.maxMultiE.type === 'gold' ? '金币' : ITEMS[A.maxMultiE.id].name) + '）= ' + r0(A.maxMulti) + ' ×' + rMulti.toFixed(2));
  console.log('   本章正常收入 ≈ ' + r0(I.income) + '（' + BATTLES[c] + ' 场 × (' + r0(I.battleGold) + ' 金 + ' + r0(I.dropValue) + ' 掉落) + Boss/精英 ' + r0(I.bossGold) + ' + 宝箱金币 ' + r0(I.chestGold) + ' + 宝箱消耗品/素材 ' + r0(I.chestValue) + '）');
  console.log('   每天看 K 次（' + days + ' 天）的额外价值占比：' + shares.map((x) => x.K + ' 次 ' + r0(x.ev) + '/天 → ' + pct(x.share)).join('  |  ') +
    '（目标：6 次 ' + pct(TARGET[0]) + '~' + pct(TARGET[1]) + '，满额 ' + pct(TARGET_MAX_RANGE[0]) + '~' + pct(TARGET_MAX) + '）');
  const per = sMax.per;
  console.log('   递减分段（每次期望价值 / 普通战斗）：' + DECAY.map((d, di) => {
    const lo = di ? DECAY[di - 1].upTo + 1 : 1, hi = Math.min(d.upTo, AD.dailyLimit);
    if (lo > hi) return '';
    const seg = per.slice(lo - 1, hi), avg = seg.reduce((a, x) => a + x, 0) / seg.length;
    return '第 ' + lo + '~' + hi + ' 次 ×' + d.mult + ' ' + (d.goldOnly ? '仅金币' : d.maxRarity) + ' → ' + r0(avg) + '（×' + (avg / I.battleGold).toFixed(2) + '）';
  }).filter(Boolean).join('  |  ') + '\n');
}

// ------------------------------------------------------------------
// Boss 压力对照：广告对 Boss 战的最大影响
// ------------------------------------------------------------------
function heroStats(id, lv, gear) {
  const d = DB.heroes[id];
  if (!d) return null;
  const L = lv - 1, s = {};
  for (const k of ['hp', 'mp', 'atk', 'def', 'mag', 'mdf', 'spd']) s[k] = Math.floor((d.base[k] || 0) + ((d.growth || {})[k] || 0) * L);
  for (const g of gear) {
    const it = ITEMS[g];
    if (!it) continue;
    for (const k of ['atk', 'def', 'mag', 'mdf', 'spd', 'hp', 'mp']) s[k] += it[k] || 0;
  }
  return s;
}
function healOf(e, party) {
  if (e.type !== 'item') return 0;
  const it = ITEMS[e.id], ef = (it && it.effect) || {};
  let h = 0;
  if (ef.hp) h = ef.hp;
  if (ef.hpPct) h = party.reduce((s, x) => s + x.hp * ef.hpPct, 0);
  if (ef.revive) h = (party.reduce((s, x) => s + x.hp, 0) / party.length) * ef.revive;
  return h * e.qty[1];
}
// ------------------------------------------------------------------
// 蒙特卡洛：按引擎规则模拟（固定种子，可复现），统计「满额一天」的回复量 / 价值分位数
// ------------------------------------------------------------------
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
function pickW(list, wOf, R) {
  const W = list.reduce((s, x) => s + wOf(x), 0);
  let r = R() * W;
  for (const x of list) if ((r -= wOf(x)) < 0) return x;
  return list[list.length - 1];
}
function simulateDays(t, party, days, K) {
  const R = rng(20261229 + t.chapter * 100 + K);
  const minR = rankOf(AD.pity.minRarity), capR = rankOf(MULTI_CAP);
  let miss = 0;
  const heal = [], value = [];
  for (let d = 0; d < days; d++) {
    let h = 0, v = 0;
    for (let k = 1; k <= K; k++) {
      const dc = decayAt(k), m = dc.mult, maxR = rankOf(dc.maxRarity);
      const pityOn = maxR >= minR;
      const n = pickW(dc.boxes || BOX_P, (b) => b[1], R)[0];
      const pool = t.pool.filter((e) => rankOf(e.rarity) <= maxR && (n === 1 || rankOf(e.rarity) <= capR) && (!dc.goldOnly || e.type === 'gold'));
      const hi = pool.filter((e) => rankOf(e.rarity) >= minR);
      let hit = false;
      for (let b = 0; b < n; b++) {
        const e = b === 0 && pityOn && miss >= AD.pity.every && hi.length ? pickW(hi, (x) => wM(x, m), R) : pickW(pool, (x) => wM(x, m), R);
        if (rankOf(e.rarity) >= minR) hit = true;
        if (e.type === 'gold') v += goldM(e.min + Math.floor(R() * (e.max - e.min + 1)), m);
        else {
          const q = Math.max(1, Math.round((e.qty[0] + Math.floor(R() * (e.qty[1] - e.qty[0] + 1))) * m));
          v += unitValue(e.id, t.chapter) * q;
          h += (healOf(e, party) / e.qty[1]) * q;
        }
      }
      if (pityOn) miss = hit ? 0 : miss + 1;
    }
    heal.push(h);
    value.push(v);
  }
  const q = (arr, x) => arr.slice().sort((a, b) => a - b)[Math.floor(arr.length * x)];
  const mean = (arr) => arr.reduce((a, x) => a + x, 0) / arr.length;
  return { healMean: mean(heal), heal50: q(heal, 0.5), heal99: q(heal, 0.99), valMean: mean(value), val50: q(value, 0.5), val99: q(value, 0.99) };
}
const SIM_DAYS = 20000;

console.log('━━ Boss 压力对照（粗估；只计 Boss 本体，不计护卫；按 decay 规则模拟 ' + SIM_DAYS + ' 天）');
for (const t of tiers) {
  const c = t.chapter, P = PARTY[c];
  if (!P) continue;
  const party = Object.keys(P.heroes).map((h) => heroStats(h, P.lv, P.heroes[h])).filter(Boolean);
  const hpSum = party.reduce((s, x) => s + x.hp, 0);
  const spdAvg = party.reduce((s, x) => s + x.spd, 0) / party.length;
  const bestHeal = Math.max(...t.pool.map((e) => healOf(e, party)));
  const mPool = t.pool.filter((e) => rankOf(e.rarity) <= rankOf(MULTI_CAP));
  const bestMulti = Math.max(0, ...mPool.map((e) => healOf(e, party)));
  const bestE = mPool.find((e) => healOf(e, party) === bestMulti) || t.pool.find((e) => healOf(e, party) === bestHeal);
  const adHeal = Math.max(bestHeal, bestMulti * BOX_MAX); // 一次广告最坏情况
  const bg = info[c].battleGold;
  const S6 = simulateDays(t, party, SIM_DAYS, Math.min(FULL_UPTO, AD.dailyLimit));
  const S = simulateDays(t, party, SIM_DAYS, AD.dailyLimit);
  const line = (K, X) => '看 ' + K + ' 次：回复 均值 ' + r0(X.healMean) + ' / P50 ' + r0(X.heal50) + ' / P99 ' + r0(X.heal99) + ' HP；总价值 均值 ' + r0(X.valMean) + ' / P99 ' + r0(X.val99) + '（' + (X.val99 / bg).toFixed(1) + ' 场）';
  console.log('   第 ' + c + ' 档一天  ' + line(Math.min(FULL_UPTO, AD.dailyLimit), S6) + '  ||  ' + line(AD.dailyLimit, S) + '；一次广告理论最大回复 ' + r0(adHeal) + '（' + ITEMS[bestE.id].name + '）');
  t._sim = S;
  for (const bid of BOSSES[c]) {
    const b = ENEMIES[bid];
    if (!b) continue;
    let wsum = 0, dsum = 0;
    for (const [sid, w] of b.skills) {
      const sk = sid === 'attack' ? { type: 'phys', power: 100, target: 'enemy' } : SKILLS[sid];
      if (!sk) continue;
      const one = (x) => sk.type === 'mag' ? Math.max(1, (b.mag * 2 - x.mdf) * (sk.power / 100) * 0.95) : Math.max(1, (b.atk * 2 - x.def) * ((sk.power || 100) / 100) * 0.925);
      const dmg = sk.target === 'enemies' ? party.reduce((s, x) => s + one(x), 0) : party.reduce((s, x) => s + one(x), 0) / party.length;
      wsum += w;
      dsum += w * dmg;
    }
    const perAct = dsum / wsum;
    // 我方每轮输出：物理系按威力 150 的技能、艾琳按 140 魔法、米拉一半回合在奶
    let out = 0;
    Object.keys(P.heroes).forEach((h, i) => {
      const x = party[i];
      if (h === 'eileen') out += Math.max(1, (x.mag * 2 - b.mdf) * 1.4 * 0.95);
      else if (h === 'mira') out += 0.5 * Math.max(1, (x.mag * 2 - b.mdf) * 1.4 * 0.95);
      else out += Math.max(1, (x.atk * 2 - b.def) * 1.5 * 0.925);
    });
    const rounds = b.hp / out;
    const bossActs = rounds * (b.spd / spdAvg);
    const total = bossActs * perAct;
    console.log('   第 ' + c + ' 章 ' + pad(b.name, 12) + ' HP ' + pad(r0(b.hp), 7) + ' 我方 Lv' + P.lv + ' 总HP ' + pad(r0(hpSum), 6) +
      ' Boss 每次行动 ≈ ' + pad(r0(perAct), 5) + ' 预计 ' + pad(rounds.toFixed(0), 3) + ' 轮 / Boss 行动 ' + pad(bossActs.toFixed(0), 3) + ' 次 / 总输出 ≈ ' + pad(r0(total), 7) +
      ' | 广告伤害贡献 0；一次广告最大回复 ' + r0(adHeal) + '（= Boss ' + (adHeal / perAct).toFixed(1) + ' 次行动）；看满 ' + AD.dailyLimit + ' 次一天回复 P99 ' + r0(t._sim.heal99) + ' = Boss 总输出 ' + pct(t._sim.heal99 / total));
  }
}

console.log('');
for (const w of warns) console.log('警告: ' + w);
for (const e of errors) console.log('错误: ' + e);
console.log('\n' + errors.length + ' 个错误, ' + warns.length + ' 个警告');
process.exit(errors.length ? 1 : 0);
