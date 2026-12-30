// 第三章通关测试：从 c3_start 开始，自动按 A、按路线行走（含航海、推石、开关、遇敌），
// 真正执行全部主线剧情脚本、剧情战和 Boss 战，直到重燃绿洲星灯、设置 c3_done。
// 用法：node tools/play_ch3.js [seed]
//
// 调试手段（只在测试里用，不改任何数据）：
//   - 队伍按 STORY 第 8 节直接初始化（Lv16 四人），各阶段开始前把等级补到推荐值；
//   - 第三章商店装备直接装上（相当于在集市铺买好）；魔导书直接学会（相当于在物品菜单里使用）；
//   - 战斗中由下面的 bot 代替玩家下指令（替换 battle.heroCommand），战斗本身由引擎真实执行。
'use strict';
const path = require('path');
const root = path.resolve(__dirname, '..');
let seed = Number(process.argv[2] || 7);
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
  onTouchStart: (f) => add('ts', f), onTouchMove: (f) => add('tm', f), onTouchEnd: (f) => add('te', f), onTouchCancel: (f) => add('tc', f),
  onKeyDown: (f) => add('kd', f), onKeyUp: (f) => add('ku', f), onHide: () => {}, onShow: () => {},
  getStorageSync: (k) => (k in store ? store[k] : ''), setStorageSync: (k, v) => (store[k] = v),
  createImage: () => ({}),
};
console.warn = () => {};

const DB = require(path.join(root, 'js/data/db.js'));
const MAPS = require(path.join(root, 'js/data/maps.js'));
require(path.join(root, 'js/data/content.js'));
require(path.join(root, 'js/main.js'));
const game = GameGlobal.__game;
const ST = require(path.join(root, 'js/systems/state.js'));

const errors = [];
game.tasks.onError = (e) => errors.push(e.stack || String(e));
const codes = { a: 'KeyZ', b: 'KeyX', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
let frames = 0;
function tick() {
  frames++;
  try { game.update(); game.draw(); } catch (e) { errors.push(e.stack || String(e)); }
}
function press(k) { fire('kd', { code: codes[k] }); tick(); fire('ku', { code: codes[k] }); tick(); }
const log = (...a) => console.log(...a);
const check = (name, ok) => { log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) errors.push('FAIL ' + name); };
function die(msg) {
  log('FATAL ' + msg + ` (map=${ST.s.map} pos=${ST.s.x},${ST.s.y} scene=${game.scene && game.scene.kind})`);
  errors.push(msg);
  finish();
}
const ms = () => game.mapScene;

