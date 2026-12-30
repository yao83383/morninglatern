// 激励视频广告：看完后按 js/data/ad_rewards.js 的奖池发放「一件」奖励
// 上线前：在 mp.weixin.qq.com 开通流量主 -> 创建「激励视频」广告位，把 adUnitId 填到下面。
// adUnitId 为空时使用模拟广告（开发调试用）。
const CONFIG = {
  adUnitId: '',
  // 开发调试：没有广告位 ID 时也显示补给入口并使用模拟广告。正式发布前保持 false
  devSimulate: false,
};

const DB = require('../data/db.js');
const ST = require('./state.js');
const G = require('../core/gfx.js');
let RW = { dailyLimit: 6, cooldownSec: 0, pity: null, tiers: [] };
try {
  RW = require('../data/ad_rewards.js');
} catch (e) {}
CONFIG.dailyLimit = RW.dailyLimit || 6;

const RANK = { common: 0, rare: 1, epic: 2 };
let ad = null;
let pending = null;

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function adState() {
  const s = ST.s;
  s.ad = s.ad || { day: '', n: 0 };
  if (s.ad.pity == null) s.ad.pity = 0; // 保底计数跨天保留
  if (s.ad.day !== today()) {
    s.ad.day = today();
    s.ad.n = 0;
  }
  return s.ad;
}
// 广告功能是否开放：有广告位 ID，或开发模拟开关打开（浏览器预览默认打开）
function enabled() {
  if (CONFIG.adUnitId) return !!wx.createRewardedVideoAd;
  return !!(CONFIG.devSimulate || (typeof GameGlobal !== 'undefined' && GameGlobal.__adDevSimulate));
}
function remaining() {
  return Math.max(0, CONFIG.dailyLimit - adState().n);
}
function cooldownLeft() {
  const a = adState();
  if (!RW.cooldownSec || !a.last) return 0;
  return Math.max(0, Math.ceil(RW.cooldownSec - (Date.now() - a.last) / 1000));
}

