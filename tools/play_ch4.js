// 第四章主线通关测试：node tools/play_ch4.js [seed]
// 从 c4_start 开始，真正执行每个剧情脚本、机关和 Boss 战，直到设置好第五章入口 flag（c4_done）。
// 移动使用真实按键（触发器、推石、调查都走引擎逻辑）；跨图时可直接 load 到入口旁（debug warp）。
const path = require('path');
const root = path.resolve(__dirname, '..');
let seed = Number(process.argv[2] || 11);
Math.random = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// ---- 假环境（同 tools/test_v2.js）----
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
const scriptWarns = [];
console.warn = (...a) => { const s = a.join(' '); if (/脚本|指令|地图/.test(s)) scriptWarns.push(s); };

const DB = require(path.join(root, 'js/data/db.js'));
const MAPS = require(path.join(root, 'js/data/maps.js'));
const SCRIPTS = require(path.join(root, 'js/data/scripts.js'));
require(path.join(root, 'js/data/content.js'));

// ---- 外部依赖兜底：只有在别的章节尚未提供时才注入（测试专用）----
const stubbed = [];
if (!MAPS.world) {
  // 第二章负责的大地图：只做北方冰原一角，坐标按 STORY 10.3
  const rows = [];
  for (let y = 0; y < 60; y++) {
    let r = '';
    for (let x = 0; x < 80; x++) {
      let c = '~';
      if (y >= 1 && y <= 11 && x >= 6 && x <= 58) c = y === 1 || y === 11 || x === 6 || x === 58 ? 'm' : 'S';
      r += c;
    }
    rows.push(r);
  }
  const set = (x, y, c) => (rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1));
  set(24, 6, 'U');
  for (let y = 7; y <= 11; y++) set(24, y, 'S');
  set(24, 12, 'O');
  MAPS.world = { name: '艾瑟兰', world: true, tiles: rows, encounter: null, events: [{ id: 'frostbell', type: 'trigger', x: 24, y: 6, script: 'c4_enter_frostbell' }] };
  stubbed.push('maps.world');
}
for (const [id, it] of Object.entries({
  soft_salve: { name: '融石软膏', price: 150, type: 'use', target: 'ally', effect: { cure: ['stone'] }, field: true, battle: true, desc: '' },
  voice_leaf: { name: '醒言叶', price: 30, type: 'use', target: 'ally', effect: { cure: ['silence'] }, field: true, battle: true, desc: '' },
})) if (!DB.items[id]) { DB.items[id] = it; stubbed.push('items.' + id); }

// 第五章入口：测试只验证交接，不执行第五章
const handoff = SCRIPTS.c4_to_c5 ? SCRIPTS.c4_to_c5.slice() : null;
SCRIPTS.c4_to_c5 = [['set', '__c5_handoff']];

require(path.join(root, 'js/main.js'));
const game = GameGlobal.__game;
const ST = require(path.join(root, 'js/systems/state.js'));
const Battle = require(path.join(root, 'js/scenes/battle.js'));