// ---------------- 战斗 bot ----------------
const stat = { battles: 0, wins: 0, boss: null, cult: null };
function est(u, t, sk) {
  const phys = !sk || sk.type === 'phys';
  const power = sk ? sk.power || 100 : 100;
  let d = Math.max(1, phys ? u.atk * 2 - t.def : u.mag * 2 - t.mdf) * (power / 100);
  const el = sk && sk.element;
  if (el && t.weak.indexOf(el) >= 0) d *= 1.5;
  else if (el && t.resist.indexOf(el) >= 0) d *= 0.5;
  if (u.special === 'resonance' && sk && sk.type === 'mag' && el && u.reso.el === el) d *= 1 + 0.2 * Math.min(3, u.reso.n + 1);
  return d;
}
function decide(b, u) {
  const foes = b.alive(b.enemies);
  const allies = b.heroes;
  const live = allies.filter((h) => h.hp > 0);
  const dead = allies.filter((h) => h.hp <= 0);
  const silenced = !!u.status.silence;
  const skills = ST.skillsOf(u.ref).map((id) => [id, DB.skills[id]]).filter(([, s]) => s && (s.mp || 0) <= u.mp && !(silenced && s.type !== 'phys'));
  const has = (id) => ST.count(id) > 0;
  const item = (id, t) => ({ actor: u, kind: 'item', item: id, targets: [t] });
  const skill = (id, ts) => ({ actor: u, kind: 'skill', skill: id, targets: ts });
  const ofType = (type, target) => skills.filter(([, s]) => s.type === type && (!target || s.target === target)).sort((a, b2) => (b2[1].power || 0) - (a[1].power || 0));
  // 1. 复活
  if (dead.length) {
    const rv = ofType('revive');
    if (rv.length) return skill(rv[0][0], [dead[0]]);
    const mira = allies.find((h) => h.id === 'mira');
    if (has('revive_feather') && (u.id !== 'mira') && (!mira || mira.hp <= 0 || mira.status.sleep || mira.status.silence || dead.length > 1)) return item('revive_feather', dead[0]);
  }
  // 2. 治疗（米拉）
  const low = live.filter((h) => h.hp / h.mhp < 0.55);
  if (low.length >= 2) {
    const ah = ofType('heal', 'allies');
    if (ah.length) return skill(ah[0][0], live);
  }
  const crit = live.filter((h) => h.hp / h.mhp < 0.45).sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0];
  if (crit) {
    const sh = ofType('heal', 'ally');
    if (sh.length) return skill(sh[0][0], [crit]);
    const ah = ofType('heal', 'allies');
    if (ah.length) return skill(ah[0][0], live);
  }
  // 3. 睡眠 / 沉默
  const sleeper = live.find((h) => h !== u && (h.status.sleep || (h.status.silence && (h.id === 'mira' || h.id === 'eileen'))));
  if (sleeper) {
    const cu = ofType('cure');
    if (cu.length) return skill(cu[0][0], cu[0][1].target === 'allies' ? live : [sleeper]);
    if (sleeper.status.sleep && has('mint_drop')) return item('mint_drop', sleeper);
    if (sleeper.status.silence && has('voice_leaf')) return item('voice_leaf', sleeper);
  }
  // 4. 自救
  if (crit && has('hi_herb')) return item('hi_herb', crit);
  if ((u.id === 'mira' || u.id === 'eileen') && u.mp < u.mmp * 0.2 && has('ether_drop')) return item('ether_drop', u);
  // 5. 增益：多敌或 Boss 战时，米拉补星幕、布兰补战吼（各自只在多数队友没有该增益时用）
  const tough = foes.length >= 2 || foes.some((t) => t.src && t.src.boss);
  if (tough) {
    const bd = ofType('buff_def', 'allies');
    if (bd.length && live.filter((h) => !(h.buffs.def > 0)).length >= 3) return skill(bd[0][0], live);
    const ba = ofType('buff_atk', 'allies');
    if (ba.length && foes.some((t) => t.src && t.src.boss) && live.filter((h) => !(h.buffs.atk > 0)).length >= 3) return skill(ba[0][0], live);
  }
  // 6. 誓约
  if (u.special === 'oath' && u.oath >= 100) {
    const oid = ST.oathSkill(u.ref);
    if (oid) {
      const sk = DB.skills[oid];
      const ts = sk.target === 'enemies' ? foes : [foes.slice().sort((a, c) => est(u, c, sk) - est(u, a, sk))[0]];
      return { actor: u, kind: 'skill', skill: oid, targets: ts, oath: true };
    }
  }
  // 6. 进攻：挑期望伤害最高的选项
  const bossFight = foes.some((t) => t.src && t.src.boss);
  let best = { score: -1, act: { actor: u, kind: 'defend' } };
  const consider = (sk, id) => {
    if (sk && sk.target === 'enemies') {
      const sc = foes.reduce((s, t) => s + Math.min(t.hp, est(u, t, sk)), 0);
      if (sc > best.score) best = { score: sc, act: skill(id, foes.slice()) };
    } else {
      for (const t of foes) {
        // Boss 战先清小兵（STORY 教学点：分身用魔法打），其余按期望伤害
        const addBonus = bossFight && !(t.src && t.src.boss) ? 1.8 : 1;
        const sc = Math.min(t.hp, est(u, t, sk)) * addBonus + (t.src && t.src.boss ? 1 : 0);
        if (sc > best.score) best = { score: sc, act: sk ? skill(id, [t]) : { actor: u, kind: 'attack', targets: [t] } };
      }
    }
  };
  consider(null, 'attack');
  for (const [id, s] of skills) if ((s.type === 'phys' || s.type === 'mag') && (s.target === 'enemy' || s.target === 'enemies')) consider(s, id);
  return best.act;
}
function hookBattle() {
  const b = game.scene;
  if (!b || b.kind !== 'battle' || b._bot) return;
  b._bot = true;
  stat.battles++;
  b.heroCommand = function* (u) {
    yield 1;
    return decide(b, u);
  };
}