// 当前章节对应的奖池
function currentTier() {
  const ch = ST.s.chapter || 1;
  let best = null;
  for (const t of RW.tiers || []) if (t.chapter <= ch && (!best || t.chapter > best.chapter)) best = t;
  return best || { chapter: 1, pool: [{ type: 'gold', min: 50, max: 100, w: 1, rarity: 'common' }] };
}
// 递减奖励：按今天第 n 次观看取档 { mult, maxRarity, boxes }
function decayAt(n) {
  const d = RW.decay;
  if (!d || !d.length) return { mult: 1, maxRarity: 'epic', boxes: null };
  return d.find((x) => n <= x.upTo) || d[d.length - 1];
}
function nextIndex() {
  return adState().n + 1;
}
// 按递减档调整奖池：限制稀有度、道具权重 × mult
function scaledPool(dt) {
  const cap = RANK[dt.maxRarity || 'epic'];
  const m = dt.mult == null ? 1 : dt.mult;
  return currentTier()
    .pool.filter((e) => validEntry(e) && (!dt.goldOnly || e.type === 'gold') && (dt.goldOnly || RANK[e.rarity || 'common'] <= cap))
    .map((e) => (e.type === 'item' && m < 1 ? Object.assign({}, e, { w: e.w * m }) : e));
}
function validEntry(e) {
  return e.type === 'gold' || (e.type === 'item' && DB.items[e.id]);
}
// 展示用：每项的名称、数量、概率
function poolInfo() {
  const dt = decayAt(nextIndex());
  const m = dt.mult == null ? 1 : dt.mult;
  const pool = scaledPool(dt);
  let sum = 0;
  pool.forEach((e) => (sum += e.w));
  return pool
    .map((e) => ({
      e,
      name: e.type === 'gold' ? '金币' : DB.items[e.id].name,
      qty: e.type === 'gold' ? Math.round(e.min * m) + '~' + Math.round(e.max * m) + 'G' : e.qty && Math.max(1, Math.round(e.qty[1] * m)) > 1 ? '×' + Math.max(1, Math.round(e.qty[0] * m)) + '~' + Math.max(1, Math.round(e.qty[1] * m)) : '×1',
      rarity: e.rarity || 'common',
      p: e.w / sum,
    }))
    .sort((a, b) => RANK[b.rarity] - RANK[a.rarity] || b.p - a.p);
}
function pickWeighted(pool) {
  let sum = 0;
  pool.forEach((e) => (sum += e.w));
  let r = Math.random() * sum;
  for (const e of pool) {
    r -= e.w;
    if (r <= 0) return e;
  }
  return pool[pool.length - 1];
}
function owned(id) {
  if (ST.count(id) > 0) return true;
  return ST.partyHeroes().some((h) => h.equip && (h.equip.weapon === id || h.equip.armor === id || h.equip.acc === id));
}
const GEAR = { weapon: 1, armor: 1, accessory: 1 };
// 抽一件奖励：{ type, id?, qty, gold?, rarity, name }；forced = 强制稀有以上
function rollOne(forced, taken, maxRank, dt) {
  dt = dt || decayAt(nextIndex());
  const mult = dt.mult == null ? 1 : dt.mult;
  let pool = scaledPool(dt);
  if (maxRank != null) pool = pool.filter((e) => RANK[e.rarity || 'common'] <= maxRank);
  const pity = RW.pity;
  if (forced && pity) pool = pool.filter((e) => RANK[e.rarity || 'common'] >= RANK[pity.minRarity || 'rare']);
  // 同一次里不重复给同一件装备
  pool = pool.filter((e) => !(e.type === 'item' && GEAR[DB.items[e.id].type] && taken[e.id]));
  if (!pool.length) pool = currentTier().pool.filter((e) => validEntry(e) && e.type === 'gold');
  if (!pool.length) pool = [{ type: 'gold', min: 50, max: 50, w: 1, rarity: 'common' }];
  let e = pickWeighted(pool);
  // 重复装备：在同稀有度的非装备里重抽，没有就折成半价金币
  if (e.type === 'item' && GEAR[DB.items[e.id].type] && owned(e.id)) {
    const alt = pool.filter((x) => x.rarity === e.rarity && !(x.type === 'item' && GEAR[DB.items[x.id].type]));
    if (alt.length) e = pickWeighted(alt);
    else e = { type: 'gold', min: Math.floor(DB.items[e.id].price / 2), max: Math.floor(DB.items[e.id].price / 2), rarity: e.rarity };
  }
  const rarity = e.rarity || 'common';
  if (e.type === 'item') taken[e.id] = 1;
  if (e.type === 'gold') {
    const g = Math.max(1, Math.round((e.min + Math.floor(Math.random() * (e.max - e.min + 1))) * mult));
    return { type: 'gold', gold: g, qty: g, rarity, name: g + ' 金币' };
  }
  const q = Math.max(1, Math.round((e.qty ? e.qty[0] + Math.floor(Math.random() * (e.qty[1] - e.qty[0] + 1)) : 1) * mult));
  return { type: 'item', id: e.id, qty: q, rarity, name: DB.items[e.id].name + (q > 1 ? ' ×' + q : '') };
}
// 一次广告：抽宝箱数，再逐箱抽奖；保底按次数计
function rollBoxes() {
  const a = adState();
  const pity = RW.pity;
  // 注意：调用前已 markWatched，所以 a.n 就是"今天第几次"
  const dt = decayAt(Math.max(1, a.n));
  const n = Number(pickWeighted((dt.boxes || RW.boxes || [[1, 1]]).map((x) => ({ n: x[0], w: x[1] }))).n) || 1;
  const pityOn = pity && RANK[dt.maxRarity || 'epic'] >= RANK[pity.minRarity || 'rare'];
  const forced = !!(pityOn && a.pity >= pity.every);
  const taken = {};
  const out = [];
  // 多箱时只开到 multiBoxMaxRarity（单箱才可能出珍贵）
  const cap = n > 1 && RW.multiBoxMaxRarity ? RANK[RW.multiBoxMaxRarity] : null;
  for (let i = 0; i < n; i++) out.push(rollOne(forced && i === 0, taken, cap, dt));
  if (pityOn) {
    const hit = out.some((r) => RANK[r.rarity] >= RANK[pity.minRarity || 'rare']);
    a.pity = hit ? 0 : a.pity + 1;
  }
  return out;
}
function rollReward() {
  return rollBoxes()[0];
}
function boxOdds() {
  const list = decayAt(nextIndex()).boxes || RW.boxes || [[1, 1]];
  let sum = 0;
  list.forEach((x) => (sum += x[1]));
  return list.map((x) => ({ n: x[0], p: x[1] / sum }));
}
function grant(r) {
  if (r.type === 'gold') ST.s.gold += r.gold;
  else ST.addItem(r.id, r.qty);
}
function markWatched() {
  const a = adState();
  a.n++;
  a.last = Date.now();
}
function pityLeft() {
  const p = RW.pity;
  if (!p || RANK[decayAt(nextIndex()).maxRarity || 'epic'] < RANK[p.minRarity || 'rare']) return null;
  return Math.max(1, p.every + 1 - adState().pity);
}