const errors = [];
game.tasks.onError = (e) => errors.push(e.stack || String(e));
const codes = { a: 'KeyZ', b: 'KeyX', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', menu: 'Escape' };
let held = null;
let frames = 0;
function frame(k) {
  if (held) { fire('ku', { code: codes[held] }); held = null; }
  if (k) { fire('kd', { code: codes[k] }); held = k; }
  frames++;
  try { game.update(); game.draw(); } catch (e) { errors.push(e.stack); }
}
function run(n, f) { for (let i = 0; i < n; i++) frame(f ? f(i) : null); }
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) errors.push('FAIL ' + name); };
const ms = game.mapScene;
const busy = () => game.busy || game.ui.length || game.fade > 0;
// 推进对话：按 A（选项默认选第一项）
function settle(max) {
  let f = 0;
  while (busy() && f++ < (max || 60000)) frame(f % 6 === 0 ? 'a' : null);
  run(4);
  if (f >= (max || 60000)) errors.push('settle timeout on ' + ms.id);
}
// 真实按键走一格（会触发 trigger / warp / 推石）
function step(dir) {
  // 按下方向键，开始移动后立刻松开（等同于点一下摇杆）
  fire('kd', { code: codes[dir] });
  let f = 0;
  while (!ms.player.moving && f++ < 20) { game.update(); game.draw(); }
  fire('ku', { code: codes[dir] });
  while (ms.player.moving && f++ < 80) { game.update(); game.draw(); }
  run(2);
  settle();
}
function walk(path) { for (const ch of path) step({ U: 'up', D: 'down', L: 'left', R: 'right' }[ch]); if (process.env.TRACE) console.log('    walk', path, '->', pos()); }
function face(dir) { ms.player.dir = dir; ST.s.dir = dir; }
function press() { fire('kd', { code: codes.a }); run(2); fire('ku', { code: codes.a }); run(2); settle(); }
// debug warp：直接把主角放到某格（不执行任何脚本）
function put(map, x, y, dir) {
  game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.fade = 0;
  ms.load(map, x, y, dir || 'down');
  game.scene = ms;
  run(3);
}
const at = (map, x, y) => ST.s.map === map && ms.player.x === x && ms.player.y === y;
const pos = () => `${ST.s.map}(${ms.player.x},${ms.player.y})`;