// ---------------- 战后整理：模拟玩家在地图菜单里用米拉的治疗技和道具（公式同 js/ui/menu.js） ----------------
function fieldCare() {
  const heroes = ST.s.party.map((id) => ST.hero(id));
  const mira = ST.hero('mira');
  const mhp = (h) => ST.stats(h).mhp;
  const fieldSkill = (type) => ST.skillsOf(mira).map((id) => DB.skills[id]).filter((k) => k && k.field && k.type === type && mira.hp > 0 && mira.mp >= (k.mp || 0)).sort((a, b) => (b.power || 0) - (a.power || 0))[0];
  for (const h of heroes) {
    if (h.hp > 0) continue;
    const rv = fieldSkill('revive');
    if (rv) { mira.mp -= rv.mp; h.hp = Math.max(1, Math.round(rv.power <= 100 ? mhp(h) * rv.power / 100 : ST.stats(mira).mag * rv.power / 100)); }
    else if (ST.count('revive_feather') > 0) { ST.addItem('revive_feather', -1); h.hp = Math.max(1, Math.round(mhp(h) * DB.items.revive_feather.effect.revive)); }
  }
  for (const h of heroes) if (ST.normSt(h).poison && ST.count('antidote') > 0) { ST.addItem('antidote', -1); delete h.status.poison; }
  for (let n = 0; n < 12; n++) {
    const t = heroes.filter((h) => h.hp > 0 && h.hp < mhp(h) * 0.7).sort((a, b) => a.hp / mhp(a) - b.hp / mhp(b))[0];
    if (!t) break;
    const sk = fieldSkill('heal');
    if (sk) {
      mira.mp -= sk.mp;
      const amt = Math.round(ST.stats(mira).mag * (sk.power / 100) * 0.95);
      const ts = sk.target === 'allies' ? heroes.filter((h) => h.hp > 0) : [t];
      for (const x of ts) x.hp = Math.min(mhp(x), x.hp + amt);
    } else if (ST.count('hi_herb') > 0) { ST.addItem('hi_herb', -1); t.hp = Math.min(mhp(t), t.hp + DB.items.hi_herb.effect.hp); }
    else break;
  }
}

// ---------------- 推进：处理对话、战斗、过场 ----------------
let lastBattle = null;
function settle(maxFrames) {
  let f = 0;
  const lim = maxFrames || 60000;
  while (f++ < lim) {
    if (game.scene && game.scene.kind === 'title') return;
    if (game.scene && game.scene.kind === 'battle') {
      hookBattle();
      const b = game.scene;
      lastBattle = b;
      if (f % 6 === 0) press('a'); else tick();
      if (b.done && b.result) b._res = b.result;
      continue;
    }
    if (lastBattle) {
      if (lastBattle.result === 'win') { stat.wins++; fieldCare(); }
      else if (lastBattle.result === 'lose') log('  !! battle lost: ' + lastBattle.enemies.map((e) => e.id).join(','));
      lastBattle = null;
    }
    if (game.busy || game.ui.length || game.trans || game.fade) {
      if (f % 6 === 0) press('a'); else tick();
      continue;
    }
    // 空闲：再多跑几帧确认没有新任务
    let idle = true;
    for (let i = 0; i < 3; i++) { tick(); if (game.busy || game.ui.length) idle = false; }
    if (idle) return;
  }
  die('settle timeout');
}

