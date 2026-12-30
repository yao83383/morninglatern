// 第二章主线自动通关测试：node tools/play_ch2.js [seed]
// 从第一章结尾的 relight（→ c2_start）开始，按 A 推进对话，按方向键沿 BFS 路线真实行走、推石头、拉开关，
// 自然遇敌（自动战斗机器人），打完 Boss「缄墨书灵」，直到 c2_done 并进入第三章交接点 c3_start。
//
// 调试手段（与真实玩家的差别，均在输出里标注 [debug]）：
//   - 开局直接构造第一章通关时的存档状态（Lv8~9、第一章装备、flag）
//   - 战斗后若有人 HP < 40% 或倒下，直接全员回复（代替玩家用存档点 / 旅店 / 回复魔法）
//   - 购买本章商店装备 / 补充回春药、醒言叶时直接扣钱（代替商店 UI）；锻造墨晶杖直接扣素材；使用魔导书直接调用 ST.learn
//   - 雾沼 / 1F / 2F 各自来回走动练级到 STORY 8.1 的推荐等级（11 / 13 / 15），遇敌和战斗都是真实的
// 战斗由机器人出指令（替换 Battle.prototype.heroCommand，只负责选指令），伤害、状态、共鸣、誓约全由引擎结算。
// 结束条件：c2_done 已设置，并且 c2_end → c3_start 已经执行（c3_started）。
// 剧情脚本、机关、遇敌、Boss 战全部由引擎真实执行。
'use strict';
const path = require('path');
const root = path.resolve(__dirname, '..');

let seed = Number(process.argv[2] || 3);
Math.random = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------------- 假环境（同 tools/test_v2.js） ----------------
function fakeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = { font: '10px sans-serif', measureText: (s) => ({ width: String(s).length * 10 }), createLinearGradient: () => grad, createRadialGradient: () => grad };
  ['fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'quadraticCurveTo', 'fill', 'stroke', 'save', 'restore', 'setTransform', 'translate', 'scale', 'rotate', 'clip', 'rect'].forEach((k) => (ctx[k] = noop));
  return ctx;
}
const lis = {};
const add = (k, f) => (lis[k] = lis[k] || []).push(f);
const fire = (k, e) => (lis[k] || []).forEach((f) => f(e));
const store = {};
global.GameGlobal = global;
global.requestAnimationFrame = () => {};
global.wx = {
  createCanvas: () => { const c = { width: 300, height: 150 }; const x = fakeCtx(); c.getContext = () => x; return c; },
  getWindowInfo: () => ({ windowWidth: 844, windowHeight: 390, pixelRatio: 2 }),
  getSystemInfoSync: () => ({ windowWidth: 844, windowHeight: 390, pixelRatio: 2 }),
  onTouchStart: (f) => add('ts', f), onTouchMove: (f) => add('tm', f), onTouchEnd: (f) => add('te', f), onTouchCancel: (f) => add('tc', f),
  onKeyDown: (f) => add('kd', f), onKeyUp: (f) => add('ku', f), onHide: () => {}, onShow: () => {},
  getStorageSync: (k) => (k in store ? store[k] : ''), setStorageSync: (k, v) => (store[k] = v), removeStorageSync: (k) => delete store[k],
  createImage: () => ({}),
};
console.warn = () => {};

require(path.join(root, 'js/main.js'));
const game = GameGlobal.__game;
const ST = require(path.join(root, 'js/systems/state.js'));
const DB = require(path.join(root, 'js/data/db.js'));
const MAPS = require(path.join(root, 'js/data/maps.js'));
const Battle = require(path.join(root, 'js/scenes/battle.js'));