// ---- 战斗 AI：替代玩家指令（打弱点、解石化、复活、回复）----
const isMagic = (sk) => sk && (sk.magic != null ? !!sk.magic : ['mag', 'heal', 'revive', 'cure'].indexOf(sk.type) >= 0);
const battleLog = { actions: {}, stoned: 0 };
Battle.prototype.heroCommand = function* (u) {
  const B = this;
  const foes = B.alive(B.enemies);
  const live = B.heroes.filter((h) => h.hp > 0 && !h.status.stone);
  const stoned = B.heroes.filter((h) => h.hp > 0 && h.status.stone);
  const dead = B.heroes.filter((h) => h.hp <= 0);
  const low = live.filter((h) => h.hp < h.mhp * 0.55).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp);
  const sks = ST.skillsOf(u.ref).map((id) => [id, DB.skills[id]]).filter(([, s]) => s && (s.mp || 0) <= u.mp && !(u.status.silence && isMagic(s)));
  const mk = (id, t) => ({ actor: u, kind: 'skill', skill: id, targets: t });
  const item = (id, t) => (ST.count(id) > 0 ? { actor: u, kind: 'item', item: id, targets: t } : null);
  const pick = (f) => sks.filter(([, s]) => f(s)).sort((a, b) => (b[1].power || 0) - (a[1].power || 0))[0];
  const healer = u.id === 'mira';
  let act = null;
  // 1) 石化：米拉用解石祷，其他人用融石软膏（米拉被石化时）
  if (stoned.length) {
    const c = pick((s) => s.type === 'cure' && (s.cures || []).indexOf('stone') >= 0);
    if (c) act = mk(c[0], [stoned[0]]);
    else if (!healer && (stoned[0].id === 'mira' || !B.heroes.some((h) => h.id === 'mira' && B.canAct(h)))) act = item('soft_salve', [stoned[0]]);
  }
  // 2) 复活
  if (!act && dead.length) {
    const r = pick((s) => s.type === 'revive');
    if (r) act = mk(r[0], [dead[0]]);
    else if (!B.heroes.some((h) => h.id === 'mira' && B.canAct(h)) || u.id === 'bran') act = item('revive_feather', [dead[0]]);
  }
  // 3) 沉默的米拉/艾琳自己吃醒言叶
  if (!act && u.status.silence && (healer || u.id === 'eileen')) act = item('voice_leaf', [u]);
  // 4) 回复
  if (!act && low.length) {
    if (healer) {
      if (low.length >= 2) { const h = pick((s) => s.type === 'heal' && s.target === 'allies'); if (h) act = mk(h[0], live); }
      if (!act) { const h = pick((s) => s.type === 'heal' && s.target === 'ally'); if (h) act = mk(h[0], [low[0]]); }
    } else if (low[0].hp < low[0].mhp * 0.3 && !B.heroes.some((h) => h.id === 'mira' && B.canAct(h))) act = item('hi_herb', [low[0]]);
  }
  // 5) MP
  if (!act && (healer || u.id === 'eileen') && u.mp < 30) act = item('ether_drop', [u]);
  // 6) 增益：星幕 / 铁壁阵（全队防御）、星佑
  const defUp = live.filter((h) => h.buffs.def > 0).length >= live.length / 2;
  if (!act && !defUp) { const b = pick((s) => s.type === 'buff_def' && s.target === 'allies'); if (b && (healer || u.id === 'bran')) act = mk(b[0], live); }
  if (!act && healer && !live.some((h) => h.buffs.atk > 0)) { const b = pick((s) => s.type === 'buff_atk' && s.target === 'allies'); if (b) act = mk(b[0], live); }
  if (!act && u.special === 'oath' && u.oath >= 100) { const o = ST.oathSkill(u.ref); if (o) act = { actor: u, kind: 'skill', skill: o, targets: [foes[0]], oath: true }; }
  // 7) 攻击：按「弱点 × 共鸣」挑期望伤害最高的招式
  if (!act && foes.length) {
    const t = foes[0];
    let best = null, bestV = 0;
    for (const [id, s] of sks) {
      if (!(s.type === 'phys' || s.type === 'mag') || s.target === 'ally' || s.target === 'allies' || s.mp === 0) continue;
      const mul = s.element ? (t.weak.indexOf(s.element) >= 0 ? 1.5 : t.resist.indexOf(s.element) >= 0 ? 0.5 : 1) : 1;
      const base = s.type === 'phys' ? Math.max(1, u.atk * 2 - t.def) : Math.max(1, u.mag * 2 - t.mdf);
      const reso = u.special === 'resonance' && s.element && u.reso.el === s.element ? 1 + 0.2 * Math.min(3, u.reso.n + 1) : 1;
      const v = base * (s.power / 100) * mul * reso * (s.target === 'enemies' ? foes.length : 1);
      if (v > bestV) { bestV = v; best = id; }
    }
    const atk = Math.max(1, u.atk * 2 - t.def);
    act = best && bestV > atk * 1.1 ? mk(best, DB.skills[best].target === 'enemies' ? foes : [t]) : { actor: u, kind: 'attack', targets: [t] };
  }
  if (!act) act = { actor: u, kind: 'defend' };
  const key = u.id + ':' + (act.skill || act.item || act.kind);
  battleLog.actions[key] = (battleLog.actions[key] || 0) + 1;
  yield 1;
  return act;
};
// 记录被石化的次数
const origTry = Battle.prototype.tryStatus;
Battle.prototype.tryStatus = function (t, st, ch) {
  const had = t.status[st];
  origTry.call(this, t, st, ch);
  if (st === 'stone' && !had && t.status.stone && t.side === 'hero') battleLog.stoned++;
};

// ======================================================================
// 0. 队伍按 STORY 初始化：第四章开场 Lv24，四人，第三章装备
// ======================================================================
ST.newGame();
const S = ST.s;
S.party = ['silas', 'mira', 'bran', 'eileen'];
S.gold = 12000;
S.chapter = 3;
['c2_started', 'bran_mark_seen', 'eileen_joined', 'c2_greycrown_met', 'c2_done', 'c3_started', 'tobin_aboard', 'c3_eileen_confess', 'c3_done', 'has_ship', '_tip_battle', '_tip_oath', '_tip_stele'].forEach((f) => ST.setFlag(f));
function gear(id, w, a, acc) {
  const h = ST.hero(id);
  if (w && DB.items[w]) h.equip.weapon = w;
  if (a && DB.items[a]) h.equip.armor = a;
  if (acc !== undefined && (acc === null || DB.items[acc])) h.equip.acc = acc;
}
function setLv(lv) { for (const id of S.party) { ST.hero(id).lv = lv; ST.hero(id).exp = 0; } ST.healAll(); }
gear('silas', 'c3_sunsand_sword', 'c3_copper_scale');
gear('mira', 'c3_sun_staff', 'c3_silk_vestment');
gear('bran', 'c3_storm_axe', 'c3_studded_plate');
gear('eileen', 'c3_mirage_wand', 'c3_sand_cloak', 'c3_sage_ring');
for (const sk of ['veil', 'clarity', 'tidal_hymn', 'star_judgement']) if (DB.skills[sk]) ST.learn(ST.hero('mira'), sk);
for (const sk of ['bolt', 'sleepmist', 'flare', 'blizzard', 'thunder_net', 'hush']) if (DB.skills[sk]) ST.learn(ST.hero('eileen'), sk);
for (const [id, n] of [['hi_herb', 10], ['ether_drop', 8], ['revive_feather', 4], ['voice_leaf', 4]]) if (DB.items[id]) ST.addItem(id, n);
setLv(24);
game.tasks.clear(); game.ui.length = 0; game.busy = 0;
put('c3_town' in MAPS ? 'c3_town' : 'village', 5, 5, 'down');
if (ms.blocked(5, 5)) put('village', 15, 11, 'up');

