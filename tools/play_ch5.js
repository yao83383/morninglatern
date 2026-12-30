// 第五章完整通关测试：node tools/play_ch5.js
// 从 c5_start 开始，真实地在地图上行走（BFS 寻路 + 模拟按键）、推石、拧阀门、开宝箱、对话，
// 执行全部剧情脚本与三场 Boss 战，最后跑到 end_game 并回到标题画面。
// 调试手段：
//   · 队伍直接设为 Lv99 + 第五章终局装备；
//   · 驱魔香（repel）屏蔽随机遇敌（各杂兵敌群在最后单独打一遍）；
//   · Boss 战使用「自动」，并在战斗中把英雄 HP/MP 补满（状态会被记录后清除），保证流程跑完；
//   · 若第 2~4 章文件尚未合入，自动补上 world 大地图与跨章素材的测试替身（只在内存中）。
// 附加：主线跑完后，把本章尚未执行过的脚本逐个在其所在地图上执行一遍（覆盖率扫尾），
//       再用 Lv35~40 的正常队伍、不作弊地打一遍各 Boss（自动攻击）作为数值参考，只打印不判定。
const path = require('path');
const root = path.resolve(__dirname, '..');
let seed = 11;
Math.random = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---------------- 假环境（同 test_v2） ----------------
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
  onTouchStart: (f) => add('ts', f), onTouchMove: (f) => add('tm', f), onTouchEnd: (f) => add('te', f), onTouchCancel: (f) => add('tc', f),
  onKeyDown: (f) => add('kd', f), onKeyUp: (f) => add('ku', f), onHide: () => {}, onShow: () => {},
  getStorageSync: (k) => (k in store ? store[k] : ''), setStorageSync: (k, v) => (store[k] = v),
  createImage: () => ({}),
};
console.warn = () => {};

const DB = require(path.join(root, 'js/data/db.js'));
const MAPS = require(path.join(root, 'js/data/maps.js'));
const SCRIPTS = require(path.join(root, 'js/data/scripts.js'));
require(path.join(root, 'js/data/content.js'));
const CH5 = require(path.join(root, 'js/data/chapters/ch5.js'));

// ---------------- 跨章依赖的测试替身（仅当缺失时） ----------------
const stubs = [];
if (!MAPS.world) {
  const rows = [];
  for (let y = 0; y < 60; y++) rows.push('.'.repeat(80));
  MAPS.world = { name: '艾瑟兰', world: true, tiles: rows, events: [{ id: 'cap', type: 'trigger', x: 30, y: 22, script: 'c5_enter_capital' }] };
  stubs.push('world 大地图（含 (30,22) 星冠城入口 trigger）');
}
for (const m of ['c2_mat_scale', 'c2_mat_ink', 'c3_mat_copper', 'c3_mat_pearl', 'c4_mat_frostiron', 'c4_mat_ashstone']) {
  if (!DB.items[m]) { DB.items[m] = { name: m, price: 10, type: 'material', desc: '' }; stubs.push('道具 ' + m); }
}
for (const s of ['dean', 'lightkeeper', 'desert_elder', 'bellringer', 'eileen', 'lowen']) {
  if (!DB.speakers[s]) { DB.speakers[s] = { name: s }; stubs.push('speaker ' + s); }
}

// ---------------- 脚本执行记录 ----------------
const ran = new Set();
const c5Scripts = Object.keys(CH5.scripts);
for (const id of c5Scripts) {
  const arr = SCRIPTS[id];
  Object.defineProperty(SCRIPTS, id, { configurable: true, enumerable: true, get() { ran.add(id); return arr; } });
}

require(path.join(root, 'js/main.js'));
const game = GameGlobal.__game;
const ST = require(path.join(root, 'js/systems/state.js'));
const errors = [];
game.tasks.onError = (e) => { errors.push(e.stack || String(e)); game.busy = 0; game.ui.length = 0; };