const errors = [];
game.tasks.onError = (e) => { errors.push(e.stack || String(e)); game.busy = 0; game.ui.length = 0; };
const codes = { a: 'KeyZ', b: 'KeyX', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
let frames = 0;
function tick() {
  frames++;
  try { game.update(); game.draw(); } catch (e) { errors.push(e.stack || String(e)); }
}
function tap(k) { fire('kd', { code: codes[k] }); tick(); fire('ku', { code: codes[k] }); tick(); }
const log = (...a) => console.log(...a);
function fail(msg) {
  log('\nFAIL: ' + msg);
  log('  map=' + (ST.s && ST.s.map) + ' pos=' + (ST.s && ST.s.x) + ',' + (ST.s && ST.s.y) + ' scene=' + (game.scene && game.scene.kind) + ' busy=' + game.busy + ' ui=' + game.ui.length);
  [...new Set(errors)].slice(0, 5).forEach((e) => log('-', String(e).split('\n').slice(0, 4).join('\n  ')));
  process.exit(1);
}
const ms = game.mapScene;
const P = () => ms.player;
const lvls = () => ST.s.party.map((id) => id + ' Lv' + ST.hero(id).lv).join(', ');

// ---------------- 战斗机器人（替换指令菜单，行动由引擎真实执行） ----------------
const stats = { battles: 0, bossTime: 0 };
function isMagic(sk) { return sk && (sk.magic != null ? !!sk.magic : ['mag', 'heal', 'revive', 'cure'].indexOf(sk.type) >= 0); }
function elemMul(t, el) { if (!el) return 1; if (t.weak.indexOf(el) >= 0) return 1.5; if (t.resist.indexOf(el) >= 0) return 0.5; return 1; }
function botAct(b, u) {
  const foes = b.alive(b.enemies);
  if (!foes.length) return null;
  const allies = b.heroes;
  const silenced = !!u.status.silence;
  const can = (id) => { const sk = DB.skills[id]; return sk && (sk.mp || 0) <= u.mp && !(silenced && isMagic(sk)); };
  const sks = ST.skillsOf(u.ref).filter(can);
  const boss = foes.find((e) => e.src.boss);
  const target = boss && foes.length <= 1 ? boss : foes.filter((e) => !e.src.boss).sort((a, c) => a.hp - c.hp)[0] || boss;
  const tgt = (sk, t) => (sk.target === 'enemies' || sk.target === 'allies' ? b.candidates(u, sk.target) : sk.target === 'self' ? [u] : [t]);
  // 誓约
  if (u.special === 'oath' && u.oath >= 100) {
    const id = ST.oathSkill(u.ref);
    if (id) return { actor: u, kind: 'skill', skill: id, targets: tgt(DB.skills[id], target), oath: true };
  }
  // 被沉默的施法者先吃醒言叶
  if (silenced && (u.id === 'mira' || u.id === 'eileen') && ST.count('voice_leaf') > 0) return { actor: u, kind: 'item', item: 'voice_leaf', targets: [u] };
  if (u.id === 'mira') {
    const dead = allies.filter((h) => h.hp <= 0);
    if (dead.length && can('rekindle')) return { actor: u, kind: 'skill', skill: 'rekindle', targets: [dead[0]] };
    if (dead.length && ST.count('revive_feather') > 0) return { actor: u, kind: 'item', item: 'revive_feather', targets: [dead[0]] };
    const hurt = allies.filter((h) => h.hp > 0 && h.hp < h.mhp * 0.55);
    if (hurt.length >= 2 && can('hymn')) return { actor: u, kind: 'skill', skill: 'hymn', targets: b.candidates(u, 'allies') };
    if (hurt.length) {
      const h = hurt.sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0];
      for (const id of ['great_mend', 'mend']) if (can(id)) return { actor: u, kind: 'skill', skill: id, targets: [h] };
      if (ST.count('hi_herb') > 0) return { actor: u, kind: 'item', item: 'hi_herb', targets: [h] };
    }
    const sil = allies.filter((h) => h.hp > 0 && h.status.silence && h !== u && (h.id === 'eileen'));
    if (sil.length && can('clarity')) return { actor: u, kind: 'skill', skill: 'clarity', targets: b.candidates(u, 'allies') };
    if (boss && can('veil') && !allies.some((h) => h.buffs.def > 0)) return { actor: u, kind: 'skill', skill: 'veil', targets: b.candidates(u, 'allies') };
  } else {
    const h = allies.filter((x) => x.hp > 0 && x.hp < x.mhp * 0.3).sort((a, c) => a.hp - c.hp)[0];
    if (h && ST.count('hi_herb') > 0) return { actor: u, kind: 'item', item: 'hi_herb', targets: [h] };
  }
  // 输出：按 威力×属性倍率 选最好的攻击技能（艾琳优先延续共鸣属性）
  let best = null, bestV = 100 * (u.id === 'eileen' || u.id === 'mira' ? 0.3 : 1);
  for (const id of sks) {
    const sk = DB.skills[id];
    if (!['phys', 'mag'].includes(sk.type) || sk.status) continue;
    let v = (sk.power || 100) * elemMul(target, sk.element);
    if (sk.type === 'mag' && u.id !== 'eileen' && u.id !== 'mira') v *= 0.3;
    if (sk.target === 'enemies') v *= Math.min(foes.length, 3) * 0.75;
    if (u.special === 'resonance' && sk.element && u.reso.el === sk.element) v *= 1 + 0.2 * (u.reso.n + 1);
    if (v > bestV) { bestV = v; best = id; }
  }
  if (best) return { actor: u, kind: 'skill', skill: best, targets: tgt(DB.skills[best], target) };
  return { actor: u, kind: 'attack', targets: [target] };
}
Battle.prototype.heroCommand = function* (u) {
  yield 1;
  return botAct(this, u);
};