// ======================================================================
// C4-0 开场
// ======================================================================
game.runScript('c4_start');
settle();
check('C4-0 chapter = 4', S.chapter === 4);
check('C4-0 c4_started', ST.flag('c4_started'));
check('C4-0 ship at world(24,13)', S.ship && S.ship.map === 'world' && S.ship.x === 24 && S.ship.y === 13);
check('C4-0 landed on world dock (24,12)', at('world', 24, 12));

// 大地图入口：走到霜钟镇图标 (24,6)
put('world', 24, 7, 'up');
step('up');
check('C4-1 world icon -> c4_town', ST.s.map === 'c4_town');
check('C4-1 c4_arrived', ST.flag('c4_arrived'));
check('C4-1 got soft_salve', ST.count('soft_salve') >= 3);

// 石化镇民（石化教学 tip）
put('c4_town', 9, 10, 'up');
press();
check('C4-1 stone tip shown', Object.keys(S.flags).some((k) => k.indexOf('_tip_') === 0 && k.indexOf('石化') >= 0));
// 伊格接支线
put('c4_town', 12, 10, 'up');
press();
check('quest mittens accepted', ST.flag('c4_q_mittens_on'));
// 北口未开放
put('c4_town', 17, 3, 'up');
step('up');
check('north exit held before the inn night', ST.s.map === 'c4_town' && ms.player.y >= 3);

// ======================================================================
// C4-2 旅店之夜
// ======================================================================
put('c4_town', 6, 14, 'up');
step('up');
check('enter c4_inn', ST.s.map === 'c4_inn');
walk('UU');
walk('LLLL');
console.log('  inn at', pos());
face('up');
press();
check('C4-2 c4_tobin_taken', ST.flag('c4_tobin_taken'));
check('C4-2 bran_confessed', ST.flag('bran_confessed'));
check('C4-2 kid hidden afterwards', !ms.active(ms.ev('inn_kid')));
// 再次对话 = 普通旅店
const g0 = S.gold;
press();
check('inn costs 150 afterwards', S.gold === g0 - 150);

// ======================================================================
// C4-3 白棘雪原
// ======================================================================
S.repel = 99999;
put('c4_town', 17, 1, 'up');
step('up');
check('town north exit -> c4_snowfield', ST.s.map === 'c4_snowfield' && at('c4_snowfield', 19, 28));
step('up');
step('up');
check('snowfield entry talk', ST.flag('c4_snow_seen'));
// 湖心宝箱：从缺口 (27,15) 走进去
put('c4_snowfield', 30, 15, 'left');
walk('LLLLLLLLLLL');
face('up');
press();
check('lake chest (frostiron x2) reachable via ring gap', ST.flag('chest_c4_chest_lake') && ST.count('c4_mat_frostiron') >= 2);

// 支线手套：材料（模拟打怪掉落）
ST.addItem('c4_mat_antler', 3);
put('c4_town', 12, 10, 'up');
press();
check('quest mittens done -> warm pendant', ST.flag('c4_q_mittens_done') && ST.count('c4_warm_pendant') >= 1);