// ---------------- 行走 ----------------
const DX = { up: 0, down: 0, left: -1, right: 1 };
const DY = { up: -1, down: 1, left: 0, right: 0 };
const DIRS = ['up', 'down', 'left', 'right'];
function hasEvent(x, y, types) { return ms().eventsAt(x, y).some((e) => types.indexOf(e.type) >= 0); }
function bfs(sx, sy, isGoal, passable) {
  const prev = new Map([[sx + ',' + sy, null]]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    if (isGoal(x, y) && !(x === sx && y === sy)) {
      const path = [];
      let k = x + ',' + y;
      while (prev.get(k)) { const p = prev.get(k); path.unshift(p.d); k = p.k; }
      return path;
    }
    for (const d of DIRS) {
      const nx = x + DX[d], ny = y + DY[d], k = nx + ',' + ny;
      if (prev.has(k) || !passable(nx, ny, isGoal(nx, ny))) continue;
      prev.set(k, { k: x + ',' + y, d });
      q.push([nx, ny]);
    }
  }
  return null;
}
const landPass = (x, y, goal) => !ms().blocked(x, y) && (goal || !hasEvent(x, y, ['warp']));
function stepDir(d) {
  const p = ms().player;
  fire('kd', { code: codes[d] });
  let f = 0;
  while (f++ < 8 && !ms().player.moving && !game.busy) tick();
  fire('ku', { code: codes[d] });
  f = 0;
  while (f++ < 300 && ms().player.moving) tick();
  settle();
  return p;
}
function walkTo(tx, ty, label) {
  const mapId = ms().id;
  for (let n = 0; n < 400; n++) {
    if (game.scene.kind === 'title') return;
    if (ms().id !== mapId) return; // 走进了 warp
    const p = ms().player;
    if (p.x === tx && p.y === ty) return;
    const path = bfs(p.x, p.y, (x, y) => x === tx && y === ty, landPass);
    if (!path) die(`no path to ${label || ''} (${tx},${ty}) on ${mapId} from (${p.x},${p.y})`);
    stepDir(path[0]);
  }
  die('walkTo too long ' + (label || ''));
}
function face(d) {
  const p = ms().player;
  if (p.dir === d) return;
  fire('kd', { code: codes[d] }); tick(); fire('ku', { code: codes[d] }); tick();
  if (p.moving) die('face moved the player');
  settle();
}
// 走到目标旁边，面朝它按 A
function interactAt(tx, ty, label) {
  const p0 = ms().player;
  const near = (x, y) => DIRS.some((d) => x + DX[d] === tx && y + DY[d] === ty);
  const mapId = ms().id;
  // 每走一步重新算路径（游走的 NPC、自动提示都可能让某一步没走成）
  let stuck = 0;
  for (let n = 0; n < 400 && !near(ms().player.x, ms().player.y); n++) {
    if (ms().id !== mapId || game.scene.kind === 'title') die('left map while approaching ' + label);
    const p = ms().player;
    const path = bfs(p.x, p.y, (x, y) => near(x, y) && !ms().blocked(x, y), landPass);
    if (!path) {
      if (++stuck > 20) die(`cannot reach ${label} (${tx},${ty}) from (${p.x},${p.y})`);
      settle(30);
      continue;
    }
    stepDir(path[0]);
  }
  if (!near(p0.x, p0.y) && !near(ms().player.x, ms().player.y)) die('approach failed ' + label);
  const p = ms().player;
  const d = DIRS.find((k) => p.x + DX[k] === tx && p.y + DY[k] === ty);
  if (!d) die('not adjacent to ' + label);
  face(d);
  press('a');
  settle();
}
// 乘船航行到能走到 (gx,gy) 的海岸
function sailTo(gx, gy) {
  const land = new Set();
  const q = [[gx, gy]];
  land.add(gx + ',' + gy);
  while (q.length) {
    const [x, y] = q.shift();
    for (const d of DIRS) {
      const nx = x + DX[d], ny = y + DY[d], k = nx + ',' + ny;
      if (land.has(k) || ms().blocked(nx, ny)) continue;
      land.add(k); q.push([nx, ny]);
    }
  }
  const isWater = (x, y) => { const t = ms().tileAt(x, y); return t && t.key === 'water'; };
  for (let n = 0; n < 800 && ST.s.vehicle === 'ship'; n++) {
    const p = ms().player;
    const path = bfs(p.x, p.y, (x, y) => land.has(x + ',' + y), (x, y, goal) => goal || isWater(x, y));
    if (!path) die('no sea route');
    stepDir(path[0]);
  }
}
function setLevel(lv) {
  for (const id of ST.s.party) {
    const h = ST.hero(id);
    if (h.lv < lv) { h.lv = lv; h.exp = 0; }
  }
  ST.healAll();
}
function equip(id, slot, item) { if (DB.items[item]) ST.hero(id).equip[slot] = item; }

