// 引擎 v2 功能测试：机关、船、石碑、锻造、魔导书、状态异常、章节卡、全剧终
const path = require('path');
const root = path.resolve(__dirname, '..');
let seed = 7;
Math.random = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---- 复用 smoke 的假环境 ----
function fakeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = { font: '10px sans-serif', measureText: (s) => ({ width: String(s).length * 10 }), createLinearGradient: () => grad, createRadialGradient: () => grad };
  ['fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'quadraticCurveTo', 'bezierCurveTo', 'fill', 'stroke', 'save', 'restore', 'setTransform', 'translate', 'clip', 'rect', 'scale', 'rotate'].forEach((k) => (ctx[k] = noop));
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
  onTouchStart: (f) => add('ts', f), onTouchMove: (f) => add('tm', f), onTouchEnd: (f) => add('te', f), onTouchCancel: (f) => add('tc', f),
  onKeyDown: (f) => add('kd', f), onKeyUp: (f) => add('ku', f), onHide: () => {}, onShow: () => {},
  getStorageSync: (k) => (k in store ? store[k] : ''), setStorageSync: (k, v) => (store[k] = v),
  createImage: () => ({}),
};
console.warn = () => {};

const DB = require(path.join(root, 'js/data/db.js'));
const MAPS = require(path.join(root, 'js/data/maps.js'));
const SCRIPTS = require(path.join(root, 'js/data/scripts.js'));
// ---- 注入测试数据 ----
DB.skills.t_star = { name: '测试星光', mp: 1, target: 'enemy', type: 'mag', power: 100, element: 'holy' };
DB.skills.t_fire = { name: '测试火球', mp: 1, target: 'enemy', type: 'mag', power: 100, element: 'fire' };
DB.skills.t_oath = { name: '测试誓约', mp: 0, target: 'enemy', type: 'phys', power: 300 };
DB.skills.t_hush = { name: '测试沉默', mp: 0, target: 'enemies', type: 'mag', power: 10, status: 'silence', chance: 1 };
DB.skills.t_lull = { name: '测试催眠', mp: 0, target: 'enemy', type: 'mag', power: 10, status: 'sleep', chance: 1 };
DB.skills.t_gaze = { name: '测试石化', mp: 0, target: 'enemy', type: 'mag', power: 10, status: 'stone', chance: 0.5 };
DB.heroes.silas.special = 'oath';
DB.heroes.silas.oath = { 1: 't_oath' };
DB.heroes.eileen = DB.heroes.eileen || { name: '艾琳', cls: '魔法师', sprite: 'eileen', battler: 'eileen', portrait: 'eileen', special: 'resonance',
  base: { hp: 60, mp: 30, atk: 6, def: 5, mag: 16, mdf: 10, spd: 9 }, growth: { hp: 9, mp: 4, atk: 0.8, def: 0.8, mag: 2.4, mdf: 1.4, spd: 0.6 }, skills: { 1: 't_fire' }, equip: {} };