// ======================================================================
// C4-4 / C4-5 修院 1F
// ======================================================================
put('c4_snowfield', 19, 2, 'up');
step('up');
check('abbey door -> c4_dungeon1', ST.s.map === 'c4_dungeon1');
step('up');
check('abbey entry talk', ST.flag('c4_d1_seen'));
// 卢卡接支线
put('c4_dungeon1', 16, 16, 'up');
press();
check('quest names accepted', ST.flag('c4_q_names_on'));
// 宿舍名牌
for (const x of [1, 3, 5, 7, 9]) { put('c4_dungeon1', x, 6, 'up'); press(); }
check('five names read', [1, 2, 3, 4, 5].every((n) => ST.flag('c4_name' + n)));
// 钟 A
put('c4_dungeon1', 15, 6, 'up');
press();
check('bell A opens G1+G2', ST.flag('c4_g1') && ST.flag('c4_g2') && !ST.flag('c4_g3'));
// 档案室（C4-4）
put('c4_dungeon1', 26, 9, 'right');
walk('RR');
check('C4-4 lowen_named', ST.flag('lowen_named'));
check('C4-4 young lowen memory hidden after scene', !ms.active(ms.ev('c4_young_lowen')));
// 石碑「解石祷」
put('c4_dungeon1', 33, 7, 'up');
press();
check('C4-5 stele: mira learned unstone', ST.skillsOf(ST.hero('mira')).indexOf('unstone') >= 0);
// 钟 C
put('c4_dungeon1', 36, 10, 'right');
press();
check('bell C opens G3 (all gates open)', ST.flag('c4_g1') && ST.flag('c4_g2') && ST.flag('c4_g3'));
// 卢卡报告
put('c4_dungeon1', 16, 16, 'up');
press();
check('quest names done -> tome_glacier', ST.flag('c4_q_names_done') && ST.count('tome_glacier') >= 1);
// 穿过三道闸门走到楼梯
put('c4_dungeon1', 20, 4, 'up');
walk('UU');
walk('RRRRRRRRRRRRRRRRR');
check('walked through gates to c4_dungeon2', ST.s.map === 'c4_dungeon2' && at('c4_dungeon2', 29, 19));

// ======================================================================
// C4-6 / C4-7 冰窟
// ======================================================================
walk('LLLDLLLLL');
face('left');
press();
check('ice block 1 melted (tip)', ST.flag('c4_ice_1') && Object.keys(S.flags).some((k) => k.indexOf('_tip_') === 0 && k.indexOf('冰块') >= 0));
walk('LLLLLLLLLLLLL');
walk('UULLLL');
walk('U');
check('C4-6 c4_truth2 (Record of Succession)', ST.flag('c4_truth2'));
// 从石室上到推石通道西口
walk('UUUURR');
walk('UUUU');
console.log('  at', pos());
walk('RRRR');
face('right');
press();
check('ice block 2 melted', ST.flag('c4_ice_2'));
walk('RR'); // (12,9)
console.log('  before push', pos(), 'boulder', ms.ev('boulder').m.x, ms.ev('boulder').m.y);
walk('RRR');
settle();
check('boulder pushed onto plate (16,9)', ms.ev('boulder').m.x === 16 && ms.ev('boulder').m.y === 9);
check('plate latched -> cave gate open', ST.flag('c4_p_cave') && !ms.blocked(14, 8));
walk('LU');
walk('U');
check('C4-7 tobin found (c4_tobin_back)', ST.flag('c4_tobin_back'));
// 石碑「再明」
put('c4_dungeon2', 17, 4, 'up');
press();
check('stele: mira learned second_dawn', ST.skillsOf(ST.hero('mira')).indexOf('second_dawn') >= 0);
// 楼梯 → 圣灯厅
walk('RRRRRRRRRRR');
walk('R');
check('stairs -> c4_dungeon3', ST.s.map === 'c4_dungeon3' && at('c4_dungeon3', 10, 14));