function finish() {
  log(`\nframes ${frames}, battles ${stat.battles}, lv ${ST.s.party.map((id) => ST.hero(id).lv).join('/')}`);
  log('==== errors:', errors.length);
  [...new Set(errors)].slice(0, 10).forEach((e) => log('-', String(e).split('\n').slice(0, 4).join('\n  ')));
  process.exit(errors.length ? 1 : 0);
}

// =====================================================================
// 开始：按 STORY 设定初始化队伍（第二章结束时：四人 Lv16）
// =====================================================================
ST.newGame();
const s = ST.s;
s.party = ['silas', 'mira', 'bran', 'eileen'];
s.gold = 6000;
s.chapter = 2;
s.autoBattle = false;
for (const f of ['c2_started', 'bran_mark_seen', 'eileen_joined', 'c2_greycrown_met', 'c2_done', 'intro_done', 'got_shard', 'lamp_lit']) ST.setFlag(f);
Object.assign(s.items, { hi_herb: 12, ether_drop: 10, mint_drop: 6, voice_leaf: 4, revive_feather: 6, antidote: 4 });
equip('silas', 'weapon', 'c2_tide_sword'); equip('silas', 'armor', 'c2_shark_mail');
equip('mira', 'weapon', 'c2_tide_rod'); equip('mira', 'armor', 'c2_scholar_robe');
equip('bran', 'weapon', 'c2_anchor_axe'); equip('bran', 'armor', 'c2_tar_leather');
equip('eileen', 'weapon', 'c2_ink_wand'); equip('eileen', 'armor', 'c2_tide_cloak');
for (const [h, sk] of [['mira', 'veil'], ['mira', 'clarity'], ['eileen', 'bolt'], ['eileen', 'sleepmist'], ['eileen', 'flare']]) if (DB.skills[sk]) ST.learn(ST.hero(h), sk);
setLevel(16);

game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.fade = 0;
const startMap = MAPS.c2_town ? 'c2_town' : 'world';
{
  const m = ms();
  m.load(startMap, 1, 1, 'down');
  let found = false;
  for (let y = 1; y < m.h && !found; y++) for (let x = 1; x < m.w && !found; x++) if (!m.blocked(x, y) && !m.eventsAt(x, y).length) { m.load(startMap, x, y, 'down'); found = true; }
  game.scene = m;
}
tick();