DB.items.t_tome = { name: '测试魔导书', type: 'tome', skill: 't_star', hero: 'eileen', price: 100, desc: '' };
DB.items.t_ore = { name: '测试矿石', type: 'material', price: 10, desc: '' };
DB.items.t_ring = { name: '测试护符', type: 'accessory', def: 2, immune: ['silence'], price: 100, desc: '' };
DB.items.t_needle = { name: '测试金针', type: 'use', target: 'ally', effect: { cure: ['stone'] }, price: 10, desc: '', field: true, battle: true };
DB.recipes = DB.recipes || {};
DB.recipes.t_r = { result: 't_ring', materials: { t_ore: 2 }, gold: 50 };
DB.enemies.t_witch = { name: '测试魔女', sprite: 'e_wisp', hp: 4000, mp: 0, atk: 10, def: 5, mag: 12, mdf: 5, spd: 40, exp: 10, gold: 10, drops: [], weak: [], resist: [], skills: [['t_hush', 2], ['t_lull', 2], ['t_gaze', 1], ['attack', 1]] };
DB.groups.t_g = { enemies: ['t_witch'], bg: 'cave' };
MAPS.__test = {
  name: '测试场',
  tiles: [
    '##########',
    '#--------#',
    '#--------#',
    '#--------#',
    '#--------#',
    '#--~~~~--#',
    '#--~~~~--#',
    '##########',
  ],
  events: [
    { id: 'bo', type: 'boulder', x: 3, y: 2 },
    { id: 'pl', type: 'plate', x: 5, y: 2, flag: 't_plate', latch: true, script: 't_plate_s' },
    { id: 'sw', type: 'switch', x: 8, y: 1, flag: 't_sw' },
    { id: 'gt', type: 'block', x: 8, y: 4, sprite: 'gate', hideIf: 't_sw' },
    { id: 'st', type: 'stele', x: 1, y: 1, skill: 't_star', hero: 'mira' },
  ],
};
SCRIPTS.t_plate_s = [['set', 't_plate_script']];
SCRIPTS.t_misc = [['chapter', 2, '测试章'], ['learn', 'eileen', 't_star'], ['status', 'silas', 'stone'], ['tip', '测试提示'], ['ship', '__test', 4, 5], ['join', 'eileen']];
SCRIPTS.t_forge = [['forge']];
SCRIPTS.t_end = [['end_game']];

require(path.join(root, 'js/data/content.js'));
require(path.join(root, 'js/main.js'));
const game = GameGlobal.__game;
const ST = require(path.join(root, 'js/systems/state.js'));
const errors = [];
game.tasks.onError = (e) => errors.push(e.stack || String(e));
const codes = { a: 'KeyZ', b: 'KeyX', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', menu: 'Escape' };
let held = null;
function frame(k) {
  if (held) { fire('ku', { code: codes[held] }); held = null; }
  if (k) { fire('kd', { code: codes[k] }); held = k; }
  try { game.update(); game.draw(); } catch (e) { errors.push(e.stack); }
}
function run(n, f) { for (let i = 0; i < n; i++) frame(f ? f(i) : null); }
function hold(k, n) { fire('kd', { code: codes[k] }); for (let i = 0; i < n; i++) { try { game.update(); game.draw(); } catch (e) { errors.push(e.stack); } } fire('ku', { code: codes[k] }); run(2); }
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) errors.push('FAIL ' + name); };
const settle = () => { let f = 0; while ((game.busy || game.ui.length) && f++ < 3000) frame(f % 6 === 0 ? 'a' : null); };

