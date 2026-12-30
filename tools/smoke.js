// Node 冒烟测试：模拟 wx 环境，机器人随机/定向操作，捕获运行时错误
// 用法：node tools/smoke.js [seed]
const path = require('path');
const root = path.resolve(__dirname, '..');

let seed = Number(process.argv[2] || 1);
Math.random = function () {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

function fakeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    font: '10px sans-serif',
    measureText(s) {
      const m = /(\d+)px/.exec(ctx.font);
      return { width: String(s).length * (m ? +m[1] : 10) };
    },
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
  ['fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo', 'fill', 'stroke', 'save', 'restore', 'setTransform', 'translate', 'scale', 'rotate', 'clip', 'rect'].forEach((k) => (ctx[k] = noop));
  return ctx;
}
function fakeCanvas() {
  const c = { width: 300, height: 150 };
  const ctx = fakeCtx();
  c.getContext = () => ctx;
  return c;
}
const lis = {};
function add(k, f) {
  (lis[k] = lis[k] || []).push(f);
}
const cbs = new Proxy({}, { get: (_, k) => (e) => (lis[k] || []).forEach((f) => f(e)) });
const store = {};
global.GameGlobal = global;
global.requestAnimationFrame = () => {};
global.wx = {
  createCanvas: fakeCanvas,
  getWindowInfo: () => ({ windowWidth: 844, windowHeight: 390, pixelRatio: 2 }),
  getSystemInfoSync: () => ({ windowWidth: 844, windowHeight: 390, pixelRatio: 2 }),
  onTouchStart: (f) => add('ts', f),
  onTouchMove: (f) => add('tm', f),
  onTouchEnd: (f) => add('te', f),
  onTouchCancel: (f) => add('tc', f),
  onKeyDown: (f) => add('kd', f),
  onKeyUp: (f) => add('ku', f),
  onShow: (f) => add('show', f),
  onHide: (f) => (cbs.hide = f),
  getStorageSync: (k) => (k in store ? store[k] : ''),
  setStorageSync: (k, v) => (store[k] = v),
  removeStorageSync: (k) => delete store[k],
  createWebAudioContext: () => {
    const node = () => ({ connect() {}, start() {}, stop() {}, gain: { value: 1 }, buffer: null, loop: false });
    return { state: 'running', resume() {}, destination: {}, createBufferSource: node, createGain: node, createBuffer: (c, n) => { const d = new Float32Array(n); return { getChannelData: () => d, copyToChannel: (x) => d.set(x) }; } };
  },
  createImage: () => {
    const img = {};
    Object.defineProperty(img, 'src', { set() { setTimeout(() => img.onerror && img.onerror(), 0); } });
    return img;
  },
};
const warns = {};
const origWarn = console.warn;
console.warn = (...a) => {
  const k = a.join(' ');
  if (!warns[k]) origWarn('[warn]', k);
  warns[k] = (warns[k] || 0) + 1;
};

require(path.join(root, 'js/main.js'));
const game = GameGlobal.__game;
const ST = require(path.join(root, 'js/systems/state.js'));
const DB = require(path.join(root, 'js/data/db.js'));
const MAPS = require(path.join(root, 'js/data/maps.js'));
const SCRIPTS = require(path.join(root, 'js/data/scripts.js'));