// ---------------- --bench：各敌群在推荐等级下的胜率（满状态开战） ----------------
if (process.argv.indexOf('--bench') >= 0) {
  const only = process.env.ONLY;
  let plan = [['c3_g_sea1', 17], ['c3_g_sea2', 17], ['c3_g_sea3', 17], ['c3_g_des1', 18], ['c3_g_des2', 18], ['c3_g_des3', 18], ['c3_g_des4', 18],
    ['c3_g_t1_1', 20], ['c3_g_t1_2', 20], ['c3_g_t1_3', 20], ['c3_g_t1_4', 20], ['c3_g_t2_1', 22], ['c3_g_t2_2', 22], ['c3_g_t2_3', 22], ['c3_g_t2_4', 22],
    ['c3_g_cultists', 22], ['c3_g_boss', 23]];
  if (only) plan = plan.filter(([g]) => g === only);
  equip('silas', 'weapon', 'c3_sunsand_sword'); equip('silas', 'armor', 'c3_copper_scale');
  equip('mira', 'weapon', 'c3_sun_staff'); equip('mira', 'armor', 'c3_silk_vestment');
  equip('bran', 'armor', 'c3_studded_plate'); equip('eileen', 'weapon', 'c3_mirage_wand'); equip('eileen', 'armor', 'c3_sand_cloak');
  for (const [h, sk] of [['mira', 'tidal_hymn'], ['mira', 'star_judgement'], ['eileen', 'blizzard'], ['eileen', 'thunder_net']]) if (DB.skills[sk]) ST.learn(ST.hero(h), sk);
  const N = Number(process.argv[process.argv.indexOf('--bench') + 1]) || 5;
  for (const [g, lv] of plan) {
    let win = 0, fr = 0, hpLeft = 0;
    for (let k = 0; k < N; k++) {
      for (const id of s.party) { ST.hero(id).lv = lv; ST.hero(id).exp = 0; }
      ST.healAll();
      Object.assign(s.items, { hi_herb: 12, ether_drop: 10, mint_drop: 6, voice_leaf: 4, revive_feather: 6 });
      game.tasks.clear(); game.ui.length = 0; game.busy = 0; game.scene = ms();
      game.runTask(game.battleGen(g, {}));
      const f0 = frames;
      settle(80000);
      if (lastBattle === null && game.scene.kind === 'map') {}
      const alive = s.party.filter((id) => ST.hero(id).hp > 0);
      if (alive.length) win++;
      fr += frames - f0;
      hpLeft += s.party.reduce((a, id) => a + ST.hero(id).hp / ST.stats(ST.hero(id)).mhp, 0) / s.party.length;
      if (game.scene.kind === 'title') game.scene = ms();
    }
    log(`${g.padEnd(14)} Lv${lv}  win ${win}/${N}  avg ${(fr / N / 60).toFixed(1)}s  hp left ${(hpLeft / N * 100).toFixed(0)}%`);
  }
  finish();
}

// ---------------- C3-1 开场 ----------------
log('== c3_start');
game.runScript('c3_start');
settle();
check('c3_started / tobin_aboard / has_ship', ST.flag('c3_started') && ST.flag('tobin_aboard') && ST.flag('has_ship'));
check('on world at (47,44)', s.map === 'world' && s.x === 47 && s.y === 44);
check('ship at (48,44)', s.ship && s.ship.map === 'world' && s.ship.x === 48 && s.ship.y === 44);
check('chapter = 3', s.chapter === 3);

// ---------------- 航海到赤砂洲 ----------------
log('== sail');
face('right');
press('a'); settle();
check('boarded ship', s.vehicle === 'ship');
sailTo(66, 48);
check('landed on 赤砂洲', s.vehicle !== 'ship');
log('  battles at sea so far', stat.battles);
walkTo(66, 48, 'oasis icon');
settle();
check('entered c3_town', s.map === 'c3_town' && ST.flag('c3_arrived'));