// ---------------- 推进工具 ----------------
const idle = () => !game.busy && !game.ui.length && !game.trans && game.fade === 0 && game.scene === ms;
function settle(max) {
  max = max || 60000;
  let f = 0;
  while (!idle() && f++ < max) {
    if (game.scene && game.scene.kind === 'battle') { runBattle(); continue; }
    if (game.scene && game.scene.kind === 'title') return 'title';
    if (f % 6 === 0) tap('a'); else tick();
  }
  if (f >= max) fail('等待超时（脚本卡住？）');
  return 'ok';
}
function runBattle() {
  const b = game.scene;
  const names = b.enemies.map((e) => e.name).join('/');
  const boss = b.boss;
  const t0 = frames;
  let f = 0;
  while (game.scene === b && f++ < 60000) { if (f % 6 === 0) tap('a'); else tick(); }
  if (f >= 60000) fail('战斗超时 ' + names);
  stats.battles++;
  if (boss) stats.bossTime = (frames - t0) / 60;
  if (b.result === 'lose') fail('战斗失败：' + names + '（' + lvls() + '）');
  const hp = ST.s.party.map((id) => { const h = ST.hero(id); return h.hp + '/' + ST.stats(h).mhp; }).join(' ');
  if (boss || stats.battles % 5 === 0) log('  battle#' + stats.battles + ' ' + names + ' ' + b.result + ' ' + Math.round((frames - t0) / 60) + 's  ' + lvls() + '  hp ' + hp);
  // [debug] 战后补给，代替玩家回存档点/旅店
  let f2 = 0;
  while (game.scene !== ms && f2++ < 3000) { if (f2 % 6 === 0) tap('a'); else tick(); }
  if (s.party.some((id) => { const h = ST.hero(id); return h.hp < ST.stats(h).mhp * 0.4 || h.mp < ST.stats(h).mmp * 0.25; })) ST.healAll();
}
const DX = { up: 0, down: 0, left: -1, right: 1 }, DY = { up: -1, down: 1, left: 0, right: 0 };
function bfs(tx, ty) {
  const sx = P().x, sy = P().y;
  // 绕开非目标的 warp 和非 once 的 trigger（大地图入口、Boss 触发行等）；once 的提示 trigger 可以经过
  const warpAt = (x, y) => ms.eventsAt(x, y).some((e) => e.type === 'warp' || (e.type === 'trigger' && !e.def.once));
  const prev = new Map([[sx + ',' + sy, null]]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (const d of ['up', 'down', 'left', 'right']) {
      const nx = x + DX[d], ny = y + DY[d], k = nx + ',' + ny;
      if (prev.has(k)) continue;
      const isT = nx === tx && ny === ty;
      if (ms.blocked(nx, ny, ms.player) || (!isT && warpAt(nx, ny))) continue;
      prev.set(k, [x, y, d]);
      q.push([nx, ny]);
    }
  }
  if (!prev.has(tx + ',' + ty)) return null;
  const path = [];
  let k = tx + ',' + ty;
  while (prev.get(k)) { const [px, py, d] = prev.get(k); path.unshift(d); k = px + ',' + py; }
  return path;
}
// 朝某方向走一步（或推石头 / 转身）
function step(d) {
  const x0 = P().x, y0 = P().y;
  fire('kd', { code: codes[d] });
  let f = 0;
  while (P().x === x0 && P().y === y0 && f++ < 4) tick();
  fire('ku', { code: codes[d] });
  f = 0;
  while (P().moving && f++ < 60) tick();
  tick();
}
// 走到 (tx,ty)；途中的遇敌、剧情 trigger 都会真实发生
function walkTo(tx, ty, label) {
  const mapId = ms.id;
  for (let guard = 0; guard < 2000; guard++) {
    if (settle() === 'title') fail('回到了标题画面');
    if (ms.id !== mapId) return; // 走进 warp / 剧情传送
    if (P().x === tx && P().y === ty) return;
    const path = bfs(tx, ty);
    if (!path) fail('找不到路：' + mapId + ' → (' + tx + ',' + ty + ') ' + (label || ''));
    step(path[0]);
  }
  fail('行走超时 ' + label);
}
function face(d) { if (P().dir !== d) { fire('kd', { code: codes[d] }); tick(); fire('ku', { code: codes[d] }); tick(); } }
function interact(d) { settle(); face(d); tap('a'); settle(); }
// 对话推进到选项列表后，按 n 次「下」再确认
function chooseOption(n) {
  let f = 0;
  const isList = () => { const t = game.ui[game.ui.length - 1]; return t && !t.passive && Array.isArray(t.items); };
  while (!isList() && f++ < 3000) { if (f % 6 === 0) tap('a'); else tick(); }
  if (!isList()) fail('没有出现选项');
  for (let i = 0; i < n; i++) tap('down');
  tap('a');
  settle();
}
// 在两点之间来回走，靠自然遇敌练到推荐等级（STORY 8.1：雾沼 8~11、1F 11~13、2F 13~15、Boss 15）
function grind(lv, a, b, label) {
  const low = () => Math.min(...['silas', 'mira', 'bran'].map((id) => ST.hero(id).lv));
  const b0 = stats.battles;
  for (let i = 0; low() < lv && i < 400; i++) walkTo(...(i % 2 ? b : a), label);
  ST.healAll();
  log('  练级 ' + label + '：' + (stats.battles - b0) + ' 场 → ' + lvls() + '，金币 ' + s.gold);
}
function push(d, n) { for (let i = 0; i < n; i++) { settle(); step(d); } settle(); }
function enter(tx, ty, toMap, label) {
  walkTo(tx, ty, label);
  settle();
  if (ms.id !== toMap) fail('没有进入 ' + toMap + '（当前 ' + ms.id + '）');
  log('→ ' + toMap + '  (' + P().x + ',' + P().y + ')  ' + lvls());
}
const expect = (flag, label) => { if (!ST.flag(flag)) fail('flag 未设置：' + flag + ' ' + (label || '')); log('  ✓ ' + flag + (label ? '  ' + label : '')); };
function buy(hero, slot, id) { // [debug] 代替商店 UI
  const it = DB.items[id];
  if (ST.s.gold < it.price) return;
  ST.s.gold -= it.price;
  ST.hero(hero).equip[slot] = id;
  log('  [debug] 购买并装备 ' + it.name + '（剩 ' + ST.s.gold + 'G）');
}