// ---------------- 广告播放 ----------------
function ensureAd() {
  if (ad || !CONFIG.adUnitId || !wx.createRewardedVideoAd) return ad;
  ad = wx.createRewardedVideoAd({ adUnitId: CONFIG.adUnitId });
  ad.onClose((res) => {
    if (!pending) return;
    // 只有完整看完才发奖（低版本基础库 res 为 undefined，视为看完）
    pending.result = res === undefined || !!(res && res.isEnded);
    pending.done = true;
    pending = null;
  });
  ad.onError((err) => {
    console.warn('ad error', err);
    if (pending) {
      pending.error = true;
      pending.result = false;
      pending.done = true;
      pending = null;
    }
  });
  return ad;
}
// 返回 waiter：{done, result:boolean}
function show(game) {
  const w = { done: false, result: false };
  const a = ensureAd();
  if (!a) {
    game.ui.push(new SimAd(game, w));
    return w;
  }
  pending = w;
  a.show().catch(() =>
    a
      .load()
      .then(() => a.show())
      .catch((e) => {
        console.warn('ad show failed', e);
        if (pending) {
          pending.error = true;
          pending.done = true;
          pending = null;
        }
      })
  );
  return w;
}

class SimAd {
  constructor(game, waiter) {
    this.game = game;
    this.w = waiter;
    this.t = 0;
    this.len = 180;
    this.done = false;
  }
  update(inp) {
    this.t++;
    if ((inp.pressed.a || inp.tap) && this.t >= this.len) this.close(true);
    else if (inp.pressed.b) this.close(false);
  }
  close(ok) {
    this.done = true;
    this.w.result = ok;
    this.w.done = true;
    const i = this.game.ui.indexOf(this);
    if (i >= 0) this.game.ui.splice(i, 1);
  }
  draw(ctx) {
    const W = this.game.W, H = this.game.H;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'hsl(' + ((i * 37 + this.t * 2) % 360) + ',70%,60%)';
      ctx.fillRect((i * 53 + this.t * (1 + (i % 3))) % W, (i * 31) % H, 3, 3);
    }
    G.text(ctx, '【模拟广告】', W / 2, H / 2 - 30, { size: 16, align: 'center', color: '#ffe680' });
    G.text(ctx, '正式版这里会播放微信激励视频', W / 2, H / 2 - 6, { size: 11, align: 'center' });
    const left = Math.max(0, Math.ceil((this.len - this.t) / 60));
    G.text(ctx, left > 0 ? left + ' 秒后可领取奖励（B 键/返回 放弃）' : '点击屏幕领取奖励', W / 2, H / 2 + 20, { size: 11, align: 'center', color: left > 0 ? '#a0a8d0' : '#a0ffa0' });
  }
}

module.exports = { enabled, decayAt, nextIndex, CONFIG, RW, RANK, show, remaining, cooldownLeft, poolInfo, rollReward, rollBoxes, boxOdds, grant, markWatched, pityLeft, currentTier };