// Boss/剧情战记录
const battleLog = [];
// 记录每场战斗实际播放的 BGM（敌群 bgm 字段）
const AU = require(path.join(root, 'js/systems/audio.js'));
const bgmSeen = {};
let curGid = null;
const origPlay = AU.playBgm;
AU.playBgm = function (name) {
  if (game.scene && game.scene.kind === 'battle' && curGid && !bgmSeen[curGid]) bgmSeen[curGid] = name;
  return origPlay.apply(this, arguments);
};
const origBG = game.battleGen.bind(game);
game.battleGen = function* (gid, opts) {
  curGid = gid;
  const f0 = totalFrames;
  const r = yield* origBG(gid, opts);
  battleLog.push({ gid, r, frames: totalFrames - f0 });
  return r;
};

// ---------------- 输入 / 帧 ----------------
const codes = { a: 'KeyZ', b: 'KeyX', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', menu: 'Escape' };
let held = null;
let totalFrames = 0;
let CHEAT = true;
const statusSeen = {};
function cheat() {
  const b = game.scene;
  if (!CHEAT || !b || b.kind !== 'battle' || !b.heroes) return;
  for (const h of b.heroes) {
    for (const k in h.status) if (h.status[k]) statusSeen[k] = (statusSeen[k] || 0) + 1;
    if (Object.keys(h.status).length) h.status = {};
    if (h.hp < h.mhp * 0.6) { h.hp = h.mhp; if (h.pose === 'ko') h.pose = 'idle'; }
    if (h.mp < h.mmp * 0.5) h.mp = h.mmp;
  }
}
function frame(k) {
  if (held) { fire('ku', { code: codes[held] }); held = null; }
  if (k) { fire('kd', { code: codes[k] }); held = k; }
  try { game.update(); game.draw(); } catch (e) { errors.push(e.stack || String(e)); }
  cheat();
  totalFrames++;
}
const ms = game.mapScene;
const idle = () => game.scene === ms && !game.busy && !game.ui.length && !game.trans && !ms.player.moving;
const mashA = (i) => (i % 6 === 0 ? 'a' : null);
const mashAB = (i) => (i % 12 === 0 ? 'a' : i % 12 === 6 ? 'b' : null);
function waitIdle(policy, max) {
  policy = policy || mashA;
  max = max || 200000;
  let i = 0;
  // 先给任务一两帧启动
  frame(null);
  while (!idle() && i < max) { frame(policy(i)); i++; if (game.scene && game.scene.kind === 'title') return 'title'; }
  if (i >= max) errors.push('waitIdle timeout at ' + ST.s.map + ' ' + ST.s.x + ',' + ST.s.y);
  return 'ok';
}
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) errors.push('FAIL ' + name); };