function stock(id, n) { // [debug] 补充消耗品到 n 个（真实扣钱）
  const it = DB.items[id];
  let k = 0;
  while (ST.count(id) < n && s.gold >= it.price) { s.gold -= it.price; ST.addItem(id, 1); k++; }
  if (k) log('  [debug] 购买 ' + it.name + ' ×' + k + '（剩 ' + s.gold + 'G）');
}
function forgeById(rid) { // [debug] 代替锻造 UI（真实扣素材和金币）
  const r = DB.recipes[rid];
  if (s.gold < r.gold || Object.keys(r.materials).some((m) => ST.count(m) < r.materials[m])) return false;
  s.gold -= r.gold;
  for (const m in r.materials) ST.addItem(m, -r.materials[m]);
  ST.addItem(r.result, 1);
  log('  [debug] 锻造 ' + DB.items[r.result].name);
  return true;
}

// ================================================================
// 0. 构造第一章通关时的状态，然后执行 relight（第一章最后一个脚本）
// ================================================================
ST.newGame();
const s = ST.s;
s.party = ['silas', 'mira', 'bran'];
const setLv = (id, lv) => { const h = ST.hero(id); h.lv = lv; h.exp = 0; };
setLv('silas', 9); setLv('mira', 9); setLv('bran', 8);
ST.hero('silas').equip = { weapon: 'echo_blade', armor: 'chain_mail', acc: null };
ST.hero('mira').equip = { weapon: 'silver_rod', armor: 'starlace_robe', acc: null };
ST.hero('bran').equip = { weapon: 'war_axe', armor: 'chain_mail', acc: null };
s.gold = 1600;
s.items = { herb: 6, hi_herb: 6, ether_drop: 5, antidote: 3, revive_feather: 3, star_shard: 1 };
for (const f of ['intro_done', 'elder_gift', 'bran_joined', 'met_tobin', 'golem_down', 'greycrown_gone', 'got_shard', '_tip_battle', '_tip_boulder', '_tip_stele', '_tip_oath']) ST.setFlag(f);
ST.healAll();
game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.fade = 0;
ms.load('village', 15, 11, 'up');
game.scene = ms;
log('== 第一章结尾：relight → c2_start ==');
game.runScript('relight');
settle();
expect('c2_started', 'C2-1 开场');
expect('bran_mark_seen');
if (ms.id !== 'village') fail('c2_start 之后应在晨风村');