// ======================================================================
// C4-8 ~ C4-10 圣灯厅：洛温，Boss
// ======================================================================
// Boss 前：按 STORY 推荐 Lv31、第四章装备（霜纹剑为锻造品，这里直接给）、米拉戴暖心石坠
setLv(31);
gear('silas', 'c4_frost_sword', 'c4_wolf_plate', 'c4_guard_ring');
gear('mira', 'c4_bell_staff', 'c4_snow_robe', 'c4_warm_pendant');
gear('bran', 'c4_icebreaker', 'c4_bear_plate', 'c4_life_necklace');
gear('eileen', 'c4_cold_star_wand', 'c4_frost_cloak');
ST.healAll();
for (const [id, n] of [['soft_salve', 6], ['hi_herb', 10], ['ether_drop', 8], ['revive_feather', 4]]) ST.addItem(id, n);
const snap = JSON.stringify(S);
ST.s.autoBattle = false;
let tries = 0, won = false;
const results = [];
while (tries < 5 && !won) {
  tries++;
  if (tries > 1) { Object.assign(ST.s, JSON.parse(snap)); }
  put('c4_dungeon3', 10, 14, 'up');
  battleLog.actions = {}; battleLog.stoned = 0;
  const f0 = frames;
  step('up'); // (10,13) 静默
  step('up'); // (10,12)
  step('up'); // (10,11)
  step('up'); // (10,10)
  // (10,9)：对峙 → Boss 战 → 战后 → 回镇
  fire('kd', { code: codes.up });
  let f = 0;
  while (!ms.player.moving && f++ < 20) { game.update(); game.draw(); }
  fire('ku', { code: codes.up });
  while (ms.player.moving && f++ < 80) { game.update(); game.draw(); }
  let sawBattle = false, bt = 0;
  f = 0;
  while ((busy() || game.scene.kind === 'battle') && f++ < 200000) {
    if (game.scene.kind === 'battle') { sawBattle = true; bt++; }
    frame(f % 6 === 0 ? 'a' : null);
    if (game.scene.kind === 'title') break;
  }
  run(4);
  won = ST.flag('c4_boss_down');
  const r = { try: tries, battle: sawBattle, won, battleSec: Math.round(bt / 60), stoned: battleLog.stoned };
  results.push(r);
  console.log('  boss attempt', JSON.stringify(r));
  if (!won && game.scene.kind === 'title') { game.scene = ms; }
}
console.log('  hero actions (last attempt):', JSON.stringify(battleLog.actions));
check('C4-8 lowen_revealed', ST.flag('lowen_revealed'));
check('C4-9 boss c4_greycrown defeated (' + tries + ' attempt(s))', won);
check('C4-10 c4_lowen_fled', ST.flag('c4_lowen_fled'));
check('C4-10 got tome_skybolt', ST.count('tome_skybolt') >= 1);
check('C4-11 back in c4_town', ST.s.map === 'c4_town');
check('C4-11 c4_done (stone townsfolk hidden)', ST.flag('c4_done') && !ms.active(ms.ev('stone_1')) && ms.active(ms.ev('thawed_1')));
check('C4-12 handoff to chapter 5 reached', ST.flag('__c5_handoff'));
check('handoff script is ' + JSON.stringify(handoff), !!handoff && (handoff[0][0] === 'end_demo' || (handoff[0][0] === 'goto' && handoff[0][1] === 'c5_start' && !!SCRIPTS.c5_start)));
check('cross-chapter flags for ch5', ['c4_started', 'bran_confessed', 'lowen_revealed', 'c4_done'].every((f) => ST.flag(f)));

console.log('\nstubbed externals:', stubbed.length ? stubbed.join(', ') : '(none)');
if (scriptWarns.length) console.log('engine warnings:', [...new Set(scriptWarns)].join(' | '));
console.log('==== errors:', errors.length, ' frames:', frames);
[...new Set(errors)].slice(0, 12).forEach((e) => console.log('-', String(e).split('\n').slice(0, 4).join('\n  ')));
process.exit(errors.length ? 1 : 0);