// 开始
ST.newGame();
ST.s.party = ['silas', 'mira'];
game.tasks.clear(); game.ui.length = 0; game.busy = 0;
const ms = game.mapScene;
ms.load('__test', 2, 2, 'right');
game.scene = ms;
run(5);
// 推石头到压力板：玩家(2,2) 石头(3,2) 板(5,2)
hold('right', 10); run(20); settle();
hold('right', 10); run(20); settle();
console.log('  boulder at', ms.ev('bo').m.x, ms.ev('bo').m.y, 'player', ms.player.x);
check('boulder pushed onto plate', ms.ev('bo').m.x === 5 && ms.ev('bo').m.y === 2);
check('plate flag set (latch)', ST.flag('t_plate'));
check('plate script ran', ST.flag('t_plate_script'));
// 拉杆 -> 闸门消失
ms.player = new (ms.player.constructor)(8, 2, 'up');
check('gate blocks before switch', ms.blocked(8, 4));
fire('kd', { code: 'KeyZ' }); run(2); fire('ku', { code: 'KeyZ' }); settle();
check('switch toggled', ST.flag('t_sw'));
check('gate gone after switch', !ms.blocked(8, 4));
// 石碑
ms.player = new (ms.player.constructor)(1, 2, 'up');
run(2);
fire('kd', { code: 'KeyZ' }); run(2); fire('ku', { code: 'KeyZ' }); settle();
check('mira learned from stele', ST.skillsOf(ST.hero('mira')).indexOf('t_star') >= 0);
// 脚本：章节卡、学习、状态、提示、船、入队
game.runScript('t_misc'); settle();
check('chapter set', ST.s.chapter === 2);
check('eileen learned', ST.skillsOf(ST.hero('eileen')).indexOf('t_star') >= 0);
check('silas stoned', ST.normSt(ST.hero('silas')).stone === true);
check('ship placed', ST.flag('has_ship') && ST.s.ship.map === '__test');
check('eileen joined', ST.s.party.indexOf('eileen') >= 0);
// 登船：站 (4,4) 面朝下 (4,5)=船
ms.player = new (ms.player.constructor)(4, 4, 'down');
run(2);
fire('kd', { code: 'KeyZ' }); run(2); fire('ku', { code: 'KeyZ' }); run(30); settle();
check('boarded ship', ST.s.vehicle === 'ship');
hold('right', 5); settle();
console.log('  ship player', ms.player.x, ms.player.y, ST.s.vehicle);
check('sailed on water', ms.player.x === 5 && ms.player.y === 5);
hold('up', 5); settle();
check('disembarked', ST.s.vehicle === null && ms.player.y === 4 && ST.s.ship.x === 5 && ST.s.ship.y === 5);
// 金针解除石化（地图菜单逻辑由战斗覆盖；这里测战斗）
ST.addItem('t_needle', 3);
// 锻造
ST.s.party.push('bran');
ST.addItem('t_ore', 2);
ST.s.gold = 500;
game.runScript('t_forge');
let f = 0;
while ((game.busy || game.ui.length) && f++ < 400) frame(f % 8 === 0 ? (f > 300 ? 'b' : 'a') : null);
check('forged ring', ST.count('t_ring') >= 1 && ST.count('t_ore') === 0);
game.tasks.clear(); game.ui.length = 0; game.busy = 0;
// 装备饰品
ST.hero('mira').equip.acc = 't_ring';
check('accessory adds def', ST.stats(ST.hero('mira')).def > ST.stats({ id: 'mira', lv: ST.hero('mira').lv, equip: { weapon: ST.hero('mira').equip.weapon, armor: ST.hero('mira').equip.armor, acc: null } }).def);
check('accessory immunity', ST.immuneOf(ST.hero('mira')).indexOf('silence') >= 0);
// 魔导书（先忘掉 t_star）
ST.hero('eileen').extra = [];
ST.addItem('t_tome', 1);
const MENU = require(path.join(root, 'js/ui/menu.js'));
// 状态异常战斗（随机操作，包括物品）
for (let k = 0; k < 4; k++) {
  ST.healAll();
  ST.hero('silas').status = { stone: true };
  ['silas', 'mira', 'bran', 'eileen'].forEach((id) => (ST.hero(id).lv = 10));
  ST.healAll();
  ST.s.autoBattle = k % 2 === 1;
  game.ui.length = 0; game.busy = 0;
  game.runTask(game.battleGen('t_g', {}));
  let g = 0;
  while (game.scene.kind !== 'battle' && g++ < 300) frame();
  const b = game.scene;
  if (k === 0) {
    // 手动设置状态以测试各分支
    b.heroes[0].oath = 100;

  }
  g = 0;
  let sawSilence = false, sawSleep = false, sawStone = false;
  while (game.scene.kind === 'battle' && g++ < 30000) {
    if (b.heroes) b.heroes.forEach((h) => { sawSilence = sawSilence || !!h.status.silence; sawSleep = sawSleep || !!h.status.sleep; sawStone = sawStone || !!h.status.stone; });
    frame(g % 4 === 0 ? ['a', 'a', 'a', 'down', 'up', 'b'][Math.floor(Math.random() * 6)] : null);
  }
  console.log('  battle', k, b.result, 'silence', sawSilence, 'sleep', sawSleep, 'stone', sawStone, 'frames', g);
  check('status battle ' + k + ' ended', g < 30000);
  run(200, (i) => (i % 6 === 0 ? 'a' : null));
}
// 回归：战斗胜利必须获得经验和金币
ST.newGame();
game.tasks.clear(); game.ui.length = 0; game.busy = 0;
ms.load('__test', 2, 2, 'right'); game.scene = ms;
const exp0 = ST.hero('silas').exp + ST.hero('silas').lv * 1000, gold0 = ST.s.gold;
ST.s.autoBattle = true;
game.runTask(game.battleGen('f_jelly2', {}));
f = 0;
while ((game.scene.kind === 'battle' || game.busy) && f++ < 20000) frame(f % 6 === 0 ? 'a' : null);
check('victory grants exp', ST.hero('silas').exp + ST.hero('silas').lv * 1000 > exp0);
check('victory grants gold', ST.s.gold > gold0);
// Boss 识别
game.runTask(game.battleGen('boss_golem', {}));
f = 0;
while (game.scene.kind !== 'battle' && f++ < 300) frame();
check('boss detected (no escape)', game.scene.boss === true && game.scene.noEscape === true);
game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms;