// ================================================================
// 1. 晨风村 → 原野东口 → 大地图 → 潮鸣港
// ================================================================
enter(15, 0, 'field', '村北口');
enter(39, 11, 'world', '原野东侧山口');
enter(46, 44, 'c2_town', '大地图 → 潮鸣港');
const tipWorld = '这里是大地图。走到城镇或迷宫的图标上即可进入。大地图上不会遇到魔物。';
if (!ST.flag('_tip_' + tipWorld.length + '_' + tipWorld.slice(0, 8))) fail('大地图提示没有出现'); // 与 game.tip 的去重 key 相同
log('  ✓ 大地图提示（C2-2）');
expect('c2_arrived', 'C2-3 进港');

// 2. 书院：艾琳
enter(17, 4, 'c2_academy', '书院');
walkTo(10, 10, '书院争执');
settle();
expect('eileen_joined', 'C2-4/5 艾琳加入');
if (s.party.indexOf('eileen') < 0) fail('艾琳不在队伍里');
// 支线：逾期的三本书（接任务）
walkTo(3, 9); face('up'); tap('a');
chooseOption(1); // 选「逾期的书」
expect('c2_q_books_on', '支线：逾期的三本书');
// 3. 港口：装备（[debug] 直接扣钱），海灯
enter(10, 12, 'c2_town', '出书院');
buy('silas', 'weapon', 'c2_tide_sword');
buy('bran', 'weapon', 'c2_anchor_axe');
enter(32, 3, 'c2_lighthouse', '海灯');
walkTo(6, 6, '海灯剧情');
settle();
expect('c2_met_heid', 'C2-6 老海德');
enter(6, 8, 'c2_town', '出海灯');
// 4. 铁锚铺的铁砧（首次锻造教学，打开锻造界面后取消）
walkTo(8, 11); face('up'); tap('a');
for (let i = 0; i < 400 && !(game.ui.length && !ST.flag('c2_forge_intro')); i++) { tick(); if (i % 8 === 0 && !ST.flag('c2_forge_intro')) tap('a'); }
for (let i = 0; i < 60 && (game.busy || game.ui.length); i++) { tap('b'); tick(); }
settle();
expect('c2_forge_intro', 'C2-7 锻造教学');
// 渔妇：接「雾里的小莉」
walkTo(25, 21); interact('down');
expect('c2_q_lostgirl_on', '支线：雾里的小莉');

// ================================================================
// 5. 雾沼
// ================================================================
enter(0, 13, 'world', '出港');
enter(14, 36, 'c2_marsh', '雾沼');
walkTo(20, 25, '雾沼入口');
settle();
expect('_trig_c2_marsh_enter', 'C2-8 沉默提示');
walkTo(37, 3, '小莉'); interact('right');
expect('c2_girl_found', '找到小莉');
grind(11, [14, 18], [30, 15], '雾沼');
// [debug] 回港采购（代替商店 UI）
buy('bran', 'weapon', 'c2_anchor_axe'); buy('silas', 'armor', 'c2_shark_mail'); buy('eileen', 'armor', 'c2_tide_cloak');
walkTo(20, 4, '塔基');
interact('up');
expect('c2_seal_open', 'C2-8 解开封印');
enter(20, 3, 'c2_dungeon1', '沉书塔');