const DX = { up: 0, down: 0, left: -1, right: 1 }, DY = { up: -1, down: 1, left: 0, right: 0 };
function stepDir(d) {
  const x0 = ms.player.x, y0 = ms.player.y, m0 = ms.id;
  let n = 0;
  while (n++ < 4 && idle()) frame(d);
  let g = 0;
  while (ms.player.moving && g++ < 200) frame(null);
  frame(null);
  if (!idle()) waitIdle();
  return ms.id !== m0 || ms.player.x !== x0 || ms.player.y !== y0;
}
function face(d) {
  if (idle()) frame(d);
  frame(null);
  if (ms.player.moving) { while (ms.player.moving) frame(null); }
  ms.player.dir = d;
}
function interact(d, policy) {
  if (d) face(d);
  frame('a');
  return waitIdle(policy);
}
function hasEv(x, y, types) {
  return ms.eventsAt(x, y).some((e) => types.indexOf(e.type) >= 0);
}
// 先尝试绕开 trigger；走不通时允许穿过 trigger（例如正殿门厅一整排的告示 trigger）
function bfs(tx, ty) {
  return bfs1(tx, ty, false) || bfs1(tx, ty, true);
}
function bfs1(tx, ty, passTrig) {
  const sx = ms.player.x, sy = ms.player.y;
  const key = (x, y) => x + ',' + y;
  const prev = new Map([[key(sx, sy), null]]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === tx && y === ty) break;
    for (const d of ['up', 'down', 'left', 'right']) {
      const nx = x + DX[d], ny = y + DY[d], k = key(nx, ny);
      if (prev.has(k) || ms.blocked(nx, ny)) continue;
      if (!(nx === tx && ny === ty) && hasEv(nx, ny, passTrig ? ['warp'] : ['warp', 'trigger'])) continue;
      prev.set(k, [x, y, d]);
      q.push([nx, ny]);
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  const path = [];
  let k = key(tx, ty);
  while (prev.get(k)) { const [px, py, d] = prev.get(k); path.unshift(d); k = key(px, py); }
  return path;
}
// 走到 (x,y)；到达 warp/trigger 时会触发并等待结束。返回最终所在地图
function walkTo(x, y, label) {
  const m0 = ms.id;
  for (let tries = 0; tries < 6; tries++) {
    if (ms.id !== m0) return ms.id;
    if (ms.player.x === x && ms.player.y === y) return ms.id;
    const p = bfs(x, y);
    if (!p) { errors.push('无路可走: ' + m0 + ' -> (' + x + ',' + y + ') ' + (label || '') + ' from ' + ms.player.x + ',' + ms.player.y); return ms.id; }
    for (const d of p) {
      const ok = stepDir(d);
      if (ms.id !== m0 || game.scene.kind === 'title') return ms.id;
      if (!ok) break;
    }
  }
  if (ms.id === m0 && !(ms.player.x === x && ms.player.y === y)) errors.push('没能走到 ' + m0 + ' (' + x + ',' + y + ') ' + (label || ''));
  return ms.id;
}
function talkAt(x, y, d, label, policy) {
  const sx = x - DX[d], sy = y - DY[d];
  walkTo(sx, sy, label);
  check('reach ' + label, ms.player.x === sx && ms.player.y === sy);
  return interact(d, policy);
}
function at(map) { return ms.id === map; }

// =====================================================================
// 开局：直接构造第四章结束时的状态
// =====================================================================
ST.newGame();
const s = ST.s;
s.party = ['silas', 'mira', 'bran', 'eileen'];
for (const id of s.party) { const h = ST.hero(id); h.lv = 99; h.exp = 0; }
const gear = {
  silas: { weapon: 'c5_oath_sword', armor: 'c5_star_plate', acc: null },
  mira: { weapon: 'c5_chart_staff', armor: 'c5_dawn_vestment', acc: 'c5_lamp_crest' },
  bran: { weapon: 'c5_forged_axe', armor: 'c5_master_plate', acc: null },
  eileen: { weapon: 'c5_resonance_wand', armor: 'c5_sky_cloak', acc: 'c5_mana_pendant' },
};
for (const id in gear) ST.hero(id).equip = Object.assign({}, gear[id]);
ST.healAll();
['intro_done', 'got_shard', 'lamp_lit', 'eileen_joined', 'tobin_aboard', 'bran_confessed', 'lowen_revealed', 'c4_done', 'c2_started', 'has_ship'].forEach((f) => ST.setFlag(f));
s.tileMods.village = { '15,10': 'l' };
s.gold = 60000;
s.chapter = 4;
s.repel = 1e9;
s.autoBattle = true;

game.tasks.clear(); game.ui.length = 0; game.busy = 0;
ms.load('village', 15, 11, 'up');
game.scene = ms;
run0();
function run0() { for (let i = 0; i < 5; i++) frame(null); }

// ---------------- C5-1 开场 ----------------
game.runScript('c5_start');
waitIdle();
check('c5_start: chapter 5', s.chapter === 5);
check('c5_start: flags', ST.flag('c5_started') && ST.flag('c5_pass_open'));
check('c5_start: ship placed', s.ship && s.ship.map === 'world' && s.ship.x === 48 && s.ship.y === 44);
check('c5_start: on world (30,31)', at('world') && ms.player.x === 30 && ms.player.y === 31);

// ---------------- 大地图 → 星冠城 ----------------
walkTo(30, 22, 'world capital icon');
waitIdle();
check('arrive c5_castle', at('c5_castle'));
check('C5-2 camp flag', ST.flag('c5_camp'));

// 营地
talkAt(5, 14, 'up', 'Serin');
check('quest stone on', ST.flag('c5_q_stone_on'));
talkAt(2, 16, 'left', 'Holm');
check('Holm gave page', ST.count('c5_net_page') === 1);
talkAt(2, 16, 'left', 'Holm again');
talkAt(7, 20, 'up', 'Tobin');
check('quest lastforge on', ST.flag('c5_q_lastforge_on'));
talkAt(7, 20, 'up', 'Tobin check (no iron)');
const goldBefore = s.gold;
talkAt(8, 15, 'right', 'merchant', mashAB);
console.log('  merchant: gold', goldBefore, '->', s.gold);
talkAt(2, 19, 'left', 'medic inn');
talkAt(5, 17, 'down', 'campfire');
talkAt(1, 20, 'left', 'knight a');
talkAt(12, 22, 'down', 'knight b');
// 灰化市民 ×6
const cits = [[5, 7], [10, 9], [20, 7], [25, 9], [21, 20], [26, 17]];
cits.forEach(([x, y], i) => talkAt(x, y, 'up', 'citizen ' + (i + 1)));
check('6 citizens restored', [1, 2, 3, 4, 5, 6].every((n) => ST.flag('c5_citizen_' + n)));
talkAt(5, 14, 'up', 'Serin reward');
check('quest stone done', ST.flag('c5_q_stone_done') && ST.count('c5_mana_pendant') >= 1);
talkAt(5, 14, 'up', 'Serin after');
talkAt(13, 11, 'right', 'lamp sign');
talkAt(17, 19, 'left', 'lamp sign 2');
talkAt(26, 2, 'up', 'statue');
talkAt(21, 15, 'up', 'house');
talkAt(29, 1, 'up', 'castle chest');
check('castle chest', ST.flag('chest_c5_chest_castle'));

// ---------------- 正殿 ----------------
walkTo(15, 4, 'palace door');
check('enter c5_castle_in', at('c5_castle_in'));
walkTo(6, 11, 'decree trigger');
waitIdle();
check('C5-3 decree', ST.flag('c5_decree'));
talkAt(3, 8, 'left', 'acolyte');
talkAt(7, 2, 'up', 'decree sign');
talkAt(1, 3, 'left', 'altar');
talkAt(11, 10, 'right', 'hall chest');
walkTo(6, 1, 'tower door');
check('enter c5_tower1', at('c5_tower1'));

// ---------------- C5-4 星位校准 ----------------
const bo = (id) => ms.ev(id).m;
walkTo(9, 11, 'tip trigger');
waitIdle();
check('tower tip ran', ran.has('c5_tower_tip'));
// O2：向上推 6 格，途经假板
for (let i = 0; i < 3; i++) stepDir('up');
check('O2 on fake plate', bo('c5_o2').x === 9 && bo('c5_o2').y === 7);
check('trap flag on', ST.flag('c5_trap'));
check('trap gate blocks P3 corridor', ms.blocked(12, 9));
stepDir('up');
check('trap flag off after leaving PX', !ST.flag('c5_trap') && !ms.blocked(12, 9));
stepDir('up'); stepDir('up');
check('O2 on P2', bo('c5_o2').x === 9 && bo('c5_o2').y === 4 && ST.flag('c5_s2'));
// O1：向右 1，向上 5
walkTo(2, 9, 'behind O1'); stepDir('right');
walkTo(4, 10, 'below O1');
for (let i = 0; i < 5; i++) stepDir('up');
check('O1 on P1', bo('c5_o1').x === 4 && bo('c5_o1').y === 4 && ST.flag('c5_s1'));
check('not aligned yet', !ST.flag('c5_star_aligned'));
// 宝箱、壁画
talkAt(13, 12, 'left', 'starfire chest');
check('tome_starfire', ST.count('tome_starfire') === 1);
talkAt(13, 4, 'left', 'tower chest');
talkAt(6, 3, 'up', 'mural stars');
talkAt(11, 3, 'up', 'mural crack');
talkAt(1, 3, 'up', 'exit gate (closed)');
// O3：向左 1，向上 6
walkTo(17, 10, 'behind O3'); stepDir('left');
walkTo(15, 11, 'below O3');
for (let i = 0; i < 6; i++) stepDir('up');
waitIdle();
check('O3 on P3', bo('c5_o3').x === 15 && bo('c5_o3').y === 4 && ST.flag('c5_s3'));
check('C5-4 star aligned', ST.flag('c5_star_aligned'));
check('exit gate open', !ms.blocked(1, 3));
// fixedIf：解开后巨石不再复位；护栏 trigger 让巨石推不进出口走廊
walkTo(5, 4, 'right of O1');
for (let i = 0; i < 4; i++) stepDir('left');
check('guard trigger stops boulder before exit corridor', bo('c5_o1').x === 2 && bo('c5_o1').y === 4);
check('exit corridor still reachable', !!bfs(1, 3));
walkTo(1, 1, 'stairs up');
check('enter c5_tower2', at('c5_tower2'));

// ---------------- C5-5 / C5-6 首座 ----------------
walkTo(8, 11, 'tower2 enter trigger');
waitIdle();
talkAt(1, 5, 'up', 'stele heaven_hymn');
check('mira learned heaven_hymn', ST.skillsOf(ST.hero('mira')).indexOf('heaven_hymn') >= 0);
talkAt(14, 11, 'right', 'save t2', mashAB);
talkAt(15, 3, 'up', 'chest t2');
talkAt(8, 2, 'up', 'seal msg');
talkAt(7, 5, 'up', 'guard');
talkAt(8, 4, 'up', 'Vesta');
check('battle c5_g_vesta won', battleLog.some((b) => b.gid === 'c5_g_vesta' && b.r === 'win'));
check('C5-5 vesta down', ST.flag('c5_vesta_down'));
check('C5-6 abyss open + key + iron', ST.flag('c5_abyss_open') && ST.count('c5_heart_key') === 1 && ST.count('c5_crown_iron') === 1);
check('vesta hidden', !ms.active(ms.ev('c5_vesta')));
talkAt(10, 3, 'left', 'Serin t2');

// ---------------- 回营地：最后一锤 + 锻造 ----------------
walkTo(8, 13, 'tower2 down');
check('fixedIf: boulders keep last positions after reload',
  bo('c5_o1').x === 2 && bo('c5_o1').y === 4 && bo('c5_o2').x === 9 && bo('c5_o2').y === 4 && bo('c5_o3').x === 15 && bo('c5_o3').y === 4);
check('plates stay latched, gate open', ST.flag('c5_s1') && ST.flag('c5_star_aligned') && !ms.blocked(1, 3));
walkTo(9, 13, 'tower1 down');
walkTo(6, 13, 'hall out');
check('back in castle', at('c5_castle'));
talkAt(7, 20, 'up', 'Tobin forge scene');
check('quest lastforge done', ST.flag('c5_q_lastforge_done') && ST.count('c5_crown_iron') === 0);
check('bran learned thousand_fold', ST.skillsOf(ST.hero('bran')).indexOf('thousand_fold') >= 0 || !DB.skills.thousand_fold);
talkAt(7, 20, 'up', 'Tobin after');
// 锻造：给齐三份配方的素材
const giveMats = { c5_mat_coreiron: 7, c5_mat_stardust: 8, c2_mat_scale: 2, c4_mat_frostiron: 2, c3_mat_copper: 2, c2_mat_ink: 2, c3_mat_pearl: 2, c4_mat_ashstone: 2 };
for (const k in giveMats) ST.addItem(k, giveMats[k]);
const before = ['c5_oath_sword', 'c5_forged_axe', 'c5_lamp_crest'].map((k) => ST.count(k));
let fi = 0;
talkAt(8, 20, 'left', 'anvil', (i) => { fi = i; return i < 2400 ? (i % 8 === 0 ? (i % 64 === 32 ? 'down' : 'a') : null) : (i % 10 === 0 ? 'b' : null); });
const after = ['c5_oath_sword', 'c5_forged_axe', 'c5_lamp_crest'].map((k) => ST.count(k));
console.log('  forged (sword/axe/crest):', before.join('/'), '->', after.join('/'));
check('forged at least one c5 recipe', after.some((v, i) => v > before[i]));

// ---------------- 塔顶 → 渊喉 ----------------
walkTo(15, 4, 'palace door 2');
walkTo(6, 1, 'tower door 2');
walkTo(1, 1, 'stairs up 2');
walkTo(8, 2, 'abyss gate');
waitIdle();
check('enter c5_abyss1', at('c5_abyss1'));
check('abyss entered intro', ST.flag('c5_abyss_entered'));

// ---------------- C5-7 冷却阀 ----------------
talkAt(1, 11, 'up', 'crack sign');
talkAt(2, 12, 'up', 'save a1', mashAB);
check('lava before V1', ms.blocked(7, 13));
talkAt(5, 11, 'up', 'V1');
check('V1 opened path', !ms.blocked(7, 13) && !ms.blocked(8, 13));
talkAt(5, 11, 'up', 'V1 again (stuck)');
talkAt(16, 11, 'up', 'V2');
check('V2 opened path', !ms.blocked(12, 9) && !ms.blocked(12, 10));
talkAt(16, 15, 'down', 'bait chest');
talkAt(17, 15, 'down', 'V3 trap');
check('V3: west lava returned', ms.blocked(7, 13) && ms.blocked(8, 13));
check('V3: detour opened', !ms.blocked(18, 15));
talkAt(10, 16, 'up', 'iron chest (detour nook)');
check('coreiron chest', ST.flag('chest_c5_chest_a1_iron'));
walkTo(2, 13, 'back to save via detour');
check('detour reaches save point (' + ms.player.x + ',' + ms.player.y + ')', ms.player.x === 2 && ms.player.y === 13);
walkTo(12, 8, 'ash ambush');
waitIdle();
check('ash ambush battle', battleLog.some((b) => b.gid === 'c5_g_ashhands'));
talkAt(10, 2, 'up', 'chest a1 c');
walkTo(20, 2, 'stairs down');
check('enter c5_abyss2', at('c5_abyss2'));

// ---------------- C5-8 最后的石碑 ----------------
walkTo(2, 3, 'abyss2 intro');
waitIdle();
talkAt(11, 3, 'up', 'mural net');
talkAt(16, 3, 'up', 'mural cut');
talkAt(1, 13, 'left', 'aether chest');
check('tome_aether', ST.count('tome_aether') === 1);
talkAt(8, 10, 'left', 'chest a2 e');
talkAt(24, 2, 'right', 'stardust chest');
talkAt(22, 13, 'down', 'heart seal (closed)');
talkAt(22, 3, 'up', 'last stele');
check('C5-8 truth3', ST.flag('c5_truth3'));
check('mira learned lamp_chart', ST.skillsOf(ST.hero('mira')).indexOf('lamp_chart') >= 0);
talkAt(22, 3, 'up', 'stele again');
talkAt(20, 12, 'left', 'save a2', mashAB);
// 归途星光 → 营地 → 塔顶 → 直接回到中层
walkTo(24, 13, 'return light');
waitIdle();
check('return light -> camp', at('c5_castle') && ms.player.x === 5 && ms.player.y === 19);
walkTo(15, 4, 'palace door 3');
walkTo(6, 1, 'tower door 3');
walkTo(1, 1, 'stairs up 3');
walkTo(8, 2, 'abyss gate 2');
waitIdle();
check('gate shortcut -> abyss2', at('c5_abyss2') && ms.player.x === 23 && ms.player.y === 12);

// ---------------- 星心之门（不可回头） ----------------
walkTo(22, 14, 'heart gate');
waitIdle();
check('enter c5_abyss3', at('c5_abyss3'));
check('heart entered flag', ST.flag('c5_heart_entered'));
talkAt(6, 12, 'down', 'save a3', mashAB);

// ---------------- C5-10 ~ C5-13 两连 Boss、结局、尾声 ----------------
walkTo(8, 8, 'heart trigger');
const r = waitIdle(mashA, 600000);
check('battle c5_g_fallen won', battleLog.some((b) => b.gid === 'c5_g_fallen' && b.r === 'win'));
check('battle c5_g_maw won', battleLog.some((b) => b.gid === 'c5_g_maw' && b.r === 'win'));
check('C5-10 fallen down', ST.flag('c5_fallen_down'));
check('C5-11 maw down', ST.flag('c5_maw_down'));
check('C5-12 c5_done', ST.flag('c5_done'));
check('crown received', ST.count('c5_broken_crown') === 1);
check('C5-13 epilogue flag', ST.flag('c5_epilogue'));
let ff = 0;
while (game.scene.kind !== 'title' && ff++ < 20000) frame(ff % 10 === 0 ? 'a' : null);
check('end_game -> title screen', game.scene.kind === 'title' && r === 'title' || game.scene.kind === 'title');
check('credits from ch5', Array.isArray(DB.credits) && DB.credits === CH5.credits);
const mainRan = new Set(ran);

// =====================================================================
// 覆盖率扫尾：主线没走到的脚本，在其所在地图上逐个执行
// =====================================================================
const scriptMap = {};
for (const m in MAPS) for (const e of MAPS[m].events || []) if (e.script) scriptMap[e.script] = scriptMap[e.script] || [m, e];
const missed = c5Scripts.filter((id) => !mainRan.has(id));
console.log('\n主线执行了 ' + mainRan.size + '/' + c5Scripts.length + ' 个本章脚本；扫尾补跑：' + missed.join(', '));
for (const id of missed) {
  game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.fade = 0;
  ST.healAll();
  const [m, e] = scriptMap[id] || ['c5_castle', null];
  let x = 15, y = 20;
  if (e) {
    const mm = MAPS[m];
    const cands = [[e.x, e.y + 1], [e.x, e.y - 1], [e.x - 1, e.y], [e.x + 1, e.y], [e.x, e.y]];
    for (const [cx, cy] of cands) { const row = mm.tiles[cy]; if (row && row[cx] && !require(path.join(root, 'js/core/tiles.js'))[row[cx]].solid) { x = cx; y = cy; break; } }
  }
  ms.load(m, x, y, 'up');
  game.scene = ms;
  game.runScript(id);
  waitIdle((i) => (i < 3000 ? mashAB(i) : i % 6 === 0 ? 'b' : null), 600000);
  if (game.scene.kind === 'title') game.scene = ms;
}
const notRun = c5Scripts.filter((id) => !ran.has(id));
check('all ch5 scripts executed (' + ran.size + '/' + c5Scripts.length + ')', notRun.length === 0);
if (notRun.length) console.log('  未执行：', notRun.join(', '));

// =====================================================================
// 杂兵敌群各打一遍（Lv99，自动）
// =====================================================================
for (const g of Object.keys(CH5.groups)) {
  if (/vesta|fallen|maw/.test(g)) continue;
  game.tasks.clear(); game.ui.length = 0; game.busy = 0;
  ms.load('c5_abyss2', 2, 2, 'down'); game.scene = ms;
  ST.healAll();
  game.runTask(game.battleGen(g, {}));
  waitIdle(mashA, 60000);
}
check('all regular c5 groups fought', Object.keys(CH5.groups).filter((g) => !/vesta|fallen|maw/.test(g)).every((g) => battleLog.some((b) => b.gid === g && b.r === 'win')));

check('vesta bgm boss2 (' + bgmSeen.c5_g_vesta + ')', bgmSeen.c5_g_vesta === 'boss2');
check('fallen bgm greycrown (' + bgmSeen.c5_g_fallen + ')', bgmSeen.c5_g_fallen === 'greycrown');
check('maw bgm final_boss (' + bgmSeen.c5_g_maw + ')', bgmSeen.c5_g_maw === 'final_boss');
console.log('\n战斗记录：');
for (const b of battleLog) console.log('  ' + b.gid.padEnd(16) + ' ' + b.r + '  ' + b.frames + ' 帧');
console.log('战斗中英雄身上出现过的状态（作弊清除前的计数）：', JSON.stringify(statusSeen));

// =====================================================================
// 数值参考：正常等级、无作弊、全员自动普攻（只打印，不判定）
// =====================================================================
CHEAT = false;
function probe(gid, lv, acc) {
  ST.newGame();
  const ss = ST.s;
  ss.party = ['silas', 'mira', 'bran', 'eileen'];
  ss.autoBattle = true;
  for (const id of ss.party) { const h = ST.hero(id); h.lv = lv; h.equip = Object.assign({}, gear[id], { acc: acc[id] || null }); }
  if (lv < 38) { ST.hero('silas').equip.weapon = DB.items.c4_frost_sword ? 'c4_frost_sword' : 'c5_oath_sword'; }
  ST.healAll();
  game.tasks.clear(); game.ui.length = 0; game.busy = 0;
  ms.load('c5_abyss3', 8, 13, 'up'); game.scene = ms;
  let minHp = 1, hits = 0, dmgTaken = 0;
  game.runTask(game.battleGen(gid, {}));
  let f = 0;
  let lastHp = null;
  while (f++ < 40000) {
    frame(f % 6 === 0 ? 'a' : null);
    const b = game.scene;
    if (b.kind === 'battle' && b.heroes) {
      const hp = b.heroes.map((h) => h.hp);
      if (lastHp) hp.forEach((v, i) => { if (v < lastHp[i]) { const d = lastHp[i] - v; dmgTaken = Math.max(dmgTaken, d / b.heroes[i].mhp); hits++; } });
      lastHp = hp;
      b.heroes.forEach((h) => (minHp = Math.min(minHp, h.hp / h.mhp)));
      var boss = b.enemies.find((e) => e.src.boss && /vesta|fallen|c5_maw$/.test(e.id));
      var bossPct = boss ? boss.hp / boss.mhp : 0;
    }
    if (game.scene.kind === 'title' || (game.scene === ms && !game.busy)) break;
  }
  const res = battleLog[battleLog.length - 1];
  console.log('  ' + gid.padEnd(12) + ' Lv' + lv + ' 结果=' + (res && res.gid === gid ? res.r : '超时') + '  单次最大伤害=' + Math.round(dmgTaken * 100) + '%最大HP' + '  Boss剩余≈' + Math.round((bossPct || 0) * 100) + '%  帧=' + f);
  game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms;
}
console.log('\n数值参考（自动普攻、无治疗操作，仅看敌方伤害强度）：');
probe('c5_g_vesta', 35, { mira: 'c2_hush_earring', eileen: 'c3_waking_bell' });
probe('c5_g_fallen', 38, { mira: 'c4_warm_pendant' });
probe('c5_g_maw', 40, { mira: 'c5_lamp_crest' });

if (stubs.length) console.log('\n测试替身（其他章节尚未合入）：' + stubs.join('、'));
console.log('\n==== errors:', errors.length);
[...new Set(errors)].slice(0, 12).forEach((e) => console.log('-', String(e).split('\n').slice(0, 4).join('\n  ')));
process.exit(errors.length ? 1 : 0);