// ---------------- 绿洲 ----------------
log('== oasis');
setLevel(17);
interactAt(22, 20, 'tahir');           // 接支线（choice 默认第一项）
check('camel bell quest started', ST.flag('c3_q_camelbell_on'));
interactAt(13, 7, 'sadia');
check('elder told', ST.flag('c3_elder_told'));
walkTo(27, 5, 'inn door');
check('in c3_inn', s.map === 'c3_inn');
interactAt(7, 3, 'innkeeper counter');
check('bran night talk', ST.flag('c3_bran_talk') && ST.flag('c3_q_letter_on') && ST.count('c3_severin_letter') === 1);
walkTo(7, 8, 'inn exit');
walkTo(4, 5, 'scholar house door');
check('in c3_house', s.map === 'c3_house');
interactAt(7, 3, 'scholar');
check('letter quest done', ST.flag('c3_q_letter_done') && ST.count('tome_thunder_net') === 1);
walkTo(6, 8, 'house exit');
// 铁砧：托宾的台词 → 锻造界面（没有素材，按 B 退出）
{
  walkTo(22, 8, 'anvil front');
  face('up'); press('a');
  let f = 0, sawForge = false;
  while ((game.busy || game.ui.length) && f++ < 3000) { if (game.ui.length && game.ui[game.ui.length - 1].constructor.name === 'List') sawForge = true; press(sawForge ? 'b' : 'a'); }
  check('anvil opens forge (tobin)', sawForge && !game.busy);
}
// 补给（调试：按 c3_items 价格扣钱，相当于在集市铺买好）
for (const [id, n] of [['hi_herb', 12], ['ether_drop', 10]]) {
  const cost = DB.items[id].price * n;
  if (s.gold < cost) s.gold = cost; // 测试队伍资金不足时补齐，保证流程可重复
  s.gold -= cost; ST.addItem(id, n);
}
// 本章商店装备（调试：直接装上，相当于在集市铺买好）
equip('silas', 'weapon', 'c3_sunsand_sword'); equip('silas', 'armor', 'c3_copper_scale');
equip('mira', 'armor', 'c3_silk_vestment');
equip('bran', 'armor', 'c3_studded_plate');
equip('eileen', 'weapon', 'c3_mirage_wand'); equip('eileen', 'armor', 'c3_sand_cloak');
ST.addItem('tome_thunder_net', -1); ST.learn(ST.hero('eileen'), 'thunder_net');
walkTo(15, 0, 'north gate');
check('entered c3_desert', s.map === 'c3_desert');

// ---------------- 赤砂荒原 ----------------
log('== desert');
setLevel(18);
stepDir('down');                       // 入口提示（睡眠 tip）
check('desert tip shown', ST.flag('c3_desert_seen'));
interactAt(3, 19, 'camel bell chest');
check('got camel bell', ST.count('c3_camel_bell') === 1);
walkTo(20, 33, 'temple');
check('temple court scene', ST.flag('c3_temple_seen'));
check('entered c3_dungeon1', s.map === 'c3_dungeon1');
log('  battles so far', stat.battles);

// ---------------- 神殿 1F：双板沙门 ----------------
log('== temple 1F');
setLevel(20);
walkTo(9, 10, 'O1 right side'); stepDir('left');
walkTo(7, 9, 'above O1'); stepDir('down'); stepDir('down');
check('P1 pressed', ST.flag('c3_pa') && !ST.flag('c3_gate1'));
walkTo(11, 10, 'O2 left side'); stepDir('right');
walkTo(13, 9, 'above O2'); stepDir('down'); stepDir('down');
check('sand gate open', ST.flag('c3_pb') && ST.flag('c3_gate1'));
walkTo(10, 7, 'mural 1');
check('mural 1 scene', ST.flag('c3_mural1'));
interactAt(10, 2, 'stele tidal_hymn');
check('mira learned tidal_hymn', ST.skillsOf(ST.hero('mira')).indexOf('tidal_hymn') >= 0);
interactAt(2, 3, 'tome chest');
check('got tome_blizzard', ST.count('tome_blizzard') === 1);
ST.addItem('tome_blizzard', -1); ST.learn(ST.hero('eileen'), 'blizzard');
interactAt(1, 7, 'staff chest');
check('got sun staff', ST.count('c3_sun_staff') === 1);
equip('mira', 'weapon', 'c3_sun_staff'); ST.addItem('c3_sun_staff', -1);
walkTo(18, 3, 'stairs down');
check('entered c3_dungeon2', s.map === 'c3_dungeon2');