// 广告补给全流程：奖池 -> 道歉帷幕 -> 模拟广告 -> 道谢帷幕 -> 开箱
game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms;
ST.s.party = ['silas', 'mira'];
const g0 = ST.s.gold, i0 = JSON.stringify(ST.s.items), n0 = (ST.s.ad && ST.s.ad.day ? ST.s.ad.n : 0);
game.runTask(require(path.join(root, 'js/ui/adpanel.js')).adSupply(game));
f = 0;
while ((game.busy || game.ui.length) && f++ < 6000) frame(f % 7 === 0 ? (f > 2500 ? 'b' : 'a') : null);
check('ad flow finished', f < 6000);
check('ad counted', ST.s.ad.n >= n0 + 1);
check('ad granted reward', ST.s.gold !== g0 || JSON.stringify(ST.s.items) !== i0);

// 第 11 次以后：只给金币，走金币袋演出
game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms;
ST.s.ad.n = 12;
const g1 = ST.s.gold, it1 = JSON.stringify(ST.s.items);
game.runTask(require(path.join(root, 'js/ui/adpanel.js')).adSupply(game));
f = 0;
while ((game.busy || game.ui.length) && f++ < 6000) frame(f % 7 === 0 ? (f > 2500 ? 'b' : 'a') : null);
check('gold-only ad finished', f < 6000);
check('gold-only ad gives gold', ST.s.gold > g1);
check('gold-only ad gives no items', JSON.stringify(ST.s.items) === it1);

// 失败后看广告复活（每场限一次）
{
  game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms;
  global.__adDevSimulate = true;
  ST.s.party = ['silas', 'mira'];
  ['silas', 'mira'].forEach((id) => (ST.hero(id).lv = 1));
  ST.healAll();
  ST.s.autoBattle = true;
  let result = null, revivedSeen = false;
  game.runTask((function* () { result = yield* game.battleGen('t_g', { noEscape: true }); })());
  let g = 0;
  while (game.scene.kind !== 'battle' && g++ < 300) frame();
  const b = game.scene;
  // 让魔女秒杀：攻击力拉满
  b.enemies.forEach((e) => (e.atk = 9999, e.mag = 9999));
  g = 0;
  while ((game.busy || game.ui.length || game.scene.kind === 'battle') && g++ < 40000) {
    if (b.revived) revivedSeen = true;
    frame(g % 6 === 0 ? 'a' : null);
  }
  check('defeat offers ad revive and revives', revivedSeen);
  check('second defeat ends battle as lose', result === 'lose' && g < 40000);
  global.__adDevSimulate = false;
  game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms;
}

// 全剧终
game.tasks.clear(); game.ui.length = 0; game.busy = 0;
game.scene = ms;
game.runScript('t_end');
f = 0;
while (game.scene.kind !== 'title' || game.busy) { frame(f % 10 === 0 ? 'a' : null); if (++f > 20000) break; }
check('end_game returns to title', game.scene.kind === 'title' && f < 20000);

console.log('\n==== errors:', errors.length);
[...new Set(errors)].slice(0, 8).forEach((e) => console.log('-', String(e).split('\n').slice(0, 4).join('\n  ')));
process.exit(errors.length ? 1 : 0);