const errors = [];
game.tasks.onError = (e) => {
  errors.push(e.stack || String(e));
  game.busy = 0;
  game.ui.length = 0;
};
const codes = { a: 'KeyZ', b: 'KeyX', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', menu: 'Escape' };
let held = null;
function frame(key) {
  if (held) {
    cbs.ku({ code: codes[held] });
    held = null;
  }
  if (key) {
    cbs.kd({ code: codes[key] });
    held = key;
  }
  try {
    game.update();
    game.draw();
  } catch (e) {
    errors.push(e.stack || String(e));
  }
}
function run(n, policy) {
  for (let i = 0; i < n; i++) frame(policy(i));
}
const mashA = (i) => (i % 6 === 0 ? 'a' : null);
const randomKeys = (i) => (i % 5 === 0 ? ['a', 'a', 'a', 'b', 'up', 'down', 'left', 'right'][Math.floor(Math.random() * 8)] : null);
function report(label) {
  const s = ST.s;
  console.log(
    `[${label}] scene=${game.scene && game.scene.kind} map=${s && s.map} pos=${s && s.x},${s && s.y} party=${s && s.party.join(',')} ` +
      `lv=${s && s.party.map((p) => s.heroes[p].lv).join('/')} gold=${s && s.gold} busy=${game.busy} ui=${game.ui.length} errors=${errors.length}`
  );
}

// 1. 标题 -> 新游戏 -> 开场剧情
run(60, () => null);
run(1500, mashA);
report('intro');

// 2. 所有敌群战斗（Lv8 全员）
let gi = 0;
for (const g in DB.groups) {
  ST.s.autoBattle = gi++ % 2 === 1;
  ST.s.party = ['silas', 'mira', 'bran'];
  ['silas', 'mira', 'bran'].forEach((id) => (ST.s.heroes[id].lv = 8));
  ST.healAll();
  game.ui.length = 0;
  game.busy = 0;
  game.runTask(game.battleGen(g, {}));
  let f = 0;
  while (game.scene.kind !== 'battle' && f++ < 200) frame(null);
  f = 0;
  while (game.scene.kind === 'battle' && f++ < 20000) frame(f % 4 === 0 ? (Math.random() < 0.85 ? 'a' : ['down', 'up', 'b'][Math.floor(Math.random() * 3)]) : null);
  run(120, mashA);
  const b = f >= 20000 ? 'TIMEOUT' : 'ok';
  console.log('battle', g, ST.s.autoBattle ? 'auto' : 'manual', b, 'frames', f, 'hp', ST.s.party.map((p) => ST.s.heroes[p].hp).join('/'));
  if (b === 'TIMEOUT') errors.push('battle timeout ' + g);
}
report('battles');

// 3. 菜单随机操作
game.ui.length = 0;
game.busy = 0;
game.scene = game.mapScene;
ST.s.gold = 5000;
for (const id in DB.items) ST.addItem(id, 3);
for (let k = 0; k < 6; k++) {
  game.openMenu();
  run(600, randomKeys);
  game.ui.length = 0;
  game.busy = 0;
  game.tasks.clear();
  if (game.scene.kind !== 'map') {
    game.scene = game.mapScene;
  }
}
report('menus');

// 4. 每个脚本在其所在地图执行
const scriptMap = {};
for (const m in MAPS) for (const e of MAPS[m].events || []) if (e.script) scriptMap[e.script] = scriptMap[e.script] || [m, e];
for (const id in SCRIPTS) {
  game.tasks.clear();
  game.ui.length = 0;
  game.busy = 0;
  game.fade = 0;
  ST.healAll();
  const [m, e] = scriptMap[id] || [DB.start.map, null];
  const mp = MAPS[m];
  let x = e ? e.x : DB.start.x, y = e ? e.y + 1 : DB.start.y;
  if (y >= mp.tiles.length) y = e.y - 1;
  game.mapScene.load(m, x, y, 'up');
  game.scene = game.mapScene;
  game.runScript(id);
  let f = 0;
  while ((game.busy || game.ui.length) && f++ < 30000) frame(f % 5 === 0 ? (Math.random() < 0.85 ? 'a' : Math.random() < 0.5 ? 'b' : 'down') : null);
  if (f >= 30000) errors.push('script timeout ' + id);
  if (game.scene.kind === 'title') {
    game.scene = game.mapScene;
  }
}
report('scripts');

// 5. 在每张地图随机行走（含遇敌）
for (const m in MAPS) {
  game.tasks.clear();
  game.ui.length = 0;
  game.busy = 0;
  game.fade = 0;
  ST.healAll();
  ST.s.repel = 0;
  // 找一个可走格
  const ms = game.mapScene;
  ms.load(m, 1, 1, 'down');
  let found = false;
  for (let y = 0; y < ms.h && !found; y++) for (let x = 0; x < ms.w && !found; x++) if (!ms.blocked(x, y)) { ms.load(m, x, y, 'down'); found = true; }
  game.scene = ms;
  const dirs = ['up', 'down', 'left', 'right'];
  let d = 'down';
  for (let i = 0; i < 4000; i++) {
    if (i % 40 === 0) d = dirs[Math.floor(Math.random() * 4)];
    if (game.scene.kind === 'map' && !game.busy && !game.ui.length) {
      if (held !== d) frame(d);
      else {
        try { game.update(); game.draw(); } catch (e) { errors.push(e.stack); }
      }
    } else frame(i % 4 === 0 ? 'a' : null);
    if (game.scene.kind === 'title') break;
  }
  console.log('walk', m, '->', ST.s.map, 'battles', ST.s.battles);
}
report('walk');

// 6. 存档/读档
game.tasks.clear();
game.ui.length = 0;
game.busy = 0;
console.log('save', ST.save(1), 'load', ST.load(1), 'latest', ST.latestSlot());

console.log('\n==== errors:', errors.length);
const uniq = [...new Set(errors)];
uniq.slice(0, 10).forEach((e) => console.log('-', e.split('\n').slice(0, 4).join('\n  ')));
process.exit(uniq.length ? 1 : 0);