// ---------------- 神殿 B1：星 → 沙 → 泉 ----------------
log('== temple B1');
setLevel(22);
walkTo(12, 15, 'mural 2');
check('mural 2 scene', ST.flag('c3_mural2'));
// 先故意按错一次，验证复位
interactAt(9, 8, 'switch sand (wrong)');
check('wrong order resets', !ST.flag('c3_ord1') && !ST.flag('c3_sw_sand') && !ST.flag('c3_spring_open'));
interactAt(15, 8, 'switch star');
interactAt(9, 8, 'switch sand');
interactAt(12, 8, 'switch spring');
check('stone door open', ST.flag('c3_spring_open'));
interactAt(22, 9, 'stele star_judgement');
check('mira learned star_judgement', ST.skillsOf(ST.hero('mira')).indexOf('star_judgement') >= 0);
walkTo(12, 4, 'cultists');
check('cultists defeated', ST.flag('c3_cultists_down') && s.map === 'c3_dungeon2');
// Boss 前用存档点全回复（不存档：确认框按 B）
{
  const p = ms().player;
  const path = bfs(p.x, p.y, (x, y) => x === 9 && y === 4, landPass);
  if (path) walkTo(9, 4, 'save point front');
  face('up'); press('a');
  let f = 0;
  while ((game.busy || game.ui.length) && f++ < 2000) press('b');
  check('save point restores party', s.party.every((id) => ST.hero(id).hp === ST.stats(ST.hero(id)).mhp));
  // 调试：补给补到 Boss 推荐携带量（相当于回绿洲集市补货，按价格扣钱）
  for (const [id, n] of [['hi_herb', 12], ['ether_drop', 10], ['mint_drop', 6], ['revive_feather', 6]]) {
    const need = Math.max(0, n - ST.count(id));
    s.gold = Math.max(s.gold, DB.items[id].price * need) - DB.items[id].price * need;
    ST.addItem(id, need);
  }
  log('  items before boss:', JSON.stringify(s.items));
}
walkTo(12, 2, 'stairs to hall');
check('entered c3_dungeon3', s.map === 'c3_dungeon3');

// ---------------- 坠星之间：Boss ----------------
log('== boss');
setLevel(23);
const before = stat.battles;
walkTo(8, 11, 'boss trigger');
check('boss battle happened', stat.battles === before + 1);
check('boss down', ST.flag('c3_boss_down'));
check('eileen confessed', ST.flag('c3_eileen_confess'));
check('got star relic, back in town', ST.count('c3_star_relic') === 1 && s.map === 'c3_town');

// ---------------- 回到绿洲：支线交差、重燃星灯 ----------------
log('== relight');
interactAt(22, 20, 'tahir return');
check('camel bell quest done', ST.flag('c3_q_camelbell_done') && ST.count('c3_waking_bell') === 1);
interactAt(15, 7, 'lamp');
check('c3_done set (chapter 4 entry flag)', ST.flag('c3_done'));
check('lamp lit', ST.flag('c3_lamp_lit') && (s.tileMods.c3_town || {})['15,7'] === 'l');
check('spring refilled', (s.tileMods.c3_town || {})['12,9'] === '~');
check('flags for ch4: c3_eileen_confess, tobin_aboard, has_ship', ST.flag('c3_eileen_confess') && ST.flag('tobin_aboard') && ST.flag('has_ship'));
// c3_to_c4 → goto c4_start：第四章开场应已接上
check('handed over to chapter 4 (c4_start ran)', s.chapter === 4 && ST.flag('c4_started'));
log('  final:', game.scene.kind, s.map, s.x + ',' + s.y);
finish();