// ================================================================
// 6. 沉书塔 1F：石碑、雷针、推石
// ================================================================
walkTo(14, 17); interact('up');
if (ST.skillsOf(ST.hero('mira')).indexOf('veil') < 0) fail('米拉没有学会星幕');
log('  ✓ 石碑「星幕」');
walkTo(2, 11); interact('up');
if (ST.count('tome_bolt') !== 1) fail('没拿到雷针魔导书');
ST.learn(ST.hero('eileen'), 'bolt'); ST.addItem('tome_bolt', -1); log('  [debug] 使用魔导书·雷针');
walkTo(28, 21); interact('down');
walkTo(12, 7, '推石房间');
push('right', 2);
expect('c2_p1', 'C2-9 推石（谜题 A）');
grind(13, [4, 20], [26, 20], '1F');
buy('mira', 'weapon', 'c2_tide_rod'); buy('mira', 'armor', 'c2_scholar_robe'); buy('bran', 'armor', 'c2_tar_leather');
stock('hi_herb', 5);
enter(14, 1, 'c2_dungeon2', '上 2F');

// ================================================================
// 7. 沉书塔 2F：潮闸
// ================================================================
walkTo(4, 13, '西室');
push('right', 3);
walkTo(8, 12); push('down', 3);
expect('c2_pw', '西板');
walkTo(15, 13); interact('up');
expect('c2_sluice', '开关');
walkTo(25, 12, '东室');
push('left', 2);
walkTo(22, 11); push('down', 4);
expect('c2_pe', '东板');
expect('c2_north_open', '谜题 B 北闸');
walkTo(26, 15); interact('down');
walkTo(7, 5, '墨封'); interact('left');
expect('c2_severin_free', 'C2-10 救出赛弗林');
grind(15, [9, 4], [26, 6], '2F');
if (forgeById('c2_r_ink_wand')) ST.hero('eileen').equip.weapon = 'c2_ink_wand';
stock('hi_herb', 10); stock('voice_leaf', 6);
buy('silas', 'acc', 'c2_snakebone_charm');
if (ST.count('c2_hush_earring')) { ST.hero('mira').equip.acc = 'c2_hush_earring'; log('  装备静语耳坠 → 米拉'); }
enter(25, 2, 'c2_dungeon3', '上 3F');

// ================================================================
// 8. 沉书塔 3F：隐藏石碑、内门、Boss
// ================================================================
walkTo(5, 14, '隐藏小室'); push('left', 3);
walkTo(2, 12); interact('up');
if (ST.skillsOf(ST.hero('mira')).indexOf('clarity') < 0) fail('米拉没有学会清心祷');
log('  ✓ 隐藏石碑「清心祷」');
walkTo(22, 13); interact('up');
walkTo(10, 11); interact('up');
expect('c2_q_books_on');
walkTo(12, 10); interact('up');
expect('c2_inner_open', '内门');
ST.healAll(); log('  [debug] Boss 前回复（存档点在 (16,12)）  ' + lvls());
log('  Boss 前道具：' + JSON.stringify(s.items));
log('  Boss 前装备：' + s.party.map((id) => id + ':' + Object.values(ST.hero(id).equip).filter(Boolean).join('/')).join('  '));
walkTo(12, 8); settle();
walkTo(12, 6, 'Boss');
// Boss 战 → 灰冕 → 传送回海灯 → 重燃 → c2_end → goto c3_start（看到第三章开场就停）
let f = 0;
while (game.scene.kind !== 'title' && !ST.flag('c3_started') && f++ < 80000) {
  if (game.scene.kind === 'battle') runBattle();
  else if (f % 6 === 0) tap('a'); else tick();
}
expect('c2_boss_down', 'C2-12 击败缄墨书灵（' + Math.round(stats.bossTime) + ' 秒）');
expect('c2_greycrown_met', 'C2-13 灰冕');
expect('c2_lamp_lit', 'C2-14 海灯重燃');
expect('c2_done', '第二章完成 → 第三章入口');
if (game.scene.kind === 'title') fail('意外回到标题画面');
expect('c3_started', '已交接第三章 c3_start');

log('\n战斗 ' + stats.battles + ' 场，最终 ' + lvls() + '，金币 ' + s.gold + '，用时 ' + Math.round(frames / 3600) + ' 分钟（游戏内帧）');
log('==== errors: ' + errors.length);
[...new Set(errors)].slice(0, 5).forEach((e) => log('-', String(e).split('\n').slice(0, 4).join('\n  ')));
process.exit(errors.length ? 1 : 0);
