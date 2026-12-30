(function(){
var __mods={},__cache={};
function __res(from,to){var a=from.split("/");a.pop();to.split("/").forEach(function(s){if(s===".."){a.pop()}else if(s!=="."&&s){a.push(s)}});var p=a.join("/");if(!/.js$/.test(p))p+=".js";return p;}
function __req(from){return function(to){var id=__res(from,to);if(__cache[id])return __cache[id].exports;var f=__mods[id];if(!f)throw new Error("module not found: "+id+" (from "+from+")");var m={exports:{}};__cache[id]=m;f(m,m.exports,__req(id));return m.exports;}}
__mods["js/core/gfx.js"]=function(module,exports,require){
// 像素精灵缓存、文字、窗口绘制
const SPR = require('../data/sprites.js');
// 各章追加的像素图（可选）
function mergeSpr(X) {
  for (const cat in X) SPR[cat] = Object.assign(SPR[cat] || {}, X[cat]);
}
try {
  mergeSpr(require('../data/sprites_ch.js'));
} catch (e) {}
try {
  mergeSpr(require('../data/sprites_en.js'));
} catch (e) {}
try {
  mergeSpr(require('../data/sprites_mascot.js'));
} catch (e) {}

const cache = {};
const warned = {};

function newCanvas(w, h) {
  const c = wx.createCanvas();
  c.width = w;
  c.height = h;
  return c;
}

function build(sp, flip, solid) {
  if (!sp || !sp.px || !sp.px.length) return null;
  const h = sp.px.length;
  let w = 0;
  sp.px.forEach((r) => (w = Math.max(w, r.length)));
  const c = newCanvas(w, h);
  const x = c.getContext('2d');
  const pal = sp.pal || {};
  for (let j = 0; j < h; j++) {
    const row = sp.px[j];
    let i = 0;
    while (i < row.length) {
      const ch = row[i];
      const col = pal[ch];
      if (ch === '.' || ch === ' ' || !col) {
        i++;
        continue;
      }
      let k = i + 1;
      while (k < row.length && row[k] === ch) k++;
      x.fillStyle = solid || col;
      if (flip) x.fillRect(w - k, j, k - i, 1);
      else x.fillRect(i, j, k - i, 1);
      i = k;
    }
  }
  return c;
}

function missing(key, w, h) {
  if (!warned[key]) {
    warned[key] = true;
    console.warn('[gfx] missing sprite', key);
  }
  const k = 'missing_' + w + 'x' + h;
  if (!cache[k]) {
    const c = newCanvas(w, h);
    const x = c.getContext('2d');
    x.fillStyle = '#ff00ff';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#000';
    x.fillRect(0, 0, w / 2, h / 2);
    x.fillRect(w / 2, h / 2, w / 2, h / 2);
    cache[k] = c;
  }
  return cache[k];
}

function get(key, sp, flip, solid, mw, mh) {
  const ck = key + (flip ? '|f' : '') + (solid ? '|' + solid : '');
  if (cache[ck] !== undefined) return cache[ck] || missing(key, mw, mh);
  cache[ck] = build(sp, flip, solid);
  return cache[ck] || missing(key, mw, mh);
}

const G = {
  newCanvas,
  tile(key) {
    return get('t:' + key, SPR.tiles && SPR.tiles[key], false, null, 16, 16);
  },
  obj(key) {
    return get('o:' + key, SPR.objects && SPR.objects[key], false, null, 16, 16);
  },
  char(key, dir, frame) {
    const c = SPR.chars && SPR.chars[key];
    const d = dir === 'right' ? 'left' : dir;
    const frames = c && (c[d] || c.down);
    const sp = frames && (frames[frame % frames.length] || frames[0]);
    return get('c:' + key + ':' + d + ':' + frame, sp, dir === 'right', null, 16, 16);
  },
  battler(key, pose, solid) {
    const b = SPR.battlers && SPR.battlers[key];
    const sp = b && (b[pose] || b.idle);
    return get('b:' + key + ':' + pose, sp, false, solid, 24, 24);
  },
  enemy(key, solid) {
    return get('e:' + key, SPR.enemies && SPR.enemies[key], false, solid, 32, 32);
  },
  // 吉祥物：mascots[id][pose]，run 等可为多帧数组；flip 为水平镜像
  mascot(id, pose, frame, flip) {
    const m = SPR.mascots && SPR.mascots[id];
    if (!m) return null;
    let sp = m[pose] || m.idle;
    if (Array.isArray(sp)) sp = sp[(frame || 0) % sp.length];
    return get('m:' + id + ':' + pose + ':' + (frame || 0), sp, !!flip, null, 32, 32);
  },
  hasMascot(id) {
    return !!(SPR.mascots && SPR.mascots[id]);
  },
  hasObj(key) {
    return !!(SPR.objects && SPR.objects[key]);
  },
  hasChar(key) {
    return !!(SPR.chars && SPR.chars[key]);
  },
};

// ---------- UI 图标（引擎自带） ----------
const HAND = {
  pal: { k: '#202020', w: '#ffffff', g: '#b8b8c8' },
  px: [
    '..kkkk......',
    '.kwwwwkkkk..',
    'kwwwwwwwwwk.',
    'kwwwwwkkkkk.',
    'kwwwwwwwwk..',
    'kgwwwwkkk...',
    '.kggwwwk....',
    '..kkkkk.....',
  ],
};
G.hand = function () {
  return get('ui:hand', HAND, false, null, 12, 8);
};

// ---------- 外部图片（立绘 / 头像，可选） ----------
let ART = { standing: {} };
try {
  ART = require('../data/art.js');
} catch (e) {}
const images = {};
// 已有图片清单：不在清单里的直接跳过，避免请求不存在的文件
let MANIFEST = null;
try {
  MANIFEST = require('../data/art_manifest.js');
} catch (e) {}
function inManifest(kind, id) {
  return !MANIFEST || (MANIFEST[kind] || []).indexOf(id) >= 0;
}
G.image = function (path) {
  let p = images[path];
  if (!p) {
    p = images[path] = { ok: false, img: null };
    try {
      const img = wx.createImage();
      img.onload = () => (p.ok = true);
      img.onerror = () => (p.ok = false);
      img.src = path;
      p.img = img;
    } catch (e) {}
  }
  return p.ok ? p.img : null;
};
// 全身立绘
G.standing = function (id) {
  return id && inManifest('standing', id) ? G.image('images/standing/' + id + '.png') : null;
};
// 头像：优先 images/portraits/<id>.png，其次从立绘按 art.js 的 face 裁剪；返回 {img,sx,sy,sw,sh}
G.face = function (id) {
  const p = G.portrait(id);
  if (p) return { img: p, sx: 0, sy: 0, sw: p.width, sh: p.height };
  const st = G.standing(id);
  const cfg = ART.standing && ART.standing[id];
  if (st && cfg && cfg.face) {
    const W = st.width;
    return { img: st, sx: cfg.face[0] * W, sy: cfg.face[1] * W, sw: cfg.face[2] * W, sh: cfg.face[2] * W };
  }
  return null;
};
// 平滑缩放绘制高清图（立绘不走像素风）
G.drawSmooth = function (ctx, f, dx, dy, dw, dh) {
  const old = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
  if (f.sw != null) ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, dx, dy, dw, dh);
  else ctx.drawImage(f, dx, dy, dw, dh);
  ctx.imageSmoothingEnabled = old;
};

// ---------- 头像（外部 PNG，可选） ----------
const portraits = {};
G.portrait = function (id) {
  if (!id || !inManifest('portraits', id)) return null;
  let p = portraits[id];
  if (!p) {
    p = portraits[id] = { ok: false, img: null };
    try {
      const img = wx.createImage();
      img.onload = () => (p.ok = true);
      img.onerror = () => (p.ok = false);
      img.src = 'images/portraits/' + id + '.png';
      p.img = img;
    } catch (e) {
      p.ok = false;
    }
  }
  return p.ok ? p.img : null;
};

// ---------- 文字 ----------
G.FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
G.font = function (size, bold) {
  return (bold ? 'bold ' : '') + size + 'px ' + G.FONT;
};
G.text = function (ctx, s, x, y, o) {
  o = o || {};
  const size = o.size || 11;
  ctx.font = G.font(size, o.bold);
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = 'top';
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillText(s, x + 0.7, y + 0.7);
  }
  ctx.fillStyle = o.color || '#ffffff';
  ctx.fillText(s, x, y);
};
G.measure = function (ctx, s, size) {
  ctx.font = G.font(size || 11);
  return ctx.measureText(s).width;
};
// 按宽度自动换行（逐字），支持 \n
G.wrap = function (ctx, s, maxW, size) {
  ctx.font = G.font(size || 11);
  const out = [];
  String(s)
    .split('\n')
    .forEach((para) => {
      let line = '';
      for (const ch of para) {
        const t = line + ch;
        if (ctx.measureText(t).width > maxW && line) {
          out.push(line);
          line = ch;
        } else line = t;
      }
      out.push(line);
    });
  return out;
};

// ---------- 窗口 ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
G.roundRect = rr;
G.win = function (ctx, x, y, w, h, o) {
  o = o || {};
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.c1 || '#3a4cc0');
  g.addColorStop(1, o.c2 || '#0d1658');
  ctx.globalAlpha = o.alpha == null ? 0.96 : o.alpha;
  rr(ctx, x, y, w, h, 3);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 2);
  ctx.stroke();
  ctx.strokeStyle = o.border || '#e8e8f4';
  rr(ctx, x + 0.6, y + 0.6, w - 1.2, h - 1.2, 3);
  ctx.stroke();
};
G.bar = function (ctx, x, y, w, h, ratio, color, back) {
  ctx.fillStyle = back || 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, h);
};
G.drawHand = function (ctx, x, y) {
  ctx.drawImage(G.hand(), x, y, 12, 8);
};

module.exports = G;

};
__mods["js/core/input.js"]=function(module,exports,require){
// 输入：触屏虚拟摇杆/按钮 + 点击 + 键盘（PC 微信 / 浏览器）
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', KeyS: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', KeyA: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', KeyD: 'right', d: 'right', D: 'right',
  KeyZ: 'a', z: 'a', Z: 'a', Enter: 'a', ' ': 'a', Space: 'a', KeyJ: 'a', j: 'a', J: 'a',
  KeyX: 'b', x: 'b', X: 'b', KeyK: 'b', k: 'b', K: 'b', Backspace: 'b', ShiftLeft: 'b', Shift: 'b',
  Escape: 'menu', KeyM: 'menu', m: 'menu', M: 'menu', Tab: 'menu',
};
const BTNS = ['up', 'down', 'left', 'right', 'a', 'b', 'menu', 'ad'];
const DIRS = ['up', 'down', 'left', 'right'];

class Input {
  constructor(W, H, cssScale, o) {
    o = o || {};
    this.W = W;
    this.H = H;
    this.cssScale = cssScale; // css px -> 逻辑 px 的除数
    this.ox = o.ox || 0; // 安全区左偏移（逻辑 px）
    this.capL = o.capL == null ? W : o.capL; // 微信胶囊按钮左边界
    this.capY = o.capY == null ? 20 : o.capY; // 胶囊按钮中心 y
    this.keyHeld = {};
    this.latch = {};
    this.held = {};
    this.prev = {};
    this.pressed = {};
    this.rep = {};
    this.repT = {};
    this.touches = {};
    this.taps = [];
    this.tap = null;
    this.showPad = false;
    this.anyTouch = false;
    this.layout();
    this._bind();
  }
  layout() {
    const W = this.W, H = this.H;
    this.pad = { x: 56, y: H - 56, r: 32 }; // 默认（未触摸时）显示位置
    this.btnA = { x: W - 44, y: H - 62, r: 21 };
    this.btnB = { x: W - 94, y: H - 32, r: 16 };
    this.btnMenu = { x: Math.min(W - 22, this.capL - 22), y: this.capY, r: 14 };
    this.btnAd = { x: this.btnMenu.x - 36, y: this.capY, r: 14 };
  }
  _p(t) {
    return { x: t.clientX / this.cssScale - this.ox, y: t.clientY / this.cssScale };
  }
  _bind() {
    const self = this;
    const d2 = (p, c) => (p.x - c.x) * (p.x - c.x) + (p.y - c.y) * (p.y - c.y);
    wx.onTouchStart((e) => {
      self.anyTouch = true;
      for (const t of e.changedTouches) {
        const p = self._p(t);
        let role = 'tap';
        if (self.showPad) {
          if (d2(p, self.btnMenu) < Math.pow(self.btnMenu.r * 1.4, 2)) role = 'menu';
          else if (self.adEnabled && self.adEnabled() && d2(p, self.btnAd) < Math.pow(self.btnAd.r * 1.4, 2)) role = 'ad';
          else if (d2(p, self.btnA) < Math.pow(self.btnA.r * 1.5, 2)) role = 'a';
          else if (d2(p, self.btnB) < Math.pow(self.btnB.r * 1.5, 2)) role = 'b';
          else if (p.x < self.W * 0.55 && !self.padTouch()) role = 'pad'; // 浮动摇杆：左侧任意位置按下即为中心
        }
        if (role === 'tap') self.taps.push(p);
        else if (role !== 'pad') self.latch[role] = true;
        self.touches[t.identifier] = { role, p, origin: { x: p.x, y: p.y } };
      }
    });
    wx.onTouchMove((e) => {
      for (const t of e.changedTouches) {
        const o = self.touches[t.identifier];
        if (!o) continue;
        o.p = self._p(t);
        if (o.role === 'pad') self._padMove(o);
      }
    });
    const end = (e) => {
      for (const t of e.changedTouches) delete self.touches[t.identifier];
    };
    wx.onTouchEnd(end);
    wx.onTouchCancel && wx.onTouchCancel(end);
    if (wx.onKeyDown) {
      wx.onKeyDown((res) => {
        const k = KEYMAP[res.code] || KEYMAP[res.key];
        if (!k) return;
        if (!self.keyHeld[k]) self.latch[k] = true;
        self.keyHeld[k] = true;
      });
      wx.onKeyUp((res) => {
        const k = KEYMAP[res.code] || KEYMAP[res.key];
        if (k) self.keyHeld[k] = false;
      });
    }
  }
  padTouch() {
    for (const id in this.touches) if (this.touches[id].role === 'pad') return this.touches[id];
    return null;
  }
  // X 形分区：四个方向各占 90 度
  static sector(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }
  // 浮动摇杆：方向由"最近一段手指移动"决定，转向只需朝新方向轻推
  _padMove(t) {
    const TURN = 6; // 逻辑像素：朝新方向滑动超过这个距离就转向
    const R = this.pad.r * 0.6;
    if (!t.dir) {
      const dx = t.p.x - t.origin.x, dy = t.p.y - t.origin.y;
      if (dx * dx + dy * dy >= 49) {
        t.dir = Input.sector(dx, dy);
        t.ref = { x: t.p.x, y: t.p.y };
      }
      return;
    }
    const mx = t.p.x - t.ref.x, my = t.p.y - t.ref.y;
    if (mx * mx + my * my < TURN * TURN) return;
    const nd = Input.sector(mx, my);
    if (nd !== t.dir) {
      t.dir = nd;
      // 摇杆中心跟随：让当前手指位于新方向的扇区中央
      const v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[nd];
      t.origin = { x: t.p.x - v[0] * R, y: t.p.y - v[1] * R };
    }
    t.ref = { x: t.p.x, y: t.p.y };
    // 手指离中心太远时拖动中心，避免回拉时要走很长距离
    const dx = t.p.x - t.origin.x, dy = t.p.y - t.origin.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > this.pad.r) {
      t.origin.x = t.p.x - (dx / len) * this.pad.r;
      t.origin.y = t.p.y - (dy / len) * this.pad.r;
    }
  }
  padDir() {
    for (const id in this.touches) {
      const t = this.touches[id];
      if (t.role !== 'pad') continue;
      const dx = t.p.x - t.origin.x, dy = t.p.y - t.origin.y;
      // 回到中心附近 = 停下
      if (dx * dx + dy * dy < 25) {
        t.dir = null;
        return null;
      }
      return t.dir || null;
    }
    return null;
  }
  update() {
    const pd = this.padDir();
    const touchRole = {};
    for (const id in this.touches) touchRole[this.touches[id].role] = true;
    for (const b of BTNS) {
      const h = !!this.keyHeld[b] || pd === b || !!touchRole[b];
      this.prev[b] = this.held[b];
      this.held[b] = h;
      this.pressed[b] = (h && !this.prev[b]) || !!this.latch[b];
      this.latch[b] = false;
    }
    for (const d of DIRS) {
      if (this.pressed[d]) {
        this.repT[d] = 0;
        this.rep[d] = true;
      } else if (this.held[d]) {
        this.repT[d]++;
        this.rep[d] = this.repT[d] >= 16 && (this.repT[d] - 16) % 5 === 0;
      } else this.rep[d] = false;
    }
    this.tap = this.taps.shift() || null;
    if (this.taps.length > 3) this.taps.length = 0;
  }
  // 当前方向（地图移动），键盘优先
  dir() {
    for (const d of DIRS) if (this.keyHeld[d]) return d;
    return this.padDir();
  }
  // 把这一帧的输入吞掉，避免多层同时响应
  consume() {
    for (const b of BTNS) {
      this.pressed[b] = false;
      this.rep[b] = false;
    }
    this.tap = null;
  }
  flush() {
    this.consume();
    this.taps.length = 0;
    this.latch = {};
  }
}

module.exports = Input;

};
__mods["js/core/tasks.js"]=function(module,exports,require){
// 基于 generator 的协程调度器。
// yield 数字 = 等待 N 帧；yield 函数 = 等到返回 true；yield {done,result} 对象 = 等到 done，返回 result；yield 空 = 等 1 帧。
class Tasks {
  constructor() {
    this.list = [];
    this.onError = null;
  }
  spawn(gen, onDone) {
    const t = { gen, wait: null, val: undefined, done: false, onDone };
    this.list.push(t);
    this._step(t);
    return t;
  }
  clear() {
    this.list.forEach((t) => (t.done = true));
    this.list = [];
  }
  update() {
    const cur = this.list.slice();
    for (const t of cur) {
      if (t.done) continue;
      if (!this._ready(t)) continue;
      this._step(t);
    }
    this.list = this.list.filter((t) => !t.done);
  }
  _ready(t) {
    const w = t.wait;
    if (w == null) return true;
    if (typeof w === 'number') {
      t.wait--;
      return t.wait <= 0;
    }
    if (typeof w === 'function') return !!w();
    if (typeof w === 'object') {
      if (w.done) {
        t.val = w.result;
        return true;
      }
      return false;
    }
    return true;
  }
  _step(t) {
    for (let guard = 0; guard < 1000; guard++) {
      let r;
      try {
        r = t.gen.next(t.val);
      } catch (e) {
        t.done = true;
        console.error('[task error]', e);
        if (this.onError) this.onError(e);
        if (t.onDone) t.onDone(e);
        return;
      }
      t.val = undefined;
      if (r.done) {
        t.done = true;
        if (t.onDone) t.onDone();
        return;
      }
      const w = r.value;
      if (w && typeof w === 'object' && w.done) {
        t.val = w.result;
        continue;
      }
      t.wait = w == null ? 1 : w;
      if (typeof t.wait === 'number' && t.wait < 1) t.wait = 1;
      return;
    }
  }
}

module.exports = Tasks;

};
__mods["js/core/tiles.js"]=function(module,exports,require){
// 地图字符 -> 图块（与 docs/GDD.md 4.2 一致）
const T = {
  '.': { key: 'grass' },
  ',': { key: 'grass2' },
  '"': { key: 'flowers' },
  T: { key: 'tree', solid: true },
  '~': { key: 'water', anim: ['water', 'water2'], solid: true },
  ':': { key: 'sand' },
  '=': { key: 'path' },
  '^': { key: 'mountain', solid: true },
  b: { key: 'bridge' },
  w: { key: 'wall_house', solid: true },
  r: { key: 'roof', solid: true },
  d: { key: 'door' },
  n: { key: 'window', solid: true },
  _: { key: 'floor_wood' },
  s: { key: 'floor_stone' },
  f: { key: 'fence', over: true, solid: true },
  o: { key: 'well', over: true, solid: true },
  i: { key: 'sign', over: true, solid: true },
  c: { key: 'counter', over: true, solid: true, counter: true },
  B: { key: 'bed', over: true, solid: true },
  x: { key: 'barrel', over: true, solid: true },
  X: { key: 'crate', over: true, solid: true },
  L: { key: 'lamp_dark', over: true, solid: true },
  l: { key: 'lamp_lit', over: true, solid: true },
  '#': { key: 'cave_wall', solid: true },
  '-': { key: 'cave_floor' },
  '>': { key: 'stairs_down' },
  '<': { key: 'stairs_up' },
  R: { key: 'rock', over: true, solid: true },
  '*': { key: 'ore', over: true, solid: true },
  V: { key: 'village' },
  C: { key: 'cave_entrance' },
  D: { key: 'dark_floor' },
  P: { key: 'pillar', over: true, solid: true },
  ' ': { key: 'void', solid: true },
  // ---- v2 ----
  S: { key: 'snow' },
  Y: { key: 'snow_tree', solid: true },
  I: { key: 'ice' },
  K: { key: 'cactus', over: true, solid: true },
  z: { key: 'dune' },
  q: { key: 'lava', anim: ['lava', 'lava2'], solid: true },
  g: { key: 'ash' },
  W: { key: 'stone_wall', solid: true },
  E: { key: 'ruins_floor' },
  H: { key: 'statue', over: true, solid: true },
  t: { key: 'carpet' },
  k: { key: 'bookshelf', solid: true },
  h: { key: 'altar', over: true, solid: true },
  j: { key: 'tower_wall', solid: true },
  J: { key: 'tower_floor' },
  v: { key: 'swamp' },
  U: { key: 'city' },
  A: { key: 'castle' },
  Q: { key: 'tower' },
  O: { key: 'dock' },
  m: { key: 'snow_mountain', solid: true },
  a: { key: 'sand_rock', over: true, solid: true },
  M: { key: 'mural', solid: true },
  Z: { key: 'star_floor' },
  e: { key: 'ink_pool', anim: ['ink_pool', 'ink_pool'], solid: true },
};
module.exports = T;

};
__mods["js/data/ad_rewards.js"]=function(module,exports,require){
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

};
__mods["js/data/art.js"]=function(module,exports,require){
// 立绘配置：全身立绘 images/standing/<id>.png；face 为自动裁剪头像的位置（相对图片宽度的比例：x, y, 边长）
module.exports = {
  standing: {
    silas: { face: [0.3, 0.04, 0.38] },
    mira: { face: [0.3, 0.04, 0.38] },
    bran: { face: [0.26, 0.22, 0.42] },
    eileen: { face: [0.3, 0.04, 0.38] },
  },
};

};
__mods["js/data/art_manifest.js"]=function(module,exports,require){
// 自动生成：node tools/gen_art_manifest.js（新增头像/立绘后重新运行）
module.exports = {
  "portraits": [
    "bran",
    "eileen",
    "mira",
    "silas"
  ],
  "standing": [
    "bran",
    "eileen",
    "mira",
    "silas"
  ]
};

};
__mods["js/data/chapters/ch2.js"]=function(module,exports,require){
// 《晨灯物语》第二章「沉默的书页」+ 世界大地图 world
// 依据 docs/STORY.md 第 3、4、10 节。格式见 docs/DATA_SPEC.md、docs/ENGINE_V2.md。
//
// 主线 flag：c2_started → c2_arrived → c2_met_eileen / eileen_joined → c2_met_heid → c2_seal_open
//   → c2_p1（1F 推石）→ c2_pw / c2_pe → c2_north_open（2F 潮闸）→ c2_severin_free → c2_inner_open
//   → c2_boss_down → c2_greycrown_met → c2_lamp_lit → c2_done
// 支线：c2_q_lostgirl_on / c2_girl_found / c2_q_lostgirl_done；c2_q_books_on / c2_q_books_done
//
// 巨石：各自用 fixedIf 绑定自己的压力板 flag（压上后位置写入存档；没压上就离开地图则复位）。
//
// 推石防卡死：闸门所在格和门口内侧格各放一个 once 的空 trigger（c2_noop）。
// 引擎不允许把巨石推到 warp / trigger 格上，所以巨石永远进不了门洞。
'use strict';
const SCRIPTS = require('../scripts.js');
const DB = require('../db.js');

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ==================================================================
// 大地图 world 80x60（坐标按 STORY 10.3 定死）
//   北方冰原 x6–58 / y1–11（四周全是雪山 m，只有北岸码头 (24,12) 能上岸）
//   海峡 y12–15；本陆 x2–50 / y16–57；中央环山 x22–38 / y16–30；雾沼 x6–20 / y30–42；赤砂洲 x56–78 / y38–58
//   晨风原野 V(12,50) 落点 (12,51)；沉书塔/雾沼 Q(14,36) 落点 (14,37)；潮鸣港 U(46,44) 落点 (46,45)
//   潮鸣港码头 O(47,44)，船初始格 (48,44)=~；萨鲁姆 U(66,48) 落点 (66,49)
//   北岸码头 O(24,12)，(24,13)=~；霜钟镇 U(24,6) 落点 (24,7)；中央山口 =(30,30)；星冠城 A(30,22) 落点 (30,23)
// ==================================================================
const WORLD_EVENTS = [
  { id: 'c2_w_morning', type: 'trigger', x: 12, y: 50, script: 'c2_enter_morning' },
  { id: 'c2_w_marsh', type: 'trigger', x: 14, y: 36, script: 'c2_enter_marsh' },
  { id: 'c2_w_port', type: 'trigger', x: 46, y: 44, script: 'c2_enter_port' },
  // 第一次走上大地图的提示：落点 (12,51) 本身不会触发 trigger，所以放在它周围三格
  { id: 'c2_w_tip_a', type: 'trigger', x: 11, y: 51, script: 'c2_tip_world', once: true },
  { id: 'c2_w_tip_b', type: 'trigger', x: 13, y: 51, script: 'c2_tip_world', once: true },
  { id: 'c2_w_tip_c', type: 'trigger', x: 12, y: 52, script: 'c2_tip_world', once: true },
  { id: 'c2_w_north_ice', type: 'block', x: 24, y: 12, sprite: 'ice_block', hideIf: 'c4_started', script: 'c2_north_ice' },
  { id: 'c2_w_pass_seal', type: 'block', x: 30, y: 30, sprite: 'seal', hideIf: 'c5_pass_open', script: 'c2_pass_sealed' },
];
// 其他章节的入口：脚本由各章自己定义。对应章节文件合入后才会出现（避免引用不存在的脚本）。
const WORLD_LATER = [
  { id: 'c3_w_oasis', type: 'trigger', x: 66, y: 48, script: 'c3_enter_oasis' },
  { id: 'c4_w_frostbell', type: 'trigger', x: 24, y: 6, script: 'c4_enter_frostbell' },
  { id: 'c5_w_capital', type: 'trigger', x: 30, y: 22, script: 'c5_enter_capital' },
];
const SEA_GROUPS = ['c3_g_sea1', 'c3_g_sea2', 'c3_g_sea3'];

const maps = {
  world: {
    name: '艾瑟兰',
    world: true,
    bgm: 'world',
    tiles: [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSmSSSSmSmSmSmSmmSSmSSSSSSmmmmSmmSSSmmSmmSmSSmSmSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSYSSYSSYSSSSYSSSSSSmSSSSSSSSSSSIIIIIIISSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSmSSmSSSSSSSSSSSSSSSSSSSSSSSSSIIIIIIISSmSYSSSYSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSYmSSSSSSSSSSSSSSSSSSmSYSSSSmYSIIIIIIISSYSmSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSSSSSYSSSSSSSSUSSSSmSSSmSSmSYSIIIIIIImSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSYYSSSSSSSmSSSSS=SSSSSSSSmSSSmYSSYSSSSSSSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSSSSmSSSSSSSSS=SSSSSYSSmSSSSSSSSSSSSYYSmSSSmSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSSSmSYSYSSSSSm=SSmSSSYSYmSYSSmSSSSSSmSSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmSSSmmmSSSSSSSmmS=mSmSmmSmSSmmmmmSSSSSmSSSSSSSSSSSmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~mmmmmmmmmmmmmmmmmm=mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~O~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..................^^^^^^^^^^^^^^^^^........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.,..............,^^^^^^^^^^^^^^^^^...,....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~.....^^^."...""...^^ggggggggggggg^^...T.T....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~..^^^^^^..T..,.,.^^gggg,gggg,ggg^^...TTTTT..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.,^^^^^^^.,......^^g,ggg,ggg^^gg^^..TTTTTTT~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~..^^^^^^^^.......^^gg^gggggggggg^^."TTTTTTT~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..^^^^^^^^^.......^^ggggggAggg^^g^^..TTTTTTT~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~....^^^^^^^^.......^^gggggg=gggg^g^^...TTTTT.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~.....^^^^^^^....,...^^gg^ggg=gggg^g^^.,".TTT..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~......^^^^^^..^^."T.^^ggggg,=g,gggg^^.......T..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~......^^...^^^^....^^g,,ggg=gggg^g^^......".,.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..........^^^^^...^^gggg^g=ggg,gg^^...........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~..T......,^^^^...^^gggggg=gggggg^^T.."..,....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~........."^^.....^^^^^^^^=^^^^^^^^.....,..,..~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.vTTv~vT~vvvvvvv.^^^^^^^^=^^^^^^^^...........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..vvvTvvvvvvvvvv~........,=.......,....,......~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~...vvTvTvTvTvv~v~v...."....=...............T,.~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~....vvTvT~vvvTvvvvv..,...,..=....,...TT........~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~....v~v~~v~vvvvvvvv,........=.......TTTTT.....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~,..vv~Tvvvvvvvvvv~.."......=......TTTTTTT,...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~..TvvvvvvvQvvvTvv...,.....=..T.."TTTTTTT....~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.vvTv~vvvvTTvvTv......,..=".....TTTTTT.T...~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~.vvvTTvvvvTv~vvv..".....T=.......TTTTT.....~~~~~~~~~~~:::::::::::::::~~~~~~',
      '~~~~~.vvvvvv~vb~vvvv~.........=.....^^.TT........~~~~~~~::z:::::K::::::zK::z~~~~',
      '~~~~..vTTv~vvvvvvv~Tv...,.....=,..^^^^^........".~~~~~~~::a:::::::::::a:K::z~~~~',
      '~~~.,.vvvvvvvvvvvT~vv........"=...^^^^^....,...~~~~~~~~~~::a::Kz:z:::a:z:::K~~~~',
      '~~....vTvv~~~v=v~Tv~v.T.......=....^^^..,......~~~~~~~~~~~:::::K:::az::aza::~~~~',
      '~~..,T....,..,=...............=.,".^^^....,,,..~~~~~~~~~~~a:z:zKz:z:::::a::::~~~',
      '~~~..TTTT...===..,........T...=....,.,.,......UO~~~~~~~~~~~a::::::::::::z::::~~~',
      '~~~~TTTTT...=............T....=================~~~~~~~~~~~~zz:K:::Kz:::K:z:z:~~~',
      '~~~~~TTTTT..=...===============.......,...,"T..~~~~~~~~~~~:::::::::::zK:::K:::~~',
      '~~~~~TTTTT..=...=..........."TTTT.T........T...~~~~~~~~~~~:::a:K:~:~:::::::z::~~',
      '~~~~~TTTT...=...=T..".......TTTTT......,......."~~~~~~~~~:z:aaz:::U::::::zK:::~~',
      '~~~~TTTTT...=...=..,TT..,....TTTT......,....T...~~~~~~~~:::za::::::::::Kz:K:::~~',
      '~~~.,TTT....V.,.=,TTTTT.......TT,........^^^....~~~~~~~~::z::::::::::::::KaK:~~~',
      '~~..........=...=TTTTTT.....,....,..,...^^^^^...~~~~~~~~::::::::::z::::::::::~~~',
      '~~..........=...=TTTTTTT......,...,.,...^^^^^^..~~~~~~~~~:aKa::::::::a:K:z:a~~~~',
      '~~~.,.......=====.TTTTTT.,..T.....T....^^^^^^^.,.~~~~~~~~~::::::a::::z::a::a~~~~',
      '~~~~........T.T.".TTTTT.......","..T....^^^^^^.T.~~~~~~~~~~zz:a:::zKz:::::::~~~~',
      '~~~~~.......,."."..TTT........T....T..".^^^^^T....~~~~~~~~~Kz:z:aa::Kz::::::~~~~',
      '~~~~~~~"..,..."..."......"..,.."..........^^..~~~~~~~~~~~~~::::::z:::::K:z:::~~~',
      '~~~~~~~.......................................~~~~~~~~~~~~:K:::z:::aK:z::::a:~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~:::::::::::::::~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    encounter: null,
    dark: false,
    get events() {
      return WORLD_EVENTS.concat(WORLD_LATER.filter((e) => SCRIPTS[e.script]));
    },
    get seaEncounter() {
      const groups = SEA_GROUPS.filter((g) => DB.groups && DB.groups[g]);
      return groups.length ? { steps: 28, groups } : null;
    },
  },

  // ==================================================================
  // 潮鸣港 36x28：西口 (0,13) → world；书院门 (17,4)；铁锚铺 (5,9)；海鸥亭 (23,9)；海灯 (32,3)
  // 码头栈桥 y21~22，两条突堤 x10 / x20；广场井 (16,15)；海边小祭坛 (3,16)
  // ==================================================================
  c2_town: {
    name: '潮鸣港',
    bgm: 'port',
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTT~~~~~~',
      'T.........rrrrrrrrrrrrrr......~WWW:~',
      'T..TT.....rrrrrrrrrrrrrr...T..~WWW:~',
      'T..T......rrrrrrrrrrrrrr...T..~WdW:~',
      'T.........wnwnwnwdwnwnww......~::::~',
      'T................=============b::::~',
      'T................=............~::::~',
      'T.rrrrrrr........=..rrrrrrr...~~~~~~',
      'T.rrrrrrr........=..rrrrrrr...~~~~~~',
      'T.wnwdwnw........=..wnwdwnw...~~~~~~',
      'T.x..=...X.......=.....=....T.~~~~~~',
      'T....=...........=.....=......~~~~~~',
      'T....=...........=.....=......~~~~~~',
      '==============================~~~~~~',
      'T.............=....i..........~~~~~~',
      'T.".".......".=.o.............~~~~~~',
      'T..h........".=.....".........~~~~~~',
      'T.".L.........=...."..........~~~~~~',
      'T.......T.....=............T..~~~~~~',
      'T......T......=...............~~~~~~',
      'T.............=...............~~~~~~',
      'T..xXOOOOOOOOOOOOOOOOOOOOOOOxx~~~~~~',
      'T..xOOOOOOOOOOOOOOOOOOOOOOOOOX~~~~~~',
      '~~~~~~~~~~O~~~~~~~~~O~~~~~~~~~~~~~~~',
      '~~~~~~~~~~O~~~~~~~~~O~~~~~~~~~~~~~~~',
      '~~~~~~~~~~O~~~~~~~~~O~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'to_world', type: 'warp', x: 0, y: 13, to: 'world', tx: 46, ty: 45, dir: 'down' },
      { id: 'door_academy', type: 'warp', x: 17, y: 4, to: 'c2_academy', tx: 10, ty: 11, dir: 'up' },
      { id: 'door_shop', type: 'warp', x: 5, y: 9, to: 'c2_shop', tx: 7, ty: 7, dir: 'up' },
      { id: 'door_inn', type: 'warp', x: 23, y: 9, to: 'c2_inn', tx: 7, ty: 7, dir: 'up' },
      { id: 'door_light', type: 'warp', x: 32, y: 3, to: 'c2_lighthouse', tx: 6, ty: 7, dir: 'up' },

      { id: 'anvil', type: 'block', x: 8, y: 10, sprite: 'anvil', script: 'c2_anvil' },
      { id: 'sign_port', type: 'sign', x: 19, y: 14, script: 'c2_sign_port' },
      { id: 'well', type: 'sign', x: 16, y: 15, script: 'c2_well' },
      { id: 'shrine', type: 'sign', x: 3, y: 16, script: 'c2_shrine' },

      { id: 'nun', type: 'npc', x: 3, y: 17, sprite: 'nun', dir: 'up', move: 'still', script: 'c2_talk_nun' },
      { id: 'child', type: 'npc', x: 16, y: 16, sprite: 'child', dir: 'down', move: 'wander', script: 'c2_talk_child' },
      { id: 'captain', type: 'npc', x: 20, y: 22, sprite: 'captain', dir: 'down', move: 'still', script: 'c2_talk_captain' },
      { id: 'sailor', type: 'npc', x: 10, y: 21, sprite: 'sailor', dir: 'down', move: 'still', script: 'c2_talk_sailor' },
      { id: 'fisher', type: 'npc', x: 25, y: 22, sprite: 'villager_f', dir: 'down', move: 'still', script: 'c2_talk_fisher' },
      { id: 'lili', type: 'npc', x: 26, y: 22, sprite: 'child', dir: 'left', move: 'still', script: 'c2_talk_lili_home', showIf: 'c2_girl_found' },
      { id: 'vm_road', type: 'npc', x: 9, y: 13, sprite: 'villager_m', dir: 'right', move: 'wander', script: 'c2_talk_vm_road' },
    ],
  },

  // 港口商铺「铁锚铺」15x9：左柜台杂货，右柜台武器防具（店主就是铁锚铺老板）
  c2_shop: {
    name: '铁锚铺',
    bgm: 'port',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwnwwwwwwwnwww',
      'wxX___w_____kXw',
      'w_____w_______w',
      'wccccc___cccccw',
      'w_____________w',
      'w_____________w',
      'wX___________xw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c2_town', tx: 5, ty: 10, dir: 'down' },
      { id: 'merchant', type: 'npc', x: 3, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'c2_shop_items' },
      { id: 'smith', type: 'npc', x: 11, y: 3, sprite: 'villager_m', dir: 'down', move: 'still', script: 'c2_shop_arms' },
    ],
  },

  // 旅店「海鸥亭」15x9
  c2_inn: {
    name: '海鸥亭',
    bgm: 'port',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwwnwwwwwwnwww',
      'w_________B_B_w',
      'w_________B_B_w',
      'w_ccccc_______w',
      'w_____________w',
      'w_______XX____w',
      'wx___________xw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c2_town', tx: 23, ty: 10, dir: 'down' },
      { id: 'innkeeper', type: 'npc', x: 4, y: 3, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'c2_inn' },
      { id: 'sailor2', type: 'npc', x: 11, y: 5, sprite: 'sailor', dir: 'left', move: 'still', script: 'c2_talk_sailor2' },
      { id: 'table', type: 'sign', x: 8, y: 6, script: 'c2_inn_table' },
    ],
  },

  // 群星书院 21x13：门 (10,12)；院长 (10,3)；管理员隔着柜台 (3,7)
  c2_academy: {
    name: '群星书院',
    bgm: 'academy',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWW',
      'WkkkkkkkkkkkkkkkkkkkW',
      'W_P______ccc______P_W',
      'W_________t_________W',
      'W_kkkkk___t___kkkkk_W',
      'W_kkkkk___t___kkkkk_W',
      'W_________t_________W',
      'W_________t_________W',
      'Wccccc____t___kkkkk_W',
      'W_________t___kkkkk_W',
      'W_________t_________W',
      'W_________t_________W',
      'WWWWWWWWWWdWWWWWWWWWW',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 10, y: 12, to: 'c2_town', tx: 17, ty: 5, dir: 'down' },
      { id: 'dean', type: 'npc', x: 10, y: 3, sprite: 'elder', dir: 'down', move: 'still', script: 'c2_talk_dean' },
      { id: 'eileen', type: 'npc', x: 10, y: 5, sprite: 'eileen', dir: 'up', move: 'still', script: 'c2_academy_scene', hideIf: 'eileen_joined' },
      { id: 'librarian', type: 'npc', x: 3, y: 7, sprite: 'scholar', dir: 'down', move: 'still', script: 'c2_talk_librarian' },
      { id: 'student1', type: 'npc', x: 15, y: 7, sprite: 'scholar', dir: 'left', move: 'still', script: 'c2_talk_student1' },
      { id: 'student2', type: 'npc', x: 17, y: 11, sprite: 'villager_f', dir: 'up', move: 'still', script: 'c2_talk_student2' },
      { id: 'severin', type: 'npc', x: 6, y: 9, sprite: 'severin', dir: 'down', move: 'still', script: 'c2_talk_severin', showIf: 'c2_severin_free' },
      { id: 'shelf', type: 'sign', x: 4, y: 5, script: 'c2_shelf' },
      // 进门后第一步就触发艾琳与院长的争执
      ...range(1, 19).map((x) => ({ id: 'scene_' + x, type: 'trigger', x, y: 10, script: 'c2_academy_scene', hideIf: 'c2_met_eileen' })),
    ],
  },

  // 海灯 13x9（灯在顶层）：灯 L(6,1)；老海德 (2,3)
  c2_lighthouse: {
    name: '海灯',
    bgm: 'port',
    tiles: [
      'WWWWWWWWWWWWW',
      'W_____L_____W',
      'W___________W',
      'WB__________W',
      'WB_______x__W',
      'W___________W',
      'W__X______X_W',
      'W___________W',
      'WWWWWWdWWWWWW',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c2_town', tx: 32, ty: 4, dir: 'down' },
      { id: 'lamp', type: 'sign', x: 6, y: 1, script: 'c2_lamp_check' },
      { id: 'heid', type: 'npc', x: 2, y: 3, sprite: 'lightkeeper', dir: 'right', move: 'still', script: 'c2_talk_heid' },
      ...range(1, 11).map((x) => ({ id: 'heid_t' + x, type: 'trigger', x, y: 6, script: 'c2_heid_scene', showIf: 'eileen_joined', hideIf: 'c2_met_heid' })).filter((e) => e.x !== 3 && e.x !== 10),
    ],
  },

  // ==================================================================
  // 雾沼 40x30：南口 (20,29) → world；北端沉书塔塔基 Q(20,3)（封印叠在上面）
  // 东北角死胡同 (36~38, 2~4) 是支线「雾里的小莉」
  // ==================================================================
  c2_marsh: {
    name: '雾沼',
    bgm: 'marsh',
    tiles: [
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTWWWWWWWTTTTTTTTTTTTTTTT',
      'TTvvvvvvv~vvvv~v,WWWWWWWvvvvvvvvvvvvvvTT',
      'Tvvv.vTvvvvvvvTvvWWWQWWWvTvvvvvvvvvvvv"T',
      'T.vvv~vvvvvvvv,,TvvvvvvvvTv,vvTvv~vvvv"T',
      'T,.~vvTv~vTv,vv.~vvvvvvvv~TvvvT~~~~v,vvT',
      'Tv.vvv~~~~~vv.vv~vvvvvv,Tvvv~vv~~~~~v,~T',
      'Tvvv.~~~~~~~vvvvvvvvvv,v.~vvvvvv~~~TvvvT',
      'Tvvv~~~~~~~~~v~v~,T,v....vvvvv.Tv~vvvvvT',
      'T,.Tv~~~~~~~~T,Tv,vTv,vvvvvvTvvvvvvvv,vT',
      'Tvv.vv~~~~~,,vT,v.vvvvvvvvvvv,,.~vv~v,vT',
      'TTvv,vvv~,vv~,v,vvTv.vv~~vvv,v~vvvvvT.vT',
      'T~,vvvvTTTvTvvv,v,vvvvvvv,T~~~~~~~vvv,vT',
      'T,vvvv,vvvv.~v.Tvvvv,vvvTv~~~~~~~~bTvTTT',
      'Tvv~vv,vv~vvTvvTv~Tvvvbvv~~~~~~~~~b~~vvT',
      'Tvv,vv.vvTvTv.vvvvvvvvvbvvbbbbbbbbbTv,~T',
      'Tvv~.vvTv~v.vvvTvvvvvTvvvvv~~~~~~~vvvvvT',
      'Tvvvvv,~,v,vv.bvvvvvv~vv..~vvv~vvvvvT,vT',
      'Tvv~vvvvvvvvbvvvv,.vv,v.vvTvvTvTvTvvvT~T',
      'T~Tvv.v~v~~~~~b~vv~v~,vv,T~vvvv~v,.vvv~T',
      'Tvv~v~vv~~~~~~b~~vvvvvv,vvvvvTT~v,vv,vvT',
      'Tvvvvvvvv~~~~~b~T,vvvv.vv~..~v,vvv.vv.vT',
      'Tvvvvvv.T,vv~~vvvv,vvv,vvv~~~~~vvvv~v~vT',
      'Tvv~vvv~TvvvvvvvT,vvvv,.v~~~~~~~TvvvvvvT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
      'TTTTTTTTTTTTTTTTTTTTvTTTTTTTTTTTTTTTTTTT',
    ],
    encounter: { steps: 20, groups: ['c2_g_marsh1', 'c2_g_marsh2', 'c2_g_marsh3', 'c2_g_marsh4'] },
    safe: [[19, 24, 21, 29]],
    dark: false,
    events: [
      { id: 'to_world', type: 'warp', x: 20, y: 29, to: 'world', tx: 14, ty: 37, dir: 'down' },
      { id: 'to_tower', type: 'warp', x: 20, y: 3, to: 'c2_dungeon1', tx: 15, ty: 22, dir: 'up' },
      { id: 'seal', type: 'block', x: 20, y: 3, sprite: 'seal', hideIf: 'c2_seal_open', script: 'c2_tower_seal' },
      { id: 'enter', type: 'trigger', x: 20, y: 26, script: 'c2_marsh_enter', once: true },
      { id: 'save', type: 'save', x: 23, y: 5 },
      { id: 'lili', type: 'npc', x: 38, y: 3, sprite: 'child', dir: 'left', move: 'still', script: 'c2_talk_lili', showIf: 'c2_q_lostgirl_on', hideIf: 'c2_girl_found' },
      { id: 'c2_chest_m1', type: 'chest', x: 5, y: 14, item: 'hi_herb', qty: 2 },
      { id: 'c2_chest_m2', type: 'chest', x: 27, y: 6, item: 'voice_leaf', qty: 3 },
      { id: 'c2_chest_m3', type: 'chest', x: 36, y: 2, gold: 300 },
      { id: 'c2_chest_m4', type: 'chest', x: 2, y: 21, item: 'c2_mat_scale', qty: 1 },
    ],
  },

  // ==================================================================
  // 沉书塔 1F 泥淹回廊 30x24：入口门 (15,23)；上楼 <(14,1)
  // 谜题 A：房间内部 x12~16 / y5~8，闸门 (14,4)，巨石 (13,7) → 压力板 (15,7)，门口 (14,9)
  //   解法：站到巨石左侧 (12,7)，向右推两格。
  // ==================================================================
  c2_dungeon1: {
    name: '沉书塔 1F 泥淹回廊',
    bgm: 'marsh',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWW<WWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWEWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWEWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWEWWWWWWWWWWWWWWW',
      'WEEEEEEEEWWWEEEEEWWWEEEEEEEEEW',
      'WEkkEEkkEWWWEEEEEWWWEEEEEEkkEW',
      'WEEEEEEEEWWWEEEEEWWWEE~~EEEEEW',
      'WEvvEEEEEWWWEEEEEWWWEE~~EEEEEW',
      'WEEvEEEEEWWWWWEWWWWWEEEEEEEEEW',
      'WEEEEEEEEWWEEEEEEEEEEEEEEEEHEW',
      'WEEEEEEEEWWEEEEEEEWWEEEEEEEEEW',
      'WWWWEWWWWWWEEEEEEEWWWWWWWEWWWW',
      'WEEEEEEEEEEEHEEEHEEEEEEEEEEEEW',
      'WEHEEEEEEEEEEEEEEE~~~EEEEEEHEW',
      'WEEvvvvEEEEEEEEEEE~~~EEEEEEEEW',
      'WEEvvvvEEEEEEPEPEEEEEEEEEEEEEW',
      'WEEEEEEEEEEEEEEEEEEEEEvvvvvEEW',
      'WEEEEEEEE~~~EEEEEEEEEEvvvvvEEW',
      'WEEEEEEEE~~~EEEEEEEEEEvvvvvEEW',
      'WEkkEEEEEEEEEEEEEEEEEEEEEEEEEW',
      'WEEEEEEEEEEEEEEEEEEEEEEEEEkkEW',
      'WEEEEEEEEEEEEEEEEEEEEEEEEEEEEW',
      'WWWWWWWWWWWWWWWdWWWWWWWWWWWWWW',
    ],
    encounter: { steps: 22, groups: ['c2_g_t1_1', 'c2_g_t1_2', 'c2_g_t1_3', 'c2_g_t1_4'] },
    safe: [[12, 5, 16, 8]],
    dark: false,
    events: [
      { id: 'to_marsh', type: 'warp', x: 15, y: 23, to: 'c2_marsh', tx: 20, ty: 4, dir: 'down' },
      { id: 'to_2f', type: 'warp', x: 14, y: 1, to: 'c2_dungeon2', tx: 15, ty: 18, dir: 'up' },
      { id: 'save', type: 'save', x: 17, y: 21 },
      { id: 'gate', type: 'block', x: 14, y: 4, sprite: 'gate', hideIf: 'c2_p1' },
      { id: 'rock', type: 'boulder', x: 13, y: 7, fixedIf: 'c2_p1' },
      { id: 'plate', type: 'plate', x: 15, y: 7, flag: 'c2_p1', latch: true, script: 'c2_p1_on' },
      { id: 'c2_tip_boulder', type: 'trigger', x: 14, y: 9, script: 'c2_tip_boulder', once: true },
      { id: 'stele', type: 'stele', x: 14, y: 16, skill: 'veil', hero: 'mira' },
      { id: 'tip_stele_a', type: 'trigger', x: 13, y: 17, script: 'c2_tip_stele', once: true },
      { id: 'tip_stele_b', type: 'trigger', x: 14, y: 17, script: 'c2_tip_stele', once: true },
      { id: 'tip_stele_c', type: 'trigger', x: 15, y: 17, script: 'c2_tip_stele', once: true },
      { id: 'c2_chest_t1a', type: 'chest', x: 2, y: 10, item: 'tome_bolt', qty: 1 },
      { id: 'c2_chest_t1b', type: 'chest', x: 7, y: 5, item: 'c2_mat_scale', qty: 2 },
      { id: 'c2_chest_t1c', type: 'chest', x: 27, y: 5, item: 'c2_mat_bogwood', qty: 2 },
      { id: 'c2_chest_book1', type: 'chest', x: 28, y: 22, item: 'c2_book_1', qty: 1 },
      { id: 'c2_chest_t1d', type: 'chest', x: 1, y: 22, item: 'hi_herb', qty: 2 },
    ],
  },

  // ==================================================================
  // 沉书塔 2F 浸水书库 30x22（dark）：下楼 >(15,19)；上楼 <(25,2)
  // 谜题 B：中厅 x12~18 / y10~18，开关 S(15,12)
  //   西闸 (11,14) showIf c2_sluice；东闸 (19,14) hideIf c2_sluice；北闸 (15,9) hideIf c2_north_open
  //   西室：巨石 (5,13) → 板 (8,16)：从 (4,13) 向右推 3 格，再从 (8,12) 向下推 3 格
  //   东室：巨石 (24,12) → 板 (22,16)：从 (25,12) 向左推 2 格，再从 (22,11) 向下推 4 格
  //   赛弗林被困在西北角的墨池小室，墨封 (6,5)
  // ==================================================================
  c2_dungeon2: {
    name: '沉书塔 2F 浸水书库',
    bgm: 'marsh',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WW_kkkkkk____________kkk_<__WW',
      'WWeeeeee__________ee________WW',
      'WWe___ee__________ee________WW',
      'WWe_________________________WW',
      'WWe___ee__eee_______________WW',
      'WWeeeeee__eee_______________WW',
      'WW__________________________WW',
      'WWWWWWWWWWWWWWW_WWWWWWWWWWWWWW',
      'WWWWWWWWWWWW_k___k_WWWWWWWWWWW',
      'WWWkk______W_______W______kkWW',
      'WWW________W_______W________WW',
      'WWW________W_______W________WW',
      'WWW_________________________WW',
      'WWW________W_______W________WW',
      'WWW________W_______W_______~WW',
      'WWW______~~W_______W_______~WW',
      'WWWWWWWWWWWW_______WWWWWWWWWWW',
      'WWWWWWWWWWWWWWW>WWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    encounter: { steps: 22, groups: ['c2_g_t2_1', 'c2_g_t2_2', 'c2_g_t2_3', 'c2_g_t2_4'] },
    safe: [[12, 10, 18, 18]],
    dark: true,
    events: [
      { id: 'to_1f', type: 'warp', x: 15, y: 19, to: 'c2_dungeon1', tx: 14, ty: 2, dir: 'down' },
      { id: 'to_3f', type: 'warp', x: 25, y: 2, to: 'c2_dungeon3', tx: 12, ty: 17, dir: 'up' },
      { id: 'save', type: 'save', x: 13, y: 17 },
      { id: 'sluice', type: 'switch', x: 15, y: 12, flag: 'c2_sluice', script: 'c2_sluice_flip' },
      { id: 'gate_w', type: 'block', x: 11, y: 14, sprite: 'gate', showIf: 'c2_sluice' },
      { id: 'gate_e', type: 'block', x: 19, y: 14, sprite: 'gate', hideIf: 'c2_sluice' },
      { id: 'gate_n', type: 'block', x: 15, y: 9, sprite: 'gate', hideIf: 'c2_north_open' },
      // 门洞挡石（巨石不能被推进 trigger 格）
      { id: 'stop_w1', type: 'trigger', x: 11, y: 14, script: 'c2_noop', once: true },
      { id: 'stop_w2', type: 'trigger', x: 10, y: 14, script: 'c2_noop', once: true },
      { id: 'stop_e1', type: 'trigger', x: 19, y: 14, script: 'c2_noop', once: true },
      { id: 'stop_e2', type: 'trigger', x: 20, y: 14, script: 'c2_noop', once: true },
      { id: 'rock_w', type: 'boulder', x: 5, y: 13, fixedIf: 'c2_pw' },
      { id: 'plate_w', type: 'plate', x: 8, y: 16, flag: 'c2_pw', latch: true, script: 'c2_check_north' },
      { id: 'rock_e', type: 'boulder', x: 24, y: 12, fixedIf: 'c2_pe' },
      { id: 'plate_e', type: 'plate', x: 22, y: 16, flag: 'c2_pe', latch: true, script: 'c2_check_north' },
      { id: 'ink_seal', type: 'block', x: 6, y: 5, sprite: 'seal', hideIf: 'c2_severin_free', script: 'c2_severin_scene' },
      { id: 'severin', type: 'npc', x: 4, y: 5, sprite: 'severin', dir: 'right', move: 'still', script: 'c2_severin_scene', hideIf: 'c2_severin_free' },
      { id: 'c2_chest_t2a', type: 'chest', x: 27, y: 8, item: 'c2_mat_ink', qty: 3 },
      { id: 'c2_chest_book2', type: 'chest', x: 26, y: 16, item: 'c2_book_2', qty: 1 },
      { id: 'c2_chest_t2b', type: 'chest', x: 3, y: 17, item: 'ether_drop', qty: 2 },
      { id: 'c2_chest_t2c', type: 'chest', x: 2, y: 8, item: 'hi_herb', qty: 2 },
    ],
  },

  // ==================================================================
  // 沉书塔 3F 缄默之顶 25x20：下楼 >(12,18)；内门 (12,9)（守塔钥匙）；Boss 厅 x6~18 / y2~8
  // 隐藏小室：西侧走廊口 (4,14) 的巨石向左推三格，从 (2,13) 上去就是石碑「清心祷」
  // ==================================================================
  c2_dungeon3: {
    name: '沉书塔 3F 缄默之顶',
    bgm: 'marsh',
    tiles: [
      'WWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWW',
      'WWWWWWEEEEEPhPEEEEEWWWWWW',
      'WWWWWWEEkkEEtEEkkEEWWWWWW',
      'WWWWWWEEEEEEtEEEEEEWWWWWW',
      'WWWWWWEPEEEEtEEEEPEWWWWWW',
      'WWWWWWEEEEEEtEEEEEEWWWWWW',
      'WWWWWWEPEEEEtEEEEPEWWWWWW',
      'WWWWWWEEEEEEtEEEEEEWWWWWW',
      'WWWWWWWWWWWWEWWWWWWWWWWWW',
      'WWWWWEEEEEEEtEEEEEEEWWWWW',
      'WEEEWEkkEEEEtEEEEkkEWWWWW',
      'WEEEWEEEEEEEtEEEEEEEWEEkW',
      'WWEWWEEEEPEEtEEPEEEEWEEEW',
      'WEEEEEEEEEEEtEEEEEEEEEEEW',
      'WWWWWEPEEEEEtEEEEEPEWEEEW',
      'WWWWWEEEEEEEtEEEEEEEWEEEW',
      'WWWWWEEEEEEEtEEEEEEEWWWWW',
      'WWWWWWWWWWWW>WWWWWWWWWWWW',
      'WWWWWWWWWWWWWWWWWWWWWWWWW',
    ],
    encounter: { steps: 24, groups: ['c2_g_t3_1', 'c2_g_t3_2', 'c2_g_t3_3'] },
    safe: [[6, 2, 18, 9]],
    dark: false,
    events: [
      { id: 'to_2f', type: 'warp', x: 12, y: 18, to: 'c2_dungeon2', tx: 25, ty: 3, dir: 'down' },
      { id: 'save', type: 'save', x: 16, y: 12 },
      { id: 'rubble', type: 'boulder', x: 4, y: 14 },
      { id: 'stele', type: 'stele', x: 2, y: 11, skill: 'clarity', hero: 'mira' },
      { id: 'inner_door', type: 'block', x: 12, y: 9, sprite: 'seal', hideIf: 'c2_inner_open', script: 'c2_inner_door' },
      { id: 'pre_boss', type: 'trigger', x: 12, y: 8, script: 'c2_pre_boss', once: true },
      ...range(6, 18).map((x) => ({ id: 'boss_t' + x, type: 'trigger', x, y: 6, script: 'c2_boss_event', hideIf: 'c2_boss_down' })),
      { id: 'greycrown', type: 'npc', x: 12, y: 3, sprite: 'greycrown', dir: 'down', move: 'still', script: 'c2_after_boss', showIf: 'c2_boss_down', hideIf: 'c2_greycrown_met' },
      { id: 'c2_chest_t3a', type: 'chest', x: 10, y: 10, item: 'voice_leaf', qty: 3 },
      { id: 'c2_chest_book3', type: 'chest', x: 22, y: 12, item: 'c2_book_3', qty: 1 },
      { id: 'c2_chest_t3b', type: 'chest', x: 22, y: 16, gold: 800 },
      { id: 'c2_chest_t3c', type: 'chest', x: 1, y: 12, item: 'revive_feather', qty: 2 },
    ],
  },
};

// ==================================================================
// 数值（STORY 第 8 节）：本章 Lv8→16。雾沼 8~11、1F 11~13、2F 13~15、Boss 15。
// 参考：Lv12 塞拉斯 atk≈61（潮钢剑），def≈38（鲨皮甲），HP≈221；米拉 mag≈42，mdf≈44。
// 敌人 HP 250~600，经验 120~180/只；一场约 2~3 只 → 每场 ~370 经验（单人全额）。
// ==================================================================
const skills = {
  // 敌人技能
  c2_tongue:     { name: '舌缠',     mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,   anim: 'hit',   desc: '' },
  c2_scale_dust: { name: '鳞粉',     mp: 0, target: 'enemies', type: 'mag',  power: 50,  element: null,   anim: 'dark',  status: 'silence', chance: 0.3, desc: '' },
  c2_reed_fang:  { name: '毒牙',     mp: 0, target: 'enemy',   type: 'phys', power: 120, element: null,   anim: 'slash', status: 'poison', chance: 0.4, desc: '' },
  c2_gnaw_word:  { name: '啃字',     mp: 0, target: 'enemy',   type: 'mag',  power: 90,  element: null,   anim: 'dark',  status: 'silence', chance: 0.4, desc: '' },
  c2_type_press: { name: '重压',     mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,   anim: 'hit',   desc: '' },
  c2_ink_flame:  { name: '墨焰',     mp: 0, target: 'enemy',   type: 'mag',  power: 140, element: 'dark', anim: 'dark',  desc: '' },
  c2_flutter:    { name: '翻页',     mp: 0, target: 'enemy',   type: 'mag',  power: 60,  element: null,   anim: 'slash', status: 'silence', chance: 0.4, desc: '' },
  // Boss 缄墨书灵
  c2_ink_tide:   { name: '墨潮',     mp: 0, target: 'enemies', type: 'mag',  power: 95,  element: 'dark', anim: 'dark',  desc: '' },
  c2_hush_page:  { name: '缄默之页', mp: 0, target: 'enemies', type: 'mag',  power: 40,  element: null,   anim: 'dark',  status: 'silence', chance: 0.5, desc: '' },
  c2_bind_word:  { name: '封字',     mp: 0, target: 'enemy',   type: 'mag',  power: 150, element: null,   anim: 'dark',  status: 'silence', chance: 1.0, desc: '' },
  c2_paper_cut:  { name: '千页割',   mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,   anim: 'slash', desc: '' },
};

const items = {
  // ---- 关键道具 ----
  c2_seal_key:  { name: '备用钥匙', price: 0, type: 'key', desc: '赛弗林导师藏在研究室抽屉里的封印钥匙。' },
  c2_tower_key: { name: '守塔钥匙', price: 0, type: 'key', desc: '沉书塔顶层内门的钥匙。赛弗林交给艾琳的。' },
  c2_tide_core: { name: '潮心石',   price: 0, type: 'key', desc: '泛着潮蓝光芒的石头，可以代替星核点亮海灯。' },
  c2_book_1:    { name: '逾期的书·潮汐历法',   price: 0, type: 'key', desc: '一百年前借出的书。借书卡上盖着「塔内阅览」。' },
  c2_book_2:    { name: '逾期的书·星核与灯',   price: 0, type: 'key', desc: '一百年前借出的书。书页被水泡得发皱。' },
  c2_book_3:    { name: '逾期的书·守灯人名录', price: 0, type: 'key', desc: '一百年前借出的书。中间几页被墨涂掉了。' },
  // ---- 素材 ----
  c2_mat_scale:   { name: '潮鳞',   price: 30, type: 'material', desc: '青蓝色半透明的鱼鳞。锻造素材。' },
  c2_mat_bogwood: { name: '沼木心', price: 30, type: 'material', desc: '发黑的硬木芯，湿漉漉的。锻造素材。' },
  c2_mat_ink:     { name: '墨晶',   price: 40, type: 'material', desc: '墨水凝成的紫黑晶体。锻造素材。' },
  // ---- 武器（STORY 8.3 第 2 章列）----
  c2_tide_sword: { name: '潮钢剑',   price: 900, type: 'weapon', atk: 24, equip: ['silas'], desc: '港口铁匠用船锚钢打的剑，带着海水的蓝光。' },
  c2_tide_rod:   { name: '潮音杖',   price: 800, type: 'weapon', atk: 10, mag: 4, equip: ['mira'], desc: '杖头的海螺能听见潮声。魔力+4。' },
  c2_anchor_axe: { name: '锚斧',     price: 850, type: 'weapon', atk: 22, equip: ['bran'], desc: '用旧船锚改的斧子。布兰说「重心不错」。' },
  c2_ink_wand:   { name: '墨晶杖',   price: 1200, type: 'weapon', atk: 8, mag: 6, equip: ['eileen'], desc: '布兰用墨晶打的短杖。魔力+6。只能锻造。' },
  // ---- 防具 ----
  c2_shark_mail:   { name: '鲨皮甲',   price: 800, type: 'armor', def: 15, mdf: 5,  equip: ['silas'], desc: '鲨鱼皮鞣成的轻甲，不怕水。' },
  c2_scholar_robe: { name: '书院法袍', price: 750, type: 'armor', def: 9,  mdf: 14, equip: ['mira'], desc: '衣领缀着星形徽章的长袍。' },
  c2_tar_leather:  { name: '柏油皮甲', price: 850, type: 'armor', def: 17, mdf: 4,  equip: ['bran'], desc: '刷过柏油的厚皮甲，水手的最爱。' },
  c2_tide_cloak:   { name: '潮纹斗篷', price: 700, type: 'armor', def: 8,  mdf: 13, equip: ['eileen'], desc: '织着潮水纹样的深紫斗篷。' },
  // ---- 饰品（STORY 8.4）----
  c2_snakebone_charm: { name: '蛇骨护符', price: 600,  type: 'accessory', def: 2, immune: ['poison'],  desc: '苇影蛇骨磨成的护符。防止中毒，防御+2。' },
  c2_hush_earring:    { name: '静语耳坠', price: 1500, type: 'accessory', mdf: 4, immune: ['silence'], desc: '贝壳耳坠，戴着它嗓子不会被封住。防止沉默，魔防+4。' },
  c2_power_band:      { name: '力之腕环', price: 1000, type: 'accessory', atk: 6, desc: '潮鳞和沼木心编成的腕环。攻击+6。' },
};

// ==================================================================
// 敌人（STORY 4.6）
// ==================================================================
const enemies = {
  // 雾沼（Lv8~11）
  c2_bogfrog:   { name: '沼泥蛙', sprite: 'e_bogfrog', hp: 300, mp: 0, atk: 40, def: 22, mag: 15, mdf: 12, spd: 9,
                  exp: 120, gold: 60, drops: [['c2_mat_bogwood', 0.25]], weak: ['fire', 'thunder'], resist: [], skills: [['attack', 3], ['c2_tongue', 1]] },
  c2_fogmoth:   { name: '雾鳞蛾', sprite: 'e_fogmoth', hp: 240, mp: 0, atk: 30, def: 16, mag: 30, mdf: 20, spd: 14,
                  exp: 125, gold: 65, drops: [['voice_leaf', 0.3]], weak: ['fire'], resist: [], skills: [['attack', 2], ['c2_scale_dust', 2]] },
  c2_reedsnake: { name: '苇影蛇', sprite: 'e_reedsnake', hp: 260, mp: 0, atk: 42, def: 18, mag: 10, mdf: 14, spd: 20,
                  exp: 130, gold: 70, drops: [['c2_mat_scale', 0.25]], weak: ['ice'], resist: [], skills: [['attack', 2], ['c2_reed_fang', 1]] },
  // 沉书塔（Lv11~15）
  c2_bookworm:  { name: '蛀书蠹', sprite: 'e_bookworm', hp: 380, mp: 0, atk: 44, def: 26, mag: 40, mdf: 22, spd: 10,
                  exp: 145, gold: 85, drops: [['c2_mat_ink', 0.2]], weak: ['fire'], resist: [], skills: [['attack', 2], ['c2_gnaw_word', 1]] },
  c2_inkpuppet: { name: '活字傀儡', sprite: 'e_inkpuppet', hp: 520, mp: 0, atk: 52, def: 50, mag: 10, mdf: 18, spd: 8,
                  exp: 165, gold: 100, drops: [['c2_mat_ink', 0.3]], weak: ['thunder'], resist: ['ice'], skills: [['attack', 2], ['c2_type_press', 1]] },
  c2_inkghost:  { name: '浸墨幽魂', sprite: 'e_inkghost', hp: 450, mp: 0, atk: 30, def: 30, mag: 52, mdf: 36, spd: 13,
                  exp: 175, gold: 110, drops: [['ether_drop', 0.2]], weak: ['holy', 'fire'], resist: ['dark'], immune: ['poison'], skills: [['attack', 1], ['c2_ink_flame', 2]] },
  // Boss 战
  c2_flypage:   { name: '飞页', sprite: 'e_flypage', hp: 500, mp: 0, atk: 40, def: 30, mag: 45, mdf: 30, spd: 16,
                  exp: 150, gold: 60, drops: [], weak: ['fire'], resist: [], skills: [['attack', 2], ['c2_flutter', 1]] },
  // 缄墨书灵：教学点是沉默 + 元素共鸣（艾琳连放火系三次叠满）。
  // 实测（tools/play_ch2.js 的战斗机器人，Lv15 本章商店装备）：原案 HP7000 / 墨潮110 / 千页割170 胜率约 55%、120 秒以上；
  // 下调为 HP6000 / 95 / 160 后 10 战全胜、约 100~115 秒（会用共鸣和醒言叶的玩家会更快）。
  c2_tome_boss: { name: '缄墨书灵', sprite: 'boss_tome', hp: 6000, mp: 0, atk: 55, def: 45, mag: 60, mdf: 40, spd: 14,
                  exp: 2500, gold: 1500, drops: [], weak: ['fire'], resist: ['dark', 'ice'], immune: ['poison', 'silence'], boss: true,
                  skills: [['attack', 2], ['c2_ink_tide', 2], ['c2_hush_page', 2], ['c2_bind_word', 1], ['c2_paper_cut', 2]] },
};

const groups = {
  c2_g_marsh1: { enemies: ['c2_bogfrog', 'c2_bogfrog'], bg: 'marsh' },
  c2_g_marsh2: { enemies: ['c2_fogmoth', 'c2_reedsnake'], bg: 'marsh' },
  c2_g_marsh3: { enemies: ['c2_bogfrog', 'c2_fogmoth', 'c2_bogfrog'], bg: 'marsh' },
  c2_g_marsh4: { enemies: ['c2_reedsnake', 'c2_fogmoth', 'c2_reedsnake'], bg: 'marsh' },
  c2_g_t1_1: { enemies: ['c2_bookworm', 'c2_fogmoth'], bg: 'library' },
  c2_g_t1_2: { enemies: ['c2_inkpuppet', 'c2_fogmoth'], bg: 'library' },
  c2_g_t1_3: { enemies: ['c2_bookworm', 'c2_bookworm'], bg: 'library' },
  c2_g_t1_4: { enemies: ['c2_fogmoth', 'c2_bookworm', 'c2_fogmoth'], bg: 'library' },
  c2_g_t2_1: { enemies: ['c2_inkghost', 'c2_bookworm'], bg: 'library' },
  c2_g_t2_2: { enemies: ['c2_inkpuppet', 'c2_inkpuppet'], bg: 'library' },
  c2_g_t2_3: { enemies: ['c2_inkghost', 'c2_inkghost'], bg: 'library' },
  c2_g_t2_4: { enemies: ['c2_bookworm', 'c2_inkpuppet', 'c2_bookworm'], bg: 'library' },
  c2_g_t3_1: { enemies: ['c2_inkghost', 'c2_inkpuppet'], bg: 'library' },
  c2_g_t3_2: { enemies: ['c2_inkghost', 'c2_bookworm', 'c2_inkghost'], bg: 'library' },
  c2_g_t3_3: { enemies: ['c2_inkpuppet', 'c2_inkghost', 'c2_inkpuppet'], bg: 'library' },
  c2_g_boss: { enemies: ['c2_flypage', 'c2_tome_boss', 'c2_flypage'], bg: 'library', bgm: 'boss2' },
};

const shops = {
  c2_items: ['herb', 'hi_herb', 'ether_drop', 'antidote', 'voice_leaf', 'revive_feather', 'holy_water', 'repel_incense'],
  c2_arms: ['c2_tide_sword', 'c2_tide_rod', 'c2_anchor_axe', 'c2_shark_mail', 'c2_scholar_robe', 'c2_tar_leather', 'c2_tide_cloak', 'c2_snakebone_charm'],
  c2_books: ['tome_sleepmist', 'ether_drop', 'c2_hush_earring'],
};

const recipes = {
  c2_r_power_band: { result: 'c2_power_band', materials: { c2_mat_scale: 3, c2_mat_bogwood: 2 }, gold: 300 },
  c2_r_ink_wand: { result: 'c2_ink_wand', materials: { c2_mat_ink: 3, c2_mat_bogwood: 1 }, gold: 400 },
};

const quests = {
  c2_q_lostgirl: { name: '雾里的小莉', giver: '码头的渔妇', desc: '女儿小莉追着萤火虫跑进了雾沼。她喜欢往东北边的芦苇丛里钻。', start: 'c2_q_lostgirl_on', done: 'c2_q_lostgirl_done', reward: '静语耳坠、300 金币' },
  c2_q_books: { name: '逾期的三本书', giver: '书院管理员', desc: '一百年前借出的三本书还在沉书塔里，每层各有一本。', start: 'c2_q_books_on', done: 'c2_q_books_done', reward: '魔导书·眠雾、力之腕环' },
};

// STORY 2.3 定死的说话人 id：severin、lightkeeper、captain、dean；其余加 c2_ 前缀
const speakers = {
  severin: { name: '赛弗林导师', portrait: 'severin' },
  lightkeeper: { name: '老海德', portrait: 'lightkeeper' },
  captain: { name: '杜朗港务长' },
  dean: { name: '霍尔姆院长' },
  c2_librarian: { name: '书院管理员' },
  c2_student: { name: '书院学生' },
  c2_sailor: { name: '水手' },
  c2_fisher: { name: '渔妇' },
  c2_lili: { name: '小莉' },
  c2_child: { name: '港口的孩子' },
  c2_smith: { name: '铁锚铺老板' },
  c2_nun: { name: '港口修女' },
  c2_villager: { name: '港口居民' },
  c2_tome: { name: '缄墨书灵' },
};

// ==================================================================
// 脚本
// ==================================================================
const scripts = {
  c2_noop: [],

  // ---------------- C2-1 开场（scripts.js relight 末尾 goto 到这里） ----------------
  c2_start: [
    ['chapter', 2, '沉默的书页'],
    ['warp', 'home', 6, 5, 'up'],
    ['bgm', 'village'],
    ['say', 'sys', '——第二天清晨。'],
    ['say', 'keeper', '……哟，塞拉斯。\n别瞪着我，我又不是鬼。'],
    ['say', 'silas', '老爹！你能坐起来了？'],
    ['say', 'keeper', '半盏灯，撑到初雪应该没问题。\n剩下的，就看你们了。'],
    ['say', 'mira', '烧退了呢……可是不许逞强，\n喝完药再躺回去。'],
    ['say', 'keeper', '躺了这么多天，骨头都要生锈了。'],
    ['say', 'bran', '哈，跟我那把旧斧子一个毛病。'],
    ['say', 'sys', '柜子上放着一把孩童用的小木剑。\n剑柄被摸得发亮。'],
    ['say', 'silas', '老爹，那把小木剑……\n是我小时候玩的吗？我怎么不记得。'],
    ['say', 'keeper', '……不。那是……\n很久以前的东西了。'],
    ['wait', 30],
    ['say', 'keeper', '说正事。星核的事，\n去问东边潮鸣港的群星书院。'],
    ['say', 'keeper', '那群书呆子研究星核一百年了，\n总该知道点什么。'],
    ['say', 'keeper', '……还有。星冠城那边，别去。'],
    ['say', 'silas', '星冠城？为什么？'],
    ['say', 'keeper', '老头子的唠叨罢了。\n去吧，趁天还早。'],
    ['warp', 'village', 15, 11, 'up'],
    ['say', 'apprentice', '师父——！塞拉斯哥！米拉姐！\n等、等一下！'],
    ['say', 'apprentice', '魔像胸口那块黑石头碎了以后，\n我在碎渣里捡到了这个。'],
    ['say', 'sys', '托宾摊开手心。是一圈发黑的铁环，\n内侧刻着一把锤子和一颗七芒星。'],
    ['say', 'bran', '……！'],
    ['say', 'mira', '布兰先生？你的脸色……'],
    ['say', 'bran', '……这记号，我认得。'],
    ['say', 'silas', '是谁的？'],
    ['say', 'bran', '以后再说。\n托宾，这东西收好，别给别人看。'],
    ['set', 'bran_mark_seen'],
    ['say', 'apprentice', '师父要走了吗？那我也——'],
    ['say', 'bran', '你留下看铺子。\n村里的锅碗瓢盆还等着补呢。'],
    ['say', 'apprentice', '……是！我把炉火烧得旺旺的，\n等师父回来！'],
    ['say', 'bran', '对了。东边山口那块挡路的大石头，\n我今早顺手劈开了。'],
    ['say', 'silas', '……顺手？'],
    ['say', 'mira', '难怪天没亮就听见「咚咚」的声音。\n我还以为是打雷。'],
    ['tip', '塞拉斯的誓约槽：受到伤害或攻击命中时积累，蓄满后指令中会出现「誓约」，不消耗 MP 释放强力技能。'],
    ['set', 'c2_started'],
    ['notice', '晨风原野东侧的山口，通往外面的世界。'],
  ],
  c2_field_rock: [
    ['say', 'sys', '一块巨石挡住了东边的山口。'],
  ],

  // ---------------- C2-2 大地图 ----------------
  c2_tip_world: [
    ['tip', '这里是大地图。走到城镇或迷宫的图标上即可进入。大地图上不会遇到魔物。'],
  ],
  c2_enter_morning: [
    ['warp', 'field', 38, 11, 'left'],
  ],
  c2_enter_marsh: [
    ['warp', 'c2_marsh', 20, 28, 'up'],
  ],
  c2_enter_port: [
    ['warp', 'c2_town', 1, 13, 'right'],
    ['ifnot', 'c2_arrived', 'c2_port_arrive'],
  ],
  c2_north_ice: [
    ['say', 'sys', '浮冰封住了海岸。'],
  ],
  c2_pass_sealed: [
    ['say', 'sys', '灰色的雾墙挡住了山口。\n伸手进去，指尖冷得发麻。'],
  ],

  // ---------------- C2-3 进港 ----------------
  c2_port_arrive: [
    ['say', 'sys', '浓雾从海面漫上石板路。\n港口静得出奇，连海鸥都不叫。'],
    ['say', 'mira', '好大的雾……\n这里就是潮鸣港？'],
    ['say', 'bran', '船全拴在码头上。\n这么好的风，没人出海？'],
    ['say', 'c2_sailor', '出海？海灯灭了十天了，\n雾里已经撞沉了两条船。'],
    ['say', 'c2_sailor', '前两天夜里，我还看见几个灰衣人\n划着小船往西边的沼泽去了。'],
    ['say', 'silas', '灰衣人……'],
    ['say', 'silas', '先去北边的书院吧。\n老爹说，那里的人懂星核。'],
    ['set', 'c2_arrived'],
  ],

  // ---------------- C2-4 / C2-5 书院：艾琳 ----------------
  c2_academy_scene: [
    ['if', 'c2_met_eileen', 'c2_noop'],
    ['set', 'c2_met_eileen'],
    ['say', 'eileen', '赛弗林导师进塔已经七天了！\n七天！'],
    ['say', 'dean', '艾琳，沉书塔封了一百年。\n书院不会再派人去送死。'],
    ['say', 'eileen', '所以就派我一个人。\n我不算「人」，是吧？'],
    ['say', 'dean', '我不是那个意思……\n总之，申请驳回。'],
    ['say', 'eileen', '第三次驳回。按这个速度，\n等您批准，导师已经是标本了。'],
    ['say', 'dean', '艾琳！'],
    ['say', 'eileen', '……嗯？'],
    ['say', 'eileen', '你们身上，有星核的味道。'],
    ['say', 'silas', '味道？星核还有味道？'],
    ['say', 'eileen', '比喻。是共鸣。\n你们一进门，我的书就在发烫。'],
    ['say', 'mira', '我们从晨风村来。村里的星灯被人弄熄了，\n只拿回了半块星核。'],
    ['say', 'silas', '还有一个叫「灰冕」的人。\n我们想知道他到底想干什么。'],
    ['say', 'dean', '灰、灰冕……！\n书院里不谈这个名字。请回吧。'],
    ['say', 'eileen', '……出来说。'],
    ['wait', 20],
    ['say', 'eileen', '我叫艾琳，群星书院的研究员。\n导师赛弗林七天前进了沉书塔。'],
    ['say', 'eileen', '塔在西边的雾沼里，入口有封印。\n钥匙在我这儿——导师的备用钥匙。'],
    ['say', 'bran', '那你还等什么？'],
    ['say', 'eileen', '等一面盾牌。\n我是学者，不是盾牌。'],
    ['say', 'eileen', '交易：我带你们解开封印，\n你们帮我把导师找回来。'],
    ['say', 'eileen', '塔里的书，说不定写着\n你们想知道的事。'],
    ['say', 'silas', '成交。'],
    ['say', 'mira', '塞拉斯，你都不多问一句——'],
    ['say', 'silas', '她要救人，我们要答案。\n还要问什么？'],
    ['say', 'eileen', '……头脑简单。\n不过效率很高，我喜欢。'],
    ['say', 'bran', '哈哈！这丫头嘴上可不饶人。'],
    ['say', 'eileen', '丫头？我十九岁。\n按矮人的寿命折算，我比你成熟。'],
    ['say', 'bran', '……这是什么算法？'],
    ['join', 'eileen'],
    ['set', 'eileen_joined'],
    ['item', 'c2_seal_key', 1],
    ['tip', '艾琳的魔法来自魔导书：在「物品」中使用魔导书即可学会新魔法。'],
    ['tip', '元素共鸣：连续施放同一属性的魔法，每层威力 +20%，最多叠 3 层。换属性后层数重置。'],
    ['say', 'eileen', '出发之前，先陪我去一趟海灯。\n东边海角上。……我外公在那里。'],
  ],
  c2_talk_dean: [
    ['if', 'c2_done', 'c2_dean_after'],
    ['ifnot', 'eileen_joined', 'c2_academy_scene'],
    ['say', 'dean', '艾琳就……拜托你们了。\n那孩子什么事都一个人扛。'],
    ['say', 'eileen', '院长，我听得见。'],
    ['say', 'dean', '……我就是说给你听的。'],
  ],
  c2_dean_after: [
    ['say', 'dean', '海灯亮了，赛弗林也回来了。\n……书院欠你们一个人情。'],
    ['say', 'dean', '至于「灯契」那两个字……\n我老了，有些书，不敢翻。'],
  ],
  c2_talk_librarian: [
    ['say', 'c2_librarian', '这里是借阅处。\n要买点什么，还是……'],
    ['choice', '要做什么？', [['买东西', 'c2_books_shop'], ['逾期的书', 'c2_books_quest'], ['没事', null]]],
  ],
  c2_books_shop: [
    ['shop', 'c2_books'],
  ],
  c2_books_quest: [
    ['if', 'c2_q_books_done', 'c2_books_thanks'],
    ['if', 'c2_q_books_on', 'c2_books_check'],
    ['say', 'c2_librarian', '唉……沉书塔沉下去之前，\n有三本书被借走了，一直没还。'],
    ['say', 'c2_librarian', '逾期……一百年了。\n借书卡上写着「塔内阅览」。'],
    ['say', 'c2_librarian', '也就是说，书还在塔里。\n要是碰到了，帮我带回来好吗？'],
    ['say', 'eileen', '一百年的逾期罚金，按书院的规定，\n够买下半个港口了。'],
    ['say', 'c2_librarian', '罚、罚金就免了！\n借书的人早就不在了……'],
    ['set', 'c2_q_books_on'],
    ['tip', '接受的委托会记录在菜单的「任务」里。'],
  ],
  c2_books_check: [
    ['ifitem', 'c2_book_1', 1, 'c2_books_check2'],
    ['goto', 'c2_books_missing'],
  ],
  c2_books_check2: [
    ['ifitem', 'c2_book_2', 1, 'c2_books_check3'],
    ['goto', 'c2_books_missing'],
  ],
  c2_books_check3: [
    ['ifitem', 'c2_book_3', 1, 'c2_books_done'],
    ['goto', 'c2_books_missing'],
  ],
  c2_books_missing: [
    ['say', 'c2_librarian', '三本书，塔里每一层各一本。\n不急，都等了一百年了。'],
  ],
  c2_books_done: [
    ['say', 'c2_librarian', '三本都在！「潮汐历法」\n「星核与灯」「守灯人名录」……'],
    ['item', 'c2_book_1', -1, 1],
    ['item', 'c2_book_2', -1, 1],
    ['item', 'c2_book_3', -1, 1],
    ['say', 'c2_librarian', '奇怪。「守灯人名录」中间\n有几页被墨涂掉了。'],
    ['say', 'eileen', '……又是被抹掉的页。'],
    ['say', 'c2_librarian', '总之谢谢你们！这是书院的谢礼，\n本来是要卖钱的，别告诉院长。'],
    ['item', 'tome_sleepmist', 1],
    ['item', 'c2_power_band', 1],
    ['set', 'c2_q_books_done'],
    ['tip', '饰品栏：每人可以装备一件饰品。部分饰品能完全防止某种状态异常。'],
  ],
  c2_books_thanks: [
    ['say', 'c2_librarian', '书已经修补好，放回书架了。\n这次，谁也别想再借出塔去。'],
  ],
  c2_talk_student1: [
    ['say', 'c2_student', '以前书院有个叫洛温的学长，\n什么书看一遍就记住。'],
    ['say', 'c2_student', '三年前，他突然就不见了。\n连一张字条都没留。'],
  ],
  c2_talk_student2: [
    ['if', 'eileen_joined', 'c2_student2_b'],
    ['say', 'c2_student', '艾琳前辈又跟院长吵起来了。\n这个月第三次了。'],
  ],
  c2_student2_b: [
    ['say', 'c2_student', '听说洛温学长以前带过艾琳前辈。\n那时候前辈可乖了，跟在后面抄笔记。'],
    ['say', 'eileen', '……我听得见。'],
    ['say', 'c2_student', '哇啊！前、前辈好！'],
  ],
  c2_talk_severin: [
    ['if', 'c2_done', 'c2_severin_after'],
    ['say', 'severin', '我回来翻书了。「灯契」……\n一定还有哪一页没被抹干净。'],
    ['say', 'severin', '艾琳，塔顶就交给你们了。\n记住：书灵怕火。'],
  ],
  c2_severin_after: [
    ['say', 'severin', '缄墨散了，被抹掉的字\n却没有回来。……奇怪的墨。'],
    ['say', 'severin', '艾琳，跟他们走吧。\n书院的书，等你回来再一起读。'],
  ],
  c2_shelf: [
    ['say', 'sys', '「星核概论」「灯的历史」「坠星考」……\n书脊上落满了灰。'],
  ],

  // ---------------- C2-6 海灯：老海德 ----------------
  c2_talk_heid: [
    ['if', 'c2_done', 'c2_heid_after'],
    ['if', 'c2_met_heid', 'c2_heid_again'],
    ['if', 'eileen_joined', 'c2_heid_scene'],
    ['say', 'sys', '白发的老人躺在床上，烧得迷迷糊糊。\n嘴里一直念着「灯」。'],
  ],
  c2_heid_scene: [
    ['if', 'c2_met_heid', 'c2_noop'],
    ['bgm', 'eileen'],
    ['say', 'eileen', '外公。我来了。'],
    ['say', 'lightkeeper', '……艾琳？咳……\n又熬夜了吧，马尾都扎歪了。'],
    ['say', 'eileen', '没有。……好吧，有一点。'],
    ['say', 'lightkeeper', '灯……灯还亮着吗……'],
    ['say', 'lightkeeper', '守灯人守了一辈子灯……\n灯一灭，人也……咳……'],
    ['say', 'silas', '（这句话……\n老爹也说过。一字不差。）'],
    ['say', 'mira', '……塞拉斯。'],
    ['say', 'eileen', '海灯灭的那天，他就倒下了。\n和我母亲那时候……一样。'],
    ['say', 'eileen', '我九岁那年，母亲是海灯的守灯人。\n她得了「灯病」，三天就走了。'],
    ['say', 'eileen', '谁也说不清病因。\n所以我进了书院。我想知道答案。'],
    ['say', 'mira', '艾琳……'],
    ['say', 'eileen', '别用那种表情看我。\n我说这些，不是为了让谁同情。'],
    ['say', 'eileen', '我是说——这不是巧合。\n灯和人之间，有什么东西连着。'],
    ['say', 'bran', '……'],
    ['say', 'lightkeeper', '艾琳……去吧。外公还撑得住。\n……带上围巾，沼泽冷。'],
    ['say', 'eileen', '……嗯。'],
    ['say', 'bran', '放心吧，老爷子。\n这丫头冻着了，我把胡子借她围。'],
    ['say', 'eileen', '……谢谢，不用了。'],
    ['set', 'c2_met_heid'],
    ['bgm', 'port'],
    ['notice', '沉书塔在西边雾沼的深处。'],
  ],
  c2_heid_again: [
    ['say', 'lightkeeper', '……咳。艾琳的围巾……\n带上了吗……'],
  ],
  c2_heid_after: [
    ['say', 'lightkeeper', '头不疼了，饭也吃得下了。\n艾琳那孩子……就拜托你们了。'],
    ['say', 'lightkeeper', '她嘴硬，心软。\n跟她母亲一模一样。'],
  ],
  c2_lamp_check: [
    ['if', 'c2_lamp_lit', 'c2_lamp_glow'],
    ['say', 'sys', '熄灭的海灯。\n巨大的灯罩里落满了灰。'],
  ],
  c2_lamp_glow: [
    ['say', 'sys', '海灯安静地亮着，\n青蓝色的光一直铺到海面上。'],
  ],

  // ---------------- C2-7 铁锚铺铁砧：锻造 ----------------
  c2_anvil: [
    ['if', 'c2_forge_intro', 'c2_anvil_forge'],
    ['ifnot', 'eileen_joined', 'c2_anvil_look'],
    ['say', 'c2_smith', '那铁砧？用吧用吧。\n海灯灭了以后，没人来修船了。'],
    ['say', 'bran', '好砧子。……就是缺个\n像样的锤子手。'],
    ['say', 'eileen', '你说的「像样」，\n是指你自己吧。'],
    ['say', 'bran', '不然呢？'],
    ['set', 'c2_forge_intro'],
    ['tip', '锻造：布兰在队伍中时，可以在铁砧用素材和金币打造商店买不到的装备。素材主要来自魔物掉落。'],
    ['goto', 'c2_anvil_forge'],
  ],
  c2_anvil_look: [
    ['say', 'sys', '铁锚铺门口的铁砧。\n砧面被锤得锃亮。'],
    ['ifnot', 'c2_arrived', 'c2_noop'],
    ['goto', 'c2_anvil_forge'],
  ],
  c2_anvil_forge: [
    ['forge'],
  ],

  // ---------------- 港口 NPC ----------------
  c2_shop_items: [
    ['say', 'merchant', '欢迎光临。醒言叶到货了，\n听说雾沼里有让人哑掉的飞蛾。'],
    ['shop', 'c2_items'],
  ],
  c2_shop_arms: [
    ['say', 'c2_smith', '铁锚铺，修船打铁卖兵器。\n灯灭以后，就只剩卖兵器了。'],
    ['tip', '饰品栏：每人可以装备一件饰品。部分饰品能完全防止某种状态异常。'],
    ['shop', 'c2_arms'],
  ],
  c2_inn: [
    ['say', 'innkeeper', '欢迎来到海鸥亭。住一晚四十金币。\n雾大，被子给你们多加一床。'],
    ['inn', 40],
  ],
  c2_inn_table: [
    ['say', 'sys', '桌上摆着几杯没喝完的麦酒。\n水手们都没心思喝了。'],
  ],
  c2_talk_sailor: [
    ['if', 'c2_done', 'c2_sailor_after'],
    ['say', 'c2_sailor', '那些灰衣人划船的样子很怪，\n一点声音都没有。像鬼一样。'],
  ],
  c2_sailor_after: [
    ['say', 'c2_sailor', '雾散了！今晚就出海！\n……先睡一觉再说。'],
  ],
  c2_talk_sailor2: [
    ['say', 'c2_sailor', '没有海灯，雾里连自家的船头都看不见。\n我在这儿喝了三天闷酒了。'],
  ],
  c2_talk_captain: [
    ['if', 'c2_done', 'c2_captain_after'],
    ['say', 'captain', '我是港务长杜朗。\n海灯不亮，港口一条船也不许出。'],
    ['say', 'captain', '不是我心狠。\n雾里撞沉的船，我已经捞了两条了。'],
  ],
  c2_captain_after: [
    ['say', 'captain', '海灯亮了。\n……谢了，年轻人。'],
    ['say', 'captain', '港口欠你们的，我杜朗记着。\n哪天你们要出海，来找我。'],
  ],
  c2_talk_child: [
    ['if', 'c2_done', 'c2_child_after'],
    ['say', 'c2_child', '海灯是港口的眼睛。\n眼睛闭上了，船就找不到家了。'],
  ],
  c2_child_after: [
    ['say', 'c2_child', '海灯睁开眼睛了！\n我爸爸的船今晚就能回来！'],
  ],
  c2_talk_vm_road: [
    ['say', 'c2_villager', '书院的老学究们整天关着门看书。\n灯灭了，他们也只会翻书。'],
  ],
  c2_talk_nun: [
    ['say', 'c2_nun', '愿灯冠院的星光护佑你们。\n来，让我为你们祈祷。'],
    ['heal'],
    ['say', 'sys', '全员的体力和魔力都恢复了。'],
    ['say', 'c2_nun', '灯冠院的大人们一定会派人来的。\n……我们只要等着就好。'],
  ],
  c2_shrine: [
    ['say', 'sys', '海边的小祭坛。供着一盏没有点亮的油灯\n和几只风干的海星。'],
  ],
  c2_sign_port: [
    ['say', 'sys', '「潮鸣港」\n北：群星书院　东：海灯　南：码头'],
  ],
  c2_well: [
    ['say', 'sys', '井水有一点咸味。'],
  ],

  // ---------------- 支线：雾里的小莉 ----------------
  c2_talk_fisher: [
    ['if', 'c2_q_lostgirl_done', 'c2_fisher_thanks'],
    ['if', 'c2_girl_found', 'c2_fisher_reward'],
    ['if', 'c2_q_lostgirl_on', 'c2_fisher_wait'],
    ['say', 'c2_fisher', '求求你们……我女儿小莉追着萤火虫\n跑进了雾沼，到现在都没回来！'],
    ['say', 'c2_fisher', '她最喜欢往东北边的芦苇丛里钻……'],
    ['say', 'silas', '交给我们。'],
    ['set', 'c2_q_lostgirl_on'],
    ['tip', '接受的委托会记录在菜单的「任务」里。'],
  ],
  c2_fisher_wait: [
    ['say', 'c2_fisher', '雾沼东北边的芦苇丛……\n求你们了。'],
  ],
  c2_fisher_reward: [
    ['say', 'c2_lili', '妈妈！大胡子叔叔的肩膀可高了！'],
    ['say', 'c2_fisher', '小莉……！谢谢你们，谢谢……'],
    ['say', 'c2_fisher', '这对耳坠是我娘传下来的。戴着它，\n再大的雾也压不住嗓子。'],
    ['item', 'c2_hush_earring', 1],
    ['gold', 300],
    ['set', 'c2_q_lostgirl_done'],
    ['tip', '饰品栏：每人可以装备一件饰品。部分饰品能完全防止某种状态异常。'],
  ],
  c2_fisher_thanks: [
    ['say', 'c2_fisher', '小莉现在一步都不肯离开我。\n……这样也好。'],
  ],
  c2_talk_lili: [
    ['say', 'c2_lili', '……呜……萤火虫，飞走了……'],
    ['say', 'mira', '你就是小莉吧？\n你妈妈在码头等你呢。'],
    ['say', 'c2_lili', '姐姐……我走不动了，\n腿陷进泥里了……'],
    ['say', 'bran', '来，上来。矮人的肩膀，\n可是全港口最稳的座位。'],
    ['say', 'c2_lili', '……哇，好高！'],
    ['set', 'c2_girl_found'],
    ['say', 'sys', '一行人把小莉送到了雾沼的出口。\n她一路都在数布兰的胡子辫。'],
  ],
  c2_talk_lili_home: [
    ['say', 'c2_lili', '大胡子叔叔，你的胡子辫\n一共有十二根！我数过了！'],
    ['say', 'bran', '……是十三根。'],
  ],

  // ---------------- C2-8 雾沼 ----------------
  c2_marsh_enter: [
    ['ifnot', 'eileen_joined', 'c2_marsh_enter_solo'],
    ['say', 'eileen', '注意。这片沼泽里有雾鳞蛾，\n吸进它的鳞粉，嗓子就发不出声。'],
    ['say', 'mira', '发不出声……那祈祷也……'],
    ['say', 'eileen', '对。被「沉默」了，你和我\n就只是两个拿着棍子的普通人。'],
    ['say', 'bran', '那正好，我从来不用咏唱。'],
    ['say', 'eileen', '所以你是全队最不怕沉默的人。\n恭喜，这是我第一次夸你。'],
    ['tip', '沉默：不能使用魔法类技能。醒言叶可以解除，战斗结束后也会自动解除。'],
  ],
  c2_marsh_enter_solo: [
    ['say', 'mira', '雾好浓……\n听说这里有让人发不出声的飞蛾。'],
    ['tip', '沉默：不能使用魔法类技能。醒言叶可以解除，战斗结束后也会自动解除。'],
  ],
  c2_tower_seal: [
    ['ifnot', 'eileen_joined', 'c2_seal_locked'],
    ['ifnot', 'c2_met_heid', 'c2_seal_heid_first'],
    ['say', 'sys', '沉在泥里的旧塔基上，\n浮着一圈淡紫色的符文。'],
    ['say', 'eileen', '导师的钥匙……封印还是温的。\n最近有人开过它。'],
    ['say', 'sys', '艾琳把钥匙按进封印的凹槽。\n符文一个接一个地熄灭了。'],
    ['se', 'holy'],
    ['flash', '#c0a0ff'],
    ['set', 'c2_seal_open'],
    ['say', 'eileen', '进去之后跟紧我。\n……我是说，我跟紧你们。'],
  ],
  c2_seal_locked: [
    ['say', 'sys', '沉在泥里的旧塔基上浮着一圈符文。\n怎么推都纹丝不动。'],
  ],
  c2_seal_heid_first: [
    ['say', 'eileen', '……先去海灯。拜托。\n进了塔，我不知道什么时候能出来。'],
  ],

  // ---------------- C2-9 沉书塔 1F ----------------
  c2_tip_boulder: [
    ['say', 'bran', '这块石头底下压着东西。\n地上那块板子，看着像机关。'],
    ['tip', '朝巨石方向走就能推动它。推错了的话，离开这张地图再回来，巨石就会复位。'],
  ],
  c2_p1_on: [
    ['se', 'ok'],
    ['notice', '远处传来闸门升起的声音。'],
  ],
  c2_tip_stele: [
    ['tip', '星图石碑：调查后米拉能读出刻在上面的祷文，学会新技能。注意角落里的石碑。'],
  ],

  // ---------------- C2-10 沉书塔 2F ----------------
  c2_sluice_flip: [
    ['se', 'ok'],
    ['tip', '开关可以反复拨动。观察哪些闸门会随之打开或关闭。'],
  ],
  c2_check_north: [
    ['ifnot', 'c2_pw', 'c2_noop'],
    ['ifnot', 'c2_pe', 'c2_noop'],
    ['set', 'c2_north_open'],
    ['shake', 20],
    ['notice', '北侧的水闸升起了。'],
  ],
  c2_severin_scene: [
    ['if', 'c2_severin_free', 'c2_noop'],
    ['say', 'eileen', '导师！'],
    ['say', 'severin', '……艾琳？咳，咳。\n先别过来，这墨会咬人。'],
    ['say', 'eileen', '我带了人。还有您的备用钥匙。\n……您说过不许我碰的那把。'],
    ['say', 'severin', '哈……我就知道\n你会翻我的抽屉。'],
    ['say', 'sys', '布兰抡起斧子劈向墨色的封膜。\n墨汁「嘶」地缩回了池子里。'],
    ['shake', 12],
    ['say', 'severin', '好斧子。我被困了七天，\n全靠嚼书页上的糨糊撑着。'],
    ['say', 'bran', '……书院的伙食这么差？'],
    ['say', 'severin', '说正事。七天前，\n有个穿黑袍的人来过这里。'],
    ['say', 'severin', '他什么都没拿。只是往缄墨里\n按进了一块黑石，然后问我——'],
    ['say', 'severin', '「书院还有没有人\n记得『灯契』这个词。」'],
    ['say', 'mira', '灯契？'],
    ['say', 'severin', '守灯人与灯订立的契约。\n一个很古老的词。'],
    ['say', 'severin', '可书院里每一本写过它的书，\n那一页都被抹掉了。'],
    ['say', 'eileen', '被谁？'],
    ['say', 'severin', '不知道。我只知道，抹掉它的墨，\n和塔顶那本「缄墨书」是同一种。'],
    ['say', 'severin', '塔顶的内门要用守塔钥匙。拿着。\n……艾琳，别逞强。'],
    ['item', 'c2_tower_key', 1],
    ['say', 'eileen', '我从来不逞强。\n我只是计算过风险。'],
    ['say', 'severin', '你算出来的风险，\n就没有一次低于七成。'],
    ['say', 'severin', '……保重。我先回港口，\n把被抹掉的那几页找回来。'],
    ['fadeout'],
    ['set', 'c2_severin_free'],
    ['wait', 30],
    ['fadein'],
    ['say', 'sys', '赛弗林导师扶着书架，\n慢慢走下了楼梯。'],
    ['say', 'eileen', '……谢谢你们。\n这句话，我只说一次。'],
    ['say', 'silas', '不客气。这句话，\n我可以说很多次。'],
    ['say', 'eileen', '……幼稚。'],
  ],

  // ---------------- C2-11 / C2-12 沉书塔 3F ----------------
  c2_inner_door: [
    ['ifitem', 'c2_tower_key', 1, 'c2_inner_open'],
    ['say', 'sys', '刻满封字的石门。\n门上有一个钥匙孔。'],
  ],
  c2_inner_open: [
    ['say', 'sys', '守塔钥匙转动了。\n封字一行行褪去，石门沉入地面。'],
    ['se', 'ok'],
    ['set', 'c2_inner_open'],
  ],
  c2_pre_boss: [
    ['say', 'sys', '空气凝住了。\n一页页书纸悬在半空，一动不动。'],
    ['say', 'mira', '好安静……连心跳声都听不见。'],
    ['say', 'eileen', '是缄墨在吞声音。\n……别怕。我会一直出声。'],
    ['say', 'bran', '那就好。你不说话，\n我还真不习惯。'],
  ],
  c2_boss_event: [
    ['if', 'c2_boss_down', 'c2_noop'],
    ['say', 'sys', '祭坛上摊着一本巨大的书。\n书页一张张翻动，却没有风。'],
    ['say', 'mira', '书脊上……是黑色的石头！\n和魔像胸口那块一样！'],
    ['say', 'c2_tome', '——嘘。'],
    ['shake', 30],
    ['say', 'c2_tome', '嘘——————————'],
    ['say', 'eileen', '它怕火！我连烧它三次，\n叠满共鸣，书页就是柴火！'],
    ['say', 'silas', '明白！其他的交给我们！'],
    ['battle', 'c2_g_boss'],
    ['set', 'c2_boss_down'],
    ['goto', 'c2_after_boss'],
  ],

  // ---------------- C2-13 灰冕 ----------------
  c2_after_boss: [
    ['if', 'c2_greycrown_met', 'c2_noop'],
    ['say', 'sys', '书灵化作漫天碎纸，簌簌飘落。\n祭坛上露出一块潮蓝色的石头。'],
    ['say', 'eileen', '潮心石……！书上说，\n它能代替星核点灯。'],
    ['item', 'c2_tide_core', 1],
    ['bgm', 'tension'],
    ['wait', 30],
    ['say', 'greycrown', '……做得不错。'],
    ['say', 'silas', '灰冕！'],
    ['say', 'bran', '这次别想跑！'],
    ['say', 'greycrown', '我不是来打架的。'],
    ['say', 'greycrown', '艾琳。\n……你长高了。'],
    ['say', 'sys', '艾琳僵在了原地。'],
    ['say', 'eileen', '……你……怎么会……'],
    ['say', 'greycrown', '潮心石太弱，撑不了几年。\n拿去吧，你外公需要它。'],
    ['say', 'greycrown', '还有你。'],
    ['say', 'greycrown', '你握剑的样子……\n很像一个人。'],
    ['say', 'silas', '什么意思？说清楚！'],
    ['flash', '#6040a0'],
    ['fadeout'],
    ['set', 'c2_greycrown_met'],
    ['wait', 30],
    ['fadein'],
    ['say', 'bran', '……又走了。\n这家伙是烟做的吗？'],
    ['say', 'mira', '艾琳？你还好吗？'],
    ['say', 'eileen', '……没事。回港口吧。\n外公在等。'],
    ['fadeout'],
    ['say', 'sys', '回去的路上，艾琳一句话也没有说。'],
    ['say', 'mira', '（……艾琳的手，在发抖。）'],
    ['warp', 'c2_lighthouse', 6, 2, 'up'],
    ['goto', 'c2_relight'],
  ],

  // ---------------- C2-14 海灯重燃 ----------------
  c2_relight: [
    ['say', 'eileen', '外公，我们回来了。'],
    ['say', 'sys', '艾琳把潮心石放进了灯芯。'],
    ['item', 'c2_tide_core', -1],
    ['wait', 30],
    ['flash', '#a0e0ff'],
    ['tile', 6, 1, 'l'],
    ['set', 'c2_lamp_lit'],
    ['bgm', 'eileen'],
    ['wait', 30],
    ['say', 'sys', '青蓝色的光从灯罩里漫出来，\n穿过窗子，一直照到海上。'],
    ['say', 'sys', '雾，慢慢地散了。'],
    ['say', 'lightkeeper', '……亮了啊。\n艾琳，是你点的吗？'],
    ['say', 'eileen', '是我们。……一起点的。'],
    ['say', 'lightkeeper', '好孩子……头不疼了。\n暖洋洋的。'],
    ['say', 'silas', '这下港口的船也能出海了。'],
    ['say', 'eileen', '塞拉斯。\n我跟你们走。'],
    ['say', 'silas', '欸？可你的导师已经救出来了——'],
    ['say', 'eileen', '那个人……\n我必须亲口问他。'],
    ['say', 'silas', '灰冕？你认识他？'],
    ['say', 'eileen', '……可能是我认错了。'],
    ['say', 'bran', '……'],
    ['say', 'mira', '那就一起去问吧。\n是「我们」。'],
    ['say', 'eileen', '……你们晨风村的人，\n说话都这么肉麻吗？'],
    ['say', 'bran', '习惯就好。我已经习惯了。'],
    ['set', 'c2_done'],
    ['wait', 40],
    ['goto', 'c2_end'],
  ],
  // C2-15：交接第三章（STORY 10.4）
  c2_end: [
    ['goto', 'c3_start'],
  ],
};

module.exports = { maps, scripts, skills, items, enemies, groups, shops, recipes, quests, speakers };

};
__mods["js/data/chapters/ch3.js"]=function(module,exports,require){
// 《晨灯物语》第三章「沙海的壁画」——晨鸥号 / 萨鲁姆绿洲 / 赤砂荒原 / 沙眠神殿
// 依据 docs/STORY.md 第 5 节、第 8~10 节；数据格式见 docs/DATA_SPEC.md + docs/ENGINE_V2.md。
//
// 数值推算（推荐等级 16→24，每场平均经验约 930，敌人 HP 600~1300）：
//   Lv20 参考面板（带本章商店装备）：
//     塞拉斯 HP325 atk88 def55 mdf28 | 米拉 HP231 mag61 def37 mdf64
//     布兰   HP425 atk90 def72 mdf29 | 艾琳 HP247 mag83 def35 mdf74
//   塞拉斯普攻打 def40 的敌人约 125，四人一轮约 450~550 → 普通敌人 2~3 轮倒下。
//   敌人物理 atk55~70：打米拉约 70~95（三到四成血）；魔法 mag50~65 power120：打塞拉斯约 90。
//   蜃影 / 蜃影分身 def150+：塞拉斯普攻只剩个位数 → 教学「物理打不动就换魔法」。
//
// 入口：world 上的 trigger 调用 c3_enter_oasis（坐标 (66,48)，由第二章负责人放置）。
// 返回 world 的落点统一用 (66,49)。
// 结尾：c3_to_c4 → goto c4_start。

// 英雄技能和魔导书是全局 id（STORY 第 8.6 节）。第二章同事在 db.js 里写全局技能表，
// 为了不产生重复 key，本章的石碑技 / 魔导书技只在 db.js 和 ch2.js 都没有定义时才补上。
const DB = require('../db.js');
let C2 = {};
try {
  C2 = require('./ch2.js');
} catch (e) {
  C2 = {};
}
function fallback(kind, defs) {
  const out = {};
  for (const k in defs) {
    if ((DB[kind] && DB[kind][k]) || (C2[kind] && C2[kind][k])) continue;
    out[k] = defs[k];
  }
  return out;
}

module.exports = {
  // ==================================================================
  // 地图
  // ==================================================================
  maps: {
    // ----------------------------------------------------------------
    // 萨鲁姆绿洲 32x24
    // 南门 (15,23)(16,23) → world (66,49)；北门 (15,0)(16,0) → 赤砂荒原
    // 门：学者小屋 (4,5)  旅店驼铃居 (27,5)  集市铺 (4,17)
    // 星灯 L (15,7)；泉水 (12~19, 9~12)，重燃后四个角 (12,9)(19,9)(12,12)(19,12) 变成水
    // ----------------------------------------------------------------
    c3_town: {
      name: '萨鲁姆绿洲',
      bgm: 'oasis',
      tiles: [
        'WWWWWWWWWWWWWWW::WWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWW::WWWWWWWWWWWWWWW',
        'W::K::::::::::::::::::::::::K::W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:wwdww::::::::::::::::::wwdww:W',
        'W::::::::::::::::::::::::::::::W',
        'W::::::::::::::L:::::::::::::::W',
        'W::::::::::::::::::::::::::::::W',
        'W::::::::::::~~~~~~::::::::::::W',
        'W:::::::::::~~~~~~~~:::::::::::W',
        'W:::::::::::~~~~~~~~:::::::::::W',
        'W::::::::::::~~~~~~::::::::::::W',
        'Wz::::::::::::::::::::::::::::zW',
        'W::::::::::::::::::::::::::::::W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:rrrrr::::::::::::::::::rrrrr:W',
        'W:wwdww::::::::::::::::::wnwnw:W',
        'W::::::::::::::::::::::::::::::W',
        'W:K:::::::a::::::::::a:::::::K:W',
        'W::::::::::::::::::::::::::::::W',
        'W::K::::::::::::::::::::::::K::W',
        'W::::::::::::::::::::::::::::::W',
        'WWWWWWWWWWWWWWW::WWWWWWWWWWWWWWW',
      ],
      encounter: null,
      events: [
        // 出入口
        { id: 'to_world_a', type: 'warp', x: 15, y: 23, to: 'world', tx: 66, ty: 49, dir: 'down' },
        { id: 'to_world_b', type: 'warp', x: 16, y: 23, to: 'world', tx: 66, ty: 49, dir: 'down' },
        { id: 'to_desert_a', type: 'warp', x: 15, y: 0, to: 'c3_desert', tx: 19, ty: 1, dir: 'down' },
        { id: 'to_desert_b', type: 'warp', x: 16, y: 0, to: 'c3_desert', tx: 20, ty: 1, dir: 'down' },
        { id: 'gate_chk_a', type: 'trigger', x: 15, y: 2, script: 'c3_gate_check', hideIf: 'c3_bran_talk' },
        { id: 'gate_chk_b', type: 'trigger', x: 16, y: 2, script: 'c3_gate_check', hideIf: 'c3_bran_talk' },
        { id: 'door_house', type: 'warp', x: 4, y: 5, to: 'c3_house', tx: 6, ty: 7, dir: 'up' },
        { id: 'door_inn', type: 'warp', x: 27, y: 5, to: 'c3_inn', tx: 7, ty: 7, dir: 'up' },
        { id: 'door_shop', type: 'warp', x: 4, y: 17, to: 'c3_shop', tx: 6, ty: 7, dir: 'up' },

        // 泉边
        { id: 'lamp', type: 'sign', x: 15, y: 7, script: 'c3_lamp' },
        { id: 'sadia', type: 'npc', x: 13, y: 7, sprite: 'desert_elder', dir: 'down', move: 'still', script: 'c3_talk_sadia' },
        { id: 'spring', type: 'sign', x: 15, y: 9, script: 'c3_spring' },
        { id: 'save_t', type: 'save', x: 17, y: 20 },

        // 铁砧（托宾）
        { id: 'anvil', type: 'block', x: 22, y: 7, sprite: 'anvil', script: 'c3_anvil' },
        { id: 'tobin', type: 'npc', x: 23, y: 7, sprite: 'apprentice', dir: 'left', move: 'still', script: 'c3_anvil', showIf: 'tobin_aboard' },

        // 人物
        { id: 'tahir', type: 'npc', x: 22, y: 20, sprite: 'caravan', dir: 'down', move: 'still', script: 'c3_talk_tahir' },
        { id: 'preacher', type: 'npc', x: 8, y: 13, sprite: 'greyrobe', dir: 'right', move: 'still', script: 'c3_talk_preacher', hideIf: 'c3_preacher_gone' },
        { id: 'dm_well', type: 'npc', x: 9, y: 8, sprite: 'desert_m', dir: 'down', move: 'wander', script: 'c3_talk_dm1' },
        { id: 'dm_gate', type: 'npc', x: 18, y: 3, sprite: 'desert_m', dir: 'down', move: 'still', script: 'c3_talk_dm2' },
        { id: 'df_market', type: 'npc', x: 24, y: 13, sprite: 'desert_f', dir: 'left', move: 'wander', script: 'c3_talk_df1' },
        { id: 'kid', type: 'npc', x: 18, y: 16, sprite: 'child', dir: 'up', move: 'wander', script: 'c3_talk_child' },
        { id: 'df_house', type: 'npc', x: 27, y: 18, sprite: 'desert_f', dir: 'up', move: 'still', script: 'c3_talk_df2' },
      ],
    },

    // ----------------------------------------------------------------
    // 绿洲旅店「驼铃居」15x9
    // ----------------------------------------------------------------
    c3_inn: {
      name: '驼铃居',
      bgm: 'oasis',
      tiles: [
        'wwwwwwwwwwwwwww',
        'wwnwwwwwwwwwnww',
        'wB_B_______x_Bw',
        'w_____ccc_____w',
        'w_____________w',
        'wX___________xw',
        'w___cc___cc___w',
        'w_____________w',
        'wwwwwwwdwwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c3_town', tx: 27, ty: 6, dir: 'down' },
        { id: 'keeper', type: 'npc', x: 7, y: 2, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'c3_innkeeper' },
        { id: 'counter', type: 'sign', x: 7, y: 3, script: 'c3_innkeeper' },
        { id: 'traveler', type: 'npc', x: 11, y: 5, sprite: 'desert_m', dir: 'left', move: 'still', script: 'c3_talk_traveler' },
      ],
    },

    // ----------------------------------------------------------------
    // 绿洲集市铺 13x9（左：杂货，右：武器防具）
    // ----------------------------------------------------------------
    c3_shop: {
      name: '绿洲集市铺',
      bgm: 'oasis',
      tiles: [
        'wwwwwwwwwwwww',
        'wwwwnwwwnwwww',
        'wxX_______Xxw',
        'w___________w',
        'wcccccccccccw',
        'w___________w',
        'w___________w',
        'wx_________Xw',
        'wwwwwwdwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c3_town', tx: 4, ty: 18, dir: 'down' },
        { id: 'merchant', type: 'npc', x: 3, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'c3_shop_items' },
        { id: 'counter_l', type: 'sign', x: 3, y: 4, script: 'c3_shop_items' },
        { id: 'smith', type: 'npc', x: 9, y: 3, sprite: 'desert_m', dir: 'down', move: 'still', script: 'c3_shop_arms' },
        { id: 'counter_r', type: 'sign', x: 9, y: 4, script: 'c3_shop_arms' },
      ],
    },

    // ----------------------------------------------------------------
    // 隐居学者小屋 13x9（支线「沙中信笺」）
    // ----------------------------------------------------------------
    c3_house: {
      name: '学者小屋',
      bgm: 'oasis',
      tiles: [
        'wwwwwwwwwwwww',
        'wwwnwwwwwnwww',
        'wkkk_____kkBw',
        'w___________w',
        'w___cc______w',
        'w___________w',
        'wX__________w',
        'w___________w',
        'wwwwwwdwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c3_town', tx: 4, ty: 6, dir: 'down' },
        { id: 'scholar', type: 'npc', x: 7, y: 3, sprite: 'scholar', dir: 'down', move: 'still', script: 'c3_talk_scholar' },
        { id: 'shelf', type: 'sign', x: 2, y: 2, script: 'c3_house_shelf' },
      ],
    },

    // ----------------------------------------------------------------
    // 赤砂荒原 40x36
    // 北口 (19,0)(20,0) → 绿洲；西侧 (1~13, 9~21) 沙岩迷阵，入口 (13,16)，驼铃宝箱 (3,19)
    // 南端神殿前庭，神殿入口 C (20,33)；前庭缺口 (19,29)(20,29) 首次经过有对话
    // ----------------------------------------------------------------
    c3_desert: {
      name: '赤砂荒原',
      bgm: 'ruins',
      tiles: [
        'aaaaaaaaaaaaaaaaaaa::aaaaaaaaaaaaaaaaaaa',
        'a:::z:::::::::::::::::::::::::::::z::::a',
        'a:::::K:::::::::::::::::::::::K:::::::Ka',
        'a::aaaa:::::zz::::::::::::zz::::aaaa:::a',
        'a::a:::::::zzz::a::::::a::zzz::::::a:::a',
        'a::a::K::::::::aaa::::aaa:::::K::::a:::a',
        'a:::::::::::::::a:::::::a::::::::::::::a',
        'a::zz::::::::::::::::::::::::::::zz::::a',
        'aaaaaaaaaaaaaa:::::::::::::::::::::::::a',
        'a:::::a::::::a::::zz::::aa::::::::::K::a',
        'a:aaa:a:aaaa:a::::::K:::aa:::zz::::::::a',
        'a:a:::a::::a:a::::::::::aa::aaaa:::::::a',
        'a:a:aaaaaa:a:aaa::::::::::::a::a:::::::a',
        'a:a::::::a:a:a::::aa::::aa::a::a:K:::::a',
        'a:aaaaaa:a:::a::::zz::::aa::a::a:::::::a',
        'a::::::a:aaa:a::::::::K::::::::::zz::::a',
        'aaaaaa:a::::::::::::::::aa:::::::::::::a',
        'a::::a:aaaaa:a::aa::::::aa::K::::::::::a',
        'a:aa:a:::::a:a::a:::zz:::::::::aaaa::::a',
        'a:a::aaaaa:a:a::a:::::::aa:::::a::a::::a',
        'a:aaaa:::::a:a::::K:::::aa:::::a::a::::a',
        'a::::::aaaaa:az:::::::::aa:::::a::::K::a',
        'aaaaaaaaaaaaaa:::::::::::::::::::::::::a',
        'a::::z:::::::::::::::::::::::z:::::::::a',
        'a::K::::aaa:::::::::::::::aaa:::::K::::a',
        'a:::::::a::::zz::::::::zz::a:::::::::::a',
        'a::zz:::::::::::::::::::::::::::zz:::::a',
        'a:::::K:::::::::::::::::::::::::K::::::a',
        'a::::::::::::::::::::::::::::::::::::::a',
        'a::::::::WWWWWWWWWW::WWWWWWWWWW::::::::a',
        'a::::::::WEEEEEEEEEEEEEEEEEEEEW::::::::a',
        'a::::::::WEHEEEEEEEEEEEEEEEEHEW::::::::a',
        'a::::::::WEEEEEEHEEEEEEHEEEEEEW::::::::a',
        'a::::::::WWWWWWWWWWWCWWWWWWWWWW::::::::a',
        'a::::::::aaaaaaaaaaaaaaaaaaaaaa::::::::a',
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      ],
      encounter: { steps: 18, groups: ['c3_g_des1', 'c3_g_des2', 'c3_g_des3', 'c3_g_des4'] },
      safe: [[10, 30, 29, 32]],
      events: [
        { id: 'to_town_a', type: 'warp', x: 19, y: 0, to: 'c3_town', tx: 15, ty: 1, dir: 'down' },
        { id: 'to_town_b', type: 'warp', x: 20, y: 0, to: 'c3_town', tx: 16, ty: 1, dir: 'down' },
        { id: 'tip_a', type: 'trigger', x: 19, y: 2, script: 'c3_desert_enter', once: true },
        { id: 'tip_b', type: 'trigger', x: 20, y: 2, script: 'c3_desert_enter', once: true },
        { id: 'temple', type: 'warp', x: 20, y: 33, to: 'c3_dungeon1', tx: 10, ty: 19, dir: 'up' },
        { id: 'court_a', type: 'trigger', x: 19, y: 29, script: 'c3_temple_first', once: true },
        { id: 'court_b', type: 'trigger', x: 20, y: 29, script: 'c3_temple_first', once: true },
        { id: 'save_d', type: 'save', x: 13, y: 30 },
        { id: 'sign_maze', type: 'sign', x: 13, y: 15, script: 'c3_sign_maze' },
        { id: 'temple_statue', type: 'sign', x: 16, y: 32, script: 'c3_temple_statue' },
        // 宝箱
        { id: 'c3_chest_des_bell', type: 'chest', x: 3, y: 19, item: 'c3_camel_bell', qty: 1 },
        { id: 'c3_chest_des_m1', type: 'chest', x: 29, y: 12, item: 'c3_mat_copper', qty: 2 },
        { id: 'c3_chest_des_m2', type: 'chest', x: 32, y: 19, item: 'c3_mat_pearl', qty: 2 },
        { id: 'c3_chest_des_g', type: 'chest', x: 7, y: 9, gold: 600 },
        { id: 'c3_chest_des_h', type: 'chest', x: 38, y: 34, item: 'hi_herb', qty: 3 },
      ],
    },

    // ----------------------------------------------------------------
    // 沙眠神殿 1F 前殿 21x21
    // 入口 (10,20) → 荒原；双板沙门房 (7~13, 9~12)，沙门 (10,8)
    // 壁画厅 y1~7：壁画一 M、石碑「潮光颂」(10,2)、下楼 > (18,3)
    // 解法：O1(8,10) 左推一格，再从 (7,9) 向下推两格到 P1(7,12)；
    //       O2(12,10) 右推一格，再从 (13,9) 向下推两格到 P2(13,12)。
    // ----------------------------------------------------------------
    c3_dungeon1: {
      name: '沙眠神殿 前殿',
      bgm: 'ruins',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWW',
        'WWWWWMMMMMMMMMMMWWWWW',
        'WEEEHEEEEEEEEEEEHEEEW',
        'WEEEEEEEEEEEEEEEEE>EW',
        'WEEPEEEEEEEEEEEEEPEEW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WEEPEEEEEEEEEEEEEPEEW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WWWWWWWWWWEWWWWWWWWWW',
        'WWWWWWWEEEEHEEWWWWWWW',
        'WWWWWWWEEEaEEEWWWWWWW',
        'WWWWWWWEEEEEEEWWWWWWW',
        'WWWWWWWEEEEEEEWWWWWWW',
        'WWWWWWWWWWEWWWWWWWWWW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WE:EEHEEEEEEEEEHEE:EW',
        'WEEEEEEEEEEEEEEEEEEEW',
        'WWWWWWEEEEEEEEEWWWWWW',
        'WWWWWWEEHEEEHEEWWWWWW',
        'WWWWWWEEEEEEEEEWWWWWW',
        'WWWWWWWWWWEWWWWWWWWWW',
      ],
      encounter: { steps: 20, groups: ['c3_g_t1_1', 'c3_g_t1_2', 'c3_g_t1_3', 'c3_g_t1_4'] },
      safe: [[7, 9, 13, 12]],
      events: [
        { id: 'exit', type: 'warp', x: 10, y: 20, to: 'c3_desert', tx: 20, ty: 32, dir: 'up' },
        { id: 'to_b1', type: 'warp', x: 18, y: 3, to: 'c3_dungeon2', tx: 2, ty: 16, dir: 'right' },
        { id: 'save_1f', type: 'save', x: 13, y: 19 },
        // 双板沙门
        { id: 'tip_plates', type: 'trigger', x: 10, y: 13, script: 'c3_tip_plates', once: true },
        { id: 'o1', type: 'boulder', x: 8, y: 10, fixedIf: 'c3_gate1' },
        { id: 'o2', type: 'boulder', x: 12, y: 10, fixedIf: 'c3_gate1' },
        { id: 'p1', type: 'plate', x: 7, y: 12, flag: 'c3_pa', latch: true, script: 'c3_check_gate1' },
        { id: 'p2', type: 'plate', x: 13, y: 12, flag: 'c3_pb', latch: true, script: 'c3_check_gate1' },
        { id: 'sand_gate', type: 'block', x: 10, y: 8, sprite: 'gate', hideIf: 'c3_gate1', script: 'c3_sand_gate' },
        { id: 'guard_statue', type: 'sign', x: 11, y: 9, script: 'c3_statue_hint' },
        // 壁画厅
        { id: 'mural_scene', type: 'trigger', x: 10, y: 7, script: 'c3_mural1_scene', hideIf: 'c3_mural1' },
        { id: 'mural_l', type: 'sign', x: 7, y: 1, script: 'c3_mural1_look' },
        { id: 'mural_r', type: 'sign', x: 13, y: 1, script: 'c3_mural1_look' },
        { id: 'stele_tide', type: 'stele', x: 10, y: 2, skill: 'tidal_hymn', hero: 'mira' },
        // 宝箱
        { id: 'c3_chest_d1_tome', type: 'chest', x: 2, y: 3, item: 'tome_blizzard', qty: 1 },
        { id: 'c3_chest_d1_staff', type: 'chest', x: 1, y: 7, item: 'c3_sun_staff', qty: 1 },
        { id: 'c3_chest_d1_herb', type: 'chest', x: 19, y: 7, item: 'hi_herb', qty: 2 },
        { id: 'c3_chest_d1_m1', type: 'chest', x: 1, y: 14, item: 'c3_mat_sting', qty: 2 },
        { id: 'c3_chest_d1_m2', type: 'chest', x: 19, y: 14, item: 'c3_mat_copper', qty: 2 },
      ],
    },

    // ----------------------------------------------------------------
    // 沙眠神殿 B1 星辰回廊 25x20
    // 回廊 y15~17：壁画 星 (4,14) / 沙 (8,14) / 泉 (16,14)，壁画二 (12,18)
    // 开关厅 y6~12：沙 (9,8) / 泉 (12,8) / 星 (15,8)，正确顺序 星 → 沙 → 泉
    // 石门 (12,5)；侧室门 (19,9) 后是石碑「星裁」(22,9)
    // 前室 y2~4：灰衣执事挡路，下楼 > (12,2)
    // ----------------------------------------------------------------
    c3_dungeon2: {
      name: '沙眠神殿 星辰回廊',
      bgm: 'ruins',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWMMMMMWWWWWWWWWW',
        'WWWWWWWWPEEE>EEEPWWWWWWWW',
        'WWWWWWWWEEEEEEEEEWWWWWWWW',
        'WWWWWWWWPEEEEEEEPWWWWWWWW',
        'WWWWWWWWWWWWEWWWWWWWWWWWW',
        'WWWWWWEEEEEEEEEEEEEWWWWWW',
        'WWWWWWEPEEEEEEEEEPEWWWWWW',
        'WWWWWWEEEEEEEEEEEEEWEEEWW',
        'WWWWWWEEEEEEEEEEEEEEEEEWW',
        'WWWWWWEEEEEEEEEEEEEWEEEWW',
        'WWWWWWEPEEEEEEEEEPEWWWWWW',
        'WWWWWWEEEEEEEEEEEEEWWWWWW',
        'WWWWWWWWWWWWEWWWWWWWWWWWW',
        'WWWMMMWMMMWWEWWMMMWWWWWWW',
        'WEEEEEPEEEEEEEEEEEPEEEEEW',
        'W<EEEEEEEEEEEEEEEEEEEEEEW',
        'WEEEEEEEEEEEEEEEEEEEEEEEW',
        'WWWWWWWWWWMMMMMWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWW',
      ],
      encounter: { steps: 20, groups: ['c3_g_t2_1', 'c3_g_t2_2', 'c3_g_t2_3', 'c3_g_t2_4'] },
      safe: [[8, 2, 16, 4], [20, 8, 22, 10]],
      events: [
        { id: 'to_1f', type: 'warp', x: 1, y: 16, to: 'c3_dungeon1', tx: 18, ty: 4, dir: 'down' },
        { id: 'to_hall', type: 'warp', x: 12, y: 2, to: 'c3_dungeon3', tx: 8, ty: 12, dir: 'up' },
        // 回廊壁画
        { id: 'mural_star', type: 'sign', x: 4, y: 14, script: 'c3_mural_star' },
        { id: 'mural_sand', type: 'sign', x: 8, y: 14, script: 'c3_mural_sand' },
        { id: 'mural_spring', type: 'sign', x: 16, y: 14, script: 'c3_mural_spring' },
        { id: 'mural_lamp', type: 'sign', x: 12, y: 18, script: 'c3_mural2_look' },
        { id: 'mural2_scene', type: 'trigger', x: 12, y: 15, script: 'c3_mural2_scene', hideIf: 'c3_mural2' },
        // 顺序开关
        { id: 'sw_sand', type: 'switch', x: 9, y: 8, flag: 'c3_sw_sand', script: 'c3_sw_sand_s' },
        { id: 'sw_spring', type: 'switch', x: 12, y: 8, flag: 'c3_sw_spring', script: 'c3_sw_spring_s' },
        { id: 'sw_star', type: 'switch', x: 15, y: 8, flag: 'c3_sw_star', script: 'c3_sw_star_s' },
        { id: 'pillar_hint', type: 'sign', x: 7, y: 7, script: 'c3_switch_hint' },
        { id: 'stone_door', type: 'block', x: 12, y: 5, sprite: 'gate', hideIf: 'c3_spring_open', script: 'c3_stone_door' },
        { id: 'side_door', type: 'block', x: 19, y: 9, sprite: 'gate', hideIf: 'c3_spring_open', script: 'c3_stone_door' },
        { id: 'stele_judge', type: 'stele', x: 22, y: 9, skill: 'star_judgement', hero: 'mira' },
        // 灰衣执事
        { id: 'cult_t', type: 'trigger', x: 12, y: 4, script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'cultist_l', type: 'npc', x: 11, y: 3, sprite: 'greyrobe', dir: 'down', move: 'still', script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'deacon', type: 'npc', x: 12, y: 3, sprite: 'greyrobe', dir: 'down', move: 'still', script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'cultist_r', type: 'npc', x: 13, y: 3, sprite: 'greyrobe', dir: 'down', move: 'still', script: 'c3_cultists', hideIf: 'c3_cultists_down' },
        { id: 'save_b1', type: 'save', x: 9, y: 3 },
        // 宝箱
        { id: 'c3_chest_d2_pearl', type: 'chest', x: 23, y: 15, item: 'c3_mat_pearl', qty: 1 },
        { id: 'c3_chest_d2_herb', type: 'chest', x: 23, y: 17, item: 'hi_herb', qty: 3 },
        { id: 'c3_chest_d2_ether', type: 'chest', x: 1, y: 15, item: 'ether_drop', qty: 3 },
        { id: 'c3_chest_d2_side', type: 'chest', x: 21, y: 8, item: 'revive_feather', qty: 2 },
        { id: 'c3_chest_d2_gold', type: 'chest', x: 6, y: 12, gold: 1200 },
      ],
    },

    // ----------------------------------------------------------------
    // 坠星之间 17x14（dark，D 地面不遇敌）
    // 入口 < (8,13)；咽喉格 (8,11) 触发 Boss；祭坛 h (8,3)
    // ----------------------------------------------------------------
    c3_dungeon3: {
      name: '坠星之间',
      bgm: 'ruins',
      dark: true,
      tiles: [
        'WWWWWWWWWWWWWWWWW',
        'WWWWWPMMMMMPWWWWW',
        'WWWWDDDDDDDDDWWWW',
        'WWWDDDDDhDDDDDWWW',
        'WWDDDDDDDDDDDDDWW',
        'WWDDPDDDDDDDPDDWW',
        'WWDDDDDDDDDDDDDWW',
        'WWDDDDDDDDDDDDDWW',
        'WWDDPDDDDDDDPDDWW',
        'WWWDDDDDDDDDDDWWW',
        'WWWWDDDDDDDDDWWWW',
        'WWWWWWWWDWWWWWWWW',
        'WWWWWWWDDDWWWWWWW',
        'WWWWWWWW<WWWWWWWW',
      ],
      encounter: null,
      events: [
        { id: 'to_b1', type: 'warp', x: 8, y: 13, to: 'c3_dungeon2', tx: 11, ty: 2, dir: 'down' },
        { id: 'boss_t', type: 'trigger', x: 8, y: 11, script: 'c3_boss_event', hideIf: 'c3_boss_down' },
        { id: 'altar', type: 'sign', x: 8, y: 3, script: 'c3_altar' },
        { id: 'mural_fall', type: 'sign', x: 8, y: 1, script: 'c3_mural3_look' },
      ],
    },
  },

  // ==================================================================
  // 脚本
  // ==================================================================
  scripts: {
    c3_noop: [],

    // ---------------- C3-1 开场：晨鸥号 ----------------
    c3_start: [
      ['chapter', 3, '沙海的壁画'],
      ['say', 'sys', '三天后，潮鸣港码头。\n海雾散尽，海面亮得晃眼。'],
      ['say', 'c3_captain', '就是它，港务处的旧巡逻船\n「晨鸥号」。'],
      ['say', 'c3_captain', '船是老了，骨头还硬。\n海灯亮了，海就是你们的。'],
      ['say', 'silas', '……真的送给我们？'],
      ['say', 'c3_captain', '你们点亮的灯救了整个港口。\n一条船算什么。'],
      ['say', 'bran', '龙骨是好橡木，钉子也没锈。\n……行，能用。'],
      ['say', 'apprentice', '师——父——！\n等等我——！'],
      ['say', 'bran', '托宾？！\n你小子怎么跑这儿来了！'],
      ['say', 'apprentice', '村长让我送信来！\n是格林师傅写的！'],
      ['say', 'sys', '塞拉斯展开信纸。\n字歪歪扭扭的，像是靠在床头写的。'],
      ['say', 'keeper', '「烧退了，能下地了，别惦记。\n替我好好看看海。」'],
      ['say', 'keeper', '「还有——\n别去星冠城。」'],
      ['say', 'silas', '……又是这句。'],
      ['say', 'mira', '格林叔叔这么说，\n一定有他的理由。'],
      ['say', 'apprentice', '还、还有！我想跟船走！\n我会补船板，也会打铁！'],
      ['say', 'bran', '胡闹！\n海上可不是过家家的地方！'],
      ['say', 'eileen', '船上总得有人修船吧。\n按这条船的船龄，三天就得修一次。'],
      ['say', 'apprentice', '你看，这位姐姐都这么说！'],
      ['say', 'bran', '……啧。上船。\n敢吐在我的工具箱里，就扔你下海。'],
      ['say', 'apprentice', '是！'],
      ['set', 'tobin_aboard'],
      ['say', 'eileen', '对了，这是赛弗林导师的研究笔记。\n他让我们带着。'],
      ['say', 'eileen', '最古老的坠星记录，\n指向东南赤砂洲的「沙眠神殿」。'],
      ['say', 'eileen', '还有，赤砂洲萨鲁姆绿洲的星灯，\n一个月前也熄了。'],
      ['say', 'silas', '……灰冕。'],
      ['say', 'eileen', '很可能。'],
      ['say', 'sys', '米拉看了艾琳一眼。\n艾琳低头翻着笔记，没有抬头。'],
      ['say', 'silas', '那就去赤砂洲。\n出发吧，晨鸥号！'],
      ['set', 'c3_started'],
      ['ship', 'world', 48, 44],
      ['warp', 'world', 47, 44, 'right'],
      ['tip', '面朝船调查即可登船。船只能在海面上航行，\n朝陆地走一步就会下船，船会停在原处。'],
      ['tip', '海上也会遭遇魔物。打不过时可以先靠岸。'],
      ['notice', '向东南航行，前往赤砂洲的萨鲁姆绿洲。'],
    ],

    // ---------------- 大地图入口（world (66,48) 的 trigger 调用） ----------------
    c3_enter_oasis: [
      ['warp', 'c3_town', 15, 22, 'up'],
      ['ifnot', 'c3_arrived', 'c3_arrive'],
    ],

    // ---------------- C3-3 抵达绿洲 ----------------
    c3_arrive: [
      ['say', 'sys', '热风扑面而来。\n土黄色的平顶房，围着一汪浅浅的泉。'],
      ['say', 'mira', '泉边那一圈白印子……\n水好像在往后退。'],
      ['say', 'eileen', '白印子一共七道。\n按一天一道算，这周退了七掌宽。'],
      ['say', 'bran', '你连这个都数了？'],
      ['say', 'eileen', '数字又不会自己跳出来。'],
      ['say', 'c3_greyrobe', '……灯是锁链！\n灰冕大人会打碎它！'],
      ['say', 'sys', '集市的角落里，一个灰袍人\n正对着零零落落的人群布道。'],
      ['say', 'bran', '灰冕「大人」？'],
      ['say', 'silas', '先找能说上话的人问问。'],
      ['set', 'c3_arrived'],
      ['notice', '去和泉边的萨迪娅长老谈谈吧。'],
    ],

    // 北门：没听长老的话 / 没在旅店过夜就不放行
    c3_gate_check: [
      ['ifnot', 'c3_elder_told', 'c3_gate_early'],
      ['say', 'mira', '长老说夜里的荒原会吃人。\n先去驼铃居歇一晚吧。'],
      ['move', 'player', 'D'],
    ],
    c3_gate_early: [
      ['say', 'silas', '神殿在哪儿都不知道……\n先去泉边问问长老吧。'],
      ['move', 'player', 'D'],
    ],

    // ---------------- 萨迪娅长老 ----------------
    c3_talk_sadia: [
      ['if', 'c3_done', 'c3_sadia_after'],
      ['if', 'c3_boss_down', 'c3_sadia_relic'],
      ['if', 'c3_elder_told', 'c3_sadia_again'],
      ['say', 'desert_elder', '外乡人。\n你们身上……有星的味道。'],
      ['say', 'silas', '我们在追一个叫灰冕的人。\n这里的星灯，是怎么熄的？'],
      ['say', 'desert_elder', '一个月前的夜里，灯从里面碎了。\n没有人碰过它。'],
      ['say', 'mira', '和晨风村一模一样……'],
      ['say', 'desert_elder', '你们北边的人说，\n星是从天上掉下来的。'],
      ['say', 'desert_elder', '沙漠里的老话不一样——\n星不是掉下来的，是跪下来的。'],
      ['say', 'mira', '跪下来……？'],
      ['say', 'desert_elder', '它跪在大地的伤口上，\n像母亲护着睡着的孩子。'],
      ['say', 'desert_elder', '南边的沙眠神殿，\n底下埋着星的骨头。'],
      ['say', 'eileen', '星的骨头……坠星的残片。\n和导师的笔记对得上。'],
      ['say', 'desert_elder', '前些天，几个穿灰袍的人\n也往神殿去了。'],
      ['say', 'desert_elder', '夜里的荒原会吃人。今晚在驼铃居\n歇一晚，天亮再走。'],
      ['say', 'desert_elder', '房钱我跟老板娘说过了。\n就当是绿洲请客。'],
      ['say', 'bran', '……这位婆婆，我喜欢。'],
      ['set', 'c3_elder_told'],
      ['notice', '今晚在旅店「驼铃居」休息吧。'],
    ],
    c3_sadia_again: [
      ['say', 'desert_elder', '神殿在荒原的最南边。\n沙子会替你们指路的。'],
    ],
    c3_sadia_relic: [
      ['say', 'desert_elder', '你们手里那点光……\n把它放回灯里吧，孩子们。'],
    ],
    c3_sadia_after: [
      ['say', 'desert_elder', '泉水回来了。\n星没有忘记我们，我们也不会忘记。'],
    ],

    // ---------------- 星灯 / 泉 ----------------
    c3_lamp: [
      ['if', 'c3_done', 'c3_lamp_lit'],
      ['if', 'c3_boss_down', 'c3_relight'],
      ['say', 'sys', '灯罩里只剩一捧灰白的碎晶。\n碎口朝外，像是从里面炸开的。'],
    ],
    c3_lamp_lit: [
      ['say', 'sys', '淡金色的光静静地照着泉水。'],
    ],
    c3_spring: [
      ['if', 'c3_done', 'c3_spring_full'],
      ['say', 'sys', '泉水清得见底，\n岸边留着一道道退水的白痕。'],
    ],
    c3_spring_full: [
      ['say', 'sys', '泉水漫过了从前的白痕，\n水面映着星灯的光。'],
    ],

    // ---------------- C3-12 重燃绿洲星灯 ----------------
    c3_relight: [
      ['say', 'desert_elder', '回来了……\n你们手里那是……'],
      ['say', 'silas', '神殿最深处的「坠星残片」。\n该回到灯里了。'],
      ['say', 'sys', '塞拉斯把淡金色的残片\n放进了灯芯。'],
      ['item', 'c3_star_relic', -1],
      ['wait', 30],
      ['flash', '#fff2b0'],
      ['tile', 15, 7, 'l'],
      ['set', 'c3_lamp_lit'],
      ['wait', 30],
      ['shake', 30],
      ['say', 'sys', '脚下传来咕嘟、咕嘟的声音——'],
      ['tile', 12, 9, '~'],
      ['tile', 19, 9, '~'],
      ['tile', 12, 12, '~'],
      ['tile', 19, 12, '~'],
      ['se', 'ok'],
      ['say', 'mira', '泉水……涌回来了！'],
      ['say', 'desert_elder', '星没有忘记你们。\n……也没有忘记我们。'],
      ['say', 'desert_elder', '今晚绿洲请客。\n谁也不许跟我客气。'],
      ['fadeout'],
      ['say', 'sys', '那天夜里，泉边燃起了篝火。\n驼铃声一直响到很晚。'],
      ['fadein'],
      ['say', 'apprentice', '师父你看！沙漠的星星\n比晨风村的还要多！'],
      ['say', 'bran', '……嗯。'],
      ['say', 'apprentice', '格林师傅说过，\n天上每颗星，都是一盏灯。'],
      ['say', 'apprentice', '那地上的灯，是不是\n天上的星星掉下来变的？'],
      ['say', 'eileen', '按神殿的壁画，\n倒更像是反过来。'],
      ['say', 'mira', '是星星自己选择下来的。\n为了守住大地。'],
      ['say', 'apprentice', '……那它们会想家吗？'],
      ['say', 'sys', '没有人回答。\n篝火噼啪响了一声。'],
      ['say', 'silas', '艾琳。下一站——'],
      ['say', 'eileen', '北方。\n去那座他曾经被关过的修院。'],
      ['say', 'sys', '布兰仰头望着星空，\n很久都没有说话。'],
      ['set', 'c3_done'],
      ['goto', 'c3_to_c4'],
    ],
    // 第三章 → 第四章交接（STORY 10.4）
    c3_to_c4: [
      ['goto', 'c4_start'],
    ],

    // ---------------- 铁砧 / 托宾 ----------------
    c3_anvil: [
      ['ifnot', 'tobin_aboard', 'c3_anvil_plain'],
      ['say', 'apprentice', '师父，铁砧借好了！\n绿洲的铜里掺着红沙，打出来特别硬！'],
      ['forge'],
    ],
    c3_anvil_plain: [
      ['forge'],
    ],

    // ---------------- 旅店 / C3-4 布兰的夜话 ----------------
    c3_innkeeper: [
      ['ifnot', 'c3_elder_told', 'c3_inn_normal'],
      ['if', 'c3_bran_talk', 'c3_inn_normal'],
      ['say', 'innkeeper', '萨迪娅婆婆吩咐过了。\n今晚的房钱，不收。'],
      ['fadeout'],
      ['heal'],
      ['say', 'sys', '夜深了。驼铃声从远处\n断断续续地传来。'],
      ['say', 'sys', '塞拉斯睡不着，走下楼，\n看见布兰一个人坐在角落里。'],
      ['say', 'bran', '……睡不着？坐。'],
      ['say', 'bran', '绿洲的椰枣酒。\n你还小，闻闻就行。'],
      ['say', 'silas', '……我十七了。'],
      ['say', 'bran', '我十七的时候，在星冠城的锻炉边，\n一天抡八百锤。'],
      ['say', 'silas', '星冠城？你去过？'],
      ['say', 'bran', '年轻时在那儿，\n给灯冠院打过一件东西。'],
      ['say', 'bran', '……托宾捡到的那个铁环。\n上面那个印，是我的。'],
      ['say', 'silas', '锤子和七芒星……'],
      ['say', 'sys', '布兰张了张嘴，\n又把话和酒一起咽了回去。'],
      ['say', 'silas', '布兰。\n你想说的时候再说吧。'],
      ['say', 'bran', '……臭小子。\n倒比我更像个大人。'],
      ['say', 'bran', '去睡吧。\n明天还得赶路。'],
      ['set', 'c3_bran_talk'],
      ['wait', 40],
      ['fadein'],
      ['say', 'sys', '第二天清晨。'],
      ['say', 'eileen', '早。我昨晚算了一下，\n照泉水退的速度，绿洲还剩 37 天。'],
      ['say', 'mira', '艾琳，你又没睡吧？'],
      ['say', 'eileen', '睡了，三个小时。\n……那个，有件小事。'],
      ['say', 'eileen', '导师托我送一封信，\n给住在城西小屋的老学者。'],
      ['say', 'eileen', '他们是几十年前的同窗。\n顺路的话，陪我跑一趟吧。'],
      ['set', 'c3_q_letter_on'],
      ['item', 'c3_severin_letter', 1],
      ['notice', '向北穿过赤砂荒原，前往沙眠神殿。'],
    ],
    c3_inn_normal: [
      ['say', 'innkeeper', '欢迎来到驼铃居。\n沙子抖干净再进屋哦。'],
      ['inn', 80],
    ],
    c3_talk_traveler: [
      ['if', 'c3_done', 'c3_traveler_after'],
      ['say', 'c3_traveler', '从港口过来的？海上的浪鳗\n专缠小船，小心点。'],
      ['say', 'c3_traveler', '它们怕雷。\n我的船长每次都这么说。'],
    ],
    c3_traveler_after: [
      ['say', 'c3_traveler', '灯一亮，我就能安心睡觉了。\n明天一早就回港。'],
    ],

    // ---------------- 商店 ----------------
    c3_shop_items: [
      ['say', 'merchant', '沙漠里最缺的是水，\n其次是我这儿的药。'],
      ['shop', 'c3_items'],
    ],
    c3_shop_arms: [
      ['say', 'c3_smith', '赤砂铜打的家伙，\n砍蝎子壳都不卷刃。'],
      ['shop', 'c3_arms'],
    ],

    // ---------------- 支线：沙中信笺 ----------------
    c3_talk_scholar: [
      ['if', 'c3_q_letter_done', 'c3_scholar_after'],
      ['ifitem', 'c3_severin_letter', 1, 'c3_scholar_letter'],
      ['say', 'c3_scholar', '……又是来问路的？\n神殿往南，别的我一概不知。'],
    ],
    c3_scholar_letter: [
      ['say', 'eileen', '您好。这是赛弗林导师\n托我带给您的信。'],
      ['say', 'c3_scholar', '赛弗林？那老家伙还活着？\n……字还是这么难看。'],
      ['say', 'sys', '老学者眯着眼读完了信，\n半天没有说话。'],
      ['say', 'c3_scholar', '他问我「灯契」这个词。\n书院的书里，已经找不到它了吧。'],
      ['say', 'c3_scholar', '在古语里，「灯契」的本义\n是「借光」。'],
      ['say', 'eileen', '借光……\n向谁借？借多少？用什么还？'],
      ['say', 'c3_scholar', '问得好。可这几页，\n古书上全被人刮掉了。'],
      ['say', 'c3_scholar', '这本魔导书我留着也没用了。\n拿去吧，小姑娘。'],
      ['item', 'c3_severin_letter', -1],
      ['item', 'tome_thunder_net', 1],
      ['say', 'c3_scholar', '回去告诉赛弗林——\n少熬夜，多吃饭。'],
      ['say', 'eileen', '……这句我自己也该听听。'],
      ['set', 'c3_q_letter_done'],
    ],
    c3_scholar_after: [
      ['say', 'c3_scholar', '借来的东西，总有一天要还的。\n……我只是担心，是谁在替我们还。'],
    ],
    c3_house_shelf: [
      ['say', 'sys', '书架上全是手抄本。\n有几本的书脊被刀整齐地削掉了。'],
    ],

    // ---------------- 支线：失落的驼铃 ----------------
    c3_talk_tahir: [
      ['if', 'c3_q_camelbell_done', 'c3_tahir_after'],
      ['ifitem', 'c3_camel_bell', 1, 'c3_tahir_return'],
      ['if', 'c3_q_camelbell_on', 'c3_tahir_wait'],
      ['say', 'caravan', '唉……头驼「老琥珀」的铜铃丢了。'],
      ['say', 'caravan', '没有铃声，驼队在沙暴里会走散。\n是在荒原西边的沙岩迷阵里掉的。'],
      ['choice', '帮塔希尔找回驼铃吗？', [['交给我们', 'c3_tahir_accept'], ['下次吧', null]]],
    ],
    c3_tahir_accept: [
      ['set', 'c3_q_camelbell_on'],
      ['say', 'caravan', '真的？太好了！\n铃上刻着一圈小骆驼，一眼就认得。'],
      ['say', 'caravan', '迷阵的入口在荒原西边，\n石头上有我们刻的记号。'],
    ],
    c3_tahir_wait: [
      ['say', 'caravan', '老琥珀这几天都不肯吃东西。\n……它也想它的铃铛。'],
    ],
    c3_tahir_return: [
      ['set', 'c3_q_camelbell_on'],
      ['say', 'caravan', '就是它！\n……听，叮铃——'],
      ['say', 'sys', '远处的骆驼抬起头，\n「呜」地叫了一声。'],
      ['say', 'caravan', '哈哈，老琥珀听出来了！'],
      ['item', 'c3_camel_bell', -1],
      ['say', 'caravan', '这只「醒梦铃」送你们。\n戴着它，再浓的蜃气也迷不住人。'],
      ['item', 'c3_waking_bell', 1],
      ['gold', 500],
      ['set', 'c3_q_camelbell_done'],
    ],
    c3_tahir_after: [
      ['say', 'caravan', '下回在海上遇见驼队的旗子，\n记得挥挥手！'],
    ],

    // ---------------- 灰衣布道者 ----------------
    c3_talk_preacher: [
      ['if', 'c3_preacher_talked', 'c3_preacher_2'],
      ['say', 'c3_greyrobe', '灯是锁链。它锁住的不是魔物，\n是你们。'],
      ['say', 'c3_greyrobe', '灰冕大人会打碎所有的锁链。\n……外乡人，你们也被锁着。'],
      ['say', 'silas', '灯灭了，泉水在干。\n这就是你说的自由？'],
      ['say', 'c3_greyrobe', '……疼，是挣脱的代价。'],
      ['say', 'mira', '可疼的是绿洲的人，\n不是锁链。'],
      ['set', 'c3_preacher_talked'],
    ],
    c3_preacher_2: [
      ['say', 'c3_greyrobe', '你们身上有星核的气味。\n……要去神殿？'],
      ['say', 'c3_greyrobe', '那就去吧。看看墙上画的东西，\n再回来跟我说灯是好东西。'],
      ['fadeout'],
      ['set', 'c3_preacher_gone'],
      ['fadein'],
      ['say', 'sys', '灰衣人提起不亮的灯笼，\n转身走进了巷子深处。'],
    ],

    // ---------------- 绿洲居民 ----------------
    c3_talk_dm1: [
      ['if', 'c3_done', 'c3_dm1_after'],
      ['say', 'c3_man', '我小时候，泉边能并排跑三头骆驼。\n现在连一头都挤不下了。'],
    ],
    c3_dm1_after: [
      ['say', 'c3_man', '水回来了！今晚我要\n把三头骆驼都牵来喝个够！'],
    ],
    c3_talk_dm2: [
      ['if', 'c3_bran_talk', 'c3_dm2_go'],
      ['say', 'c3_man', '北门外就是赤砂荒原。\n天黑以后，谁都别出去。'],
    ],
    c3_dm2_go: [
      ['say', 'c3_man', '神殿里的石头兵会动。\n我爷爷说的，他从不说谎……大概。'],
    ],
    c3_talk_df1: [
      ['if', 'c3_done', 'c3_df1_after'],
      ['say', 'c3_woman', '那些灰袍人说话挺温和的，\n可我听着心里总发毛。'],
    ],
    c3_df1_after: [
      ['say', 'c3_woman', '今晚炖骆驼奶汤！\n你们一定要来喝一碗。'],
    ],
    c3_talk_df2: [
      ['say', 'c3_woman', '我家男人跟塔希尔的驼队跑货。\n听说他们的头驼闹脾气了。'],
    ],
    c3_talk_child: [
      ['if', 'c3_done', 'c3_child_after'],
      ['say', 'child', '我每天晚上在屋顶数星星。\n……星星会不会也口渴呀？'],
    ],
    c3_child_after: [
      ['say', 'child', '灯亮了！今晚的星星\n好像也多了几颗！'],
    ],

    // ---------------- 赤砂荒原 ----------------
    c3_desert_enter: [
      ['if', 'c3_desert_seen', 'c3_noop'],
      ['set', 'c3_desert_seen'],
      ['say', 'mira', '好热……\n远处的空气在晃。'],
      ['say', 'eileen', '是蜃气。那些晃动的影子别盯太久，\n会让人犯困。'],
      ['say', 'bran', '谁要是睡着了，\n我就一巴掌把他拍醒。'],
      ['say', 'silas', '……能轻一点吗。'],
      ['tip', '睡眠：无法行动，挨一下物理攻击或过一会儿就会醒。\n提神薄荷可以立即唤醒。'],
    ],
    c3_sign_maze: [
      ['say', 'sys', '岩石上刻着一头小骆驼，\n鼻子指向西边的石阵。'],
    ],
    c3_temple_statue: [
      ['say', 'sys', '风化的石像。\n它跪在地上，双手捧着什么。'],
    ],
    c3_temple_first: [
      ['if', 'c3_temple_seen', 'c3_noop'],
      ['set', 'c3_temple_seen'],
      ['say', 'eileen', '这些石头……\n比书院还要老一千年。'],
      ['say', 'mira', '门口的石像都跪着。\n像在等谁回来。'],
      ['say', 'bran', '沙子底下还有新脚印。\n灰袍子们果然来过。'],
    ],

    // ---------------- 神殿 1F：双板沙门 ----------------
    c3_tip_plates: [
      ['say', 'bran', '两块石板，两块大石头。\n……意思很明白了。'],
      ['tip', '有些压力板一旦压下就不会弹起。\n先压一块，再去找另一块。'],
    ],
    c3_check_gate1: [
      ['ifnot', 'c3_pa', 'c3_noop'],
      ['ifnot', 'c3_pb', 'c3_noop'],
      ['set', 'c3_gate1'],
      ['shake', 20],
      ['notice', '沙门缓缓沉入地下。'],
    ],
    c3_sand_gate: [
      ['say', 'sys', '厚重的沙岩门。\n门缝里一点风都透不进来。'],
    ],
    c3_statue_hint: [
      ['say', 'sys', '石像底座上刻着一行字：\n「两位守卫必须同时跪下。」'],
    ],

    // ---------------- C3-6 壁画一 ----------------
    c3_mural1_scene: [
      ['bgm', 'mystery'],
      ['say', 'sys', '前殿的北墙上，是一整面\n褪了色的金色壁画。'],
      ['say', 'sys', '一颗巨大的星，\n从天空缓缓降下。'],
      ['say', 'sys', '大地上裂开一道漆黑的口子，\n像一张张开的嘴。'],
      ['say', 'sys', '星没有砸下去。\n它弯下身，跪在了裂口上。'],
      ['say', 'mira', '「它以身为盖，\n覆渊之喉。」'],
      ['say', 'silas', '……米拉？\n你看得懂？'],
      ['say', 'mira', '我也不知道……那些星点的排列，\n自己就变成了句子。'],
      ['say', 'eileen', '星文。书院里能读的人不超过三个，\n而且都七十多岁了。'],
      ['say', 'bran', '所以星不是掉下来的。'],
      ['say', 'mira', '是跪下来的。\n和萨迪娅婆婆说的一样。'],
      ['say', 'eileen', '「渊之喉」……\n魔物难道是从那道裂口里来的？'],
      ['say', 'silas', '等等，我有点跟不上了。'],
      ['say', 'mira', '没关系。\n我一句一句念给你听。'],
      ['say', 'eileen', '壁画下面那块石碑，\n也刻着同样的星文。'],
      ['set', 'c3_mural1'],
      ['bgm', 'ruins'],
    ],
    c3_mural1_look: [
      ['say', 'sys', '跪伏的星，\n用身体盖住了大地的裂口。'],
    ],

    // ---------------- 神殿 B1：回廊壁画 / 顺序开关 ----------------
    c3_mural_star: [
      ['say', 'sys', '第一幅壁画：\n星辰从天空坠落。'],
    ],
    c3_mural_sand: [
      ['say', 'sys', '第二幅壁画：\n黄沙覆盖了坠落的星。'],
    ],
    c3_mural_spring: [
      ['say', 'sys', '第三幅壁画：\n沙中涌出了清泉。'],
    ],
    c3_switch_hint: [
      ['say', 'sys', '石柱上刻着：「循着回廊的记忆，\n唤醒沉睡的门。」'],
    ],
    c3_stone_door: [
      ['say', 'sys', '石门纹丝不动。\n门上刻着星、沙、泉三个记号。'],
    ],
    c3_sw_star_s: [
      ['if', 'c3_spring_open', 'c3_sw_done'],
      ['say', 'sys', '星辰纹样的机关转动了。'],
      ['set', 'c3_ord1'],
    ],
    c3_sw_sand_s: [
      ['if', 'c3_spring_open', 'c3_sw_done'],
      ['say', 'sys', '黄沙纹样的机关转动了。'],
      ['ifnot', 'c3_ord1', 'c3_order_fail'],
      ['set', 'c3_ord2'],
    ],
    c3_sw_spring_s: [
      ['if', 'c3_spring_open', 'c3_sw_done'],
      ['say', 'sys', '清泉纹样的机关转动了。'],
      ['ifnot', 'c3_ord2', 'c3_order_fail'],
      ['set', 'c3_spring_open'],
      ['shake', 20],
      ['notice', '地下传来水声，石门打开了。'],
    ],
    c3_order_fail: [
      ['unset', 'c3_sw_star'],
      ['unset', 'c3_sw_sand'],
      ['unset', 'c3_sw_spring'],
      ['unset', 'c3_ord1'],
      ['unset', 'c3_ord2'],
      ['shake', 10],
      ['say', 'sys', '三块机关同时弹回了原位。'],
    ],
    c3_sw_done: [
      ['say', 'sys', '机关空转了几下。\n石门已经开着了。'],
    ],

    // ---------------- C3-7 壁画二 ----------------
    c3_mural2_scene: [
      ['bgm', 'mystery'],
      ['say', 'sys', '回廊南墙上，有一幅\n和其他壁画都不一样的画。'],
      ['say', 'sys', '一盏灯。\n灯下跪着一个人。'],
      ['say', 'sys', '一条光做的锁链从灯里垂下来，\n轻轻连着那个人的心口。'],
      ['say', 'mira', '「灯以人续，\n光以命偿」……'],
      ['say', 'eileen', '如果灯的光，\n是从人身上……'],
      ['say', 'eileen', '那一盏灯每年要用掉……\n全境有多少盏灯……'],
      ['say', 'sys', '艾琳的手指停在半空，\n脸色一点点白了下去。'],
      ['say', 'silas', '艾琳？'],
      ['say', 'eileen', '……没什么。只是一个很糟的算式。\n我大概算错了。'],
      ['say', 'bran', '算错了就再算一遍。\n不急在这一时。'],
      ['say', 'mira', '我们先往下走吧。\n答案也许在更深的地方。'],
      ['set', 'c3_mural2'],
      ['bgm', 'ruins'],
    ],
    c3_mural2_look: [
      ['say', 'sys', '灯下跪着的人低着头。\n看不清他的脸。'],
    ],

    // ---------------- C3-8 灰衣执事 ----------------
    c3_cultists: [
      ['if', 'c3_cultists_down', 'c3_noop'],
      ['say', 'c3_deacon', '止步。'],
      ['say', 'c3_deacon', '灰冕大人说过——\n别让他们下去。'],
      ['say', 'silas', '灰冕在下面？'],
      ['say', 'c3_deacon', '大人早就走了。他只是不想\n让任何人再看到那些东西。'],
      ['say', 'eileen', '那些东西？\n你是说墙上的壁画？'],
      ['say', 'c3_deacon', '请回吧。我们不想伤人，\n大人也不许我们伤人。'],
      ['say', 'bran', '巧了，我们也不想。'],
      ['say', 'silas', '但我们必须下去。'],
      ['say', 'c3_deacon', '……那就只好得罪了。'],
      ['battle', 'c3_g_cultists'],
      ['say', 'sys', '灰衣人们力竭地坐倒在地，\n灰灯笼滚到了一边。'],
      ['say', 'c3_deacon', '……果然拦不住。'],
      ['say', 'mira', '你们为什么要跟着灰冕？'],
      ['say', 'c3_deacon', '我原本是个守灯人。\n灯灭以后，我的病反而好了。'],
      ['say', 'eileen', '……！'],
      ['say', 'c3_deacon', '灰冕大人往北去了。\n去那座……他曾经被关过的修院。'],
      ['say', 'silas', '被关过？'],
      ['say', 'c3_deacon', '我只知道这么多。\n去吧，你们自己去看。'],
      ['fadeout'],
      ['set', 'c3_cultists_down'],
      ['wait', 20],
      ['fadein'],
      ['say', 'bran', '……走了。\n那人走路的样子，倒像个老实人。'],
    ],

    // ---------------- 坠星之间：Boss ----------------
    c3_boss_event: [
      ['if', 'c3_boss_down', 'c3_noop'],
      ['say', 'sys', '石厅高得看不见顶。\n细沙从黑暗里簌簌落下。'],
      ['say', 'mira', '好安静……\n像有谁在屏住呼吸。'],
      ['shake', 30],
      ['say', 'sys', '地上的沙流动起来，\n聚成一条巨大的蛇身——'],
      ['flash', '#d0a060'],
      ['say', 'c3_mirage', '……光……\n给我……光……'],
      ['say', 'eileen', '额头那块黑石——\n又是黑色星核！'],
      ['say', 'bran', '这回是条大虫子。\n都醒着点，别被它晃睡了！'],
      ['say', 'silas', '来了！'],
      ['battle', 'c3_g_boss'],
      ['set', 'c3_boss_down'],
      ['goto', 'c3_after_boss'],
    ],
    // C3-11 坠星残片 / 艾琳坦白
    c3_after_boss: [
      ['say', 'sys', '蜃砂之母化作一阵热风，\n散进了沙里。'],
      ['say', 'sys', '黑色的晶石落在地上，\n碎成了一捧粉末。'],
      ['say', 'sys', '祭坛前的地面上，\n嵌着一块淡金色的碎片。'],
      ['say', 'mira', '好暖……\n和晨风村的星核一样。'],
      ['say', 'eileen', '旁边还有一个坑。\n边缘很新——有人撬走了一块。'],
      ['say', 'bran', '灰冕来过。'],
      ['item', 'c3_star_relic', 1],
      ['say', 'eileen', '……我有件事，\n一直没说。'],
      ['say', 'eileen', '灰冕……\n我想，是洛温学长。'],
      ['say', 'silas', '洛温？'],
      ['say', 'eileen', '书院里最好的学生。\n我的共鸣魔法，是他手把手教的。'],
      ['say', 'eileen', '沉书塔里他叫我名字的声音……\n我不会认错。'],
      ['say', 'mira', '所以那天回港的路上，\n你一句话都没说。'],
      ['say', 'eileen', '对不起。我想先自己弄清楚，\n结果越弄越不清楚。'],
      ['say', 'silas', '洛温……\n没听过的名字。'],
      ['say', 'sys', '这个名字对塞拉斯来说，\n没有任何意义。至少现在还没有。'],
      ['say', 'bran', '说出来就好。\n下回别一个人扛着。'],
      ['say', 'eileen', '……嗯。'],
      ['say', 'silas', '走吧。先把残片带回绿洲。\n泉水等不了 37 天。'],
      ['say', 'eileen', '……你居然记得那个数。'],
      ['set', 'c3_eileen_confess'],
      ['fadeout'],
      ['warp', 'c3_town', 15, 8, 'up'],
      ['notice', '把坠星残片放回绿洲的星灯里吧。'],
    ],
    c3_altar: [
      ['ifnot', 'c3_boss_down', 'c3_altar_before'],
      ['say', 'sys', '祭坛前有一个新撬开的浅坑。\n坑底还留着淡淡的金光。'],
    ],
    c3_altar_before: [
      ['say', 'sys', '古老的祭坛。\n台面被磨得发亮，像被无数人跪拜过。'],
    ],
    c3_mural3_look: [
      ['say', 'sys', '壁画上，跪着的星\n一点点碎成了许多小小的光。'],
    ],
  },

  // ==================================================================
  // 英雄技能（STORY 8.6 的第三章部分；仅在全局表缺失时补上）
  // ==================================================================
  skills: Object.assign(
    fallback('skills', {
      tidal_hymn:     { name: '潮光颂', mp: 22, target: 'allies', type: 'heal', power: 260, element: null, anim: 'heal', field: true, desc: '潮水般的星光漫过全体同伴，恢复体力。' },
      star_judgement: { name: '星裁',   mp: 20, target: 'enemy',  type: 'mag',  power: 300, element: 'holy', anim: 'holy', desc: '星光凝成的审判之剑。圣属性。' },
      blizzard:       { name: '霜爆',   mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'ice', anim: 'ice', desc: '寒气在敌阵中炸开。冰属性，全体。' },
      thunder_net:    { name: '雷网',   mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'thunder', anim: 'thunder', desc: '织成网状的雷光罩住敌群。雷属性，全体。' },
      hush:           { name: '缄言',   mp: 8,  target: 'enemy',  type: 'mag',  power: 30,  element: null, anim: 'dark', status: 'silence', chance: 0.6, desc: '封住一名敌人的咒语，使其沉默。' },
    }),
    {
      // --- 敌人技能 ---
      c3_eel_coil:    { name: '缠绕',     mp: 0, target: 'enemy',   type: 'phys', power: 150, element: null,      anim: 'hit',   desc: '' },
      c3_pincer:      { name: '钳击',     mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,      anim: 'hit',   desc: '' },
      c3_sand_dive:   { name: '潜沙冲撞', mp: 0, target: 'enemy',   type: 'phys', power: 170, element: null,      anim: 'hit',   desc: '' },
      c3_tail_sting:  { name: '尾针',     mp: 0, target: 'enemy',   type: 'phys', power: 120, element: null,      anim: 'slash', status: 'poison', chance: 0.5, desc: '' },
      c3_lull:        { name: '催眠',     mp: 0, target: 'enemy',   type: 'mag',  power: 30,  element: null,      anim: 'dark',  status: 'sleep', chance: 0.4, desc: '' },
      c3_sweep:       { name: '横扫',     mp: 0, target: 'enemies', type: 'phys', power: 110, element: null,      anim: 'slash', desc: '' },
      c3_grey_candle: { name: '灰烛',     mp: 0, target: 'enemy',   type: 'mag',  power: 120, element: 'dark',    anim: 'dark',  desc: '' },
      c3_hush_word:   { name: '噤声',     mp: 0, target: 'enemy',   type: 'mag',  power: 40,  element: null,      anim: 'dark',  status: 'silence', chance: 0.4, desc: '' },
      c3_ash_hymn:    { name: '灰之颂',   mp: 0, target: 'enemies', type: 'mag',  power: 70,  element: 'dark',    anim: 'dark',  desc: '' },
      c3_twin_lull:   { name: '催眠',     mp: 0, target: 'enemy',   type: 'mag',  power: 20,  element: null,      anim: 'dark',  status: 'sleep', chance: 0.5, desc: '' },
      // --- Boss 蜃砂之母 ---
      c3_dream_haze:  { name: '蜃梦',     mp: 0, target: 'enemies', type: 'mag',  power: 60,  element: null,      anim: 'dark',  status: 'sleep', chance: 0.45, desc: '' },
      c3_sand_coil:   { name: '沙缠',     mp: 0, target: 'enemy',   type: 'phys', power: 190, element: null,      anim: 'hit',   desc: '' },
      c3_quicksand:   { name: '流沙',     mp: 0, target: 'enemies', type: 'phys', power: 120, element: null,      anim: 'hit',   desc: '' },
      c3_heat_wave:   { name: '热浪',     mp: 0, target: 'enemies', type: 'mag',  power: 130, element: 'fire',    anim: 'fire',  desc: '' },
    }
  ),

  // ==================================================================
  // 道具
  // ==================================================================
  items: Object.assign(
    // 魔导书（全局 id；仅在全局表缺失时补上）
    fallback('items', {
      tome_blizzard:    { name: '魔导书·霜爆', price: 1200, type: 'tome', skill: 'blizzard', hero: 'eileen', desc: '艾琳使用后学会「霜爆」（冰属性全体魔法）。' },
      tome_thunder_net: { name: '魔导书·雷网', price: 1200, type: 'tome', skill: 'thunder_net', hero: 'eileen', desc: '艾琳使用后学会「雷网」（雷属性全体魔法）。' },
      tome_hush:        { name: '魔导书·缄言', price: 1500, type: 'tome', skill: 'hush', hero: 'eileen', desc: '艾琳使用后学会「缄言」（使一名敌人沉默）。' },
    }),
    {
      // 关键道具
      c3_star_relic:     { name: '坠星残片', price: 0, type: 'key', desc: '坠星之间的淡金色碎片，握在手里暖暖的。' },
      c3_camel_bell:     { name: '老琥珀的铜铃', price: 0, type: 'key', desc: '刻着一圈小骆驼的铜驼铃。塔希尔在找它。' },
      c3_severin_letter: { name: '赛弗林的信', price: 0, type: 'key', desc: '赛弗林导师写给绿洲老学者的信。' },

      // 素材
      c3_mat_copper: { name: '赤砂铜', price: 70, type: 'material', desc: '带着红沙的铜块，质地很硬。' },
      c3_mat_sting:  { name: '蝎尾针', price: 70, type: 'material', desc: '红铜色的弯针，尖端还有点麻。' },
      c3_mat_pearl:  { name: '蜃珠',   price: 90, type: 'material', desc: '珠子里有扭曲晃动的光影。' },

      // 武器
      c3_sunsand_sword: { name: '曜砂剑',   price: 2200, type: 'weapon', atk: 34, equip: ['silas'], desc: '赤砂铜打的长剑，剑身像沙丘一样泛着金光。' },
      c3_sun_staff:     { name: '日轮杖',   price: 1600, type: 'weapon', atk: 13, mag: 7, equip: ['mira'], desc: '神殿祭司的手杖，杖头是一轮小小的太阳。' },
      c3_storm_axe:     { name: '沙暴战斧', price: 2400, type: 'weapon', atk: 32, equip: ['bran'], desc: '布兰用赤砂铜和蝎尾针锻成的战斧，挥起来呼呼作响。' },
      c3_mirage_wand:   { name: '蜃珠杖',   price: 2000, type: 'weapon', atk: 11, mag: 10, equip: ['eileen'], desc: '镶着蜃珠的短杖，魔力会在珠子里打转。' },

      // 防具
      c3_copper_scale:  { name: '赤铜鳞甲', price: 2000, type: 'armor', def: 21, mdf: 8,  equip: ['silas'], desc: '赤铜鳞片缀成的轻甲，不怕沙磨。' },
      c3_silk_vestment: { name: '沙绢圣衣', price: 1900, type: 'armor', def: 12, mdf: 19, equip: ['mira'], desc: '绿洲织工的沙绢做成，薄而凉爽。' },
      c3_studded_plate: { name: '铜钉重甲', price: 2100, type: 'armor', def: 24, mdf: 7,  equip: ['bran'], desc: '钉满铜钉的厚甲，布兰说穿着刚好。' },
      c3_sand_cloak:    { name: '沙行斗篷', price: 1800, type: 'armor', def: 11, mdf: 18, equip: ['eileen'], desc: '驼队用的防沙斗篷，兜帽很大，适合怕晒的人。' },

      // 饰品
      c3_waking_bell: { name: '醒梦铃',   price: 1200, type: 'accessory', spd: 2, immune: ['sleep'], desc: '清脆的铃声能驱散睡意。防止睡眠，速度+2。' },
      c3_wind_boots:  { name: '疾风靴',   price: 2500, type: 'accessory', spd: 5, desc: '鞋底轻得像踩着风。速度+5。' },
      c3_sage_ring:   { name: '贤者指环', price: 2800, type: 'accessory', mag: 8, desc: '刻着古老星文的指环。魔力+8。' },
    }
  ),

  // ==================================================================
  // 敌人（STORY 5.7；HP 600~1300，exp 300~450，gold 150~250）
  // ==================================================================
  enemies: {
    // 海上（Lv16~18）
    c3_seaeel:      { name: '浪鳗',     sprite: 'e_seaeel',      hp: 650,  mp: 0, atk: 58, def: 32, mag: 30, mdf: 26, spd: 15,
                      exp: 300, gold: 150, drops: [['c2_mat_scale', 0.3]], weak: ['thunder'], resist: [], skills: [['attack', 3], ['c3_eel_coil', 1]] },
    c3_reefcrab:    { name: '礁壳蟹',   sprite: 'e_reefcrab',    hp: 780,  mp: 0, atk: 56, def: 62, mag: 20, mdf: 24, spd: 8,
                      exp: 330, gold: 170, drops: [['c3_mat_copper', 0.2]], weak: ['thunder'], resist: [], skills: [['attack', 3], ['c3_pincer', 1]] },
    // 赤砂荒原（Lv17~20）
    c3_sandfin:     { name: '沙鳍鱼',   sprite: 'e_sandfin',     hp: 820,  mp: 0, atk: 64, def: 38, mag: 25, mdf: 28, spd: 16,
                      exp: 340, gold: 170, drops: [['hi_herb', 0.2]], weak: ['ice'], resist: [], skills: [['attack', 3], ['c3_sand_dive', 1]] },
    c3_scorpion:    { name: '赤尾蝎',   sprite: 'e_scorpion',    hp: 760,  mp: 0, atk: 62, def: 44, mag: 30, mdf: 30, spd: 13,
                      exp: 350, gold: 180, drops: [['c3_mat_sting', 0.3]], weak: ['ice'], resist: [], skills: [['attack', 2], ['c3_tail_sting', 1]] },
    c3_mirage:      { name: '蜃影',     sprite: 'e_mirage',      hp: 640,  mp: 0, atk: 42, def: 160, mag: 54, mdf: 16, spd: 14,
                      exp: 380, gold: 190, drops: [['c3_mat_pearl', 0.25]], weak: ['holy'], resist: [], immune: ['poison'], skills: [['attack', 2], ['c3_lull', 2]] },
    // 神殿（Lv20~23）
    c3_sandsoldier: { name: '砂岩兵俑', sprite: 'e_sandsoldier', hp: 1300, mp: 0, atk: 70, def: 52, mag: 20, mdf: 34, spd: 9,
                      exp: 440, gold: 230, drops: [['c3_mat_copper', 0.3]], weak: ['thunder', 'ice'], resist: [], immune: ['poison'], skills: [['attack', 2], ['c3_sweep', 1]] },
    c3_greyrobe:    { name: '灰衣信徒', sprite: 'e_greyrobe',    hp: 1000, mp: 0, atk: 52, def: 42, mag: 64, mdf: 48, spd: 13,
                      exp: 420, gold: 240, drops: [['voice_leaf', 0.2], ['mint_drop', 0.2]], weak: [], resist: ['dark'], skills: [['attack', 1], ['c3_grey_candle', 2], ['c3_hush_word', 1]] },
    // 剧情战：灰衣执事（与两名信徒一起，约 Lv22）
    c3_greydeacon:  { name: '灰衣执事', sprite: 'e_greyrobe',    hp: 2600, mp: 0, atk: 60, def: 48, mag: 72, mdf: 55, spd: 14,
                      exp: 900, gold: 500, drops: [['ether_drop', 0.5]], weak: [], resist: ['dark'], skills: [['attack', 1], ['c3_grey_candle', 2], ['c3_hush_word', 1], ['c3_ash_hymn', 1]] },
    // Boss：蜃砂之母（STORY 5.6）
    c3_mirage_boss: { name: '蜃砂之母', sprite: 'boss_mirage',   hp: 15000, mp: 0, atk: 80, def: 60, mag: 78, mdf: 50, spd: 16,
                      exp: 6000, gold: 3000, drops: [], weak: ['ice'], resist: ['fire', 'thunder'], immune: ['poison', 'sleep'], boss: true,
                      skills: [['attack', 2], ['c3_dream_haze', 2], ['c3_sand_coil', 2], ['c3_quicksand', 1], ['c3_heat_wave', 2]] },
    c3_mirage_twin: { name: '蜃影分身', sprite: 'e_mirage',      hp: 1200, mp: 0, atk: 42, def: 150, mag: 50, mdf: 20, spd: 10,
                      exp: 400, gold: 0, drops: [], weak: ['holy'], resist: [], immune: ['poison'], skills: [['attack', 1], ['c3_twin_lull', 1]] },
  },

  // ==================================================================
  // 敌群（单人全额经验：海上 ~600~1000，荒原 ~700~1100，神殿 ~900~1300）
  // ==================================================================
  groups: {
    // 海上（world.seaEncounter 引用，第二章负责人放置）
    c3_g_sea1: { enemies: ['c3_seaeel', 'c3_seaeel'], bg: 'sea' },
    c3_g_sea2: { enemies: ['c3_reefcrab', 'c3_seaeel'], bg: 'sea' },
    c3_g_sea3: { enemies: ['c3_seaeel', 'c3_reefcrab', 'c3_seaeel'], bg: 'sea' },
    // 赤砂荒原
    c3_g_des1: { enemies: ['c3_sandfin', 'c3_sandfin'], bg: 'desert' },
    c3_g_des2: { enemies: ['c3_scorpion', 'c3_sandfin'], bg: 'desert' },
    c3_g_des3: { enemies: ['c3_mirage', 'c3_scorpion'], bg: 'desert' },
    c3_g_des4: { enemies: ['c3_scorpion', 'c3_mirage', 'c3_scorpion'], bg: 'desert' },
    // 神殿 1F
    c3_g_t1_1: { enemies: ['c3_sandsoldier', 'c3_scorpion'], bg: 'ruins' },
    c3_g_t1_2: { enemies: ['c3_mirage', 'c3_mirage'], bg: 'ruins' },
    c3_g_t1_3: { enemies: ['c3_sandsoldier', 'c3_mirage'], bg: 'ruins' },
    c3_g_t1_4: { enemies: ['c3_scorpion', 'c3_mirage', 'c3_scorpion'], bg: 'ruins' },
    // 神殿 B1
    c3_g_t2_1: { enemies: ['c3_greyrobe', 'c3_sandsoldier'], bg: 'ruins' },
    c3_g_t2_2: { enemies: ['c3_mirage', 'c3_greyrobe', 'c3_mirage'], bg: 'ruins' },
    c3_g_t2_3: { enemies: ['c3_sandsoldier', 'c3_sandsoldier'], bg: 'ruins' },
    c3_g_t2_4: { enemies: ['c3_greyrobe', 'c3_scorpion', 'c3_greyrobe'], bg: 'ruins' },
    // 剧情战 / Boss
    c3_g_cultists: { enemies: ['c3_greyrobe', 'c3_greydeacon', 'c3_greyrobe'], bg: 'ruins', bgm: 'tension' },
    c3_g_boss:     { enemies: ['c3_mirage_twin', 'c3_mirage_boss', 'c3_mirage_twin'], bg: 'boss', bgm: 'boss2' },
  },

  shops: {
    c3_items: ['hi_herb', 'ether_drop', 'antidote', 'voice_leaf', 'mint_drop', 'revive_feather', 'repel_incense', 'tome_hush'],
    c3_arms: ['c3_sunsand_sword', 'c3_copper_scale', 'c3_silk_vestment', 'c3_studded_plate', 'c3_mirage_wand', 'c3_sand_cloak', 'c3_wind_boots', 'c3_sage_ring'],
  },

  speakers: {
    desert_elder: { name: '萨迪娅长老' },
    caravan:      { name: '塔希尔' },
    c3_captain:   { name: '杜朗港务长' },
    c3_greyrobe:  { name: '灰衣布道者' },
    c3_deacon:    { name: '灰衣执事' },
    c3_man:       { name: '绿洲男子' },
    c3_woman:     { name: '绿洲女子' },
    c3_traveler:  { name: '旅人' },
    c3_smith:     { name: '武器商' },
    c3_scholar:   { name: '隐居学者' },
    c3_mirage:    { name: '蜃砂之母' },
  },

  quests: {
    c3_q_camelbell: { name: '失落的驼铃', giver: '塔希尔商队长', desc: '头驼「老琥珀」的铜铃丢在了赤砂荒原西侧的沙岩迷阵里。', start: 'c3_q_camelbell_on', done: 'c3_q_camelbell_done', reward: '醒梦铃、500 金' },
    c3_q_letter:    { name: '沙中信笺', giver: '艾琳', desc: '把赛弗林导师的信交给住在绿洲城西小屋的老学者。', start: 'c3_q_letter_on', done: 'c3_q_letter_done', reward: '魔导书·雷网' },
  },

  recipes: {
    c3_r_storm_axe:   { result: 'c3_storm_axe', materials: { c3_mat_copper: 4, c3_mat_sting: 2 }, gold: 900 },
    c3_r_waking_bell: { result: 'c3_waking_bell', materials: { c3_mat_pearl: 2, c3_mat_copper: 2 }, gold: 800 },
  },
};

};
__mods["js/data/chapters/ch4.js"]=function(module,exports,require){
// 《晨灯物语》第四章「灰冕之名」
// 依据 docs/STORY.md 第 6 节。格式见 docs/DATA_SPEC.md、docs/ENGINE_V2.md。
//
// 流程：c4_start（船→北岸码头）→ 霜钟镇 c4_town（灰病、石化教学）→ 旅店之夜（托宾被带走、布兰坦白）
//   → 白棘雪原 c4_snowfield → 霜冠修院 1F c4_dungeon1（霜钟三响、名册：洛温·格林、石碑「解石祷」）
//   → 地下冰窟 c4_dungeon2（《继灯录》、冰块+推石、托宾、石碑「再明」）
//   → 圣灯厅 c4_dungeon3（洛温揭面、Boss 灰冕、灯卫骑士）→ 回霜钟镇（灰病退去）→ c5_start
//
// 主要 flag（章内一律 c4_ 前缀；跨章 flag 见 STORY 10.5）：
//   c4_started c4_arrived c4_tobin_taken bran_confessed lowen_named c4_truth2 c4_tobin_back
//   lowen_revealed c4_boss_down c4_lowen_fled c4_done
//   机关：c4_g1~3（三道闸门）c4_bellf_a/b/c（钟的显示）c4_ice_1~3（冰块）c4_p_cave（冰窟压力板）
//   支线：c4_q_mittens_on/_done，c4_q_names_on/_done，c4_name1~5
//
// 数值（STORY 8.1）：本章 Lv24→32，杂兵 HP 1200~2400、exp 550~800、gold 300~450；
//   雪原组均约 1450exp，1F 约 1700，冰窟约 2150；全章约 50 场 + Boss 12000 ≈ 93600。
//   参考：Lv28 塞拉斯 atk≈106（含曜砂剑）def≈66 mdf≈34；米拉 mag≈79 mdf≈78；艾琳 mag≈104。

// ------------------------------------------------------------------
// 全局 id 的兜底定义
// STORY 10.1 把石碑技 / 魔导书技 / tome_* 道具 / speaker lowen 划给 db.js（数值主策），
// 但本章需要它们。若 db.js 或其他章节已经定义，就不重复定义（避免 content.js 的 key 冲突）。
// ------------------------------------------------------------------
const DB0 = require('../db.js');
const SIBLINGS = [];
try { SIBLINGS.push(require('./ch2.js')); } catch (e) {}
try { SIBLINGS.push(require('./ch3.js')); } catch (e) {}
try { SIBLINGS.push(require('./ch5.js')); } catch (e) {}
function definedElsewhere(kind, id) {
  if (DB0[kind] && Object.prototype.hasOwnProperty.call(DB0[kind], id)) return true;
  return SIBLINGS.some((m) => m && m[kind] && Object.prototype.hasOwnProperty.call(m[kind], id));
}
function fallback(kind, defs, own) {
  const out = Object.assign({}, own || {});
  for (const id in defs) if (!definedElsewhere(kind, id)) out[id] = defs[id];
  return out;
}
// 第五章开场脚本在 ch5.js 中；未合入时临时以 end_demo 收尾（STORY 10.4）
const HAS_C5 = SIBLINGS.some((m) => m && m.scripts && m.scripts.c5_start) || !!(require('../scripts.js').c5_start);

// 引导提示文本（STORY 第 9 节 20、21 号）
const TIP_STONE = '【石化】完全不能行动，视为倒下，\n战斗结束后也不会解除。\n全员倒下或石化就会战败。融石软膏可以解除。';
const TIP_ICE = '【冰块】艾琳的火焰可以融化冰块，\n调查冰块即可。';
const TIP_BOSS = '【灰冕】「灰瞳」「灰潮」会让同伴石化。\n让米拉戴上暖心石坠，优先解除石化。\n他的铁冠怕雷；圣光与暗影对他只有一半效果。';

module.exports = {
  // ==================================================================
  // 地图
  // ==================================================================
  maps: {
    // ----------------------------------------------------------------
    // 霜钟镇 36x22
    // 北口(17,0)(18,0)→雪原；南口(17,21)(18,21)→大地图(24,7)
    // 旅店门(6,13) 商铺门(28,13)；霜钟 h(11,8)；星灯 L(23,8)；铁砧(31,14)
    // ----------------------------------------------------------------
    c4_town: {
      name: '霜钟镇',
      bgm: 'frostbell',
      tiles: [
        'mmmmmmmmmmmmmmmmmSSmmmmmmmmmmmmmmmmm',
        'mYYYSSSSSSSSSSSSS==SSSSSSSSSSSSSYYYm',
        'mYSSSrrrrrSSSSSSS==SSSSSSSrrrrrSSSYm',
        'mYSSSrrrrrSSSSSSS==SSSSSSSrrrrrSSSYm',
        'mSSSSwnwnwSSSSSSS==SSSSSSSwnwnwSSSSm',
        'mSSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSSm',
        'mSSSSSS======================SSSSSSm',
        'mSSSSSS=SSrrrSSSS==SSSSSSSSS=SSSSSSm',
        'mSYSSSS=SSPhPSSSS==SSSSLSSSS=SSSYSSm',
        'mSSSSSS=SSSSSSSSS==SSSSSSSSS=SSSSSSm',
        'mSSSSSS======================SSSSSSm',
        'mSSrrrrrrrSSSSSSS==SSSSSSrrrrrrrSSSm',
        'mSSrrrrrrrSSSSSSS==SSSSSSrrrrrrrSSSm',
        'mSSwnwdwnwSSSSSSS==SSSSSSwnwdwnwSSSm',
        'mSSSSS=SSSSSSSSSS==SSSSSSSSS=SSSSSSm',
        'mSSSSS========================SSSSSm',
        'mSYSSSSSSSSSSSSSS==SSSSSSSSSSSSSSYSm',
        'mSSSSoSSSSSSSSSSS==SSSSSSSSSSSSSSSSm',
        'mYSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSYm',
        'mYYSSSSSSSSSSSSSS==SSSSSSSSSSSSSSYYm',
        'mYYYYYYYYYYYYYYYS==SYYYYYYYYYYYYYYYm',
        'mmmmmmmmmmmmmmmmmSSmmmmmmmmmmmmmmmmm',
      ],
      encounter: null,
      events: [
        // 出入口
        { id: 'to_snow_a', type: 'warp', x: 17, y: 0, to: 'c4_snowfield', tx: 19, ty: 28, dir: 'up' },
        { id: 'to_snow_b', type: 'warp', x: 18, y: 0, to: 'c4_snowfield', tx: 20, ty: 28, dir: 'up' },
        { id: 'to_world_a', type: 'warp', x: 17, y: 21, to: 'world', tx: 24, ty: 7, dir: 'down' },
        { id: 'to_world_b', type: 'warp', x: 18, y: 21, to: 'world', tx: 24, ty: 7, dir: 'down' },
        { id: 'door_inn', type: 'warp', x: 6, y: 13, to: 'c4_inn', tx: 7, ty: 7, dir: 'up' },
        { id: 'door_shop', type: 'warp', x: 28, y: 13, to: 'c4_shop', tx: 6, ty: 7, dir: 'up' },
        // 托宾被带走之前，北口不放行
        { id: 'north_hold_a', type: 'trigger', x: 17, y: 2, script: 'c4_not_yet', hideIf: 'c4_tobin_taken' },
        { id: 'north_hold_b', type: 'trigger', x: 18, y: 2, script: 'c4_not_yet', hideIf: 'c4_tobin_taken' },

        // 广场
        { id: 'bell', type: 'sign', x: 11, y: 8, script: 'c4_bell_sign' },
        { id: 'lamp', type: 'sign', x: 23, y: 8, script: 'c4_lamp_sign' },
        { id: 'well', type: 'sign', x: 5, y: 17, script: 'c4_well' },
        { id: 'save_t', type: 'save', x: 20, y: 5 },
        { id: 'ig', type: 'npc', x: 12, y: 9, sprite: 'bellringer', dir: 'down', move: 'still', script: 'c4_talk_ig' },
        { id: 'mayor', type: 'npc', x: 22, y: 9, sprite: 'elder', dir: 'down', move: 'still', script: 'c4_talk_mayor' },
        { id: 'snow_m1', type: 'npc', x: 4, y: 9, sprite: 'snow_m', dir: 'down', move: 'wander', script: 'c4_talk_snow_m' },
        { id: 'snow_f1', type: 'npc', x: 31, y: 9, sprite: 'snow_f', dir: 'left', move: 'wander', script: 'c4_talk_snow_f' },
        { id: 'kid', type: 'npc', x: 21, y: 17, sprite: 'child', dir: 'up', move: 'wander', script: 'c4_talk_child' },

        // 石化的镇民（灰病）→ 第四章结束后恢复
        { id: 'stone_1', type: 'block', x: 9, y: 9, sprite: 'stone_person', script: 'c4_stone_1', hideIf: 'c4_done' },
        { id: 'stone_2', type: 'block', x: 20, y: 9, sprite: 'stone_person', script: 'c4_stone_2', hideIf: 'c4_done' },
        { id: 'stone_3', type: 'block', x: 14, y: 17, sprite: 'stone_person', script: 'c4_stone_3', hideIf: 'c4_done' },
        { id: 'thawed_1', type: 'npc', x: 9, y: 9, sprite: 'snow_m', dir: 'down', move: 'still', script: 'c4_talk_thawed_1', showIf: 'c4_done' },
        { id: 'thawed_2', type: 'npc', x: 20, y: 9, sprite: 'snow_f', dir: 'down', move: 'still', script: 'c4_talk_thawed_2', showIf: 'c4_done' },
        { id: 'thawed_3', type: 'npc', x: 14, y: 17, sprite: 'snow_m', dir: 'down', move: 'still', script: 'c4_talk_thawed_3', showIf: 'c4_done' },

        // 铁砧与托宾
        { id: 'anvil', type: 'block', x: 31, y: 14, sprite: 'anvil', script: 'c4_anvil' },
        { id: 'tobin', type: 'npc', x: 32, y: 14, sprite: 'apprentice', dir: 'left', move: 'still', script: 'c4_talk_tobin', showIf: 'tobin_aboard', hideIf: 'c4_tobin_taken' },
        { id: 'tobin_back', type: 'npc', x: 30, y: 14, sprite: 'apprentice', dir: 'right', move: 'still', script: 'c4_talk_tobin_back', showIf: 'c4_tobin_back' },

        // 宝箱
        { id: 'c4_chest_town', type: 'chest', x: 33, y: 18, item: 'soft_salve', qty: 2 },
      ],
    },

    // ----------------------------------------------------------------
    // 霜钟旅店「暖炉屋」15x9
    // ----------------------------------------------------------------
    c4_inn: {
      name: '暖炉屋',
      bgm: 'frostbell',
      tiles: [
        'wwwwwwwwwwwwwww',
        'wwwwnwwwwwwnwww',
        'w_________B_B_w',
        'w_________B_B_w',
        'w_ccccc_______w',
        'w_____________w',
        'w_____________w',
        'wx___________xw',
        'wwwwwwwdwwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 7, y: 8, to: 'c4_town', tx: 6, ty: 14, dir: 'down' },
        { id: 'innkeeper', type: 'npc', x: 3, y: 3, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'c4_inn' },
        { id: 'guest', type: 'npc', x: 11, y: 6, sprite: 'snow_m', dir: 'left', move: 'wander', script: 'c4_inn_guest' },
        { id: 'inn_kid', type: 'npc', x: 8, y: 7, sprite: 'child', dir: 'up', move: 'still', script: 'c4_inn_kid_talk', showIf: 'c4_night', hideIf: 'c4_tobin_taken' },
        { id: 'fire', type: 'sign', x: 13, y: 7, script: 'c4_inn_fire' },
      ],
    },

    // ----------------------------------------------------------------
    // 霜钟商铺 13x9（左：道具 右：武器防具）
    // ----------------------------------------------------------------
    c4_shop: {
      name: '霜钟商铺',
      bgm: 'frostbell',
      tiles: [
        'wwwwwwwwwwwww',
        'wwwwnwwwnwwww',
        'wxx_______XXw',
        'w___________w',
        'wccccc_cccccw',
        'w___________w',
        'w___________w',
        'wx_________Xw',
        'wwwwwwdwwwwww',
      ],
      encounter: null,
      events: [
        { id: 'exit', type: 'warp', x: 6, y: 8, to: 'c4_town', tx: 28, ty: 14, dir: 'down' },
        { id: 'merchant', type: 'npc', x: 3, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'c4_shop_items' },
        { id: 'smith', type: 'npc', x: 9, y: 3, sprite: 'snow_m', dir: 'down', move: 'still', script: 'c4_shop_arms' },
      ],
    },

    // ----------------------------------------------------------------
    // 白棘雪原 40x30
    // 南口(19,29)(20,29)→霜钟镇；北端修院大门(19,1)(20,1)→c4_dungeon1
    // 冰湖中央的小岛(17~22,14~15) 有霜铁宝箱，入口是水环东侧缺口(27,15)
    // ----------------------------------------------------------------
    c4_snowfield: {
      name: '白棘雪原',
      bgm: 'monastery',
      tiles: [
        'mmmmmmmmmmmmmmmWWWWWWWWWWmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmmmWWHWddWHWWmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmYYSSSS==SSSSYYmmmmmmmmmmmmm',
        'mmmmmmmmmmmYYSSSSSS==SSSSSSYYmmmmmmmmmmm',
        'mmmmmmmmmYYSSSSSSSS==SSSSSSSSYYmmmmmmmmm',
        'mmmmmmmYYSSSSSYSSSS==SSSSYSSSSSYYmmmmmmm',
        'mmmmmYYSSSSSSSSSSSS==SSSSSSSSSSSSYYmmmmm',
        'mmmmYSSSSYSSSSSSSSS==SSSSSSSSSYSSSSYmmmm',
        'mmmYSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSYmmm',
        'mmYSSSSSSSSSSSSSSSS==SSSSSSSSSSSSSSSSYmm',
        'mmYSSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSYSmm',
        'mYSSSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSYm',
        'mSSSSSSIIIII~~~~~~~~~~~~~~~~IIIIISSSSSSm',
        'mSSYSSSIIIII~IIIIIIIIIIIIII~IIIIISSSYSSm',
        'mSSSSSSIIIII~IIIISSSSSSIIII~IIIIISSSSSSm',
        'mSSSSSSIIIII~IIIISSSSSSIIIIIIIIIISSSSSSm',
        'mSSSSSSIIIII~IIIIIIIIIIIIII~IIIIISSSSSSm',
        'mSSSSSSIIIII~~~~~~~~~~~~~~~~IIIIISSSSSSm',
        'mSSSYSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSSm',
        'mYSSSSSIIIIIIIIIIIIIIIIIIIIIIIIIISSSSSYm',
        'mmSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSmm',
        'mmSSSYSSSSSSSSSSSSSSSSSSSSSSSSSSSYSSSSmm',
        'mmmSSSSSSYYYYYYSSSSSSSSSSYYYYYYSSSSSSmmm',
        'mSSSSSSSmmmmmmmSSSS==SSSSmmmmmmmSSSSSSSm',
        'mSSSSSSSmmmmmmmSSSS==SSSSmmmmmmmSSSSSSSm',
        'mSSSSSSSmmmmmmmYSSS==SSSYmmmmmmmSSSSSSSm',
        'mmSSSSSmmmmmmmmYSSS==SSSYmmmmmmmmSSSSSmm',
        'mmmmmmmmmmmmmmmYYSS==SSYYmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmmmmYSS==SSYmmmmmmmmmmmmmmmm',
        'mmmmmmmmmmmmmmmmmmS==Smmmmmmmmmmmmmmmmmm',
      ],
      encounter: { steps: 18, groups: ['c4_g_snow1', 'c4_g_snow2', 'c4_g_snow3', 'c4_g_snow4', 'c4_g_snow5'] },
      safe: [[15, 23, 24, 29]],
      events: [
        { id: 'to_town_a', type: 'warp', x: 19, y: 29, to: 'c4_town', tx: 17, ty: 1, dir: 'down' },
        { id: 'to_town_b', type: 'warp', x: 20, y: 29, to: 'c4_town', tx: 18, ty: 1, dir: 'down' },
        { id: 'to_abbey_a', type: 'warp', x: 19, y: 1, to: 'c4_dungeon1', tx: 19, ty: 19, dir: 'up' },
        { id: 'to_abbey_b', type: 'warp', x: 20, y: 1, to: 'c4_dungeon1', tx: 20, ty: 19, dir: 'up' },
        { id: 'enter_a', type: 'trigger', x: 19, y: 26, script: 'c4_snow_enter' },
        { id: 'enter_b', type: 'trigger', x: 20, y: 26, script: 'c4_snow_enter' },
        { id: 'abbey_statue_a', type: 'sign', x: 17, y: 1, script: 'c4_abbey_statue' },
        { id: 'abbey_statue_b', type: 'sign', x: 22, y: 1, script: 'c4_abbey_statue' },
        { id: 'c4_chest_lake', type: 'chest', x: 19, y: 14, item: 'c4_mat_frostiron', qty: 2 },
        { id: 'c4_chest_snow_w', type: 'chest', x: 2, y: 25, item: 'c4_mat_antler', qty: 1 },
        { id: 'c4_chest_snow_e', type: 'chest', x: 37, y: 25, gold: 1500 },
        { id: 'c4_chest_snow_n', type: 'chest', x: 14, y: 3, item: 'hi_herb', qty: 3 },
      ],
    },

    // ----------------------------------------------------------------
    // 霜冠修院 1F 回廊 40x21
    // 大门(19,20)(20,20)→雪原；北走廊三道闸门(25,2)(29,2)(33,2)，尽头楼梯(37,2)→冰窟
    // 西：灯童宿舍（5 张床头名牌）；东：档案室（名册、石碑「解石祷」、钟 C）
    // 霜钟三响：钟 A 切换 G1+G2，钟 B 切换 G2+G3，钟 C 只切换 G3。最短解 A、C。
    // ----------------------------------------------------------------
    c4_dungeon1: {
      name: '霜冠修院 回廊',
      bgm: 'monastery',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWEEEEEEEEEEEEEEEEEE>WW',
        'WWWWWWWWWWWWWWWWWWWEEWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWEEEEEEEEEEEEEEWWWWWWWWWWWWW',
        'WB_B_B_B_B_WWEEEEEEEEEEEEEEWWkkkkkkkkkWW',
        'W__________WWEEIIEEEEEEIIEEWWEEEEEEEEEWW',
        'W__________WWEEIIIEEEEIIIEEWWEEkEEEkEEWW',
        'W__________WWEEEEEEHHEEEEEEWWEEkEEEkEEWW',
        'W____________EEEEEEEEEEEEEEEEEEkEEEkEEWW',
        'W__________WWEEEEEEEEEEEEEEWWEEEEEEEEEWW',
        'Wx________xWWEEIIEEEEEEIIEEWWkkEEEEEkkWW',
        'WWWWWWWWWWWWWEEEEEEEEEEEEEEWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWEEEEWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEHEEEEEEEEHEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEHEEEEEEEEHEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWEEEEEEEEEEEEWWWWWWWWWWWWWW',
        'WWWWWWWWWWWWWWWWWWWddWWWWWWWWWWWWWWWWWWW',
      ],
      encounter: { steps: 20, groups: ['c4_g_m1_1', 'c4_g_m1_2', 'c4_g_m1_3', 'c4_g_m1_4'] },
      safe: [[14, 14, 25, 19]],
      events: [
        { id: 'exit_a', type: 'warp', x: 19, y: 20, to: 'c4_snowfield', tx: 19, ty: 2, dir: 'down' },
        { id: 'exit_b', type: 'warp', x: 20, y: 20, to: 'c4_snowfield', tx: 20, ty: 2, dir: 'down' },
        { id: 'stairs', type: 'warp', x: 37, y: 2, to: 'c4_dungeon2', tx: 29, ty: 19, dir: 'left' },
        { id: 'enter_a', type: 'trigger', x: 19, y: 18, script: 'c4_d1_enter' },
        { id: 'enter_b', type: 'trigger', x: 20, y: 18, script: 'c4_d1_enter' },
        { id: 'luka', type: 'npc', x: 16, y: 15, sprite: 'monk', dir: 'down', move: 'still', script: 'c4_talk_luka' },
        { id: 'save_d1', type: 'save', x: 23, y: 15 },

        // 霜钟三响
        { id: 'bell_a', type: 'switch', x: 15, y: 5, flag: 'c4_bellf_a', script: 'c4_bell_a' },
        { id: 'bell_b', type: 'switch', x: 24, y: 5, flag: 'c4_bellf_b', script: 'c4_bell_b' },
        { id: 'bell_c', type: 'switch', x: 37, y: 10, flag: 'c4_bellf_c', script: 'c4_bell_c' },
        { id: 'gate_1', type: 'block', x: 25, y: 2, sprite: 'gate', hideIf: 'c4_g1', script: 'c4_gate_shut' },
        { id: 'gate_2', type: 'block', x: 29, y: 2, sprite: 'gate', hideIf: 'c4_g2', script: 'c4_gate_shut' },
        { id: 'gate_3', type: 'block', x: 33, y: 2, sprite: 'gate', hideIf: 'c4_g3', script: 'c4_gate_shut' },
        { id: 'inscription', type: 'sign', x: 21, y: 3, script: 'c4_inscription' },

        // 灯童宿舍：五张床头名牌
        { id: 'bed_1', type: 'sign', x: 1, y: 5, script: 'c4_name_1' },
        { id: 'bed_2', type: 'sign', x: 3, y: 5, script: 'c4_name_2' },
        { id: 'bed_3', type: 'sign', x: 5, y: 5, script: 'c4_name_3' },
        { id: 'bed_4', type: 'sign', x: 7, y: 5, script: 'c4_name_4' },
        { id: 'bed_5', type: 'sign', x: 9, y: 5, script: 'c4_name_5' },

        // 档案室
        { id: 'archive_in', type: 'trigger', x: 28, y: 9, script: 'c4_archive', once: true },
        { id: 'register', type: 'sign', x: 31, y: 8, script: 'c4_register' },
        { id: 'stele_unstone', type: 'stele', x: 33, y: 6, skill: 'unstone', hero: 'mira' },
        { id: 'c4_young_lowen', type: 'npc', x: 30, y: 10, sprite: 'young_lowen', dir: 'right', move: 'still', script: 'c4_noop', showIf: 'c4_memory' },

        // 宝箱
        { id: 'c4_chest_d1_plate', type: 'chest', x: 10, y: 6, item: 'c4_bear_plate', qty: 1 },
        { id: 'c4_chest_d1_salve', type: 'chest', x: 2, y: 11, item: 'soft_salve', qty: 2 },
        { id: 'c4_chest_d1_hall', type: 'chest', x: 26, y: 11, item: 'c4_mat_ashstone', qty: 2 },
        { id: 'c4_chest_d1_archive', type: 'chest', x: 29, y: 6, item: 'ether_drop', qty: 3 },
      ],
    },

    // ----------------------------------------------------------------
    // 修院地下冰窟 34x24
    // 入口楼梯(30,19)←1F；出口楼梯(29,4)→圣灯厅
    // 冰块：① 主路窄口(20,20) ② 推石通道西口(11,9)（正解）③ 南侧岔路(15,10)（从这边只能把石头往左推）
    // 巨石(13,9) → 向右推三格压上压力板(16,9) → 闸门(14,8) 打开 → 托宾的小室
    // ----------------------------------------------------------------
    c4_dungeon2: {
      name: '修院地下冰窟',
      bgm: 'monastery',
      tiles: [
        '##################################',
        '##################################',
        '##################################',
        '##########-------------------#####',
        '##########-------------------<####',
        '##########---------###############',
        '##########---------###############',
        '##########---------###############',
        '##############-###################',
        '######------------################',
        '######--#######-##################',
        '######--#######-##################',
        '##kkkk--kk#####-##################',
        '##--------#####-##################',
        '##-h------#####-##################',
        '##--------#####-##################',
        '##kk----kk#####-##################',
        '####-##########-##################',
        '##--SS-----IIII----###--SS---I--##',
        '##-SSS----IIIIII---###--------<-##',
        '##--S--R----II-------------R----##',
        '##----------------S###---SS-----##',
        '##--II-----R-------###--SSSS----##',
        '##################################',
      ],
      encounter: { steps: 20, groups: ['c4_g_m2_1', 'c4_g_m2_2', 'c4_g_m2_3', 'c4_g_m2_4'] },
      events: [
        { id: 'stairs_up', type: 'warp', x: 30, y: 19, to: 'c4_dungeon1', tx: 36, ty: 2, dir: 'left' },
        { id: 'to_hall', type: 'warp', x: 29, y: 4, to: 'c4_dungeon3', tx: 10, ty: 14, dir: 'up' },
        { id: 'save_d2', type: 'save', x: 25, y: 3 },

        // 冰块
        { id: 'ice_1', type: 'block', x: 20, y: 20, sprite: 'ice_block', script: 'c4_melt_1', hideIf: 'c4_ice_1' },
        { id: 'ice_2', type: 'block', x: 11, y: 9, sprite: 'ice_block', script: 'c4_melt_2', hideIf: 'c4_ice_2' },
        { id: 'ice_3', type: 'block', x: 15, y: 10, sprite: 'ice_block', script: 'c4_melt_3', hideIf: 'c4_ice_3' },
        // 推石
        { id: 'boulder', type: 'boulder', x: 13, y: 9, fixedIf: 'c4_p_cave' },
        { id: 'plate', type: 'plate', x: 16, y: 9, flag: 'c4_p_cave', latch: true, script: 'c4_p_cave_on' },
        { id: 'gate', type: 'block', x: 14, y: 8, sprite: 'gate', hideIf: 'c4_p_cave', script: 'c4_cave_gate' },

        // 冰封的石室：《继灯录》
        { id: 'vault_in', type: 'trigger', x: 4, y: 17, script: 'c4_record', once: true },
        { id: 'record', type: 'sign', x: 3, y: 14, script: 'c4_record_read' },

        // 托宾的小室
        { id: 'tobin_room', type: 'trigger', x: 14, y: 7, script: 'c4_tobin_found', once: true },
        { id: 'tobin_cave', type: 'npc', x: 12, y: 5, sprite: 'apprentice', dir: 'right', move: 'still', script: 'c4_tobin_found', hideIf: 'c4_tobin_back' },
        { id: 'campfire', type: 'block', x: 13, y: 5, sprite: 'campfire', script: 'c4_campfire' },
        { id: 'stele_dawn', type: 'stele', x: 17, y: 3, skill: 'second_dawn', hero: 'mira' },

        // 宝箱
        { id: 'c4_chest_d2_wand', type: 'chest', x: 10, y: 7, item: 'c4_cold_star_wand', qty: 1 },
        { id: 'c4_chest_d2_vault', type: 'chest', x: 8, y: 13, item: 'c4_mat_ashstone', qty: 2 },
        { id: 'c4_chest_d2_sw', type: 'chest', x: 2, y: 22, item: 'clear_incense', qty: 2 },
        { id: 'c4_chest_d2_se', type: 'chest', x: 31, y: 22, gold: 2400 },
      ],
    },

    // ----------------------------------------------------------------
    // 圣灯厅 22x16
    // 楼梯(10,15)←冰窟；前厅窄道 (10~11, 9) 触发对峙；祭坛 h(10,1)(11,1)
    // ----------------------------------------------------------------
    c4_dungeon3: {
      name: '圣灯厅',
      bgm: 'monastery',
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWW',
        'WWWWWWWWWHhhHWWWWWWWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWEPEEEEEttEEEEEPEWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWEPEEEEEttEEEEEPEWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWEPEEEEEttEEEEEPEWWW',
        'WWWEEEEEEEttEEEEEEEWWW',
        'WWWWWWWWWHttHWWWWWWWWW',
        'WWWWWWWWWPttPWWWWWWWWW',
        'WWWWWWWWWEttEWWWWWWWWW',
        'WWWWWWWWWEttEWWWWWWWWW',
        'WWWWWWWWWPttPWWWWWWWWW',
        'WWWWWWWWWEttEWWWWWWWWW',
        'WWWWWWWWWW>WWWWWWWWWWW',
      ],
      encounter: null,
      events: [
        { id: 'stairs_down', type: 'warp', x: 10, y: 15, to: 'c4_dungeon2', tx: 28, ty: 4, dir: 'left' },
        { id: 'hush_a', type: 'trigger', x: 10, y: 13, script: 'c4_hall_hush', hideIf: 'c4_boss_down' },
        { id: 'hush_b', type: 'trigger', x: 11, y: 13, script: 'c4_hall_hush', hideIf: 'c4_boss_down' },
        { id: 'meet_a', type: 'trigger', x: 10, y: 9, script: 'c4_confront', hideIf: 'c4_boss_down' },
        { id: 'meet_b', type: 'trigger', x: 11, y: 9, script: 'c4_confront', hideIf: 'c4_boss_down' },
        { id: 'altar', type: 'sign', x: 10, y: 1, script: 'c4_altar' },
        { id: 'altar_b', type: 'sign', x: 11, y: 1, script: 'c4_altar' },
        // 灰冕（揭面前 / 揭面后）
        { id: 'c4_hooded', type: 'npc', x: 10, y: 3, sprite: 'greycrown', dir: 'up', move: 'still', script: 'c4_noop', hideIf: 'lowen_revealed' },
        { id: 'c4_lowen', type: 'npc', x: 10, y: 3, sprite: 'lowen', dir: 'down', move: 'still', script: 'c4_noop', showIf: 'lowen_revealed', hideIf: 'c4_lowen_fled' },
        // 灯卫骑士（战后登场，被灰化）
        { id: 'c4_knight_a', type: 'npc', x: 9, y: 14, sprite: 'knight', dir: 'up', move: 'still', script: 'c4_noop', showIf: 'c4_knights', hideIf: 'c4_knights_stone' },
        { id: 'c4_knight_b', type: 'npc', x: 12, y: 14, sprite: 'knight', dir: 'up', move: 'still', script: 'c4_noop', showIf: 'c4_knights', hideIf: 'c4_knights_stone' },
        { id: 'knight_stone_a', type: 'block', x: 9, y: 12, sprite: 'stone_person', script: 'c4_knight_stone', showIf: 'c4_knights_stone', hideIf: 'c4_done' },
        { id: 'knight_stone_b', type: 'block', x: 12, y: 12, sprite: 'stone_person', script: 'c4_knight_stone', showIf: 'c4_knights_stone', hideIf: 'c4_done' },
      ],
    },
  },

  // ==================================================================
  // 脚本
  // ==================================================================
  scripts: {
    c4_noop: [],

    // ----------------------------------------------------------------
    // C4-0 开场（ch3 最后的脚本 goto 到这里）
    // ----------------------------------------------------------------
    c4_start: [
      ['chapter', 4, '灰冕之名'],
      ['set', 'c4_started'],
      ['ship', 'world', 24, 13],
      ['warp', 'world', 24, 12, 'up'],
      ['bgm', 'sail'],
      ['say', 'sys', '晨鸥号穿过融开的浮冰，\n靠上了北岸的旧码头。'],
      ['say', 'eileen', '「他曾被关过的修院」……\n北方只有一座修院。霜冠修院。'],
      ['say', 'mira', '灯冠院的修院？那里不是\n培养修女和灯童的地方吗……'],
      ['say', 'silas', '灰冕被关在那种地方？\n洛温……他到底是什么人。'],
      ['say', 'eileen', '……我只知道他是书院里最好的学生。\n别的，他从来不说。'],
      ['say', 'sys', '布兰站在船尾，一直望着北方。\n这一路上，他几乎没有开过口。'],
      ['say', 'silas', '布兰？'],
      ['say', 'bran', '……没什么。风大，上岸吧。'],
      ['say', 'sys', '北方的海，冷得像铁。'],
      ['notice', '雪山脚下的霜钟镇，就在码头北边。'],
    ],
    // 大地图入口（world (24,6) 的 trigger 调用）
    c4_enter_frostbell: [
      ['warp', 'c4_town', 17, 20, 'up'],
      ['ifnot', 'c4_arrived', 'c4_arrive'],
    ],

    // ----------------------------------------------------------------
    // C4-1 霜钟镇
    // ----------------------------------------------------------------
    c4_arrive: [
      ['se', 'holy'],
      ['say', 'sys', '当——当——\n低沉的钟声在雪山之间回荡。'],
      ['say', 'sys', '霜钟镇。小镇中央挂着一口巨大的铜钟，\n星灯却是暗的。'],
      ['say', 'mira', '广场上那些……是石像吗？\n怎么都像在回头张望……'],
      ['say', 'c4_mayor', '外乡人？这个时节，\n竟然还有船能靠岸。'],
      ['say', 'c4_mayor', '我是这里的镇长。镇上在闹「灰病」——\n人走着走着，就变成了石头。'],
      ['say', 'c4_mayor', '星灯半个月前熄了。我们每个时辰\n敲一次钟，靠钟声把魔物挡在外面。'],
      ['say', 'eileen', '灰色的光……石化……\n和灰冕的手法一样。'],
      ['say', 'silas', '我们在找一个穿黑袍的人。\n他往北边的修院去了。'],
      ['say', 'c4_mayor', '霜冠修院？在白棘雪原的尽头。\n那地方……荒了好多年了。'],
      ['say', 'c4_mayor', '天快黑了，雪原夜里走不得。\n先去旅店歇一晚吧。'],
      ['say', 'c4_mayor', '这个拿着。融石软膏，\n能把刚灰化的人救回来。'],
      ['item', 'soft_salve', 3],
      ['set', 'c4_arrived'],
    ],
    c4_not_yet: [
      ['say', 'silas', '天已经黑了……\n先去旅店落脚，明天一早再出发。'],
      ['move', 'player', 'DD'],
    ],
    c4_stone_1: [
      ['tip', TIP_STONE],
      ['say', 'sys', '灰白色的石像。是个高个子的男人，\n还保持着回头张望的姿势。'],
      ['say', 'mira', '……还有一点点温度。\n他还活着。我能感觉到。'],
    ],
    c4_stone_2: [
      ['tip', TIP_STONE],
      ['say', 'sys', '提着篮子的妇人。\n篮子里的面包也变成了灰色。'],
      ['say', 'bran', '……连衣角都是石头。\n这不是诅咒，是星核的力量。'],
    ],
    c4_stone_3: [
      ['tip', TIP_STONE],
      ['say', 'sys', '扛着柴的老人。\n他的脚边落着一层薄薄的灰。'],
      ['say', 'eileen', '灰化是从脚下开始的。\n……像被什么东西一点点吸走了光。'],
    ],
    c4_bell_sign: [
      ['say', 'sys', '「霜钟」。比人还高的铜钟，\n钟口结着一圈冰凌。'],
      ['ifnot', 'c4_done', 'c4_noop'],
      ['say', 'sys', '钟绳上缠着新的绷带。\n是伊格的手套磨出来的。'],
    ],
    c4_lamp_sign: [
      ['if', 'c4_done', 'c4_lamp_after'],
      ['say', 'sys', '霜钟镇的星灯。灯芯里空空的，\n星核不见了。'],
      ['say', 'eileen', '不是碎了，是被整颗取走了。\n切口很干净……是他。'],
    ],
    c4_lamp_after: [
      ['say', 'sys', '星灯依旧是暗的。\n灯座下堆满了镇民放的松枝。'],
    ],
    c4_well: [
      ['say', 'sys', '井口结了厚厚的冰，\n旁边放着一把凿冰用的铁锤。'],
    ],
    c4_talk_mayor: [
      ['if', 'c4_done', 'c4_mayor_done'],
      ['if', 'c4_tobin_taken', 'c4_mayor_after'],
      ['say', 'c4_mayor', '旅店在广场西南边。\n今晚好好睡一觉吧。'],
    ],
    c4_mayor_after: [
      ['say', 'c4_mayor', '修院……我小时候听老人说，\n那里住过很多从南边来的孩子。'],
      ['say', 'c4_mayor', '后来孩子们都走了，\n修院也就空了。'],
    ],
    c4_mayor_done: [
      ['say', 'c4_mayor', '灰病退了，大家都醒过来了。\n……霜钟镇欠你们一份情。'],
    ],
    c4_talk_snow_m: [
      ['if', 'c4_done', 'c4_snow_m_done'],
      ['say', 'c4_townsman', '半夜里，修院那边会传来钟声。\n可那里早就没有人了啊。'],
    ],
    c4_snow_m_done: [
      ['say', 'c4_townsman', '半夜的钟声停了。\n……说不清是好事还是坏事。'],
    ],
    c4_talk_snow_f: [
      ['say', 'c4_townswoman', '听说修院以前收过很多孩子，\n叫什么「灯童」。'],
      ['say', 'c4_townswoman', '说是去星冠城侍奉圣灯了。\n……可一个都没回来看过。'],
    ],
    c4_talk_child: [
      ['if', 'c4_done', 'c4_child_done'],
      ['say', 'child', '我爹也变成石头了。\n就是广场西边那个。'],
      ['say', 'child', '我每天都去跟他说话。\n他听得见的，对吧？'],
      ['say', 'mira', '……嗯。一定听得见。'],
    ],
    c4_child_done: [
      ['say', 'child', '爹醒过来了！\n他说他做了一个好长好长的梦！'],
    ],
    c4_talk_thawed_1: [
      ['say', 'c4_townsman', '……我只记得一道灰光。\n然后就听见我家小子在跟我说话。'],
      ['say', 'c4_townsman', '每天都说。一天都没落下。'],
    ],
    c4_talk_thawed_2: [
      ['say', 'c4_townswoman', '哎呀，面包怎么硬成这样了……\n算了，人没事就好。'],
    ],
    c4_talk_thawed_3: [
      ['say', 'c4_townsman', '腿还麻着呢。\n人老了，连做石头都嫌累。'],
    ],

    // 铁砧 / 托宾（锻造）
    c4_anvil: [
      ['if', 'c4_tobin_back', 'c4_anvil_tobin'],
      ['say', 'bran', '北方的铁砧，敲起来声音脆。\n要打点什么？'],
      ['forge'],
    ],
    c4_anvil_tobin: [
      ['say', 'apprentice', '师父，火我生好了！'],
      ['forge'],
    ],
    c4_talk_tobin: [
      ['say', 'apprentice', '这镇子的铁砧真不错！\n我今晚想把它拾掇拾掇。'],
      ['say', 'apprentice', '要锻造的话，跟我说一声！'],
      ['forge'],
    ],
    c4_talk_tobin_back: [
      ['if', 'c4_done', 'c4_tobin_done'],
      ['say', 'apprentice', '师父，那个灰袍子的人……\n他其实不是坏人吧？'],
      ['say', 'bran', '……打你的铁去。'],
      ['forge'],
    ],
    c4_tobin_done: [
      ['say', 'apprentice', '师父，下次打铁的时候……\n能教我那种「活扣」吗？'],
      ['say', 'bran', '……嗯。等回了晨风村。'],
      ['forge'],
    ],

    // 支线「敲钟人的手套」
    c4_talk_ig: [
      ['if', 'c4_done', 'c4_ig_done'],
      ['if', 'c4_q_mittens_done', 'c4_ig_thanks'],
      ['if', 'c4_q_mittens_on', 'c4_ig_check'],
      ['say', 'bellringer', '我叫伊格，是敲钟的。\n钟一停，魔物就会进镇。'],
      ['say', 'bellringer', '……这双手冻裂了，\n绳子都快攥不住了。'],
      ['say', 'bran', '把手伸出来。……啧，\n再这么敲下去，手就废了。'],
      ['say', 'bran', '冰鹿角磨成扣，霜铁做衬里。\n我能缝一副不冻手的手套。'],
      ['say', 'bran', '冰鹿角三根，霜铁一块。\n雪原上的魔物身上都有。'],
      ['choice', '帮伊格收集材料吗？', [['交给我们', 'c4_ig_accept'], ['之后再说', null]]],
    ],
    c4_ig_accept: [
      ['set', 'c4_q_mittens_on'],
      ['say', 'bellringer', '……真的？那就拜托了！\n钟声我会一直敲着。'],
    ],
    c4_ig_check: [
      ['ifitem', 'c4_mat_antler', 3, 'c4_ig_check2'],
      ['say', 'bellringer', '冰鹿角要三根。霜角鹿灵在雪原上\n跑得飞快，小心别被顶到。'],
    ],
    c4_ig_check2: [
      ['ifitem', 'c4_mat_frostiron', 1, 'c4_ig_make'],
      ['say', 'bellringer', '还差一块霜铁。听说修院里那些\n冻住的修士身上会有。'],
    ],
    c4_ig_make: [
      ['item', 'c4_mat_antler', -3],
      ['item', 'c4_mat_frostiron', -1],
      ['say', 'sys', '布兰借来铁砧，\n一言不发地忙了半个时辰。'],
      ['say', 'bran', '试试。'],
      ['say', 'bellringer', '……暖的。\n手指头又是我自己的了！'],
      ['say', 'bellringer', '这是我娘留下的暖心石坠。\n戴着它，灰病就近不了身。'],
      ['say', 'bellringer', '你们要去修院吧？带上它。\n总得有人平平安安地回来。'],
      ['item', 'c4_warm_pendant', 1],
      ['set', 'c4_q_mittens_done'],
      ['say', 'mira', '暖心石坠能防止石化……\n这次我来戴吧。我不能倒下。'],
    ],
    c4_ig_thanks: [
      ['say', 'bellringer', '钟声会一直响着。\n你们放心去。'],
    ],
    c4_ig_done: [
      ['say', 'bellringer', '星灯点不着了……可钟还能敲。\n我们等你们回来。'],
    ],

    // 商店
    c4_shop_items: [
      ['say', 'merchant', '灰病用融石软膏能治。\n就是货不多了，要买趁早。'],
      ['shop', 'c4_items'],
    ],
    c4_shop_arms: [
      ['say', 'c4_smith', '北边的铁，耐冻。\n要上雪原，就穿厚一点。'],
      ['shop', 'c4_arms'],
    ],

    // ----------------------------------------------------------------
    // C4-2 旅店之夜：托宾被带走，布兰坦白
    // ----------------------------------------------------------------
    c4_inn: [
      ['ifnot', 'c4_tobin_taken', 'c4_inn_night'],
      ['say', 'innkeeper', '暖炉屋，一晚一百五十金币。\n热汤管够。'],
      ['inn', 150],
    ],
    c4_inn_night: [
      ['say', 'innkeeper', '外面冷吧？炉子正烧得旺。\n你们是来查灰病的？'],
      ['say', 'innkeeper', '那今晚的房钱就免了。\n好好睡一觉。'],
      ['bgm', null],
      ['fadeout'],
      ['heal'],
      ['say', 'sys', '那一夜，霜钟敲了十二下。'],
      ['say', 'sys', '托宾说想趁夜里把铁砧拾掇好，\n一个人去了广场。'],
      ['wait', 60],
      ['say', 'sys', '……天快亮的时候。'],
      ['set', 'c4_night'],
      ['fadein'],
      ['move', 'inn_kid', 'UUL'],
      ['say', 'child', '不、不好了！\n铁砧那边的大哥哥不见了！'],
      ['say', 'child', '雪地上全是灰袍子的脚印，\n往北边去了……这个插在铁砧上！'],
      ['say', 'sys', '一张折好的字条。字迹很工整。'],
      ['say', 'sys', '「借你的徒弟修一样东西。\n不会伤他。——灰冕」'],
      ['set', 'c4_tobin_taken'],
      ['shake', 20],
      ['say', 'bran', '……灰冕！！'],
      ['say', 'bran', '他敢动托宾——\n我拆了他头上那顶破冠！'],
      ['say', 'eileen', '……布兰。'],
      ['say', 'eileen', '你说「那顶冠」的口气，\n像是早就认识它。'],
      ['say', 'sys', '布兰攥着字条，很久没有说话。'],
      ['bgm', 'sorrow'],
      ['say', 'bran', '……是时候说了。'],
      ['say', 'bran', '二十二年前，灯冠院找到我。\n要我打一顶「能汲取星光的冠」。'],
      ['say', 'bran', '我那时候年轻，只想着手艺。\n能做别人做不出的东西，就够了。'],
      ['say', 'bran', '冠打好那天，他们请我去看仪式。\n一个孩子戴上了它……'],
      ['say', 'bran', '那孩子喊了一声。\n那一声，我到今天都忘不掉。'],
      ['say', 'bran', '我连夜逃出了星冠城。从那以后，\n只敢打斧头、打锄头。'],
      ['say', 'bran', '灰冕头上那顶冠……\n就是我打的那顶。'],
      ['say', 'mira', '布兰叔……'],
      ['say', 'silas', '……你早就知道？\n从托宾捡到那个铁环开始？'],
      ['say', 'bran', '……知道。'],
      ['se', 'hit'],
      ['shake', 16],
      ['say', 'sys', '塞拉斯一拳砸在墙上。'],
      ['say', 'silas', '为什么不早说！'],
      ['say', 'bran', '因为我怕。\n怕你们用现在这种眼神看我。'],
      ['say', 'eileen', '……塞拉斯，把拳头收起来。'],
      ['say', 'eileen', '墙没做错什么。布兰也没有逃——\n他刚才自己说出来了。'],
      ['say', 'silas', '……'],
      ['say', 'silas', '我出去吹吹风。'],
      ['fadeout'],
      ['say', 'sys', '那天早上，谁都没怎么说话。'],
      ['say', 'sys', '米拉给布兰盛了一碗汤。\n艾琳把字条摊平，一个字一个字地看。'],
      ['wait', 40],
      ['fadein'],
      ['say', 'silas', '……我还在生气。'],
      ['say', 'silas', '可托宾还在等。\n布兰，你认得那顶冠——路上你走前面。'],
      ['say', 'bran', '……嗯。'],
      ['say', 'mira', '走吧。我们一起把托宾带回来。'],
      ['set', 'bran_confessed'],
      ['bgm', 'frostbell'],
      ['notice', '脚印往北去了。穿过白棘雪原，就是霜冠修院。'],
    ],
    c4_inn_kid_talk: [
      ['say', 'child', '灰袍子的人往北边去了！'],
    ],
    c4_inn_guest: [
      ['if', 'c4_done', 'c4_inn_guest_done'],
      ['say', 'c4_townsman', '这屋里的暖炉烧的是松枝。\n闻着这味儿，才觉得自己还活着。'],
    ],
    c4_inn_guest_done: [
      ['say', 'c4_townsman', '广场上的人都醒了？\n……今晚我请大家喝一杯！'],
    ],
    c4_inn_fire: [
      ['say', 'sys', '木桶里堆着劈好的松枝，\n散发出淡淡的松脂香。'],
    ],

    // ----------------------------------------------------------------
    // C4-3 白棘雪原
    // ----------------------------------------------------------------
    c4_snow_enter: [
      ['if', 'c4_snow_seen', 'c4_noop'],
      ['set', 'c4_snow_seen'],
      ['say', 'eileen', '……零下十二度。\n我的手指已经不归我管了。'],
      ['say', 'mira', '艾琳，把围巾拉高一点。'],
      ['say', 'eileen', '……谢谢。'],
      ['say', 'bran', '脚印往北去了，还很新。\n跟上。'],
    ],
    c4_abbey_statue: [
      ['say', 'sys', '修院门口的石像。\n捧着一盏灯，灯里刻着七芒星。'],
    ],

    // ----------------------------------------------------------------
    // C4-4 / C4-5 霜冠修院 1F
    // ----------------------------------------------------------------
    c4_d1_enter: [
      ['if', 'c4_d1_seen', 'c4_noop'],
      ['set', 'c4_d1_seen'],
      ['say', 'sys', '修院里静得出奇。\n墙上的冰，像是很多年没有化过。'],
      ['say', 'bran', '……'],
      ['say', 'mira', '布兰叔，你来过这里？'],
      ['say', 'bran', '没有。只是……\n这里的味道，和星冠城很像。'],
    ],
    c4_gate_shut: [
      ['say', 'sys', '铁闸门纹丝不动。\n门框上刻着一口小钟。'],
    ],
    c4_inscription: [
      ['say', 'sys', '墙上刻着一行字：'],
      ['say', 'sys', '「首钟唤醒两扇门，末钟只为最后一扇。\n中间那口，总在帮倒忙。」'],
    ],
    // 钟 A：切换 G1 和 G2
    c4_bell_a: [
      ['if', 'c4_g1', 'c4_a1_off'],
      ['set', 'c4_g1'],
      ['goto', 'c4_a2'],
    ],
    c4_a1_off: [
      ['unset', 'c4_g1'],
      ['goto', 'c4_a2'],
    ],
    c4_a2: [
      ['if', 'c4_g2', 'c4_a2_off'],
      ['set', 'c4_g2'],
      ['goto', 'c4_bell_done'],
    ],
    c4_a2_off: [
      ['unset', 'c4_g2'],
      ['goto', 'c4_bell_done'],
    ],
    // 钟 B：切换 G2 和 G3
    c4_bell_b: [
      ['if', 'c4_g2', 'c4_b1_off'],
      ['set', 'c4_g2'],
      ['goto', 'c4_b2'],
    ],
    c4_b1_off: [
      ['unset', 'c4_g2'],
      ['goto', 'c4_b2'],
    ],
    c4_b2: [
      ['if', 'c4_g3', 'c4_b2_off'],
      ['set', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    c4_b2_off: [
      ['unset', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    // 钟 C：只切换 G3
    c4_bell_c: [
      ['if', 'c4_g3', 'c4_c_off'],
      ['set', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    c4_c_off: [
      ['unset', 'c4_g3'],
      ['goto', 'c4_bell_done'],
    ],
    c4_bell_done: [
      ['se', 'ok'],
      ['say', 'sys', '当——\n钟声顺着回廊传了出去。'],
      ['ifnot', 'c4_g1', 'c4_noop'],
      ['ifnot', 'c4_g2', 'c4_noop'],
      ['ifnot', 'c4_g3', 'c4_noop'],
      ['shake', 16],
      ['notice', '北边走廊的三道闸门全部升起来了。'],
    ],

    // 宿舍名牌（支线「刻在墙上的名字」）
    c4_name_1: [
      ['say', 'sys', '床头刻着「艾达」。\n字旁边画着一朵歪歪的小花。'],
      ['set', 'c4_name1'],
    ],
    c4_name_2: [
      ['say', 'sys', '床头刻着「贝里」。\n刻得很深，像是用钉子一笔笔划的。'],
      ['set', 'c4_name2'],
    ],
    c4_name_3: [
      ['say', 'sys', '床头刻着「诺娜」。\n名字下面画着一只胖胖的猫。'],
      ['set', 'c4_name3'],
    ],
    c4_name_4: [
      ['say', 'sys', '床头刻着「卡斯」。\n旁边一排小刻痕，像在数回家的日子。'],
      ['set', 'c4_name4'],
    ],
    c4_name_5: [
      ['say', 'sys', '床头刻着「洛温」。\n名字旁边，刻着一颗小小的星星。'],
      ['set', 'c4_name5'],
      ['if', 'lowen_named', 'c4_name_5b'],
      ['say', 'eileen', '……洛温。'],
    ],
    c4_name_5b: [
      ['say', 'silas', '……他也在这张床上，\n睡过好几年啊。'],
    ],

    // 档案室（C4-4）
    c4_archive: [
      ['bgm', 'mystery'],
      ['say', 'sys', '档案室。书架上落满了灰，\n只有一册名簿被人翻开过。'],
      ['say', 'mira', '是灯童的名册……\n每一页都写着孩子的名字和来历。'],
      ['say', 'eileen', '有人比我们先来过。\n这一页上的灰，被人擦掉了。'],
      ['say', 'mira', '「洛温·格林，八岁。」'],
      ['say', 'mira', '「晨风村守灯人，格林之子。」'],
      ['say', 'silas', '……格林？'],
      ['say', 'silas', '那是老爹的姓。'],
      ['say', 'eileen', '洛温。……是学长。'],
      ['set', 'c4_memory'],
      ['say', 'sys', '恍惚间，回廊里响起了\n赤脚踩在石板上的声音。'],
      ['move', 'c4_young_lowen', 'RRRRU'],
      ['say', 'sys', '一个穿白袍的小男孩，\n在结霜的窗上画了一颗星星。'],
      ['say', 'sys', '又在星星下面，\n画了一盏小小的灯。'],
      ['hide', 'c4_young_lowen'],
      ['say', 'mira', '……塞拉斯。你也看见了吗？'],
      ['say', 'silas', '……看见了。'],
      ['say', 'silas', '老爹从来没说过。\n我还有一个……哥哥？'],
      ['say', 'bran', '……'],
      ['say', 'eileen', '他教我共鸣的时候总说：\n「一个人能算清的事，别麻烦别人。」'],
      ['say', 'eileen', '我那时候觉得，\n这是很了不起的话。'],
      ['say', 'silas', '……走吧。不管他是谁，\n托宾还在他手里。'],
      ['set', 'lowen_named'],
      ['bgm', 'monastery'],
    ],
    c4_register: [
      ['say', 'sys', '「洛温·格林，八岁。\n晨风村守灯人，格林之子。」'],
      ['say', 'sys', '下面还有一行小字：\n「十五岁，入星心。」后面被划掉了。'],
    ],

    // 支线「刻在墙上的名字」：卢卡老修士
    c4_talk_luka: [
      ['if', 'c4_q_names_done', 'c4_luka_after'],
      ['if', 'c4_q_names_on', 'c4_luka_check'],
      ['say', 'monk', '……有客人？\n这里很久没人来了。'],
      ['say', 'monk', '我叫卢卡。年轻时在修院里\n烧炉子、扫雪，打打杂。'],
      ['say', 'monk', '修院废了以后，我舍不得走，\n就一直守在这儿。'],
      ['say', 'mira', '卢卡爷爷，这里以前……\n住过很多孩子吗？'],
      ['say', 'monk', '是啊。宿舍的床头上，\n还刻着他们的名字。'],
      ['say', 'monk', '我眼睛不行了，看不清楚。\n能替我去看看，名字还在不在吗？'],
      ['choice', '去宿舍看看五张床头吗？', [['好', 'c4_luka_accept'], ['之后再说', null]]],
    ],
    c4_luka_accept: [
      ['set', 'c4_q_names_on'],
      ['say', 'monk', '宿舍在大厅西边。一共五张床。\n……谢谢你们。'],
    ],
    c4_luka_check: [
      ['ifnot', 'c4_name1', 'c4_luka_wait'],
      ['ifnot', 'c4_name2', 'c4_luka_wait'],
      ['ifnot', 'c4_name3', 'c4_luka_wait'],
      ['ifnot', 'c4_name4', 'c4_luka_wait'],
      ['ifnot', 'c4_name5', 'c4_luka_wait'],
      ['goto', 'c4_luka_reward'],
    ],
    c4_luka_wait: [
      ['say', 'monk', '宿舍在大厅西边。\n五张床，一张都别漏了。'],
    ],
    c4_luka_reward: [
      ['say', 'mira', '艾达、贝里、诺娜、卡斯……\n还有洛温。名字都还在。'],
      ['say', 'monk', '……都还在啊。'],
      ['say', 'monk', '那些孩子，大多住上几年，\n就被送回了家。'],
      ['say', 'monk', '五十年里，只有一个孩子\n会被带去星冠城。'],
      ['say', 'monk', '洛温是个安静的孩子。\n每天晚上都把面包掰一半——'],
      ['say', 'monk', '分给最小的那个。\n他说，在家里也有人这样待他。'],
      ['say', 'silas', '……'],
      ['say', 'monk', '这是那孩子落下的书。\n我一直替他收着。'],
      ['item', 'tome_glacier', 1],
      ['say', 'eileen', '……冰系的魔导书。\n页边的批注，是学长的字。'],
      ['set', 'c4_q_names_done'],
    ],
    c4_luka_after: [
      ['say', 'monk', '去吧。\n愿灯下的人，都平平安安。'],
    ],

    // ----------------------------------------------------------------
    // C4-6 / C4-7 修院地下冰窟
    // ----------------------------------------------------------------
    c4_melt_1: [
      ['tip', TIP_ICE],
      ['say', 'eileen', '……火花。'],
      ['se', 'fire'],
      ['set', 'c4_ice_1'],
      ['say', 'sys', '冰块嘶嘶作响，化成了一滩水。'],
    ],
    c4_melt_2: [
      ['tip', TIP_ICE],
      ['say', 'eileen', '……火花。'],
      ['se', 'fire'],
      ['set', 'c4_ice_2'],
      ['say', 'sys', '冰块嘶嘶作响，化成了一滩水。'],
    ],
    c4_melt_3: [
      ['tip', TIP_ICE],
      ['say', 'eileen', '……火花。'],
      ['se', 'fire'],
      ['set', 'c4_ice_3'],
      ['say', 'sys', '冰块嘶嘶作响，化成了一滩水。'],
    ],
    c4_p_cave_on: [
      ['shake', 20],
      ['notice', '冰窟深处，闸门升起来了。'],
    ],
    c4_cave_gate: [
      ['say', 'sys', '冰封的铁闸门。\n地上有一块压力板，旁边是一块巨石。'],
      ['say', 'bran', '石头得从西边往东推。\n站错了边，只会越推越远。'],
    ],
    c4_campfire: [
      ['say', 'sys', '篝火还暖着。\n锅里剩着半碗汤。'],
    ],

    // C4-6《继灯录》
    c4_record: [
      ['bgm', 'mystery'],
      ['say', 'sys', '冰封的石室里，书架码得整整齐齐。\n祭坛上压着一本厚厚的册子。'],
      ['say', 'mira', '《继灯录》……\n封皮上是灯冠院的印。'],
      ['say', 'eileen', '我来读。……米拉，你别看——'],
      ['say', 'mira', '让我读。'],
      ['say', 'mira', '「凡守灯人就任，须与灯立契，\n以己身之寿，补灯之光。」'],
      ['say', 'eileen', '灯契……\n外祖父的病。还有，我母亲。'],
      ['say', 'eileen', '原来是这样。\n……原来，一直是这样。'],
      ['say', 'mira', '「每五十年，择守灯人之子一名为灯童，\n戴汲星冠，入星心，为灯芯。」'],
      ['say', 'mira', '「对外称：赴星冠城，侍奉圣灯。」'],
      ['say', 'bran', '……'],
      ['say', 'mira', '最后一页……\n「星心将尽。」'],
      ['say', 'mira', '「下一代，拟选灯童二十名。」'],
      ['say', 'silas', '二十……个？'],
      ['say', 'sys', '米拉的手一松，\n册子落在了冰面上。'],
      ['say', 'mira', '教会……一直都知道。'],
      ['say', 'mira', '我每天早上念的祷文……\n修女长教我的每一句……'],
      ['say', 'mira', '我到底……在信什么？'],
      ['say', 'sys', '米拉跪坐在冰冷的地上。'],
      ['say', 'silas', '米拉。'],
      ['say', 'silas', '你信的不是灯冠院。\n是灯下的人。'],
      ['say', 'silas', '老爹、村长、修女长、托宾……\n你一直是在为他们祈祷。'],
      ['say', 'mira', '……'],
      ['say', 'sys', '艾琳在米拉身边坐了下来，\n什么也没说。'],
      ['say', 'eileen', '我算不出这种时候该说什么。'],
      ['say', 'eileen', '所以我就坐在这儿。\n坐到你想站起来为止。'],
      ['fadeout'],
      ['say', 'sys', '石室里很冷。\n可那天，谁都没有催谁。'],
      ['wait', 40],
      ['fadein'],
      ['say', 'mira', '……谢谢。我没事了。'],
      ['say', 'mira', '我还是想祈祷。\n——为灯下的人。'],
      ['say', 'bran', '……好姑娘。'],
      ['set', 'c4_truth2'],
      ['bgm', 'monastery'],
    ],
    c4_record_read: [
      ['say', 'sys', '《继灯录》。\n米拉把它合上了，没有再翻开。'],
    ],

    // C4-7 找到托宾
    c4_tobin_found: [
      ['if', 'c4_tobin_back', 'c4_noop'],
      ['say', 'apprentice', '师父！'],
      ['say', 'bran', '托宾！你这小子——\n伤着哪儿没有？！'],
      ['say', 'apprentice', '没、没有！我好着呢！\n还喝了两碗汤。'],
      ['say', 'bran', '……汤？'],
      ['say', 'apprentice', '那个灰袍子的人给我煮的。'],
      ['say', 'apprentice', '他说，在回音洞窟那几天——\n给我留干粮的，也是他。'],
      ['say', 'mira', '那时候……是他？'],
      ['say', 'apprentice', '他没让我修什么冠。\n说只是想见见布兰师傅的徒弟。'],
      ['say', 'apprentice', '他问我，师父现在还打不打\n金银细活。我说师父只打斧头。'],
      ['say', 'apprentice', '他听了，笑了一下。\n……看起来，有点难过。'],
      ['say', 'bran', '……'],
      ['say', 'silas', '托宾，你先回镇上。\n剩下的路，我们去走。'],
      ['say', 'apprentice', '嗯！灰衣人在冰上插了路标，\n我认得回去的路。'],
      ['say', 'apprentice', '师父——你们也要回来啊！'],
      ['fadeout'],
      ['set', 'c4_tobin_back'],
      ['wait', 20],
      ['fadein'],
      ['say', 'bran', '……那个人，\n到底想让我们看见什么。'],
    ],

    // ----------------------------------------------------------------
    // C4-8 ~ C4-11 圣灯厅
    // ----------------------------------------------------------------
    c4_hall_hush: [
      ['bgm', null],
    ],
    c4_altar: [
      ['say', 'sys', '圣灯厅的祭坛。\n灯座上空无一物，只剩一圈焦痕。'],
    ],
    c4_knight_stone: [
      ['say', 'sys', '灰化的灯卫骑士。\n石头底下，还能听见微弱的呼吸。'],
    ],
    c4_confront: [
      ['if', 'c4_boss_down', 'c4_noop'],
      ['move', 'player', 'UU'],
      ['say', 'sys', '圣灯厅里没有一点声音。\n黑袍人背对着他们，站在祭坛前。'],
      ['face', 'c4_hooded', 'down'],
      ['say', 'greycrown', '……比我想的，来得快。'],
      ['say', 'silas', '托宾在哪儿！'],
      ['say', 'greycrown', '应该已经回到镇上了。\n他煮汤的手艺，比我好。'],
      ['say', 'sys', '黑袍人抬起手，摘下了兜帽。'],
      ['set', 'lowen_revealed'],
      ['bgm', 'greycrown'],
      ['say', 'sys', '灰白的长发。灰色的眼睛。\n左颊上，一道星形的旧伤。'],
      ['say', 'lowen', '我叫洛温。洛温·格林。'],
      ['say', 'eileen', '……学长。'],
      ['say', 'lowen', '布兰师傅。'],
      ['say', 'lowen', '冠的内侧那道活扣……\n是你留的吧？'],
      ['say', 'bran', '……！'],
      ['say', 'lowen', '是它救了我。\n十五岁那年，我扯下冠，逃了出来。'],
      ['say', 'bran', '那道扣……我只是想着，\n万一有一天，有个孩子需要逃……'],
      ['say', 'lowen', '那个「万一」，就是我。'],
      ['say', 'lowen', '星心快熄了。就在这一代。\n灯冠院要一次选二十个孩子。'],
      ['say', 'lowen', '二十个。\n和我当年一样大的孩子。'],
      ['say', 'lowen', '所以我要把所有星核装进这顶冠，\n自己走进星心。'],
      ['say', 'lowen', '熔成一颗新的星。从此不再需要灯童，\n也不再需要灯契。'],
      ['say', 'mira', '那你……会死的。'],
      ['say', 'lowen', '一个人，换以后的所有人。\n这笔账不难算。'],
      ['say', 'lowen', '艾琳。你算过的。\n你知道我是对的。'],
      ['say', 'eileen', '……我算过。'],
      ['say', 'eileen', '数字……没有错。'],
      ['say', 'sys', '艾琳向前，迈了半步。'],
      ['say', 'lowen', '我回去过一次。\n站在晨风村口，看了很久。'],
      ['say', 'lowen', '老爹在教一个小孩握剑。\n……那就够了。'],
      ['say', 'silas', '那个小孩……是我。'],
      ['say', 'silas', '你要一个人去当灯芯——\n老爹就会再失去一个儿子！'],
      ['say', 'lowen', '……'],
      ['say', 'eileen', '……塞拉斯说得对。'],
      ['say', 'eileen', '学长，你的算式里，\n少算了一个数。'],
      ['say', 'sys', '艾琳退了回来，站到了塞拉斯身边。'],
      ['say', 'lowen', '……是吗。'],
      ['say', 'lowen', '那就让我看看——\n你们凭什么拦我。'],
      ['say', 'bran', '小子们听好——\n那冠是铁打的。用雷！'],
      ['say', 'eileen', '还有——他身上的灰光会吞掉圣光。\n塞拉斯，誓约的光对他只剩一半。'],
      ['say', 'silas', '……那就跟着布兰的雷走。'],
      ['say', 'mira', '小心他的灰光，会石化！\n有人变成石头，我马上来救！'],
      ['tip', TIP_BOSS],
      ['battle', 'c4_g_boss'],
      ['set', 'c4_boss_down'],
      ['goto', 'c4_after_boss'],
    ],
    // C4-10 战后
    c4_after_boss: [
      ['say', 'sys', '洛温单膝跪在了地上。'],
      ['flash', '#6040a0'],
      ['shake', 20],
      ['say', 'sys', '冠上的黑色星核，\n发出低低的、像在说话的嗡鸣。'],
      ['say', 'lowen', '……安静。我知道。\n我知道……'],
      ['say', 'mira', '他在……和谁说话？'],
      ['set', 'c4_knights'],
      ['say', 'c4_lampguard', '在这里！'],
      ['move', 'c4_knight_a', 'UU'],
      ['move', 'c4_knight_b', 'UU'],
      ['say', 'c4_lampguard', '奉首座之命——\n带回逃走的灯芯！'],
      ['say', 'silas', '逃走的……灯芯？'],
      ['say', 'sys', '洛温撑着膝盖，慢慢站了起来。'],
      ['flash', '#b0b0b0'],
      ['set', 'c4_knights_stone'],
      ['say', 'sys', '灰色的光扫过回廊，\n骑士们的铠甲一寸寸凝成了石头。'],
      ['say', 'lowen', '别担心。\n一个时辰后，他们就能动了。'],
      ['say', 'lowen', '我从来不伤人。\n……至少，现在还没有。'],
      ['say', 'lowen', '塞拉斯。'],
      ['say', 'lowen', '替我告诉老爹……\n他没做错。'],
      ['flash', '#ffffff'],
      ['set', 'c4_lowen_fled'],
      ['bgm', 'sorrow'],
      ['say', 'silas', '……洛温！'],
      ['say', 'sys', '灰色的光尘落下来，\n祭坛前已经没有人了。'],
      ['say', 'sys', '地上落着一本磨旧的笔记。'],
      ['say', 'eileen', '……是学长的字。'],
      ['item', 'tome_skybolt', 1],
      ['say', 'eileen', '最后一页写着：\n「这本你应该用得上。」'],
      ['say', 'eileen', '……我刚才，\n差一点就跟他走了。'],
      ['say', 'silas', '但你没有。'],
      ['say', 'eileen', '……嗯。'],
      ['say', 'silas', '布兰。那道活扣。'],
      ['say', 'bran', '……打的时候，我谁都没告诉。\n只是想着，万一。'],
      ['say', 'silas', '我还没有原谅你。'],
      ['say', 'silas', '……但这件事，我记住了。'],
      ['say', 'bran', '……够了。这样就够了。'],
      ['say', 'mira', '回镇上吧。\n托宾在等我们。'],
      ['warp', 'c4_town', 11, 11, 'up'],
      ['goto', 'c4_finale_town'],
    ],
    // C4-11 霜钟镇，灰病退去
    c4_finale_town: [
      ['bgm', 'frostbell'],
      ['say', 'sys', '回到霜钟镇的时候，雪停了。'],
      ['say', 'sys', '广场上，那几尊灰色的石像\n表面裂开了细细的纹路。'],
      ['shake', 20],
      ['flash', '#ffffff'],
      ['set', 'c4_done'],
      ['say', 'sys', '灰色一片片剥落下来——\n石像下面，是一张张冻得发红的脸。'],
      ['say', 'bellringer', '灰病……退了！\n大家都醒过来了！'],
      ['say', 'mira', '他离开了北方……\n灰化也就跟着解开了。'],
      ['say', 'bellringer', '可星灯还是点不着。\n星核被他带走了。'],
      ['say', 'bellringer', '不过没关系，钟还能敲。\n我们等你们回来。'],
      ['say', 'apprentice', '师父——！'],
      ['say', 'bran', '……嗯。回来了。'],
      ['say', 'silas', '……我想回一趟晨风村。'],
      ['say', 'silas', '有些话，\n我得当面问老爹。'],
      ['say', 'mira', '嗯。我们一起回去。'],
      ['goto', 'c4_to_c5'],
    ],
    // C4-12 交接第五章（ch5 未合入时临时 end_demo）
    c4_to_c5: HAS_C5 ? [['goto', 'c5_start']] : [['end_demo']],
  },

  // ==================================================================
  // 技能
  // ==================================================================
  skills: fallback('skills', {
    // 米拉：第 4 章石碑（STORY 8.6）
    unstone:     { name: '解石祷', mp: 16, target: 'ally',      type: 'cure',   power: 0,   element: null, anim: 'heal', field: true, cures: ['stone', 'poison', 'silence', 'sleep'], desc: '解开石化等一切异常的祷文。' },
    second_dawn: { name: '再明',   mp: 30, target: 'ally_dead', type: 'revive', power: 100, element: null, anim: 'holy', field: true, desc: '让倒下的同伴迎来第二次黎明，完全复苏。' },
    // 艾琳：第 4 章魔导书
    inferno:     { name: '烈阳',   mp: 22, target: 'enemy', type: 'mag', power: 280, element: 'fire',    anim: 'fire',    desc: '召来正午的烈阳灼烧一名敌人。火属性。' },
    glacier:     { name: '极寒棺', mp: 22, target: 'enemy', type: 'mag', power: 280, element: 'ice',     anim: 'ice',     desc: '把一名敌人封进万年寒冰。冰属性。' },
    skybolt:     { name: '天雷',   mp: 22, target: 'enemy', type: 'mag', power: 280, element: 'thunder', anim: 'thunder', desc: '自云端劈落的雷霆。雷属性。' },
  }, {
    // ---- 本章敌人技能 ----
    c4_antler_charge: { name: '冰角冲',   mp: 0, target: 'enemy',   type: 'mag',  power: 160, element: 'ice',  anim: 'ice',   desc: '' },
    c4_needle_rain:   { name: '冰针雨',   mp: 0, target: 'enemies', type: 'phys', power: 110, element: null,   anim: 'slash', desc: '' },
    c4_spore_sleep:   { name: '雪孢子',   mp: 0, target: 'enemies', type: 'mag',  power: 40,  element: null,   anim: 'ice',   status: 'sleep', chance: 0.3, desc: '' },
    c4_spore_poison:  { name: '霜孢子',   mp: 0, target: 'enemies', type: 'mag',  power: 40,  element: null,   anim: 'dark',  status: 'poison', chance: 0.3, desc: '' },
    c4_grey_glare:    { name: '灰视',     mp: 0, target: 'enemy',   type: 'mag',  power: 40,  element: null,   anim: 'dark',  status: 'stone', chance: 0.25, desc: '' },
    c4_tail_lash:     { name: '甩尾',     mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,   anim: 'hit',   desc: '' },
    c4_cold_prayer:   { name: '寒祷',     mp: 0, target: 'enemies', type: 'mag',  power: 120, element: 'ice',  anim: 'ice',   desc: '' },
    c4_hush_chant:    { name: '噤咒',     mp: 0, target: 'enemies', type: 'mag',  power: 30,  element: null,   anim: 'dark',  status: 'silence', chance: 0.3, desc: '' },
    // ---- Boss 灰冕 ----
    c4_ash_gaze:    { name: '灰瞳',     mp: 0, target: 'enemy',   type: 'mag', power: 60,  element: null,   anim: 'dark', status: 'stone', chance: 0.5, desc: '' },
    c4_grey_tide:   { name: '灰潮',     mp: 0, target: 'enemies', type: 'mag', power: 150, element: 'dark', anim: 'dark', status: 'stone', chance: 0.15, desc: '' },
    c4_frost_lance: { name: '霜枪·三叠', mp: 0, target: 'enemy',  type: 'mag', power: 240, element: 'ice',  anim: 'ice',  desc: '' },
    c4_crown_hush:  { name: '冠之缄默', mp: 0, target: 'enemies', type: 'mag', power: 50,  element: null,   anim: 'dark', status: 'silence', chance: 0.35, desc: '' },
  }),

  // ==================================================================
  // 道具：装备（STORY 8.3 第 4 章列）、饰品（8.4）、素材（8.5）、魔导书
  // ==================================================================
  items: fallback('items', {
    tome_inferno: { name: '魔导书·烈阳',   price: 5000, type: 'tome', skill: 'inferno', hero: 'eileen', desc: '艾琳可学会「烈阳」。书页摸上去是烫的。' },
    tome_glacier: { name: '魔导书·极寒棺', price: 0,    type: 'tome', skill: 'glacier', hero: 'eileen', desc: '艾琳可学会「极寒棺」。页边写满了工整的批注。' },
    tome_skybolt: { name: '魔导书·天雷',   price: 0,    type: 'tome', skill: 'skybolt', hero: 'eileen', desc: '艾琳可学会「天雷」。洛温遗落的旧笔记。' },
  }, {
    // 武器
    c4_frost_sword:    { name: '霜纹剑', price: 6000, type: 'weapon', atk: 46, equip: ['silas'], desc: '霜铁锻成的长剑，剑身浮着冰花纹。' },
    c4_bell_staff:     { name: '霜铃杖', price: 3800, type: 'weapon', atk: 16, mag: 10, equip: ['mira'], desc: '杖头挂着霜钟镇的小铜铃。' },
    c4_icebreaker:     { name: '碎冰斧', price: 4500, type: 'weapon', atk: 44, equip: ['bran'], desc: '北方猎人凿冰用的重斧。' },
    c4_cold_star_wand: { name: '寒星杖', price: 4200, type: 'weapon', atk: 14, mag: 15, equip: ['eileen'], desc: '杖尖嵌着一颗冷光的星石。' },
    // 防具
    c4_wolf_plate:  { name: '雪狼铠',   price: 4200, type: 'armor', def: 28, mdf: 11, equip: ['silas'], desc: '镶着雪狼皮毛的铠甲。' },
    c4_snow_robe:   { name: '雪绒法衣', price: 4000, type: 'armor', def: 15, mdf: 24, equip: ['mira'], desc: '用雪兔绒织成的白法衣。' },
    c4_bear_plate:  { name: '熊皮铁甲', price: 4600, type: 'armor', def: 32, mdf: 10, equip: ['bran'], desc: '修院守卫留下的重甲，内衬熊皮。' },
    c4_frost_cloak: { name: '霜羽斗篷', price: 3900, type: 'armor', def: 14, mdf: 23, equip: ['eileen'], desc: '雪鸮羽毛缝成的斗篷，轻而暖。' },
    // 饰品
    c4_warm_pendant:  { name: '暖心石坠', price: 3000, type: 'accessory', hp: 50, immune: ['stone'], desc: '握在手里会发热的石坠。防止石化，HP+50。' },
    c4_guard_ring:    { name: '守护戒',   price: 4000, type: 'accessory', def: 8, mdf: 8, desc: '刻着盾纹的银戒。防御+8，魔防+8。' },
    c4_life_necklace: { name: '生命项链', price: 4500, type: 'accessory', hp: 150, desc: '串着红色冰晶的项链。HP+150。' },
    // 素材
    c4_mat_frostiron: { name: '霜铁',   price: 140, type: 'material', desc: '结着霜花的蓝灰色铁锭。' },
    c4_mat_antler:    { name: '冰鹿角', price: 140, type: 'material', desc: '冰晶状的鹿角断片。' },
    c4_mat_ashstone:  { name: '灰烬石', price: 160, type: 'material', desc: '摸上去温热的灰色石头。' },
  }),

  // ==================================================================
  // 敌人（STORY 6.7 / 6.6）
  // ==================================================================
  enemies: {
    c4_icestag:    { name: '霜角鹿灵', sprite: 'e_icestag', hp: 1700, mp: 0, atk: 82, def: 50, mag: 85, mdf: 60, spd: 20,
                     exp: 680, gold: 360, drops: [['c4_mat_antler', 0.3]], weak: ['fire'], resist: ['ice'],
                     skills: [['attack', 2], ['c4_antler_charge', 2]] },
    c4_frostquill: { name: '白棘刺猬', sprite: 'e_frostquill', hp: 1300, mp: 0, atk: 80, def: 70, mag: 30, mdf: 35, spd: 16,
                     exp: 560, gold: 300, drops: [['mint_drop', 0.25]], weak: ['fire'], resist: [],
                     skills: [['attack', 3], ['c4_needle_rain', 2]] },
    c4_snowcap:    { name: '雪帽菇',   sprite: 'e_snowcap', hp: 1500, mp: 0, atk: 72, def: 48, mag: 78, mdf: 50, spd: 10,
                     exp: 600, gold: 320, drops: [['antidote', 0.3]], weak: ['fire'], resist: [],
                     skills: [['attack', 2], ['c4_spore_sleep', 1], ['c4_spore_poison', 1]] },
    c4_greyeye:    { name: '灰瞳蜥',   sprite: 'e_greyeye', hp: 1900, mp: 0, atk: 88, def: 62, mag: 70, mdf: 45, spd: 14,
                     exp: 720, gold: 400, drops: [['c4_mat_ashstone', 0.25]], weak: ['thunder'], resist: ['dark'],
                     skills: [['attack', 2], ['c4_tail_lash', 1], ['c4_grey_glare', 1]] },
    c4_frozenmonk: { name: '冰封修士', sprite: 'e_frozenmonk', hp: 2300, mp: 0, atk: 78, def: 58, mag: 92, mdf: 70, spd: 13,
                     exp: 800, gold: 450, drops: [['c4_mat_frostiron', 0.3]], weak: ['fire', 'holy'], resist: ['ice'], immune: ['poison'],
                     skills: [['attack', 1], ['c4_cold_prayer', 2], ['c4_hush_chant', 1]] },
    // Boss：灰冕（建议 Lv31）。mag 由 STORY 的 110 下调到 95（测试 AI 40 个种子 61 次尝试胜 40 次，约 66%）
    c4_greycrown:  { name: '灰冕', sprite: 'boss_greycrown', hp: 24000, mp: 0, atk: 95, def: 75, mag: 95, mdf: 80, spd: 22,
                     exp: 12000, gold: 5000, drops: [], weak: ['thunder'], resist: ['holy', 'dark'], immune: ['poison', 'stone', 'sleep'], boss: true,
                     skills: [['c4_ash_gaze', 2], ['c4_grey_tide', 2], ['c4_frost_lance', 2], ['c4_crown_hush', 1], ['attack', 1]] },
  },

  // ==================================================================
  // 敌群
  // ==================================================================
  groups: {
    // 白棘雪原（Lv24~27，均约 1450exp）
    c4_g_snow1: { enemies: ['c4_icestag', 'c4_frostquill'], bg: 'snow' },
    c4_g_snow2: { enemies: ['c4_snowcap', 'c4_frostquill', 'c4_snowcap'], bg: 'snow' },
    c4_g_snow3: { enemies: ['c4_greyeye', 'c4_snowcap'], bg: 'snow' },
    c4_g_snow4: { enemies: ['c4_icestag', 'c4_icestag'], bg: 'snow' },
    c4_g_snow5: { enemies: ['c4_frostquill', 'c4_frostquill', 'c4_frostquill'], bg: 'snow' },
    // 修院 1F（Lv27~29，均约 1700exp）
    c4_g_m1_1: { enemies: ['c4_frozenmonk', 'c4_greyeye'], bg: 'monastery' },
    c4_g_m1_2: { enemies: ['c4_frozenmonk', 'c4_frozenmonk'], bg: 'monastery' },
    c4_g_m1_3: { enemies: ['c4_frostquill', 'c4_greyeye', 'c4_frostquill'], bg: 'monastery' },
    c4_g_m1_4: { enemies: ['c4_snowcap', 'c4_frozenmonk', 'c4_frostquill'], bg: 'monastery' },
    // 地下冰窟（Lv29~30，均约 2150exp）
    c4_g_m2_1: { enemies: ['c4_greyeye', 'c4_frozenmonk', 'c4_greyeye'], bg: 'monastery' },
    c4_g_m2_2: { enemies: ['c4_frostquill', 'c4_frozenmonk', 'c4_frostquill'], bg: 'monastery' },
    c4_g_m2_3: { enemies: ['c4_icestag', 'c4_greyeye', 'c4_icestag'], bg: 'monastery' },
    c4_g_m2_4: { enemies: ['c4_frozenmonk', 'c4_frozenmonk', 'c4_frozenmonk'], bg: 'monastery' },
    // Boss（单挑）
    c4_g_boss: { enemies: ['c4_greycrown'], bg: 'boss', bgm: 'greycrown' },
  },

  // ==================================================================
  // 商店（STORY 6.2）
  // ==================================================================
  shops: {
    c4_items: ['hi_herb', 'ether_drop', 'voice_leaf', 'mint_drop', 'soft_salve', 'clear_incense', 'revive_feather', 'tome_inferno'],
    c4_arms: ['c4_wolf_plate', 'c4_bell_staff', 'c4_snow_robe', 'c4_icebreaker', 'c4_frost_cloak', 'c4_guard_ring', 'c4_life_necklace'],
  },

  // ==================================================================
  // 说话人
  // ==================================================================
  speakers: fallback('speakers', {
    lowen: { name: '洛温', portrait: 'lowen' },
  }, {
    bellringer:    { name: '伊格' },
    monk:          { name: '卢卡老修士' },
    c4_mayor:      { name: '霜钟镇镇长' },
    c4_townsman:   { name: '镇民' },
    c4_townswoman: { name: '镇上的妇人' },
    c4_smith:      { name: '武器商' },
    c4_lampguard:  { name: '灯卫骑士' },
  }),

  // ==================================================================
  // 支线任务（STORY 6.8）
  // ==================================================================
  quests: {
    c4_q_mittens: {
      name: '敲钟人的手套', giver: '伊格',
      desc: '敲钟人伊格的手冻伤了。带回冰鹿角×3、霜铁×1，布兰会为他缝一副手套。',
      start: 'c4_q_mittens_on', done: 'c4_q_mittens_done', reward: '暖心石坠（防止石化）',
    },
    c4_q_names: {
      name: '刻在墙上的名字', giver: '卢卡老修士',
      desc: '去修院西侧的灯童宿舍，看看五张床头上刻的名字。',
      start: 'c4_q_names_on', done: 'c4_q_names_done', reward: '魔导书·极寒棺',
    },
  },

  // ==================================================================
  // 锻造配方（STORY 8.5）
  // ==================================================================
  recipes: {
    c4_r_frost_sword:  { result: 'c4_frost_sword', materials: { c4_mat_frostiron: 4, c4_mat_antler: 2 }, gold: 1800 },
    c4_r_warm_pendant: { result: 'c4_warm_pendant', materials: { c4_mat_ashstone: 3, c4_mat_frostiron: 1 }, gold: 1500 },
  },
};

};
__mods["js/data/chapters/ch5.js"]=function(module,exports,require){
// 《晨灯物语》第五章「万灯」（最终章）
// 依据 docs/STORY.md 第 7 节、第 8 节、第 10 节；格式见 docs/DATA_SPEC.md + docs/ENGINE_V2.md。
//
// 流程：
//   c5_start（home → world）→ 星冠城 c5_castle（营地、支线）→ 正殿 c5_castle_in（告示）
//   → 灯冠塔下层 c5_tower1（星位校准）→ 顶层 c5_tower2（天穹颂石碑、首座维斯塔）
//   → 渊喉上层 c5_abyss1（冷却阀）→ 中层 c5_abyss2（万灯星图、归途星光、存档点）
//   → 【不可回头】星心之间 c5_abyss3（存档点 → 堕星·灰冕 → 洛温施放全回复 → 渊喉之主）
//   → 万灯仪式 → 洛温之死 → 晨风村尾声 → end_game
//
// 不可回头的实现：
//   · 塔顶「渊喉之门」是 trigger + 确认选项，单向下到 c5_abyss1（渊喉内没有向上的出口）。
//   · c5_abyss2 有一道「归途星光」（单向回营地，hideIf c5_heart_entered），
//     回营地后再走渊喉之门，若已读过最后的石碑（c5_truth3）会直接送到中层。
//   · c5_abyss2 → c5_abyss3 的「星心之门」是最终的单向入口：门前有存档点，确认选项里写明无法回头。
//   · 堕星·灰冕战后用一次同图 warp 触发自动存档（c5_fallen_down 已设置），
//     输给渊喉之主后读档不必重打灰冕；重试时由洛温再全回复一次。
//
// 数值（STORY 8.1，单人全额经验）：Lv32→40 需 154700 经验。
//   杂兵 HP 2000~4200，exp 750~1100（星骸龙 2400），每场约 1800~2800；
//   塔 ~12 场、渊喉上层 ~12 场、中层 ~14 场，加上首座 15000 与终局 40000，合计约 Lv40。
//   Boss HP 按 STORY：维斯塔 30000（+骑士 2×2400）/ 堕星 40000 / 渊喉之主 60000 + 2×9000。
//   Boss 技能威力按队伍 Lv35~40、终局装备反推：群体魔法约打掉脆皮 45~60% HP，
//   单体重击约 75~85%，不会一击秒杀满血角色（STORY 原值会秒杀，已下调并在注释标明）。
//   新增 c5_star_ether（星辉露，MP+120）：终局 Boss 血量很厚，给 MP 续航的手段。

// ---------------------------------------------------------------------------
// 灰化市民（支线「灰色的城」）：6 尊，脚本批量生成
// ---------------------------------------------------------------------------
const CITIZENS = [
  { x: 5, y: 7, look: '一个灰化的市民，\n仰着头，像是在看路灯。', thanks: '……灯呢？\n我刚刚还在等它亮起来……' },
  { x: 10, y: 9, look: '一位灰化的母亲，\n把孩子紧紧护在怀里。', thanks: '孩子……孩子没事吧？\n……谢谢，谢谢你们！' },
  { x: 20, y: 7, look: '一个灰化的面包师，\n手里还托着一盘面包。', thanks: '面包……全成灰了。\n算了，人还在就好。' },
  { x: 25, y: 9, look: '一位灰化的老学者，\n手里攥着一卷书。', thanks: '老夫……还以为再也\n看不见字了。' },
  { x: 21, y: 20, look: '一个灰化的少年，\n保持着奔跑的姿势。', thanks: '我、我要去告诉大家——\n骑士团没有丢下我们！' },
  { x: 26, y: 17, look: '一个灰化的守城兵，\n长枪还握在手里。', thanks: '……我睡了多久？\n营地在哪，我去报到。' },
];

const citizenEvents = CITIZENS.map((c, i) => ({
  id: 'c5_cit' + (i + 1), type: 'block', x: c.x, y: c.y, sprite: 'stone_person', script: 'c5_cit_' + (i + 1), hideIf: 'c5_citizen_' + (i + 1),
}));
const citizenScripts = {};
CITIZENS.forEach((c, i) => {
  const n = i + 1;
  citizenScripts['c5_cit_' + n] = [
    ['ifnot', 'c5_q_stone_on', 'c5_cit_look_' + n],
    ['say', 'mira', '……解石祷。'],
    ['se', 'holy'],
    ['flash', '#c8e0ff'],
    ['wait', 20],
    ['say', 'sys', '灰白的石壳一片片剥落，\n下面露出了有温度的皮肤。'],
    ['set', 'c5_citizen_' + n],
    ['say', 'c5_citizen', c.thanks],
    ['say', 'sys', '市民朝营地的方向跑去了。'],
  ];
  citizenScripts['c5_cit_look_' + n] = [['say', 'sys', c.look]];
});

// ---------------------------------------------------------------------------
module.exports = {
  // =========================================================================
  // 地图
  // =========================================================================
  maps: {
    // ---------------- 星冠城（含反抗营地） ----------------
    c5_castle: {
      name: '星冠城',
      bgm: 'capital',
      encounter: null,
      tiles: [
        'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW', // 0
        'WgggggggWWWWWWWWWWWWWWWgggggggW', // 1
        'WgggHgggWWWWWWWWWWWWWWWgggHgggW', // 2
        'WgggggggWWWWWWWWWWWWWWWgggggggW', // 3
        'WggggggPWWWWWWWdWWWWWWWPggggggW', // 4
        'WgggggggggggggEEEgggggggRgggggW', // 5
        'WggHggggggggggEEEggggggggggHggW', // 6
        'WggggggggggggLEEELggggggggggggW', // 7
        'WgggggggggggggEEEgggggggggggggW', // 8
        'WgggggRgggggggEEEgggggggggggggW', // 9
        'WgggggggggggggEEEgggggggggggggW', // 10
        'WggggggggggggLEEELggggggggggggW', // 11
        'WffffffffffgggEEEgggggggggggggW', // 12
        'WXX:::::xxfgggEEEgggrrrrrrrgggW', // 13
        'W:::::::::fgggEEEgggrrrrrrrgggW', // 14
        'W:::::::::fggLEEELggwnwwwnwgggW', // 15
        'W::::::::::gggEEEgggggggggggggW', // 16
        'W::::::::::gggEEEgggggggggggggW', // 17
        'W:::::::::fgggEEEgggggRgggggggW', // 18
        'W:::::::::fggLEEELggggggggggggW', // 19
        'W:::::::::fgggEEEggggggggggRggW', // 20
        'W::::::::XfgggEEEgggggggggggggW', // 21
        'WX:::::::xfgggEEEgggggggggggggW', // 22
        'WWWWWWWWWWWWWWEEEWWWWWWWWWWWWWW', // 23
      ],
      events: [
        // 出入口（大地图落点见 STORY 10.3：(30,23)）
        { id: 'c5_gate_a', type: 'warp', x: 14, y: 23, to: 'world', tx: 30, ty: 23, dir: 'down' },
        { id: 'c5_gate_b', type: 'warp', x: 15, y: 23, to: 'world', tx: 30, ty: 23, dir: 'down' },
        { id: 'c5_gate_c', type: 'warp', x: 16, y: 23, to: 'world', tx: 30, ty: 23, dir: 'down' },
        { id: 'c5_to_hall', type: 'warp', x: 15, y: 4, to: 'c5_castle_in', tx: 6, ty: 12, dir: 'up' },
        // 反抗营地
        { id: 'c5_serin', type: 'npc', x: 5, y: 14, sprite: 'knight', dir: 'down', move: 'still', script: 'c5_serin_talk' },
        { id: 'c5_holm', type: 'npc', x: 2, y: 16, sprite: 'elder', dir: 'right', move: 'still', script: 'c5_holm_talk' },
        { id: 'c5_merchant', type: 'npc', x: 8, y: 15, sprite: 'merchant', dir: 'left', move: 'still', script: 'c5_merchant' },
        { id: 'c5_medic', type: 'npc', x: 2, y: 19, sprite: 'nun', dir: 'right', move: 'still', script: 'c5_medic' },
        { id: 'c5_tobin', type: 'npc', x: 7, y: 20, sprite: 'apprentice', dir: 'down', move: 'still', script: 'c5_tobin_talk' },
        { id: 'c5_anvil', type: 'block', x: 8, y: 20, sprite: 'anvil', script: 'c5_anvil' },
        { id: 'c5_campfire', type: 'block', x: 5, y: 17, sprite: 'campfire', script: 'c5_campfire' },
        { id: 'c5_save_camp', type: 'save', x: 4, y: 21 },
        { id: 'c5_knight_a', type: 'npc', x: 1, y: 20, sprite: 'knight', dir: 'right', move: 'still', script: 'c5_knight_a' },
        { id: 'c5_knight_b', type: 'npc', x: 12, y: 22, sprite: 'knight', dir: 'up', move: 'still', script: 'c5_knight_b' },
        // 城内
        { id: 'c5_lamp_s1', type: 'sign', x: 13, y: 11, script: 'c5_lamp_sign' },
        { id: 'c5_lamp_s2', type: 'sign', x: 17, y: 19, script: 'c5_lamp_sign' },
        { id: 'c5_statue_s', type: 'sign', x: 26, y: 2, script: 'c5_statue_sign' },
        { id: 'c5_house_s', type: 'sign', x: 21, y: 15, script: 'c5_house_sign' },
        { id: 'c5_chest_castle', type: 'chest', x: 29, y: 1, item: 'c5_elixir', qty: 2 },
      ].concat(citizenEvents),
    },

    // ---------------- 灯冠院正殿 ----------------
    c5_castle_in: {
      name: '灯冠院正殿',
      bgm: 'capital',
      encounter: null,
      tiles: [
        'WWWWWWWWWWWWW', // 0
        'WkkkkWdWkkkkW', // 1
        'WEEEEPtPEEEEW', // 2
        'WhEEEEtEEEEhW', // 3
        'WEEEEEtEEEEEW', // 4
        'WXXEEEtEEEXXW', // 5
        'WEEEEEtEEEEEW', // 6
        'WXXEEEtEEEXXW', // 7
        'WEEEEEtEEEEEW', // 8
        'WHEEEEtEEEEHW', // 9
        'WEEEEEtEEEEEW', // 10
        'WWWWWEtEWWWWW', // 11
        'WWWWWEtEWWWWW', // 12
        'WWWWWWdWWWWWW', // 13
      ],
      events: [
        { id: 'c5_hall_out', type: 'warp', x: 6, y: 13, to: 'c5_castle', tx: 15, ty: 5, dir: 'down' },
        { id: 'c5_hall_up', type: 'warp', x: 6, y: 1, to: 'c5_tower1', tx: 9, ty: 12, dir: 'up' },
        { id: 'c5_hall_t1', type: 'trigger', x: 5, y: 11, script: 'c5_decree_scene' },
        { id: 'c5_hall_t2', type: 'trigger', x: 6, y: 11, script: 'c5_decree_scene' },
        { id: 'c5_hall_t3', type: 'trigger', x: 7, y: 11, script: 'c5_decree_scene' },
        { id: 'c5_decree_s', type: 'sign', x: 7, y: 2, script: 'c5_decree_sign' },
        { id: 'c5_altar_s', type: 'sign', x: 1, y: 3, script: 'c5_altar_sign' },
        { id: 'c5_acolyte', type: 'npc', x: 3, y: 8, sprite: 'nun', dir: 'right', move: 'still', script: 'c5_acolyte' },
        { id: 'c5_chest_hall', type: 'chest', x: 11, y: 10, item: 'c5_star_ether', qty: 1 },
      ],
    },

    // ---------------- 灯冠塔 下层（星位校准） ----------------
    // 解法：O1 先向右推 1 格再向上推 5 格到 P1；O2 向上推 6 格到 P2（途中经过假板 PX，
    //       停在 PX 上时右侧走道会被闸门封住，推过去闸门就会打开）；O3 先向左推 1 格再向上推 6 格到 P3。
    c5_tower1: {
      name: '灯冠塔 下层',
      bgm: 'tower',
      dark: false,
      encounter: { steps: 26, groups: ['c5_g_tower1', 'c5_g_tower2', 'c5_g_tower3'] },
      tiles: [
        'jjjjjjjjjjjjjjjjjjj', // 0
        'j<jjjjjjjjjjjjjjjjj', // 1
        'jJjjjjjjjjjjjjjjjjj', // 2
        'jJjjjjMMjjjMjjjjjjj', // 3
        'jJJJJJJJJJJJjJJJJJj', // 4
        'jJJJJJJJJJJJjJJJJJj', // 5
        'jJJJJJJJJJJJjJJJJJj', // 6
        'jJJJJJJJJJJJjJJJJJj', // 7
        'jJJJJJJJJJJJjJJJJJj', // 8
        'jJJJJJJJJJJJJJJJJJj', // 9
        'jJJJJJJJJJJJjJJJJJj', // 10
        'jJJJJJJJtttJjJJJJkj', // 11
        'jHJJJJJJHtHHjJJJJkj', // 12
        'jjjjjjjjjdjjjjjjjjj', // 13
      ],
      events: [
        { id: 'c5_t1_down', type: 'warp', x: 9, y: 13, to: 'c5_castle_in', tx: 6, ty: 2, dir: 'down' },
        { id: 'c5_t1_up', type: 'warp', x: 1, y: 1, to: 'c5_tower2', tx: 8, ty: 12, dir: 'up' },
        { id: 'c5_t1_tip', type: 'trigger', x: 9, y: 11, script: 'c5_tower_tip', once: true },
        // 巨石护栏：巨石不能被推上 trigger。巨石设了 fixedIf，解开后会一直停在最后的位置，
        // 用这两格空 trigger 防止它们被推进出口走廊 (1,4)→(1,3) 或右侧通道口 (12,9) 而永久堵路。
        // 南门 (9,12) 两侧改成石像，(9,11) 本身就是 trigger，巨石也堵不住南门。
        { id: 'c5_guard_exit', type: 'trigger', x: 1, y: 4, script: 'c5_noop' },
        { id: 'c5_guard_mid', type: 'trigger', x: 12, y: 9, script: 'c5_noop' },
        { id: 'c5_o1', type: 'boulder', x: 3, y: 9, fixedIf: 'c5_star_aligned' },
        { id: 'c5_o2', type: 'boulder', x: 9, y: 10, fixedIf: 'c5_star_aligned' },
        { id: 'c5_o3', type: 'boulder', x: 16, y: 10, fixedIf: 'c5_star_aligned' },
        { id: 'c5_p1', type: 'plate', x: 4, y: 4, flag: 'c5_s1', latch: true, script: 'c5_check_stars' },
        { id: 'c5_p2', type: 'plate', x: 9, y: 4, flag: 'c5_s2', latch: true, script: 'c5_check_stars' },
        { id: 'c5_p3', type: 'plate', x: 15, y: 4, flag: 'c5_s3', latch: true, script: 'c5_check_stars' },
        { id: 'c5_px', type: 'plate', x: 9, y: 7, flag: 'c5_trap', script: 'c5_trap_first' },
        { id: 'c5_trap_gate', type: 'block', x: 12, y: 9, sprite: 'gate', showIf: 'c5_trap', script: 'c5_trap_gate_msg' },
        { id: 'c5_exit_gate', type: 'block', x: 1, y: 3, sprite: 'gate', hideIf: 'c5_star_aligned', script: 'c5_exit_gate_msg' },
        { id: 'c5_mural_a', type: 'sign', x: 6, y: 3, script: 'c5_mural_stars' },
        { id: 'c5_mural_b', type: 'sign', x: 11, y: 3, script: 'c5_mural_crack' },
        { id: 'c5_chest_starfire', type: 'chest', x: 13, y: 12, item: 'tome_starfire', qty: 1 },
        { id: 'c5_chest_t1', type: 'chest', x: 13, y: 4, item: 'c5_star_ether', qty: 2 },
      ],
    },

    // ---------------- 灯冠塔 顶层·圣灯台 ----------------
    c5_tower2: {
      name: '灯冠塔 顶层·圣灯台',
      bgm: 'tower',
      encounter: null,
      tiles: [
        'jjjjjjjjjjjjjjjjj', // 0
        'jjjjjjjjhjjjjjjjj', // 1
        'jjjjjjjPDPjjjjjjj', // 2
        'jJJJJJJJtJJJJJJJj', // 3
        'jJPJJJJJtJJJJJPJj', // 4
        'jJJJJJJJtJJJJJJJj', // 5
        'jJJJJJJJtJJJJJJJj', // 6
        'jJPJJJJJtJJJJJPJj', // 7
        'jJJJJJJJtJJJJJJJj', // 8
        'jJJJJJJJtJJJJJJJj', // 9
        'jJPJJJJJtJJJJJPJj', // 10
        'jJJJJJJJtJJJJJJJj', // 11
        'jjjjjjjJtJjjjjjjj', // 12
        'jjjjjjjj>jjjjjjjj', // 13
      ],
      events: [
        { id: 'c5_t2_down', type: 'warp', x: 8, y: 13, to: 'c5_tower1', tx: 1, ty: 2, dir: 'down' },
        { id: 'c5_t2_enter', type: 'trigger', x: 8, y: 11, script: 'c5_tower2_enter', once: true },
        { id: 'c5_stele_heaven', type: 'stele', x: 1, y: 5, skill: 'heaven_hymn', hero: 'mira' },
        { id: 'c5_save_t2', type: 'save', x: 14, y: 11 },
        { id: 'c5_chest_t2', type: 'chest', x: 15, y: 3, item: 'revive_feather', qty: 3 },
        { id: 'c5_vesta', type: 'npc', x: 8, y: 4, sprite: 'high_keeper', dir: 'down', move: 'still', script: 'c5_vesta_talk', hideIf: 'c5_vesta_down' },
        { id: 'c5_guard_l', type: 'npc', x: 7, y: 5, sprite: 'knight', dir: 'down', move: 'still', script: 'c5_guard_talk', hideIf: 'c5_vesta_down' },
        { id: 'c5_guard_r', type: 'npc', x: 9, y: 5, sprite: 'knight', dir: 'down', move: 'still', script: 'c5_guard_talk', hideIf: 'c5_vesta_down' },
        { id: 'c5_serin_t2', type: 'npc', x: 10, y: 3, sprite: 'knight', dir: 'left', move: 'still', script: 'c5_serin_t2', showIf: 'c5_vesta_down' },
        { id: 'c5_seal', type: 'block', x: 8, y: 2, sprite: 'seal', hideIf: 'c5_abyss_open', script: 'c5_seal_msg' },
        { id: 'c5_abyss_gate', type: 'trigger', x: 8, y: 2, showIf: 'c5_abyss_open', script: 'c5_abyss_gate' },
      ],
    },

    // ---------------- 渊喉 上层·灰烬裂谷（冷却阀） ----------------
    // V1：熔岩带 (7,13)(8,13) → 灰烬，通往 V2 所在的区域 B。
    // V2：熔岩带 (12,9)(12,10) → 灰烬，通往下层楼梯所在的区域 C。
    // V3（陷阱，可选，旁边有诱饵宝箱）：把 (7,13)(8,13) 变回熔岩，同时打开 (18,15)，
    //     走南侧长走廊仍可回到存档点，不会卡死。
    c5_abyss1: {
      name: '渊喉 上层·灰烬裂谷',
      bgm: 'abyss',
      dark: true,
      encounter: { steps: 22, groups: ['c5_g_abyss1_1', 'c5_g_abyss1_2', 'c5_g_abyss1_3'] },
      tiles: [
        '########################', // 0
        '#########ggggggggggggg##', // 1
        '#########ggggggggggg>g##', // 2
        '#########ggggggggggggg##', // 3
        '#########ggRgggqqggggg##', // 4
        '#########ggggggqqggggg##', // 5
        '#########ggggggggggggg##', // 6
        '#########gggggggggRggg##', // 7
        '#########ggggggggggggg##', // 8
        '#########qqqqqqqqqqqqq##', // 9
        '#########qqqqqqqqqqqqq##', // 10
        '#Rgggggqqggggggggg######', // 11
        '#ggggggqqggggggggg######', // 12
        '#ggggggqqggggRggggg#####', // 13
        '#ggggggqqgggggggggg#####', // 14
        '#ggggggqqgggggggggq#####', // 15
        '##g#######g#######g#####', // 16
        '##ggggggggggggggggg#####', // 17
        '########################', // 18
      ],
      events: [
        { id: 'c5_a1_down', type: 'warp', x: 20, y: 2, to: 'c5_abyss2', tx: 2, ty: 2, dir: 'down' },
        { id: 'c5_save_a1', type: 'save', x: 2, y: 12 },
        { id: 'c5_v1', type: 'switch', x: 5, y: 11, flag: 'c5_v1', script: 'c5_valve1' },
        { id: 'c5_v2', type: 'switch', x: 16, y: 11, flag: 'c5_v2', script: 'c5_valve2' },
        { id: 'c5_v3', type: 'switch', x: 17, y: 15, flag: 'c5_v3', script: 'c5_valve3' },
        { id: 'c5_chest_a1_bait', type: 'chest', x: 16, y: 15, item: 'c5_star_ether', qty: 2 },
        { id: 'c5_chest_a1_iron', type: 'chest', x: 10, y: 16, item: 'c5_mat_coreiron', qty: 2 },
        { id: 'c5_chest_a1_c', type: 'chest', x: 10, y: 2, item: 'c5_elixir', qty: 1 },
        { id: 'c5_ash_ambush', type: 'trigger', x: 12, y: 8, script: 'c5_ash_ambush', once: true },
        { id: 'c5_crack_s', type: 'sign', x: 1, y: 11, script: 'c5_crack_sign' },
      ],
    },

    // ---------------- 渊喉 中层·星骸回廊（最后的石碑） ----------------
    c5_abyss2: {
      name: '渊喉 中层·星骸回廊',
      bgm: 'abyss',
      dark: true,
      encounter: { steps: 22, groups: ['c5_g_abyss2_1', 'c5_g_abyss2_1', 'c5_g_abyss2_2', 'c5_g_abyss2_3', 'c5_g_abyss2_3', 'c5_g_abyss2_4'] },
      tiles: [
        '##########################', // 0
        '##<#######################', // 1
        '#EEEEEEP############PEEEE#', // 2
        '#EEEEEEE#MMMMMMMMMM#EEEEE#', // 3
        '#EEEEEEEEEEEEEEEEEEEEEEEE#', // 4
        '#EEEEEEEEEEEEEEEqqEEEEEEE#', // 5
        '#EEEqqEEEEEEEEEEEEEEEEEEE#', // 6
        '#EEEqqEEEEEEEEEEEEEEEEEEE#', // 7
        '#EEEEEEEEEEEEEEEEEEEEEEEE#', // 8
        '#PEEEEEEEEqqEEEEEEEEEEEEE#', // 9
        '#EEEEEEEEEEEEEEEEEEEEEEEP#', // 10
        '#EEEEEEE############DDDDD#', // 11
        '#EEEEEEE############DDDDD#', // 12
        '#EEEEEEE############DDDDZ#', // 13
        '######################Z###', // 14
        '##########################', // 15
      ],
      events: [
        { id: 'c5_a2_up', type: 'warp', x: 2, y: 1, to: 'c5_abyss1', tx: 20, ty: 3, dir: 'down' },
        { id: 'c5_a2_enter', type: 'trigger', x: 2, y: 3, script: 'c5_abyss2_enter', once: true },
        { id: 'c5_mural_c', type: 'sign', x: 11, y: 3, script: 'c5_mural_net' },
        { id: 'c5_mural_d', type: 'sign', x: 16, y: 3, script: 'c5_mural_cut' },
        { id: 'c5_last_stele', type: 'block', x: 22, y: 3, sprite: 'stele', script: 'c5_last_stele' },
        { id: 'c5_chest_aether', type: 'chest', x: 1, y: 13, item: 'tome_aether', qty: 1 },
        { id: 'c5_chest_a2_dust', type: 'chest', x: 24, y: 2, item: 'c5_mat_stardust', qty: 2 },
        { id: 'c5_chest_a2_e', type: 'chest', x: 8, y: 10, item: 'c5_star_ether', qty: 2 },
        { id: 'c5_save_a2', type: 'save', x: 20, y: 12 },
        { id: 'c5_heart_seal', type: 'block', x: 22, y: 13, sprite: 'seal', hideIf: 'c5_truth3', script: 'c5_heart_seal_msg' },
        { id: 'c5_heart_gate', type: 'trigger', x: 22, y: 14, showIf: 'c5_truth3', script: 'c5_heart_gate' },
        { id: 'c5_return_light', type: 'trigger', x: 24, y: 13, hideIf: 'c5_heart_entered', script: 'c5_return_light' },
      ],
    },

    // ---------------- 星心之间 ----------------
    c5_abyss3: {
      name: '星心之间',
      bgm: 'abyss',
      dark: false, // 星心自己会发光
      encounter: null,
      tiles: [
        '                 ', // 0
        '     JJJJJJJ     ', // 1
        '     JJJhJJJ     ', // 2
        '     JZZZZZJ     ', // 3
        '     JZZZZZJ     ', // 4
        '     JZZZZZJ     ', // 5
        '       ZZZ       ', // 6
        '       ZZZ       ', // 7
        '       ZZZ       ', // 8
        '       ZZZ       ', // 9
        '     ZZZZZZZ     ', // 10
        '     ZZZZZZZ     ', // 11
        '     ZZZZZZZ     ', // 12
        '     ZZZZZZZ     ', // 13
        '                 ', // 14
      ],
      events: [
        { id: 'c5_save_a3', type: 'save', x: 6, y: 12 },
        { id: 'c5_lowen', type: 'npc', x: 8, y: 4, sprite: 'lowen', dir: 'up', move: 'still', script: 'c5_heart_scene', hideIf: 'c5_done' },
        { id: 'c5_heart_t1', type: 'trigger', x: 7, y: 8, script: 'c5_heart_scene' },
        { id: 'c5_heart_t2', type: 'trigger', x: 8, y: 8, script: 'c5_heart_scene' },
        { id: 'c5_heart_t3', type: 'trigger', x: 9, y: 8, script: 'c5_heart_scene' },
        { id: 'c5_heart_s', type: 'sign', x: 8, y: 2, script: 'c5_heart_sign' },
      ],
    },
  },

  // =========================================================================
  // 脚本
  // =========================================================================
  scripts: Object.assign({
    c5_noop: [],

    // ---------------- C5-1 开场 ----------------
    c5_start: [
      ['chapter', 5, '万灯'],
      ['warp', 'home', 6, 5, 'up'],
      ['say', 'sys', '晨鸥号回到潮鸣港之后，\n众人短暂地回了一趟晨风村。'],
      ['say', 'keeper', '……坐吧。都坐。\n有些话，我欠了你二十年。'],
      ['say', 'keeper', '灯冠院来带走洛温那天，\n我没拦。'],
      ['say', 'keeper', '灯契的律法写着，守灯人的孩子\n被选中是荣耀……我不敢拦。'],
      ['say', 'keeper', '后来我收养了你，\n从不让你靠近星冠城。'],
      ['say', 'keeper', '……我怕。\n怕再看着一个孩子被带走。'],
      ['say', 'silas', '老爹。'],
      ['say', 'silas', '我会把哥哥带回来。'],
      ['say', 'keeper', '……别学我。'],
      ['say', 'keeper', '别让他一个人。'],
      ['say', 'mira', '格林爷爷，我们四个人一起去。\n回来的时候，是五个人。'],
      ['say', 'bran', '……格林。那顶冠，是我打的。\n这笔账，我自己去还。'],
      ['say', 'keeper', '布兰师傅。账不在你身上。\n……替我看着这几个孩子就好。'],
      ['say', 'eileen', '中央山口的灰雾昨夜散了。\n按距离算，步行两天就到星冠城。'],
      ['set', 'c5_started'],
      ['set', 'c5_pass_open'],
      ['ship', 'world', 48, 44],
      ['warp', 'world', 30, 31, 'up'],
      ['say', 'sys', '高原上的天空，下着灰。'],
      ['notice', '中央山口的灰雾散去了。\n向北前往星冠城。'],
    ],

    // world 上星冠城图标 (30,22) 的入口 trigger 调用
    c5_enter_capital: [
      ['ifnot', 'c5_started', 'c5_capital_closed'],
      ['warp', 'c5_castle', 15, 22, 'up'],
      ['ifnot', 'c5_camp', 'c5_arrive'],
    ],
    c5_capital_closed: [
      ['say', 'sys', '灰雾太浓，看不清前方的路。'],
    ],

    // ---------------- C5-2 灰都与营地 ----------------
    c5_arrive: [
      ['say', 'sys', '星冠城——灯冠院的圣都。\n灰烬像雪一样，落个不停。'],
      ['say', 'eileen', '街上那些……是人。\n全都是灰化了的人。'],
      ['say', 'mira', '还有温度……他们还活着。'],
      ['say', 'knight', '站住！\n……你们不是灯冠院的人。'],
      ['say', 'knight', '我是灯卫骑士团长赛琳。\n——前团长。我拒绝了首座的命令。'],
      ['say', 'knight', '三天前，一个戴铁冠的人\n独自走进了城下的渊喉。'],
      ['say', 'silas', '洛温……！'],
      ['say', 'knight', '你们认识他？\n他走过的地方，灰病就退了一点。'],
      ['say', 'knight', '首座维斯塔封锁了灯冠塔。\n塔顶的圣灯台，是打开渊喉之门的地方。'],
      ['say', 'knight', '而且他颁了新令——\n要再选二十名灯童。'],
      ['say', 'bran', '……跟那小子说的一样。'],
      ['say', 'knight', '营地在城门西侧，补给不多，\n但能睡个安稳觉。'],
      ['say', 'knight', '要进塔，先从北边的正殿穿过去。\n准备好了再走。'],
      ['set', 'c5_camp'],
      ['notice', '反抗营地在城门西侧。\n灯冠院正殿在城北。'],
    ],

    c5_serin_talk: [
      ['if', 'c5_q_stone_done', 'c5_serin_after'],
      ['if', 'c5_q_stone_on', 'c5_serin_check'],
      ['say', 'knight', '城里的人不是死了，只是灰化了。\n可我们的随军修女解不开这么重的灰。'],
      ['say', 'knight', '你们的修女……米拉，对吧？\n能不能为他们祈祷一次？'],
      ['choice', '帮助灰化的市民吗？', [['交给我们', 'c5_serin_accept'], ['以后再说', null]]],
    ],
    c5_serin_accept: [
      ['set', 'c5_q_stone_on'],
      ['say', 'mira', '交给我。一个一个来。'],
      ['say', 'knight', '城里一共有六个人，\n灰得最重的那些，我们搬不动。'],
      ['notice', '接受委托「灰色的城」。\n调查城中六尊灰化的市民。'],
    ],
    c5_serin_check: [
      ['ifnot', 'c5_citizen_1', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_2', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_3', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_4', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_5', 'c5_serin_wait'],
      ['ifnot', 'c5_citizen_6', 'c5_serin_wait'],
      ['say', 'knight', '六个人，全都醒过来了。\n营地里现在吵得像集市。'],
      ['say', 'knight', '……我当了十年灯卫，\n头一次觉得自己守住了什么。'],
      ['say', 'knight', '这些拿着。是骑士团最后的家底了。'],
      ['item', 'c5_mana_pendant', 1],
      ['gold', 2000],
      ['item', 'clear_incense', 3],
      ['set', 'c5_q_stone_done'],
    ],
    c5_serin_wait: [
      ['say', 'knight', '还有灰化的人没醒过来。\n城里一共六个，拜托了。'],
    ],
    c5_serin_after: [
      ['if', 'c5_vesta_down', 'c5_serin_after2'],
      ['say', 'knight', '正殿后面就是灯冠塔。\n首座在塔顶，身边带着他的亲卫。'],
    ],
    c5_serin_after2: [
      ['say', 'knight', '首座已经关起来了。\n我的人守着塔顶，你们放心下去。'],
    ],

    c5_holm_talk: [
      ['if', 'c5_holm_met', 'c5_holm_again'],
      ['say', 'dean', '啊，你们总算来了……\n老夫坐了三天的船，骨头都散了。'],
      ['say', 'eileen', '霍尔姆院长？\n您不是说书院不会再派人送死吗。'],
      ['say', 'dean', '……是老夫说的。\n所以这一次，老夫自己来了。'],
      ['say', 'dean', '书院地库里藏着一页残图，\n三百年前就被列为禁书。'],
      ['say', 'dean', '是最初的星网原图。\n线条……和灯冠院的完全不一样。'],
      ['item', 'c5_net_page', 1],
      ['say', 'dean', '老夫胆小了一辈子。\n可总得有人站出来作证。'],
      ['set', 'c5_holm_met'],
    ],
    c5_holm_again: [
      ['say', 'dean', '那页残图上缺了一角。\n剩下的部分，也许在更深的地方。'],
    ],

    c5_merchant: [
      ['say', 'merchant', '打仗也得吃饭、也得穿甲。\n我从港口一路跟着骑士团过来的。'],
      ['choice', '要看点什么？', [['道具', 'c5_shop_items'], ['装备', 'c5_shop_arms'], ['不用了', null]]],
    ],
    c5_shop_items: [['shop', 'c5_items']],
    c5_shop_arms: [['shop', 'c5_arms']],

    c5_medic: [
      ['say', 'c5_medic', '帐篷里还有空铺位。\n营地的规矩，收一点灯油钱。'],
      ['inn', 250],
    ],

    c5_knight_a: [
      ['if', 'c5_vesta_down', 'c5_knight_a2'],
      ['say', 'c5_knight', '首座把塔封了，亲卫守在顶层。\n我们冲过一次，伤了一半的人。'],
    ],
    c5_knight_a2: [
      ['say', 'c5_knight', '团长说，等这一切结束，\n骑士团要改名叫「守灯团」。'],
    ],
    c5_knight_b: [
      ['say', 'c5_knight', '城门由我守着。\n要回大地图，从南门出去就行。'],
    ],

    c5_campfire: [
      ['if', 'c5_vesta_down', 'c5_campfire2'],
      ['say', 'sys', '篝火噼啪作响。\n四个人围着火坐了下来。'],
      ['say', 'eileen', '……塞拉斯。'],
      ['say', 'eileen', '你和他一样固执。\n可你从不一个人扛。'],
      ['say', 'eileen', '所以这次，我想赌你这边。'],
      ['say', 'silas', '不是赌。\n是我们四个一起。'],
      ['say', 'bran', '喂，汤要煮干了。'],
    ],
    c5_campfire2: [
      ['say', 'sys', '篝火还在烧。\n托宾往锅里多添了一把豆子。'],
      ['say', 'mira', '吃饱了再下去吧。\n……回来的时候，再一起吃。'],
    ],

    // ---------------- 支线：最后一锤 ----------------
    c5_tobin_talk: [
      ['if', 'c5_q_lastforge_done', 'c5_tobin_after'],
      ['if', 'c5_q_lastforge_on', 'c5_tobin_check'],
      ['say', 'apprentice', '师父！塞拉斯哥！\n我把铁砧扛到营地来了！'],
      ['say', 'apprentice', '师父……我们一起打一件\n真正该打的东西吧。'],
      ['say', 'bran', '……真正该打的东西？'],
      ['say', 'apprentice', '首座头上那顶七芒星冠，\n听说是用最好的星铁打的。'],
      ['say', 'apprentice', '要是能拿到它的残铁，\n我想跟师父一起，把它打成别的样子。'],
      ['say', 'bran', '哼。徒弟倒教起师父来了。\n——行，算我一个。'],
      ['set', 'c5_q_lastforge_on'],
      ['notice', '接受委托「最后一锤」。\n带回首座星冠的残铁。'],
    ],
    c5_tobin_check: [
      ['ifitem', 'c5_crown_iron', 1, 'c5_tobin_forge'],
      ['say', 'apprentice', '星冠残铁……首座就在塔顶。\n要锻造的话，调查铁砧就行！'],
    ],
    c5_tobin_forge: [
      ['say', 'apprentice', '就是它！星冠的残铁！'],
      ['item', 'c5_crown_iron', -1],
      ['say', 'sys', '布兰把残铁放上铁砧，\n托宾抡起了大锤。'],
      ['se', 'hit'],
      ['shake', 10],
      ['wait', 20],
      ['se', 'hit'],
      ['shake', 10],
      ['say', 'bran', '……二十二年前，我也是这样\n打出了那顶冠。'],
      ['say', 'bran', '手还是那双手。\n这回，总算是打对了东西。'],
      ['say', 'silas', '布兰。'],
      ['say', 'silas', '我的剑，也拜托你。\n用你的手……做点对的东西吧。'],
      ['say', 'bran', '……臭小子。'],
      ['say', 'bran', '星誓剑，包在我身上。\n素材凑齐了就拿来。'],
      ['learn', 'bran', 'thousand_fold'],
      ['set', 'c5_q_lastforge_done'],
    ],
    c5_tobin_after: [
      ['say', 'apprentice', '星誓剑、千锻斧、万灯徽……\n素材够了就来铁砧找师父！'],
    ],
    c5_anvil: [
      ['say', 'apprentice', '叮叮当当——要打什么？'],
      ['forge'],
      ['ifitem', 'c5_lamp_crest', 1, 'c5_tip_crest'],
    ],
    c5_tip_crest: [
      ['tip', '万灯徽可以防止所有状态异常。\n交给最容易被针对的同伴吧。'],
    ],

    // ---------------- 城内调查 ----------------
    c5_lamp_sign: [
      ['say', 'sys', '熄灭的路灯。\n灯罩里积满了灰。'],
    ],
    c5_statue_sign: [
      ['say', 'sys', '「初代首座像」\n底座上的名字被人凿掉了。'],
    ],
    c5_house_sign: [
      ['say', 'sys', '窗户里黑漆漆的。\n桌上还摆着没吃完的晚饭。'],
    ],

    // ---------------- C5-3 正殿告示 ----------------
    c5_decree_scene: [
      ['if', 'c5_decree', 'c5_noop'],
      ['say', 'sys', '正殿空荡荡的。\n柱子上贴着一张盖着金印的告示。'],
      ['say', 'sys', '「为续星心，征选灯童二十名。\n各地守灯人之子，不得隐匿。」'],
      ['say', 'sys', '「——灯冠院首座 维斯塔」'],
      ['say', 'sys', '米拉走上前，\n一把撕下了告示。'],
      ['say', 'mira', '我在教堂里长大，\n每天都为灯冠院祈祷。'],
      ['say', 'mira', '可是这种东西——\n我不会再替它祈祷了。'],
      ['say', 'silas', '米拉……'],
      ['say', 'mira', '我没事。\n你说过的，我信的是灯下的人。'],
      ['say', 'mira', '走吧。塔就在后面。'],
      ['set', 'c5_decree'],
    ],
    c5_decree_sign: [
      ['if', 'c5_decree', 'c5_decree_torn'],
      ['say', 'sys', '柱子上贴着一张告示。'],
    ],
    c5_decree_torn: [
      ['say', 'sys', '柱子上只剩一圈撕破的纸边。'],
    ],
    c5_altar_sign: [
      ['say', 'sys', '祭坛上供着一盏小星灯。\n灯芯是冷的。'],
    ],
    c5_acolyte: [
      ['if', 'c5_vesta_down', 'c5_acolyte2'],
      ['say', 'c5_acolyte', '我、我只是个见习修士……\n首座大人说，灯童是去侍奉圣灯的。'],
      ['say', 'c5_acolyte', '……那为什么，\n从来没有一个人回来过？'],
    ],
    c5_acolyte2: [
      ['say', 'c5_acolyte', '我把殿里的灯油都收起来了。\n等灯重新亮起来，还用得上。'],
    ],

    // ---------------- C5-4 星位校准 ----------------
    c5_tower_tip: [
      ['say', 'eileen', '地上有三块压力板……\n墙上的壁画，画的是三颗星。'],
      ['tip', '没有标记的压力板，石头一离开就会弹起。'],
    ],
    c5_check_stars: [
      ['ifnot', 'c5_s1', 'c5_noop'],
      ['ifnot', 'c5_s2', 'c5_noop'],
      ['ifnot', 'c5_s3', 'c5_noop'],
      ['set', 'c5_star_aligned'],
      ['flash', '#fff2b0'],
      ['notice', '星图亮了起来。'],
      ['say', 'eileen', '三星一线。\n左边的闸门开了。'],
    ],
    c5_trap_first: [
      ['notice', '咔哒——\n右侧的走道被闸门封住了。'],
      ['say', 'bran', '这块板子没刻星。\n石头一挪开，闸门应该就会退回去。'],
    ],
    c5_trap_gate_msg: [
      ['say', 'sys', '闸门落了下来。\n好像和地上某块石板连着。'],
    ],
    c5_exit_gate_msg: [
      ['say', 'sys', '闸门纹丝不动。\n门上刻着三颗连成一线的星。'],
    ],
    c5_mural_stars: [
      ['say', 'sys', '壁画上，三颗星排成一线，\n各自落在一块石板上。'],
    ],
    c5_mural_crack: [
      ['say', 'sys', '壁画的一角：中间那颗星的下方，\n还画着一块没有星的石板。'],
      ['say', 'sys', '旁边刻着一行小字：\n「勿停于无星之处。」'],
    ],

    // ---------------- C5-5 / C5-6 首座维斯塔 ----------------
    c5_tower2_enter: [
      ['say', 'sys', '塔顶的风里飘着焚香的味道。\n圣灯台前，站着一个金白长袍的老人。'],
    ],
    c5_guard_talk: [
      ['say', 'c5_knight', '……退下。首座面前，\n不得无礼。'],
    ],
    c5_vesta_talk: [
      ['choice', '首座维斯塔就在眼前。要上前吗？', [['上前', 'c5_vesta_scene'], ['再准备一下', null]]],
    ],
    c5_vesta_scene: [
      ['say', 'vesta', '守灯人格林的养子。\n还有……锤星印的铁匠。'],
      ['say', 'vesta', '你们来得正好。\n二十名灯童，名单上还缺几个。'],
      ['say', 'silas', '你明知道他们会怎样，\n还要把孩子送进去？'],
      ['say', 'vesta', '灯童们会被铭记。\n这就是秩序的代价。'],
      ['say', 'vesta', '少数人献身，多数人安宁。\n三百年来，灯冠院一直这样守护艾瑟兰。'],
      ['say', 'mira', '你们守护的不是艾瑟兰。\n是"不必付出代价"的那些人。'],
      ['say', 'mira', '那就由我们来付——\n所有人一起付。'],
      ['say', 'vesta', '天真。\n灯光从来就不平等。'],
      ['say', 'vesta', '亲卫。拿下他们。'],
      ['tip', '首座会同时使用沉默和睡眠。把静语耳坠和醒梦铃分给不同的同伴；清心香能一次解除多种状态。先打倒两名骑士会轻松很多。'],
      ['battle', 'c5_g_vesta'],
      ['goto', 'c5_vesta_won'],
    ],
    c5_vesta_won: [
      ['say', 'vesta', '……不可能。\n星心的光，竟然站在你们那边。'],
      ['say', 'knight', '首座维斯塔。\n骑士团以篡改灯律之罪拘押你。'],
      ['say', 'vesta', '赛琳……没有灯童，\n星心撑不过这个冬天。'],
      ['say', 'eileen', '撑得过。\n——我们会证明给你看。'],
      ['say', 'sys', '维斯塔被骑士们带走了。\n七芒星冠掉在地上，摔成了几块。'],
      ['item', 'c5_crown_iron', 1],
      ['say', 'bran', '这铁是好铁，可惜打错了东西。\n托宾那小子，大概会想要它。'],
      ['say', 'sys', '圣灯台上，嵌着一把星形的钥匙。'],
      ['item', 'c5_heart_key', 1],
      ['shake', 40],
      ['flash', '#6040a0'],
      ['say', 'sys', '钥匙转动的一瞬间，\n脚下传来很深、很深的震动。'],
      ['set', 'c5_vesta_down'],
      ['set', 'c5_abyss_open'],
      ['say', 'knight', '渊喉之门开了。\n我的人会守在这里。'],
      ['say', 'knight', '准备好了，就下去吧。\n……把那个人带回来。'],
      ['tip', '前方是最终决战之地。渊喉的路只能向下走，中层的「归途星光」是唯一回营地的路。请在营地做好准备。'],
    ],
    c5_serin_t2: [
      ['say', 'knight', '首座已经押下去了。\n营地那边的补给，随时可以回去拿。'],
    ],
    c5_seal_msg: [
      ['say', 'sys', '圣灯台前的石板上刻着星形的锁孔。\n石板下面，隐约有风声。'],
    ],

    // ---------------- 渊喉之门（塔顶 → 渊喉） ----------------
    c5_abyss_gate: [
      ['if', 'c5_done', 'c5_gate_closed'],
      ['say', 'sys', '石板下，是一条通往地底的漫长阶梯。\n渊喉的热风从下面涌上来。'],
      ['choice', '要下到渊喉吗？（渊喉内没有回头的台阶）', [['下去', 'c5_gate_go'], ['再准备一下', null]]],
    ],
    c5_gate_go: [
      ['if', 'c5_truth3', 'c5_gate_go2'],
      ['warp', 'c5_abyss1', 3, 14, 'up'],
      ['ifnot', 'c5_abyss_entered', 'c5_abyss_enter'],
    ],
    c5_gate_go2: [
      ['warp', 'c5_abyss2', 23, 12, 'up'],
      ['say', 'sys', '星光顺着阶梯一路照下来，\n把众人直接送回了星骸回廊。'],
    ],
    c5_gate_closed: [
      ['say', 'sys', '石板严丝合缝地合上了。\n缝隙里透出一点暖暖的光。'],
    ],

    // ---------------- C5-7 渊喉上层 ----------------
    c5_abyss_enter: [
      ['set', 'c5_abyss_entered'],
      ['say', 'sys', '热。岩缝里流着暗红的熔岩，\n空气里是烧焦的星光的味道。'],
      ['say', 'eileen', '熔岩把路封死了。\n那边的阀门……也许能引开它。'],
      ['say', 'bran', '古人修的冷却阀。\n拧开试试，别拧错了就行。'],
    ],
    c5_valve1: [
      ['if', 'c5_v1_done', 'c5_valve_stuck'],
      ['set', 'c5_v1_done'],
      ['se', 'ok'],
      ['shake', 20],
      ['tile', 7, 13, 'g'],
      ['tile', 8, 13, 'g'],
      ['notice', '冷却阀转动了。\n东边的熔岩退去，露出一段灰烬地面。'],
    ],
    c5_valve2: [
      ['if', 'c5_v2_done', 'c5_valve_stuck'],
      ['set', 'c5_v2_done'],
      ['se', 'ok'],
      ['shake', 20],
      ['tile', 12, 9, 'g'],
      ['tile', 12, 10, 'g'],
      ['notice', '冷却阀转动了。\n北边的熔岩河里，出现了一条通路。'],
    ],
    c5_valve3: [
      ['if', 'c5_v3_done', 'c5_valve_stuck'],
      ['set', 'c5_v3_done'],
      ['se', 'bad'],
      ['shake', 40],
      ['tile', 7, 13, 'q'],
      ['tile', 8, 13, 'q'],
      ['tile', 18, 15, 'g'],
      ['say', 'sys', '……熔岩涌了回来！\n西边来时的路被吞没了。'],
      ['say', 'eileen', '别慌。东南角好像塌开了一个口子。\n绕远路，一样能回到存档点。'],
    ],
    c5_valve_stuck: [
      ['say', 'sys', '阀门已经拧到底了，\n再也转不动。'],
    ],
    c5_crack_sign: [
      ['say', 'sys', '岩壁的裂缝里，\n有什么东西在轻轻地呼吸。'],
    ],
    c5_ash_ambush: [
      ['shake', 30],
      ['say', 'sys', '墙缝里伸出了两只灰烬巨手！'],
      ['battle', 'c5_g_ashhands'],
      ['say', 'bran', '这些手……像是想把什么东西\n拖回地底下去。'],
      ['say', 'mira', '它们在害怕。\n害怕光回到上面去。'],
    ],

    // ---------------- C5-8 最后的石碑 ----------------
    c5_abyss2_enter: [
      ['say', 'sys', '回廊两侧，躺着巨大的星骸。\n墙上的壁画一直延伸到黑暗深处。'],
      ['say', 'eileen', '这些壁画……比沙眠神殿的还要古老。'],
    ],
    c5_mural_net: [
      ['say', 'sys', '壁画上，无数盏小灯连成一张网。\n每盏灯下，都站着许多小小的人。'],
    ],
    c5_mural_cut: [
      ['say', 'sys', '后半段的壁画被凿花了。\n凿痕很新，大约只有三百年。'],
    ],
    c5_last_stele: [
      ['if', 'c5_truth3', 'c5_stele_again'],
      ['say', 'sys', '回廊尽头立着一块星图石碑，\n比之前见过的任何一块都要古老。'],
      ['say', 'mira', '这是……星图。可是和灯冠院的\n完全不一样。'],
      ['say', 'mira', '每一盏灯都连着一根线，\n线的另一头……是灯下的每一个人。'],
      ['say', 'mira', '「光不取于一人。\n取万人之一息，万人不觉其寒。」'],
      ['say', 'eileen', '院长给的残图——对上了。\n缺掉的那一角，就在这里。'],
      ['say', 'eileen', '三百年前，灯冠院把这些线\n全部剪断了。'],
      ['say', 'bran', '剪断了，就只剩守灯人和孩子来扛。\n……好一个「秩序」。'],
      ['say', 'eileen', '等一下，让我算算。\n人口、灯数、星心的损耗……'],
      ['say', 'eileen', '……成立。\n每个人只需要一根蜡烛的暖意。'],
      ['say', 'silas', '也就是说——\n谁都不用一个人去当灯芯。'],
      ['say', 'sys', '四个人对视了一眼。\n不知道是谁，先笑出了声。'],
      ['se', 'holy'],
      ['flash', '#a0c8ff'],
      ['learn', 'mira', 'lamp_chart'],
      ['set', 'c5_truth3'],
      ['say', 'mira', '我把它记住了。\n这一次，换我们把线接回去。'],
      ['say', 'sys', '回廊深处的封印，松开了。'],
    ],
    c5_stele_again: [
      ['say', 'sys', '石碑上的星图静静地发着光。'],
    ],
    c5_heart_seal_msg: [
      ['say', 'sys', '一道星形的封印挡住了去路。\n回廊尽头的石碑，好像在发光。'],
    ],
    c5_return_light: [
      ['choice', '星光里传来营地篝火的气息。\n要回到地面的营地吗？', [['回营地', 'c5_return_go'], ['留下', null]]],
    ],
    c5_return_go: [
      ['warp', 'c5_castle', 5, 19, 'down'],
      ['say', 'sys', '……回到了营地。\n从塔顶的渊喉之门可以再回到回廊。'],
    ],

    // ---------------- 星心之门（真正的不可回头） ----------------
    c5_heart_gate: [
      ['say', 'sys', '前方就是星心之间。\n洛温……就在那里。'],
      ['tip', '进入星心之间后将无法回头，并会连续迎来两场决战。请先在存档点存档，整理好装备与道具。'],
      ['choice', '进入星心之间吗？（无法回头）', [['进入', 'c5_heart_go'], ['再准备一下', null]]],
    ],
    c5_heart_go: [
      ['set', 'c5_heart_entered'],
      ['warp', 'c5_abyss3', 8, 13, 'up'],
      ['say', 'sys', '身后的通路无声地合上了。'],
    ],
    c5_heart_sign: [
      ['say', 'sys', '星心。艾瑟最大的一块碎片。\n它跪在这里，已经一千年了。'],
    ],

    // ---------------- C5-10 / C5-11 两连 Boss ----------------
    c5_heart_scene: [
      ['if', 'c5_maw_down', 'c5_noop'],
      ['if', 'c5_fallen_down', 'c5_maw_retry'],
      ['bgm', null],
      ['say', 'sys', '星心之间。巨大的星心悬在半空，\n光暗得像一块冷掉的炭。'],
      ['say', 'sys', '星心前，站着一个人。'],
      ['say', 'silas', '——洛温！'],
      ['face', 'c5_lowen', 'down'],
      ['say', 'lowen', '……弟弟。\n你们……还是来了。'],
      ['say', 'sys', '他头上的铁冠里，星核全变成了黑色。\n他的眼睛，是渊喉的颜色。'],
      ['say', 'lowen', '走。快走……\n它……在笑。'],
      ['say', 'lowen', '我一直以为，那是星的声音……\n原来从头到尾，都是它。'],
      ['say', 'eileen', '学长！'],
      ['say', 'c5_maw', '……全部……都带来了。\n星的碎片，和守灯人的血。'],
      ['say', 'lowen', '别过来……\n我……控制不住——'],
      ['shake', 40],
      ['flash', '#6040a0'],
      ['say', 'sys', '黑色的晶体从冠冕里爆开，\n吞没了洛温的半边身体。'],
      ['say', 'mira', '他被渊喉染黑了……可是星光\n能把他拉回来！用圣光！'],
      ['say', 'silas', '哥，撑住！\n我这就把你拉回来！'],
      ['tip', '堕星·灰冕被渊喉染黑，弱点从雷变成了圣属性。他会同时使用毒和石化：备好解药，别让治疗者被石化。'],
      ['battle', 'c5_g_fallen'],
      ['set', 'c5_fallen_down'],
      ['say', 'sys', '黑色的晶体一片片剥落。\n洛温跪倒在地，大口喘着气。'],
      ['say', 'lowen', '……塞拉斯。'],
      ['say', 'silas', '我在。'],
      ['say', 'lowen', '你的剑，比我想的还要沉。\n……老爹教得好。'],
      ['shake', 60],
      ['say', 'sys', '从冠冕里剥离的黑暗没有散去，\n而是沉进了星心下方的裂口——'],
      ['say', 'c5_maw', '终于……\n全部都在一处了。'],
      ['say', 'sys', '大地，张开了嘴。'],
      // 同图 warp：触发自动存档（此时 c5_fallen_down 已设置），输掉终局战不必重打灰冕
      ['warp', 'c5_abyss3', 8, 7, 'up'],
      ['say', 'c5_maw', '一千年了。那颗星……\n把我堵在这里，堵了一千年。'],
      ['say', 'c5_maw', '星的碎片、守灯人、灯童……\n现在，全都送到了我嘴边。'],
      ['say', 'bran', '想得美。\n——这顿饭，你吃不上了。'],
      ['say', 'lowen', '我还剩一点光……拿去吧。\n这一次，换我来护着你们。'],
      ['goto', 'c5_maw_fight'],
    ],
    c5_maw_retry: [
      ['say', 'lowen', '……它还在那里。\n弟弟，再来一次。我的光还够用。'],
      ['goto', 'c5_maw_fight'],
    ],
    c5_maw_fight: [
      ['se', 'holy'],
      ['flash', '#fff2b0'],
      ['heal'],
      ['notice', '洛温的光包围了众人。\nHP、MP 全部恢复了！'],
      ['tip', '渊喉之主：左手怕火、右手怕冰，用同一属性连打，打完一只再换另一只。核心只怕圣属性和无属性攻击，并且免疫一切状态异常。'],
      ['battle', 'c5_g_maw'],
      ['set', 'c5_maw_down'],
      ['goto', 'c5_finale'],
    ],

    // ---------------- C5-12 万灯仪式 ----------------
    c5_finale: [
      ['say', 'sys', '渊喉之主发出无声的哀嚎，\n缩回了大地深处的黑暗里。'],
      ['say', 'c5_maw', '……光……为什么……\n总是……聚在一起……'],
      ['shake', 40],
      ['say', 'sys', '星心上，裂开了一道缝。\n光正从裂缝里一点点漏出去。'],
      ['say', 'eileen', '星心在流失！按这个速度……\n撑不过一刻钟。'],
      ['say', 'lowen', '……我来。冠还在我手里，\n只要我走进去——'],
      ['say', 'silas', '不行。'],
      ['say', 'silas', '我立过誓。\n不让任何人一个人去当灯芯。'],
      ['say', 'lowen', '塞拉斯，这不是逞强的时候。'],
      ['say', 'mira', '不是逞强。——是星图。\n古人真正的星网。'],
      ['say', 'mira', '一个人的光会烧尽。\n可是一万个人，每人只出一点点……'],
      ['say', 'eileen', '我算过了。每个人一根蜡烛的暖意，\n误差在可以接受的范围内。'],
      ['say', 'eileen', '学长，这次是你的算式错了。\n——你少算了所有人。'],
      ['say', 'lowen', '……所有人。'],
      ['say', 'bran', '冠给我。\n这东西是我打的，也该由我来拆。'],
      ['say', 'bran', '活扣还在。……二十二年了，\n总算能把它整个打开。'],
      ['se', 'hit'],
      ['shake', 20],
      ['say', 'sys', '锤子落下。铁冠应声而开，\n里面的星核一颗接一颗浮了起来。'],
      ['say', 'mira', '万灯星图——展开！'],
      ['se', 'holy'],
      ['flash', '#fff2b0'],
      ['say', 'sys', '星核化作流光，穿过岩层，\n飞向艾瑟兰的每一盏灯。'],
      ['bgm', 'finale'],
      ['fadeout'],
      ['say', 'sys', '——晨风村。'],
      ['say', 'elder', '灯在发烫……！\n大家，都把手放上来！'],
      ['say', 'keeper', '……是塞拉斯。'],
      ['say', 'keeper', '还有……\n是洛温。'],
      ['say', 'sys', '——潮鸣港。'],
      ['say', 'lightkeeper', '艾琳那丫头，到底还是做到了。\n来，港口的人都过来，一人一只手！'],
      ['say', 'sys', '——萨鲁姆绿洲。'],
      ['say', 'desert_elder', '星又跪下来了。\n这一次，我们陪它一起扛。'],
      ['say', 'sys', '——霜钟镇。'],
      ['say', 'bellringer', '最后一响！\n敲完了，都把手放到灯上！'],
      ['say', 'sys', '每一盏灯下，都有人伸出了手。\n一点点的暖意，汇成了一条河。'],
      ['say', 'sys', '那一夜——'],
      ['say', 'sys', '万灯，齐亮。'],
      ['fadein'],
      ['flash', '#fff2b0'],
      ['say', 'sys', '星心重新亮了起来。\n渊喉的裂口，在光里慢慢合拢。'],
      ['say', 'eileen', '……成立了。\n星网在呼吸。'],
      ['say', 'lowen', '原来是这样的……\n一点也不痛啊。'],
      ['goto', 'c5_lowen_farewell'],
    ],
    c5_lowen_farewell: [
      ['say', 'sys', '洛温的手指，\n正在一点一点变成灰白的石头。'],
      ['say', 'mira', '洛温先生，你的身体……！\n解石祷——'],
      ['say', 'lowen', '没用的，米拉。黑核在我身体里\n待得太久了。我早就知道。'],
      ['say', 'silas', '别说了！回去，\n老爹还在等——'],
      ['say', 'lowen', '塞拉斯。\n……我一直想看看这个。'],
      ['say', 'lowen', '没有灯童，没有灯契。\n每个人只出一点光，谁都不用消失。'],
      ['say', 'lowen', '原来星光……\n是暖的。'],
      ['say', 'lowen', '艾琳。你长成了\n比我更好的学者。'],
      ['say', 'lowen', '布兰师傅。那道活扣，\n我一直想当面谢谢你。'],
      ['say', 'lowen', '这顶冠，替我带给老爹。\n告诉他……他没做错。'],
      ['say', 'lowen', '还有——\n谢谢你，弟弟。'],
      ['bgm', 'sorrow'],
      ['flash', '#ffffff'],
      ['hide', 'c5_lowen'],
      ['say', 'sys', '洛温化作灰白的光尘，\n轻轻地，融进了星心的光里。'],
      ['item', 'c5_broken_crown', 1],
      ['wait', 40],
      ['say', 'silas', '……哥。'],
      ['say', 'eileen', '学长的名字，\n我会写进真正的历史里。'],
      ['say', 'bran', '……这顶冠，我会好好地\n打成一样能留下来的东西。'],
      ['say', 'mira', '他最后，是笑着的。'],
      ['say', 'silas', '嗯。'],
      ['say', 'silas', '……我们回家吧。'],
      ['set', 'c5_done'],
      ['fadeout'],
      ['bgm', 'finale'],
      ['warp', 'village', 15, 11, 'up'],
      ['goto', 'c5_epilogue_scene'],
    ],

    // ---------------- C5-13 尾声 ----------------
    c5_epilogue_scene: [
      ['say', 'sys', '——几个月后。晨风村。'],
      ['say', 'sys', '广场上的星灯，\n换上了一只新的灯罩。'],
      ['say', 'keeper', '……这就是他的冠啊。'],
      ['say', 'silas', '嗯。\n他说……你没做错。'],
      ['say', 'sys', '父子俩在星灯下站了很久，\n谁也没有说话。'],
      ['say', 'keeper', '二十年了。我一直在想，\n那天要是拦住了他……'],
      ['say', 'keeper', '可他自己走出来了，\n还走了那么远。……是个好孩子。'],
      ['say', 'keeper', '塞拉斯。\n灯，以后就交给你了。'],
      ['say', 'silas', '新的灯契里没有寿命那一条。\n……所以老爹，你得长命百岁。'],
      ['say', 'keeper', '哈……臭小子。'],
      ['say', 'apprentice', '师父！灯罩装好了！\n——用的是那顶冠的铁！'],
      ['say', 'bran', '冠是我这辈子打错的头一件东西。\n灯罩，是打得最好的一件。'],
      ['say', 'bran', '铺子的招牌我也想好了——\n「锤星与学徒」。'],
      ['say', 'apprentice', '为什么我只是「学徒」啊！'],
      ['say', 'eileen', '我下个月回书院。\n真正的历史，第一页已经写好了。'],
      ['say', 'eileen', '「灯，是所有人的。」\n……然后顺路去看外公。'],
      ['say', 'mira', '我在教堂讲了「万灯」的故事。\n孩子们都抢着去摸灯呢。'],
      ['say', 'mira', '守灯人和修女……\n以后也请多指教了，塞拉斯。'],
      ['say', 'silas', '……嗯。彼此彼此。'],
      ['say', 'sys', '星冠城里，赛琳的守灯团\n正一盏一盏地修着路灯。'],
      ['say', 'sys', '霍尔姆院长把那页残图，\n挂在了书院的正门上。'],
      ['say', 'sys', '据说维斯塔在受审之前，\n第一次把手放在了灯上。'],
      ['say', 'sys', '那一夜，晨风村的星灯亮着。'],
      ['say', 'sys', '每一盏灯里，\n都有一点你的光。'],
      ['set', 'c5_epilogue'],
      ['end_game'],
    ],
  }, citizenScripts),

  // =========================================================================
  // 技能（敌人技能）
  //   本章石碑技 heaven_hymn / lamp_chart、魔导书技 starfire / aether 及
  //   tome_starfire / tome_aether 已由数值主策写在 db.js，这里只引用。
  // =========================================================================
  skills: {
    // --- 杂兵 ---
    c5_holy_blade:   { name: '圣剑',     mp: 0, target: 'enemy',   type: 'phys',     power: 170, element: 'holy',  anim: 'holy',    desc: '' },
    c5_guard:        { name: '守护',     mp: 0, target: 'self',    type: 'buff_def', power: 50,  element: null,    anim: 'hit',     desc: '' },
    c5_candle_flame: { name: '烛焰',     mp: 0, target: 'enemies', type: 'mag',      power: 115, element: 'fire',  anim: 'fire',    desc: '' },
    c5_lull_candle:  { name: '安眠烛',   mp: 0, target: 'enemies', type: 'mag',      power: 30,  element: null,    anim: 'dark',    status: 'sleep', chance: 0.3, desc: '' },
    c5_melt_bite:    { name: '熔噬',     mp: 0, target: 'enemy',   type: 'mag',      power: 170, element: 'fire',  anim: 'fire',    desc: '' },
    c5_venom_spit:   { name: '毒液',     mp: 0, target: 'enemy',   type: 'phys',     power: 120, element: null,    anim: 'dark',    status: 'poison', chance: 0.5, desc: '' },
    c5_ash_grip:     { name: '灰握',     mp: 0, target: 'enemy',   type: 'mag',      power: 60,  element: null,    anim: 'dark',    status: 'stone', chance: 0.25, desc: '' },
    c5_void_venom:   { name: '蚀光毒',   mp: 0, target: 'enemy',   type: 'mag',      power: 70,  element: 'dark',  anim: 'dark',    status: 'poison', chance: 0.6, desc: '' },
    c5_void_hush:    { name: '吞声',     mp: 0, target: 'enemies', type: 'mag',      power: 40,  element: null,    anim: 'dark',    status: 'silence', chance: 0.35, desc: '' },
    c5_void_lull:    { name: '暗眠',     mp: 0, target: 'enemy',   type: 'mag',      power: 40,  element: null,    anim: 'dark',    status: 'sleep', chance: 0.5, desc: '' },
    c5_void_ash:     { name: '灰息',     mp: 0, target: 'enemy',   type: 'mag',      power: 40,  element: null,    anim: 'dark',    status: 'stone', chance: 0.2, desc: '' },
    c5_star_breath:  { name: '星骸吐息', mp: 0, target: 'enemies', type: 'mag',      power: 150, element: null,    anim: 'thunder', desc: '' },

    // --- 首座维斯塔（STORY：圣裁 160 / 灯契 230，下调为 140 / 200） ---
    c5_judgment:     { name: '圣裁',   mp: 0, target: 'enemies', type: 'mag', power: 140, element: 'holy', anim: 'holy', desc: '' },
    c5_hush_decree:  { name: '噤令',   mp: 0, target: 'enemies', type: 'mag', power: 40,  element: null,   anim: 'holy', status: 'silence', chance: 0.4, desc: '' },
    c5_slumber_hymn: { name: '安眠颂', mp: 0, target: 'enemies', type: 'mag', power: 40,  element: null,   anim: 'holy', status: 'sleep', chance: 0.35, desc: '' },
    c5_lamp_pact:    { name: '灯契',   mp: 0, target: 'enemy',   type: 'mag', power: 200, element: null,   anim: 'dark', desc: '' },

    // --- 堕星·灰冕（STORY：灰潮·蚀 170 / 霜枪·五叠 280，下调为 130 / 180） ---
    c5_grey_erosion: { name: '灰潮·蚀',  mp: 0, target: 'enemies', type: 'mag', power: 130, element: 'dark', anim: 'dark', status: 'stone', chance: 0.15, desc: '' },
    c5_core_rain:    { name: '黑核毒雨', mp: 0, target: 'enemies', type: 'mag', power: 70,  element: null,   anim: 'dark', status: 'poison', chance: 0.6, desc: '' },
    c5_frost_lance5: { name: '霜枪·五叠', mp: 0, target: 'enemy',  type: 'mag', power: 180, element: 'ice',  anim: 'ice',  desc: '' },
    c5_fallen_gaze:  { name: '灰瞳',     mp: 0, target: 'enemy',   type: 'mag', power: 60,  element: null,   anim: 'dark', status: 'stone', chance: 0.5, desc: '' },

    // --- 渊喉之主（STORY：吞光 200 / 星蚀 320，下调为 140 / 180；新增渊息=毒，凑齐四种状态） ---
    c5_devour_light: { name: '吞光',   mp: 0, target: 'enemies', type: 'mag', power: 140, element: 'dark', anim: 'dark', desc: '' },
    c5_abyss_hush:   { name: '渊之寂', mp: 0, target: 'enemies', type: 'mag', power: 50,  element: null,   anim: 'dark', status: 'silence', chance: 0.3, desc: '' },
    c5_star_eclipse: { name: '星蚀',   mp: 0, target: 'enemy',   type: 'mag', power: 180, element: null,   anim: 'dark', desc: '' },
    c5_abyss_breath: { name: '渊息',   mp: 0, target: 'enemies', type: 'mag', power: 50,  element: null,   anim: 'dark', status: 'poison', chance: 0.4, desc: '' },
    c5_grasp:        { name: '攫握',   mp: 0, target: 'enemy',   type: 'phys', power: 160, element: null,  anim: 'hit',  desc: '' },
    c5_sleep_touch:  { name: '安眠之触', mp: 0, target: 'enemy', type: 'mag', power: 40,  element: null,   anim: 'dark', status: 'sleep', chance: 0.5, desc: '' },
    c5_stone_touch:  { name: '灰化之触', mp: 0, target: 'enemy', type: 'mag', power: 40,  element: null,   anim: 'dark', status: 'stone', chance: 0.4, desc: '' },
  },

  // =========================================================================
  // 道具
  // =========================================================================
  items: {
    // 消耗品
    c5_elixir:     { name: '万灯露', price: 1200, type: 'use', target: 'allies', effect: { hpPct: 0.5 }, field: true, battle: true, desc: '万灯下收集的露水。全体恢复50%HP。' },
    c5_star_ether: { name: '星辉露', price: 900, type: 'use', target: 'ally', effect: { mp: 120 }, field: true, battle: true, desc: '盛着星光的小瓶。恢复120MP。' },

    // 素材
    c5_mat_coreiron: { name: '熔心铁', price: 300, type: 'material', desc: '内部发着红光的黑铁。' },
    c5_mat_stardust: { name: '星屑',   price: 350, type: 'material', desc: '一小瓶淡金色的光尘。' },

    // 关键道具
    c5_heart_key:    { name: '星心钥',       price: 0, type: 'key', desc: '圣灯台上取下的星形钥匙。能打开渊喉之门。' },
    c5_crown_iron:   { name: '星冠残铁',     price: 0, type: 'key', desc: '首座七芒星冠的碎片。托宾一直想要它。' },
    c5_net_page:     { name: '星网原图残页', price: 0, type: 'key', desc: '群星书院地库里的禁书残页。画着最初的星网。' },
    c5_broken_crown: { name: '破损的铁冠',   price: 0, type: 'key', desc: '洛温留下的铁冠。要带回去交给老格林。' },

    // 终局装备（STORY 8.3）
    c5_oath_sword:      { name: '星誓剑', price: 9600, type: 'weapon', atk: 62, equip: ['silas'], desc: '布兰与托宾合力打造的剑。剑脊里嵌着一道星纹。' },
    c5_star_plate:      { name: '星辉铠', price: 9000, type: 'armor', def: 36, mdf: 16, equip: ['silas'], desc: '灯卫骑士团的旧制式铠甲，镀着星银。' },
    c5_chart_staff:     { name: '星图杖', price: 8000, type: 'weapon', atk: 20, mag: 14, equip: ['mira'], desc: '杖头刻着星网的法杖。' },
    c5_dawn_vestment:   { name: '晨星圣衣', price: 8500, type: 'armor', def: 19, mdf: 30, equip: ['mira'], desc: '白金两色的圣衣，衣摆缀着晨星。' },
    c5_forged_axe:      { name: '千锻斧', price: 9600, type: 'weapon', atk: 60, equip: ['bran'], desc: '千锤百炼的战斧。斧面上有锤星印。' },
    c5_master_plate:    { name: '匠王铠', price: 9500, type: 'armor', def: 40, mdf: 14, equip: ['bran'], desc: '老匠人们口口相传的厚重铠甲。' },
    c5_resonance_wand:  { name: '共鸣杖', price: 8800, type: 'weapon', atk: 18, mag: 21, equip: ['eileen'], desc: '三色晶石嵌成的法杖，能放大元素的共鸣。' },
    c5_sky_cloak:       { name: '星穹斗篷', price: 8200, type: 'armor', def: 18, mdf: 29, equip: ['eileen'], desc: '深蓝的斗篷，里衬像一片星空。' },

    // 饰品（STORY 8.4）
    c5_mana_pendant: { name: '魔泉坠', price: 3000, type: 'accessory', mp: 60, desc: '泉水形状的吊坠。最大MP+60。' },
    c5_lamp_crest:   { name: '万灯徽', price: 6000, type: 'accessory', atk: 5, def: 5, mag: 5, mdf: 5, spd: 5, immune: ['poison', 'silence', 'sleep', 'stone'], desc: '万盏星灯的徽记。防止一切状态异常，全属性+5。' },
  },

  // =========================================================================
  // 敌人
  //   基准：队伍 Lv33~38。塞拉斯（Lv35，霜纹剑）atk≈133、def≈83、mdf≈44、HP≈520；
  //   米拉 mdf≈96、HP≈366。杂兵单次伤害约为脆皮 HP 的 25~40%。
  // =========================================================================
  enemies: {
    c5_lampknight: { name: '灯卫骑士', sprite: 'e_lampknight', hp: 2400, mp: 0, atk: 108, def: 95, mag: 60, mdf: 70, spd: 18,
      exp: 820, gold: 450, drops: [['hi_herb', 0.3]], weak: ['thunder'], resist: ['holy'], skills: [['attack', 3], ['c5_holy_blade', 2], ['c5_guard', 1]] },
    c5_candelabra: { name: '烛台魔', sprite: 'e_candelabra', hp: 2000, mp: 0, atk: 70, def: 60, mag: 105, mdf: 85, spd: 17,
      exp: 780, gold: 420, drops: [['c5_mat_stardust', 0.2]], weak: ['ice'], resist: ['fire'], skills: [['attack', 1], ['c5_candle_flame', 2], ['c5_lull_candle', 1]] },
    c5_abyssworm: { name: '渊息蠕虫', sprite: 'e_abyssworm', hp: 2800, mp: 0, atk: 112, def: 80, mag: 100, mdf: 60, spd: 15,
      exp: 900, gold: 480, drops: [['c5_mat_coreiron', 0.3]], weak: ['ice'], resist: ['fire'], skills: [['attack', 2], ['c5_melt_bite', 2], ['c5_venom_spit', 1]] },
    c5_ashhand: { name: '灰烬巨手', sprite: 'e_ashhand', hp: 2600, mp: 0, atk: 115, def: 110, mag: 70, mdf: 60, spd: 13,
      exp: 880, gold: 460, drops: [['c4_mat_ashstone', 0.3]], weak: ['holy'], resist: [], immune: ['stone', 'poison'], skills: [['attack', 3], ['c5_ash_grip', 1]] },
    c5_voidspawn: { name: '噬光幼体', sprite: 'e_voidspawn', hp: 2300, mp: 0, atk: 90, def: 70, mag: 110, mdf: 90, spd: 19,
      exp: 950, gold: 520, drops: [['c5_mat_stardust', 0.3]], weak: ['holy'], resist: ['dark'],
      skills: [['attack', 2], ['c5_void_venom', 1], ['c5_void_hush', 1], ['c5_void_lull', 1], ['c5_void_ash', 1]] },
    c5_stardrake: { name: '星骸龙', sprite: 'e_stardrake', hp: 4200, mp: 0, atk: 125, def: 95, mag: 120, mdf: 80, spd: 20,
      exp: 2400, gold: 1200, drops: [['c5_mat_stardust', 1]], weak: ['holy', 'thunder'], resist: [], skills: [['attack', 2], ['c5_star_breath', 2]] },

    // ---- Boss ①：首座维斯塔（Lv35）----
    c5_vesta: { name: '首座维斯塔', sprite: 'boss_vesta', hp: 30000, mp: 0, atk: 100, def: 85, mag: 125, mdf: 95, spd: 20,
      exp: 15000, gold: 8000, drops: [], weak: ['thunder'], resist: ['holy'], immune: ['poison', 'stone'], boss: true,
      skills: [['attack', 2], ['c5_judgment', 2], ['c5_hush_decree', 2], ['c5_slumber_hymn', 2], ['c5_lamp_pact', 1]] },

    // ---- Boss ②：堕星·灰冕（Lv38，连战，经验在终局结算）----
    c5_fallen: { name: '堕星·灰冕', sprite: 'boss_fallen', hp: 40000, mp: 0, atk: 120, def: 90, mag: 140, mdf: 90, spd: 24,
      exp: 0, gold: 0, drops: [], weak: ['holy'], resist: ['dark', 'ice', 'fire'], immune: ['stone', 'sleep'], boss: true,
      skills: [['attack', 1], ['c5_grey_erosion', 2], ['c5_core_rain', 2], ['c5_frost_lance5', 1], ['c5_fallen_gaze', 2]] },

    // ---- Boss ③：渊喉之主·奥穆尔（Lv40）----
    c5_maw: { name: '渊喉之主', sprite: 'boss_maw', hp: 60000, mp: 0, atk: 130, def: 100, mag: 150, mdf: 100, spd: 22,
      exp: 40000, gold: 0, drops: [], weak: ['holy'], resist: ['fire', 'ice', 'thunder', 'dark'], immune: ['poison', 'silence', 'sleep', 'stone'], boss: true,
      skills: [['attack', 1], ['c5_devour_light', 2], ['c5_abyss_hush', 1], ['c5_star_eclipse', 1], ['c5_abyss_breath', 1]] },
    c5_maw_hand_l: { name: '渊喉左手', sprite: 'e_maw_hand', hp: 9000, mp: 0, atk: 120, def: 85, mag: 100, mdf: 70, spd: 16,
      exp: 0, gold: 0, drops: [], weak: ['fire'], resist: [], immune: ['stone'], boss: true,
      skills: [['attack', 1], ['c5_grasp', 2], ['c5_sleep_touch', 1]] },
    c5_maw_hand_r: { name: '渊喉右手', sprite: 'e_maw_hand_r', hp: 9000, mp: 0, atk: 120, def: 85, mag: 100, mdf: 70, spd: 16,
      exp: 0, gold: 0, drops: [], weak: ['ice'], resist: [], immune: ['stone'], boss: true,
      skills: [['attack', 1], ['c5_grasp', 2], ['c5_stone_touch', 1]] },
  },

  // =========================================================================
  // 敌群
  // =========================================================================
  groups: {
    // 灯冠塔（约 1700~2400 exp / 场）
    c5_g_tower1: { enemies: ['c5_lampknight', 'c5_candelabra'], bg: 'tower' },
    c5_g_tower2: { enemies: ['c5_candelabra', 'c5_lampknight', 'c5_candelabra'], bg: 'tower' },
    c5_g_tower3: { enemies: ['c5_lampknight', 'c5_ashhand'], bg: 'tower' },
    // 渊喉上层（约 1800~2700）
    c5_g_abyss1_1: { enemies: ['c5_abyssworm', 'c5_abyssworm'], bg: 'abyss' },
    c5_g_abyss1_2: { enemies: ['c5_abyssworm', 'c5_ashhand'], bg: 'abyss' },
    c5_g_abyss1_3: { enemies: ['c5_abyssworm', 'c5_ashhand', 'c5_abyssworm'], bg: 'abyss' },
    c5_g_ashhands: { enemies: ['c5_ashhand', 'c5_ashhand'], bg: 'abyss' },
    // 渊喉中层（约 1800~2800；星骸龙出现率 1/6）
    c5_g_abyss2_1: { enemies: ['c5_voidspawn', 'c5_voidspawn'], bg: 'abyss' },
    c5_g_abyss2_2: { enemies: ['c5_voidspawn', 'c5_ashhand', 'c5_voidspawn'], bg: 'abyss' },
    c5_g_abyss2_3: { enemies: ['c5_ashhand', 'c5_voidspawn'], bg: 'abyss' },
    c5_g_abyss2_4: { enemies: ['c5_stardrake'], bg: 'abyss' },
    // Boss
    c5_g_vesta: { enemies: ['c5_lampknight', 'c5_vesta', 'c5_lampknight'], bg: 'tower', bgm: 'boss2' },
    c5_g_fallen: { enemies: ['c5_fallen'], bg: 'abyss', bgm: 'greycrown' },
    c5_g_maw: { enemies: ['c5_maw_hand_l', 'c5_maw', 'c5_maw_hand_r'], bg: 'abyss', bgm: 'final_boss' },
  },

  // =========================================================================
  // 商店
  // =========================================================================
  shops: {
    c5_items: ['hi_herb', 'ether_drop', 'voice_leaf', 'mint_drop', 'soft_salve', 'clear_incense', 'revive_feather', 'repel_incense', 'c5_elixir', 'c5_star_ether'],
    c5_arms: ['c5_star_plate', 'c5_dawn_vestment', 'c5_master_plate', 'c5_sky_cloak', 'c5_chart_staff', 'c5_resonance_wand', 'c5_mana_pendant'],
  },

  // =========================================================================
  // 支线
  // =========================================================================
  quests: {
    c5_q_stone: { name: '灰色的城', giver: '赛琳', desc: '星冠城里有六尊灰化的市民。请米拉为他们祈祷，解开灰化，然后回报赛琳。', start: 'c5_q_stone_on', done: 'c5_q_stone_done', reward: '魔泉坠、2000 金、清心香×3' },
    c5_q_lastforge: { name: '最后一锤', giver: '托宾', desc: '带回首座七芒星冠的残铁，和布兰、托宾一起打一件真正该打的东西。', start: 'c5_q_lastforge_on', done: 'c5_q_lastforge_done', reward: '布兰领悟「千锻一击」' },
  },

  // =========================================================================
  // 锻造配方（STORY 8.5）
  // =========================================================================
  recipes: {
    c5_r_oath_sword: { result: 'c5_oath_sword', materials: { c5_mat_coreiron: 3, c5_mat_stardust: 3, c2_mat_scale: 2 }, gold: 4000 },
    c5_r_forged_axe: { result: 'c5_forged_axe', materials: { c5_mat_coreiron: 4, c4_mat_frostiron: 2, c3_mat_copper: 2 }, gold: 4000 },
    c5_r_lamp_crest: { result: 'c5_lamp_crest', materials: { c5_mat_stardust: 5, c2_mat_ink: 2, c3_mat_pearl: 2, c4_mat_ashstone: 2 }, gold: 6000 },
  },

  // =========================================================================
  // 说话人（本章首次登场的角色）
  // =========================================================================
  speakers: {
    vesta:      { name: '首座维斯塔', portrait: 'vesta' },
    knight:     { name: '赛琳' },
    c5_knight:  { name: '灯卫骑士' },
    c5_medic:   { name: '随军修女' },
    c5_acolyte: { name: '见习修士' },
    c5_citizen: { name: '市民' },
    c5_maw:     { name: '渊喉之主' },
  },

  // =========================================================================
  // 制作人员表（Leader 接到 DB.credits；content.js 也会自动读取 credits 字段）
  // =========================================================================
  credits: [
    '晨灯物语',
    '',
    '',
    '【主演】',
    '塞拉斯',
    '米拉',
    '布兰',
    '艾琳',
    '洛温·格林',
    '',
    '【以及灯下的人们】',
    '老格林　托宾　奥德村长',
    '赛弗林导师　老海德　霍尔姆院长',
    '杜朗港务长　萨迪娅长老　塔希尔',
    '伊格　卢卡老修士　赛琳',
    '首座维斯塔',
    '',
    '【企划・剧本】',
    '晨灯物语制作组',
    '',
    '【关卡设计】',
    '第一章～第五章 关卡策划组',
    '',
    '【数值设计】',
    '数值策划组',
    '',
    '【程序】',
    '引擎组',
    '',
    '【像素美术】',
    '美术组',
    '',
    '【音乐・音效】',
    '作曲组',
    '',
    '【测试】',
    '晨灯物语制作组 全体成员',
    '',
    '【特别感谢】',
    '每一位玩到这里的你',
    '',
    '',
    '灯，是所有人的。',
    '',
    '',
    '—— 完 ——',
  ],
};


};
__mods["js/data/content.js"]=function(module,exports,require){
// 把各章内容模块合并进 DB / MAPS / SCRIPTS（启动时最先 require）
const DB = require('./db.js');
const MAPS = require('./maps.js');
const SCRIPTS = require('./scripts.js');

const KEYS = ['heroes', 'skills', 'items', 'enemies', 'groups', 'shops', 'speakers', 'quests', 'recipes'];
DB.quests = DB.quests || {};
DB.recipes = DB.recipes || {};

const mods = [];
function load(name, fn) {
  try {
    mods.push({ name, m: fn() });
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (!/not found|Cannot find|找不到|module/i.test(msg)) console.error('[content] ' + name + ' 加载失败', e);
  }
}
// 小游戏需要静态 require 路径，逐个列出
load('ch2', () => require('./chapters/ch2.js'));
load('ch3', () => require('./chapters/ch3.js'));
load('ch4', () => require('./chapters/ch4.js'));
load('ch5', () => require('./chapters/ch5.js'));

const dups = [];
function merge(dst, src, label) {
  if (!src) return;
  for (const k in src) {
    if (k in dst) dups.push(label + '.' + k);
    dst[k] = src[k];
  }
}
for (const { name, m } of mods) {
  for (const k of KEYS) {
    if (m[k]) {
      DB[k] = DB[k] || {};
      merge(DB[k], m[k], name + '.' + k);
    }
  }
  merge(MAPS, m.maps, name + '.maps');
  merge(SCRIPTS, m.scripts, name + '.scripts');
  if (m.credits) DB.credits = m.credits;
  if (m.adRewards) DB.adRewards = (DB.adRewards || []).concat(m.adRewards);
}
if (dups.length) console.warn('[content] 重复的 key:', dups.join(', '));

module.exports = { loaded: mods.map((x) => x.name), dups };

};
__mods["js/data/db.js"]=function(module,exports,require){
// 《晨灯物语》数据库：英雄 / 技能 / 道具 / 敌人 / 敌群 / 商店 / 说话人 / 开局（广告奖池见 ad_rewards.js）
// 格式见 docs/DATA_SPEC.md。平衡推算的要点写在每段开头的注释里。
//
// 升级所需经验 15*lv^2 + 10*lv：
//   Lv1→2 25 | 2→3 80 | 3→4 165 | 4→5 280 | 5→6 425 | 6→7 600 | 7→8 805 | 8→9 1040
//   累计：Lv4 270  Lv5 550  Lv6 975  Lv7 1575  Lv8 2380  Lv9 3420
// 预期流程（按每名在场英雄都拿全额经验估算）：
//   原野 ~10 场 × ~24exp → Lv3~4；洞窟 B1 ~13 场 × ~55exp + 布兰剧情战 → Lv6；
//   洞窟 B2 ~8 场 × ~115exp → Lv7~8，打 Boss。合计约 30 场战斗。

module.exports = {
  // ------------------------------------------------------------------
  // 英雄
  // 塞拉斯：均衡物理输出；米拉：低物理、高魔力/魔防、MP 多、速度最快；
  // 布兰：中途 Lv1 入队，因此基础值按「老练战士」设计（约等于他人 Lv4~5 的体格），
  //       经验曲线让他在 B1 后半段迅速追上队伍。
  // ------------------------------------------------------------------
  // 全剧等级技能表（STORY 第 8.6 节）：正篇约 Lv40 通关，Lv41~50 给刷级玩家的追加技。
  // 米拉中后期主要靠星图石碑（stele），艾琳的魔法全部来自魔导书（tome），只有初始两招写在 skills 里。
  heroes: {
    silas: {
      name: '塞拉斯', cls: '剑士', sprite: 'silas', battler: 'silas', portrait: 'silas', special: 'oath',
      base:   { hp: 78, mp: 12, atk: 13, def: 8, mag: 5, mdf: 5, spd: 10 },
      growth: { hp: 13, mp: 2, atk: 2.2, def: 1.4, mag: 0.6, mdf: 0.8, spd: 0.5 },
      skills: { 1: 'slash', 3: 'flame_edge', 5: 'whirl_blade', 7: 'blaze_thrust', 9: 'star_cleave',
                12: 'thunder_slash', 17: 'frost_fang', 23: 'star_chain', 29: 'dawn_slash', 35: 'galaxy_break', 43: 'heaven_split' },
      // 誓约槽满后释放当前等级可用的最高一招（不耗 MP）
      oath: { 1: 'oath_lantern', 15: 'oath_tide', 25: 'oath_dawn', 35: 'oath_allstar' },
      equip: { weapon: 'bronze_sword', armor: 'cloth' },
    },
    mira: {
      name: '米拉', cls: '祈祷师', sprite: 'mira', battler: 'mira', portrait: 'mira',
      base:   { hp: 60, mp: 24, atk: 7, def: 6, mag: 13, mdf: 11, spd: 11 },
      growth: { hp: 9, mp: 4.5, atk: 1, def: 1, mag: 2.2, mdf: 1.8, spd: 0.6 },
      skills: { 1: 'mend', 2: 'radiance', 3: 'purify', 5: 'hymn', 6: 'rekindle', 8: 'starfall_prayer',
                12: 'great_mend', 20: 'holy_lance', 27: 'star_blessing', 34: 'full_mend', 45: 'holy_nova' },
      equip: { weapon: 'oak_staff', armor: 'novice_robe' },
    },
    bran: {
      name: '布兰', cls: '斧战士', sprite: 'bran', battler: 'bran', portrait: 'bran',
      base:   { hp: 140, mp: 14, atk: 20, def: 14, mag: 3, mdf: 7, spd: 6 },
      growth: { hp: 15, mp: 2, atk: 2, def: 1.8, mag: 0.3, mdf: 0.8, spd: 0.4 },
      skills: { 1: 'rock_smash', 2: 'iron_wall', 3: 'war_cry', 5: 'crag_splitter', 7: 'quake',
                11: 'molten_axe', 15: 'frost_hammer', 19: 'thunder_forge', 24: 'iron_bastion', 30: 'avalanche', 37: 'forge_soul', 44: 'titan_fall' },
      equip: { weapon: 'iron_axe', armor: 'leather_vest' },
    },
    // 艾琳：第二章 Lv1 入队，基础值约相当于他人 Lv6 的体格（按布兰先例）
    eileen: {
      name: '艾琳', cls: '魔法师', sprite: 'eileen', battler: 'eileen', portrait: 'eileen', special: 'resonance',
      base:   { hp: 95, mp: 40, atk: 6, def: 7, mag: 24, mdf: 18, spd: 12 },
      growth: { hp: 8, mp: 5, atk: 0.7, def: 0.9, mag: 2.6, mdf: 2.0, spd: 0.6 },
      skills: { 1: 'spark', 2: 'frost_needle' },
      equip: { weapon: 'eileen_wand', armor: 'eileen_coat' },
    },
  },

  // ------------------------------------------------------------------
  // 技能
  // buff_def / buff_atk 的 power 按「提升百分比」填写（50 = +50%），持续时间由引擎决定。
  // revive 的 power 按「复活后 HP 百分比」填写。
  // ------------------------------------------------------------------
  skills: {
    // --- 塞拉斯 ---
    slash:        { name: '断风斩', mp: 3,  target: 'enemy',   type: 'phys', power: 160, element: null,   anim: 'slash',   desc: '蓄力一剑，劈开风声。' },
    flame_edge:   { name: '焰纹斩', mp: 5,  target: 'enemy',   type: 'phys', power: 150, element: 'fire', anim: 'fire',    desc: '剑身燃起火纹的斩击。火属性。' },
    whirl_blade:  { name: '回旋斩', mp: 8,  target: 'enemies', type: 'phys', power: 95,  element: null,   anim: 'slash',   desc: '旋身横扫所有敌人。' },
    blaze_thrust: { name: '苍炎突刺', mp: 12, target: 'enemy', type: 'phys', power: 230, element: 'fire', anim: 'fire',    desc: '裹着青焰的全力突刺。火属性。' },
    star_cleave:  { name: '星落斩', mp: 16, target: 'enemy',   type: 'phys', power: 300, element: null,   anim: 'slash',   desc: '如流星坠地般的纵斩。' },

    // --- 米拉 ---
    mend:            { name: '愈光',     mp: 4,  target: 'ally',      type: 'heal',   power: 300, element: null,   anim: 'heal',  field: true, desc: '柔光抚平一名同伴的伤口。' },
    radiance:        { name: '星辉',     mp: 5,  target: 'enemy',     type: 'mag',    power: 150, element: 'holy', anim: 'holy',  desc: '召来一束星光灼烧敌人。圣属性。' },
    purify:          { name: '净化',     mp: 3,  target: 'ally',      type: 'cure',   power: 0,   element: null,   anim: 'heal',  field: true, desc: '祛除一名同伴身上的异常（石化除外）。' },
    hymn:            { name: '晨祷歌',   mp: 10, target: 'allies',    type: 'heal',   power: 170, element: null,   anim: 'heal',  field: true, desc: '祷歌回响，全体同伴恢复体力。' },
    rekindle:        { name: '唤魂',     mp: 12, target: 'ally_dead', type: 'revive', power: 40,  element: null,   anim: 'holy',  field: true, desc: '呼唤倒下同伴的名字，以四成体力复苏。' },
    starfall_prayer: { name: '星坠祷言', mp: 12, target: 'enemies',   type: 'mag',    power: 120, element: 'holy', anim: 'holy',  desc: '星屑如雨落向全体敌人。圣属性。' },

    // --- 布兰 ---
    rock_smash:    { name: '碎岩击', mp: 3,  target: 'enemy',   type: 'phys',     power: 180, element: null, anim: 'hit',   desc: '矿工的老手艺，一斧劈开硬物。' },
    iron_wall:     { name: '铁壁',   mp: 4,  target: 'self',    type: 'buff_def', power: 50,  element: null, anim: 'hit',   desc: '架起斧柄稳住阵脚，提升自身防御。' },
    war_cry:       { name: '战吼',   mp: 6,  target: 'allies',  type: 'buff_atk', power: 25,  element: null, anim: 'hit',   desc: '粗犷的吼声，提升全体同伴攻击。' },
    crag_splitter: { name: '裂山斧', mp: 8,  target: 'enemy',   type: 'phys',     power: 220, element: null, anim: 'hit',   desc: '抡圆了的一斧，专劈硬壳。' },
    quake:         { name: '震地',   mp: 10, target: 'enemies', type: 'phys',     power: 110, element: null, anim: 'hit',   desc: '重斧砸地，冲击波震伤全体敌人。' },

    // ================= 以下为完整版（第 2~5 章）全局技能，id 见 STORY 第 8.6 节 =================
    // --- 塞拉斯：等级技 ---
    thunder_slash: { name: '雷鸣斩',   mp: 14, target: 'enemy',   type: 'phys', power: 190, element: 'thunder', anim: 'thunder', desc: '剑锋引来雷光的斩击。雷属性。' },
    frost_fang:    { name: '霜牙斩',   mp: 16, target: 'enemy',   type: 'phys', power: 210, element: 'ice',     anim: 'ice',     desc: '剑刃凝霜，如狼牙般咬下。冰属性。' },
    star_chain:    { name: '星痕连斩', mp: 22, target: 'enemies', type: 'phys', power: 140, element: null,      anim: 'slash',   desc: '剑光连成星痕，斩过所有敌人。' },
    dawn_slash:    { name: '曙光斩',   mp: 26, target: 'enemy',   type: 'phys', power: 280, element: 'holy',    anim: 'holy',    desc: '破晓般的一剑。圣属性。' },
    galaxy_break:  { name: '星河破',   mp: 34, target: 'enemy',   type: 'phys', power: 380, element: null,      anim: 'slash',   desc: '倾尽全力，劈开星河的一击。' },
    heaven_split:  { name: '裂穹斩',   mp: 40, target: 'enemies', type: 'phys', power: 230, element: null,      anim: 'slash',   desc: '一剑横过天穹，斩向所有敌人。' },
    // --- 塞拉斯：誓约技（不耗 MP，满槽释放） ---
    oath_lantern:  { name: '守灯誓',     mp: 0, target: 'enemy',   type: 'phys', power: 320, element: null,   anim: 'slash', desc: '「这件事本来就该我去。」' },
    oath_tide:     { name: '潮誓·回澜', mp: 0, target: 'enemies', type: 'phys', power: 230, element: null,   anim: 'slash', desc: '「海灯由我们来守。」斩向全体敌人。' },
    oath_dawn:     { name: '曙誓',       mp: 0, target: 'enemy',   type: 'phys', power: 480, element: 'holy', anim: 'holy',  desc: '「不让任何人一个人扛。」圣属性。' },
    oath_allstar:  { name: '万灯誓',     mp: 0, target: 'enemies', type: 'phys', power: 400, element: 'holy', anim: 'holy',  desc: '「所有人一起分担。」圣属性全体。' },

    // --- 米拉：等级技 ---
    great_mend:    { name: '大愈光',   mp: 14, target: 'ally',    type: 'heal',     power: 650, element: null,   anim: 'heal', field: true, desc: '强烈的柔光，大幅治愈一名同伴。' },
    holy_lance:    { name: '圣枪',     mp: 18, target: 'enemy',   type: 'mag',      power: 230, element: 'holy', anim: 'holy', desc: '星光凝成长枪贯穿敌人。圣属性。' },
    star_blessing: { name: '星佑',     mp: 16, target: 'allies',  type: 'buff_atk', power: 25,  element: null,   anim: 'holy', desc: '星光加护，提升全体同伴攻击。' },
    full_mend:     { name: '满愈光',   mp: 28, target: 'ally',    type: 'heal',     power: 1400, element: null,  anim: 'heal', field: true, desc: '几乎能治愈一切伤口的光。' },
    holy_nova:     { name: '圣辉潮',   mp: 34, target: 'enemies', type: 'mag',      power: 220, element: 'holy', anim: 'holy', desc: '星光如潮水涌向全体敌人。圣属性。' },
    // --- 米拉：星图石碑技 ---
    veil:            { name: '星幕',     mp: 14, target: 'allies',    type: 'buff_def', power: 40,  element: null,   anim: 'holy', desc: '展开星光帷幕，提升全体同伴防御。' },
    clarity:         { name: '清心祷',   mp: 12, target: 'allies',    type: 'cure',     power: 0,   element: null,   anim: 'heal', field: true, desc: '澄澈的祷文，解除全体同伴的异常（石化除外）。' },
    tidal_hymn:      { name: '潮光颂',   mp: 22, target: 'allies',    type: 'heal',     power: 260, element: null,   anim: 'heal', field: true, desc: '如潮汐般往复的祷歌，治愈全体同伴。' },
    star_judgement:  { name: '星裁',     mp: 20, target: 'enemy',     type: 'mag',      power: 300, element: 'holy', anim: 'holy', desc: '星辰降下裁决。圣属性。' },
    unstone:         { name: '解石祷',   mp: 16, target: 'ally',      type: 'cure',     power: 0,   element: null,   anim: 'heal', field: true, cures: ['stone', 'poison', 'silence', 'sleep'], desc: '让灰化的身体重新温暖起来。解除所有异常。' },
    second_dawn:     { name: '再明',     mp: 30, target: 'ally_dead', type: 'revive',   power: 100, element: null,   anim: 'holy', field: true, desc: '如同第二次日出，让倒下的同伴完全复苏。' },
    heaven_hymn:     { name: '天穹颂',   mp: 36, target: 'allies',    type: 'heal',     power: 420, element: null,   anim: 'heal', field: true, desc: '天穹回响的圣歌，大幅治愈全体同伴。' },
    lamp_chart:      { name: '万灯星图', mp: 40, target: 'enemies',   type: 'mag',      power: 300, element: 'holy', anim: 'holy', desc: '万盏灯火连成星图。圣属性全体。' },

    // --- 布兰：等级技 / 支线技 ---
    molten_axe:    { name: '熔铁斧', mp: 12, target: 'enemy',   type: 'phys',     power: 200, element: 'fire',    anim: 'fire',    desc: '斧刃烧得通红的一击。火属性。' },
    frost_hammer:  { name: '霜锤',   mp: 14, target: 'enemy',   type: 'phys',     power: 210, element: 'ice',     anim: 'ice',     desc: '淬火般的冷锤。冰属性。' },
    thunder_forge: { name: '雷锻',   mp: 18, target: 'enemy',   type: 'phys',     power: 230, element: 'thunder', anim: 'thunder', desc: '把雷当成锤子砸下去。雷属性。' },
    iron_bastion:  { name: '铁壁阵', mp: 18, target: 'allies',  type: 'buff_def', power: 35,  element: null,      anim: 'hit',     desc: '矮人的阵型，提升全体同伴防御。' },
    avalanche:     { name: '山崩',   mp: 26, target: 'enemies', type: 'phys',     power: 170, element: null,      anim: 'hit',     desc: '整座山砸下来一样的横扫。' },
    forge_soul:    { name: '炉魂',   mp: 14, target: 'self',    type: 'buff_atk', power: 60,  element: null,      anim: 'fire',    desc: '让心里的炉火烧到最旺，大幅提升自身攻击。' },
    titan_fall:    { name: '巨匠崩', mp: 38, target: 'enemies', type: 'phys',     power: 210, element: null,      anim: 'hit',     desc: '匠人的全力一锤，震碎全体敌人。' },
    thousand_fold: { name: '千锻一击', mp: 36, target: 'enemy', type: 'phys',     power: 420, element: null,      anim: 'hit',     desc: '千锤百炼，只为这一斧。' },

    // --- 艾琳：初始魔法 + 魔导书魔法（道具 tome_* 见 items） ---
    spark:        { name: '火花',     mp: 4,  target: 'enemy',   type: 'mag', power: 140, element: 'fire',    anim: 'fire',    desc: '指尖弹出的火花。火属性。' },
    frost_needle: { name: '冰棱',     mp: 4,  target: 'enemy',   type: 'mag', power: 140, element: 'ice',     anim: 'ice',     desc: '射出一根冰棱。冰属性。' },
    bolt:         { name: '雷针',     mp: 5,  target: 'enemy',   type: 'mag', power: 150, element: 'thunder', anim: 'thunder', desc: '细如针的落雷。雷属性。' },
    sleepmist:    { name: '眠雾',     mp: 8,  target: 'enemies', type: 'mag', power: 20,  element: null,      anim: 'dark',    status: 'sleep', chance: 0.5, desc: '让敌人陷入沉睡的薄雾。' },
    flare:        { name: '炎环',     mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'fire',    anim: 'fire',    desc: '火焰之环卷过全体敌人。火属性。' },
    blizzard:     { name: '霜爆',     mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'ice',     anim: 'ice',     desc: '冰霜在敌群中炸开。冰属性。' },
    thunder_net:  { name: '雷网',     mp: 12, target: 'enemies', type: 'mag', power: 110, element: 'thunder', anim: 'thunder', desc: '雷光织成的网罩住全体敌人。雷属性。' },
    hush:         { name: '缄言',     mp: 8,  target: 'enemy',   type: 'mag', power: 30,  element: null,      anim: 'dark',    status: 'silence', chance: 0.6, desc: '封住敌人的咏唱。' },
    inferno:      { name: '烈阳',     mp: 22, target: 'enemy',   type: 'mag', power: 280, element: 'fire',    anim: 'fire',    desc: '召来一轮小小的烈日。火属性。' },
    glacier:      { name: '极寒棺',   mp: 22, target: 'enemy',   type: 'mag', power: 280, element: 'ice',     anim: 'ice',     desc: '把敌人封进冰棺。冰属性。' },
    skybolt:      { name: '天雷',     mp: 22, target: 'enemy',   type: 'mag', power: 280, element: 'thunder', anim: 'thunder', desc: '从云端劈下的天雷。雷属性。' },
    starfire:     { name: '星火',     mp: 40, target: 'enemies', type: 'mag', power: 240, element: null,      anim: 'holy',    desc: '无属性的星之火焰，烧向全体敌人。' },
    aether:       { name: '万象归一', mp: 48, target: 'enemy',   type: 'mag', power: 420, element: null,      anim: 'holy',    desc: '一切元素归于一点。无属性。' },

    // --- 敌人 ---
    acid_spit:     { name: '酸液',     mp: 0, target: 'enemy',   type: 'mag',  power: 110, element: null,      anim: 'hit',     desc: '' },
    fang_rush:     { name: '獠牙猛扑', mp: 0, target: 'enemy',   type: 'phys', power: 135, element: null,      anim: 'slash',   desc: '' },
    spore_cloud:   { name: '毒孢子',   mp: 0, target: 'enemies', type: 'mag',  power: 50,  element: null,      anim: 'dark',    status: 'poison', chance: 0.35, desc: '' },
    shell_ram:     { name: '硬壳冲撞', mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,      anim: 'hit',     desc: '' },
    echo_shriek:   { name: '回声尖啸', mp: 0, target: 'enemies', type: 'mag',  power: 70,  element: null,      anim: 'thunder', desc: '' },
    imp_ember:     { name: '小鬼火',   mp: 0, target: 'enemy',   type: 'mag',  power: 120, element: 'fire',    anim: 'fire',    desc: '' },
    bone_crush:    { name: '碎骨击',   mp: 0, target: 'enemy',   type: 'phys', power: 140, element: null,      anim: 'hit',     desc: '' },
    gloom_flame:   { name: '幽焰',     mp: 0, target: 'enemy',   type: 'mag',  power: 130, element: 'dark',    anim: 'dark',    desc: '' },
    frost_breath:  { name: '寒息',     mp: 0, target: 'enemies', type: 'mag',  power: 80,  element: 'ice',     anim: 'ice',     desc: '' },
    venom_bite:    { name: '毒牙',     mp: 0, target: 'enemy',   type: 'phys', power: 110, element: null,      anim: 'slash',   status: 'poison', chance: 0.4, desc: '' },
    // --- Boss 岩心魔像 ---
    rockfall:      { name: '落岩',     mp: 0, target: 'enemies', type: 'phys', power: 80,  element: null,      anim: 'hit',     desc: '' },
    dark_pulse:    { name: '黑核脉动', mp: 0, target: 'enemies', type: 'mag',  power: 90,  element: 'dark',    anim: 'dark',    desc: '' },
    core_fist:     { name: '岩核重拳', mp: 0, target: 'enemy',   type: 'phys', power: 170, element: null,      anim: 'hit',     desc: '' },
  },

  // ------------------------------------------------------------------
  // 道具
  // 治疗量参考：Lv1 塞拉斯 HP 78，Lv8 约 169；疗伤草 60 前期够用，回春药 180 给后期。
  // 武器只加 atk，防具加 def/mdf。
  // ------------------------------------------------------------------
  items: {
    // 消耗品
    herb:           { name: '疗伤草',   price: 20,  type: 'use', target: 'ally',    effect: { hp: 60 },   field: true,  battle: true, desc: '晒干的草药，恢复60HP。' },
    hi_herb:        { name: '回春药',   price: 70,  type: 'use', target: 'ally',    effect: { hp: 180 },  field: true,  battle: true, desc: '浓缩的药膏，恢复180HP。' },
    ether_drop:     { name: '灵露',     price: 60,  type: 'use', target: 'ally',    effect: { mp: 25 },   field: true,  battle: true, desc: '凝结的晨露，恢复25MP。' },
    antidote:       { name: '解毒草',   price: 12,  type: 'use', target: 'ally',    effect: { cure: ['poison'] }, field: true, battle: true, desc: '苦涩的根茎，解除中毒。' },
    // 状态解药（v2，STORY 第 8.7 节）
    voice_leaf:     { name: '醒言叶',   price: 30,  type: 'use', target: 'ally',    effect: { cure: ['silence'] }, field: true, battle: true, desc: '含在舌下清凉提神，解除沉默。' },
    mint_drop:      { name: '提神薄荷', price: 30,  type: 'use', target: 'ally',    effect: { cure: ['sleep'] },   field: true, battle: true, desc: '冲鼻的薄荷糖，立刻唤醒沉睡的同伴。' },
    soft_salve:     { name: '融石软膏', price: 150, type: 'use', target: 'ally',    effect: { cure: ['stone'] },   field: true, battle: true, desc: '温热的药膏，让石化的身体恢复柔软。' },
    clear_incense:  { name: '清心香',   price: 400, type: 'use', target: 'ally',    effect: { cure: true },        field: true, battle: true, desc: '清雅的香气，解除一名同伴的所有异常。' },
    revive_feather: { name: '晨星铃',   price: 150, type: 'use', target: 'ally_dead', effect: { revive: 0.3 }, field: true, battle: true, desc: '清亮的铃声唤醒倒下的同伴，复活并恢复30%HP。' },
    holy_water:     { name: '圣泉瓶',   price: 80,  type: 'use', target: 'enemy',   effect: { damage: { power: 120, element: 'holy' } }, field: false, battle: true, desc: '教堂泉水，泼向一名敌人造成圣属性伤害。' },
    exp_scroll:     { name: '启明卷轴', price: 300, type: 'use', target: 'allies',  effect: { expBoost: 3 }, field: true, battle: false, desc: '之后3场战斗获得经验翻倍。' },
    repel_incense:  { name: '驱魔香',   price: 80,  type: 'use', target: 'allies',  effect: { repel: 150 },  field: true, battle: false, desc: '点燃后150步内魔物不会靠近。' },

    // 关键道具
    star_shard:     { name: '星核碎片', price: 0, type: 'key', desc: '回音洞窟深处的星核碎片，只剩一半，仍有微温。' },

    // 武器
    bronze_sword:   { name: '青铜剑',   price: 60,  type: 'weapon', atk: 5,  equip: ['silas'], desc: '守灯人家里传下来的旧剑。' },
    iron_sword:     { name: '铁剑',     price: 220, type: 'weapon', atk: 11, equip: ['silas'], desc: '村里铁匠铺打的结实长剑。' },
    echo_blade:     { name: '回音剑',   price: 600, type: 'weapon', atk: 16, equip: ['silas'], desc: '挥动时会发出低鸣的古剑。' },
    oak_staff:      { name: '橡木杖',   price: 40,  type: 'weapon', atk: 3,  equip: ['mira'],  desc: '教堂见习修女的手杖。' },
    silver_rod:     { name: '银铃杖',   price: 200, type: 'weapon', atk: 7,  equip: ['mira'],  desc: '杖头挂着小银铃。' },
    iron_axe:       { name: '铁斧',     price: 120, type: 'weapon', atk: 8,  equip: ['bran'],  desc: '布兰自己打的旧斧，刃口满是缺痕。' },
    war_axe:        { name: '开山斧',   price: 360, type: 'weapon', atk: 14, equip: ['bran'],  desc: '厚重的双刃战斧。' },

    // 防具
    cloth:          { name: '布衣',     price: 30,  type: 'armor', def: 3,  mdf: 1,  equip: ['silas', 'mira', 'bran'], desc: '普通的粗布衣服。' },
    novice_robe:    { name: '见习袍',   price: 40,  type: 'armor', def: 2,  mdf: 3,  equip: ['mira'], desc: '白蓝两色的见习修女服。' },
    leather_vest:   { name: '皮背心',   price: 120, type: 'armor', def: 6,  mdf: 2,  equip: ['silas', 'bran'], desc: '鞣过的厚皮背心。' },
    chain_mail:     { name: '锁子甲',   price: 380, type: 'armor', def: 10, mdf: 3,  equip: ['silas', 'bran'], desc: '细密铁环编成的甲衣。' },
    blessed_robe:   { name: '祝福法衣', price: 260, type: 'armor', def: 5,  mdf: 7,  equip: ['mira'], desc: '经过祷告的法衣，能挡住邪气。' },
    starlace_robe:  { name: '星纹法衣', price: 700, type: 'armor', def: 7,  mdf: 11, equip: ['mira'], desc: '织有星辰纹样的古法衣，微微发光。' },

    // 艾琳初始装备
    eileen_wand:    { name: '蓝晶短杖', price: 80,  type: 'weapon', atk: 4, mag: 3, equip: ['eileen'], desc: '杖头嵌着一颗小蓝宝石的短杖。艾琳从不离手。' },
    eileen_coat:    { name: '书院短斗篷', price: 90, type: 'armor',  def: 4, mdf: 8, equip: ['eileen'], desc: '深紫色的短斗篷，内袋里塞满了笔记。' },

    // 魔导书（艾琳在「物品」中使用即可学会；price 0 = 不在商店出售）
    tome_bolt:        { name: '魔导书·雷针',     price: 0,    type: 'tome', skill: 'bolt',        hero: 'eileen', desc: '学会「雷针」：单体雷属性魔法。' },
    tome_sleepmist:   { name: '魔导书·眠雾',     price: 800,  type: 'tome', skill: 'sleepmist',   hero: 'eileen', desc: '学会「眠雾」：让全体敌人有几率睡眠。' },
    tome_flare:       { name: '魔导书·炎环',     price: 0,    type: 'tome', skill: 'flare',       hero: 'eileen', desc: '学会「炎环」：全体火属性魔法。' },
    tome_blizzard:    { name: '魔导书·霜爆',     price: 0,    type: 'tome', skill: 'blizzard',    hero: 'eileen', desc: '学会「霜爆」：全体冰属性魔法。' },
    tome_thunder_net: { name: '魔导书·雷网',     price: 0,    type: 'tome', skill: 'thunder_net', hero: 'eileen', desc: '学会「雷网」：全体雷属性魔法。' },
    tome_hush:        { name: '魔导书·缄言',     price: 1500, type: 'tome', skill: 'hush',        hero: 'eileen', desc: '学会「缄言」：让一名敌人沉默。' },
    tome_inferno:     { name: '魔导书·烈阳',     price: 5000, type: 'tome', skill: 'inferno',     hero: 'eileen', desc: '学会「烈阳」：强力单体火属性魔法。' },
    tome_glacier:     { name: '魔导书·极寒棺',   price: 0,    type: 'tome', skill: 'glacier',     hero: 'eileen', desc: '学会「极寒棺」：强力单体冰属性魔法。' },
    tome_skybolt:     { name: '魔导书·天雷',     price: 0,    type: 'tome', skill: 'skybolt',     hero: 'eileen', desc: '学会「天雷」：强力单体雷属性魔法。' },
    tome_starfire:    { name: '魔导书·星火',     price: 0,    type: 'tome', skill: 'starfire',    hero: 'eileen', desc: '学会「星火」：全体无属性魔法。' },
    tome_aether:      { name: '魔导书·万象归一', price: 0,    type: 'tome', skill: 'aether',      hero: 'eileen', desc: '学会「万象归一」：最强的单体无属性魔法。' },
  },

  // ------------------------------------------------------------------
  // 敌人
  // 原野段（预期 Lv1~4，塞拉斯普攻约 28~40）：HP 48~75，2~4 下击倒。
  // B1 段（预期 Lv4~6，塞拉斯普攻约 45~55）：HP 85~150。
  // B2 段（预期 Lv6~8，塞拉斯普攻约 55~70）：HP 150~220，鼓励用技能/弱点。
  // ------------------------------------------------------------------
  enemies: {
    // 原野
    jelly:   { name: '苔泥团',   sprite: 'e_jelly',  hp: 48,  mp: 0, atk: 11, def: 4,  mag: 5,  mdf: 3,  spd: 5,
               exp: 8,  gold: 6,  drops: [['herb', 0.2]], weak: ['fire'], resist: [], skills: [['attack', 3], ['acid_spit', 1]] },
    wolf:    { name: '灰鬃狼',   sprite: 'e_wolf',   hp: 62,  mp: 0, atk: 15, def: 5,  mag: 3,  mdf: 4,  spd: 12,
               exp: 12, gold: 9,  drops: [['herb', 0.15]], weak: ['fire'], resist: [], skills: [['attack', 3], ['fang_rush', 1]] },
    shroom:  { name: '毒伞菇',   sprite: 'e_shroom', hp: 55,  mp: 0, atk: 12, def: 6,  mag: 9,  mdf: 5,  spd: 6,
               exp: 10, gold: 8,  drops: [['antidote', 0.3]], weak: ['fire'], resist: [], skills: [['attack', 2], ['spore_cloud', 1]] },
    beetle:  { name: '铜壳甲虫', sprite: 'e_beetle', hp: 75,  mp: 0, atk: 14, def: 12, mag: 3,  mdf: 3,  spd: 5,
               exp: 15, gold: 14, drops: [['herb', 0.25]], weak: ['thunder'], resist: [], skills: [['attack', 3], ['shell_ram', 1]] },
    // 回音洞窟 B1
    bat:     { name: '回声蝠',   sprite: 'e_bat',    hp: 85,  mp: 0, atk: 22, def: 8,  mag: 14, mdf: 8,  spd: 16,
               exp: 22, gold: 14, drops: [['herb', 0.2]], weak: ['holy'], resist: [], skills: [['attack', 3], ['echo_shriek', 1]] },
    imp:     { name: '灰角小鬼', sprite: 'e_imp',    hp: 110, mp: 0, atk: 20, def: 10, mag: 18, mdf: 12, spd: 11,
               exp: 30, gold: 22, drops: [['ether_drop', 0.15]], weak: ['holy', 'ice'], resist: ['fire'], skills: [['attack', 2], ['imp_ember', 2]] },
    bones:   { name: '游荡骸骨', sprite: 'e_bones',  hp: 150, mp: 0, atk: 26, def: 18, mag: 5,  mdf: 6,  spd: 8,
               exp: 38, gold: 25, drops: [['antidote', 0.2]], weak: ['holy', 'fire'], resist: ['dark'], immune: ['poison'], skills: [['attack', 3], ['bone_crush', 1]] },
    wisp:    { name: '幽暗鬼火', sprite: 'e_wisp',   hp: 90,  mp: 0, atk: 10, def: 30, mag: 22, mdf: 16, spd: 12,
               exp: 34, gold: 20, drops: [['ether_drop', 0.2]], weak: ['holy'], resist: ['fire', 'dark'], immune: ['poison'], skills: [['attack', 1], ['gloom_flame', 2]] },
    // 回音洞窟 B2（同 sprite 的强化种）
    shade_bat:   { name: '深渊蝠',   sprite: 'e_bat',    hp: 150, mp: 0, atk: 32, def: 14, mag: 24, mdf: 14, spd: 18,
                   exp: 40, gold: 26, drops: [['herb', 0.3]], weak: ['holy'], resist: [], skills: [['attack', 2], ['venom_bite', 1], ['echo_shriek', 1]] },
    grave_bones: { name: '墓穴骸骨', sprite: 'e_bones',  hp: 210, mp: 0, atk: 36, def: 22, mag: 8,  mdf: 10, spd: 9,
                   exp: 60, gold: 40, drops: [['hi_herb', 0.15]], weak: ['holy', 'fire'], resist: ['dark'], immune: ['poison'], skills: [['attack', 3], ['bone_crush', 1]] },
    crag_beetle: { name: '岩壳甲虫', sprite: 'e_beetle', hp: 190, mp: 0, atk: 34, def: 30, mag: 5,  mdf: 8,  spd: 7,
                   exp: 55, gold: 45, drops: [['hi_herb', 0.15]], weak: ['thunder', 'fire'], resist: [], skills: [['attack', 3], ['shell_ram', 1]] },
    frost_wisp:  { name: '冰冷鬼火', sprite: 'e_wisp',   hp: 140, mp: 0, atk: 14, def: 34, mag: 30, mdf: 20, spd: 13,
                   exp: 52, gold: 35, drops: [['ether_drop', 0.25]], weak: ['holy', 'fire'], resist: ['ice', 'dark'], immune: ['poison'], skills: [['attack', 1], ['frost_breath', 2]] },
    // Boss：岩心魔像（Lv7~8 队伍约 25~35 秒；建议 米拉 交替 星辉/晨祷歌，布兰 战吼+裂山斧）
    golem:   { name: '岩心魔像', sprite: 'boss_golem', hp: 2400, mp: 0, atk: 42, def: 30, mag: 30, mdf: 18, spd: 9,
               exp: 600, gold: 500, drops: [], weak: ['holy'], resist: ['fire', 'dark'], immune: ['poison'], boss: true,
               skills: [['attack', 3], ['rockfall', 2], ['dark_pulse', 2], ['core_fist', 2]] },
  },

  // ------------------------------------------------------------------
  // 敌群
  // ------------------------------------------------------------------
  groups: {
    // 原野（平均约 24exp / 场）
    f_jelly2:   { enemies: ['jelly', 'jelly'], bg: 'field' },
    f_wolf:     { enemies: ['wolf'], bg: 'field' },
    f_jelly_shroom: { enemies: ['jelly', 'shroom'], bg: 'field' },
    f_wolf2:    { enemies: ['wolf', 'wolf'], bg: 'field' },
    f_beetle:   { enemies: ['beetle', 'jelly'], bg: 'field' },
    f_shroom3:  { enemies: ['shroom', 'jelly', 'shroom'], bg: 'field' },
    // 回音洞窟 B1（平均约 55exp / 场）
    c1_bat2:    { enemies: ['bat', 'bat'], bg: 'cave' },
    c1_imp_bat: { enemies: ['imp', 'bat'], bg: 'cave' },
    c1_bones:   { enemies: ['bones'], bg: 'cave' },
    c1_wisp_bat:{ enemies: ['wisp', 'bat'], bg: 'cave' },
    c1_imp2:    { enemies: ['imp', 'imp'], bg: 'cave' },
    c1_bat3:    { enemies: ['bat', 'bat', 'bat'], bg: 'cave' },
    // 剧情战：围困布兰的魔物（布兰已入队，三人迎战）
    bran_ambush:{ enemies: ['bones', 'imp', 'bones'], bg: 'cave' },
    // 回音洞窟 B2（平均约 115exp / 场）
    cv2_bones2:  { enemies: ['grave_bones', 'grave_bones'], bg: 'cave' },
    cv2_mix:     { enemies: ['frost_wisp', 'shade_bat', 'shade_bat'], bg: 'cave' },
    cv2_beetle:  { enemies: ['crag_beetle', 'grave_bones'], bg: 'cave' },
    cv2_wisp2:   { enemies: ['frost_wisp', 'frost_wisp'], bg: 'cave' },
    cv2_bat3:    { enemies: ['shade_bat', 'shade_bat', 'shade_bat'], bg: 'cave' },
    // Boss
    boss_golem: { enemies: ['golem'], bg: 'boss' },
  },

  shops: {
    village_items: ['herb', 'hi_herb', 'ether_drop', 'antidote', 'revive_feather', 'holy_water', 'repel_incense'],
    village_arms:  ['iron_sword', 'silver_rod', 'war_axe', 'leather_vest', 'blessed_robe', 'chain_mail'],
  },

  // 有头像的说话人：portrait 与 speaker id 相同（images/portraits/<id>.png）
  speakers: {
    sys:        { name: '' },
    silas:      { name: '塞拉斯', portrait: 'silas' },
    mira:       { name: '米拉', portrait: 'mira' },
    bran:       { name: '布兰', portrait: 'bran' },
    elder:      { name: '奥德村长', portrait: 'elder' },
    keeper:     { name: '老格林', portrait: 'keeper' },
    greycrown:  { name: '灰冕', portrait: 'greycrown' },
    apprentice: { name: '托宾', portrait: 'apprentice' },
    nun:        { name: '艾格尼丝修女' },
    merchant:   { name: '杂货商' },
    smith:      { name: '铁匠哈洛' },
    innkeeper:  { name: '旅店老板娘' },
    villager_m: { name: '村民' },
    villager_f: { name: '村妇' },
    child:      { name: '小孩' },
    golem:      { name: '岩心魔像' },
    // 全局角色（完整版）
    eileen:     { name: '艾琳', portrait: 'eileen' },
    lowen:      { name: '洛温', portrait: 'lowen' },
  },

  start: { map: 'home', x: 6, y: 5, dir: 'up', party: ['silas'], gold: 100, items: { herb: 3 }, script: 'intro' },
};

};
__mods["js/data/maps.js"]=function(module,exports,require){
// 《晨灯物语》地图数据。字符 legend 见 docs/GDD.md 4.2，事件格式见 docs/DATA_SPEC.md。
// 约定：门 / 楼梯 / 地图图标上放 warp；落点放在入口旁边一格（不与任何 warp 重叠）。
// 室内是独立的小地图（13x9 / 15x9 / 15x11），比一屏小。

module.exports = {
  // ==================================================================
  // 晨风村 32x22
  // 门：村长家(5,4) 守灯人家(26,4) 教堂(5,11) 杂货店(26,10) 武器防具店(5,17) 旅店(26,17)
  // 北口(15,0)(16,0) → 原野；中央广场星灯 L(15,10)
  // ==================================================================
  village: {
    name: '晨风村',
    tiles: [
      'TTTTTTTTTTTTTTT==TTTTTTTTTTTTTTT',
      'T,........"....==i..."........,T',
      'T.rrrrrrr......==......rrrrrrr.T',
      'T.rrrrrrr..,...==...,..rrrrrrr.T',
      'T.wnwdwnw......==......wnwdwnw.T',
      'T....=.........==.........=....T',
      'T."..======================..".T',
      'T........,...i.==.....,........T',
      'T.rrrrrrr..==========..rrrrrrr.T',
      'T.rrrrrrr."=o========".rrrrrrr.T',
      'T.rrrrrrr..====L=====..wnwdwnw.T',
      'T.wnwdwnw."=========="....=....T',
      'T....=.....==========.....=....T',
      'T..,.======================.,..T',
      'T......""......==......""......T',
      'T.rrrrrrr~~~~..==..fff.rrrrrrr.T',
      'T.rrrrrrr~~~~..==......rrrrrrr.T',
      'Txwnwdwnwx...""==""....wnwdwnwXT',
      'T....=...X.....==.....x...=....T',
      'T....======================....T',
      'T,...........,....,............T',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    encounter: null,
    dark: false,
    events: [
      // 出入口
      { id: 'to_field_a', type: 'warp', x: 15, y: 0, to: 'field', tx: 20, ty: 25, dir: 'up' },
      { id: 'to_field_b', type: 'warp', x: 16, y: 0, to: 'field', tx: 20, ty: 25, dir: 'up' },
      { id: 'door_elder', type: 'warp', x: 5,  y: 4,  to: 'elder_house', tx: 6, ty: 7, dir: 'up' },
      { id: 'door_home',  type: 'warp', x: 26, y: 4,  to: 'home',        tx: 6, ty: 7, dir: 'up' },
      { id: 'door_church',type: 'warp', x: 5,  y: 11, to: 'church',      tx: 7, ty: 9, dir: 'up' },
      { id: 'door_items', type: 'warp', x: 26, y: 10, to: 'shop_items',  tx: 6, ty: 7, dir: 'up' },
      { id: 'door_arms',  type: 'warp', x: 5,  y: 17, to: 'shop_arms',   tx: 6, ty: 7, dir: 'up' },
      { id: 'door_inn',   type: 'warp', x: 26, y: 17, to: 'inn',         tx: 7, ty: 7, dir: 'up' },

      // 广场
      { id: 'lamp',       type: 'sign', x: 15, y: 10, script: 'lamp_check' },
      { id: 'sign_plaza', type: 'sign', x: 13, y: 7,  script: 'sign_plaza' },
      { id: 'sign_north', type: 'sign', x: 17, y: 1,  script: 'sign_north' },
      { id: 'well',       type: 'sign', x: 12, y: 9,  script: 'well' },
      { id: 'save_v',     type: 'save', x: 18, y: 8 },
      { id: 'elder_plaza', type: 'npc', x: 14, y: 11, sprite: 'elder', dir: 'up', move: 'still', script: 'lamp_check', showIf: 'got_shard' },

      // 村民
      { id: 'vm_plaza',  type: 'npc', x: 11, y: 10, sprite: 'villager_m', dir: 'right', move: 'still',  script: 'talk_vm_plaza' },
      { id: 'vf_road',   type: 'npc', x: 22, y: 7,  sprite: 'villager_f', dir: 'down',  move: 'wander', script: 'talk_vf_road' },
      { id: 'vm_pond',   type: 'npc', x: 7,  y: 13, sprite: 'villager_m', dir: 'down',  move: 'wander', script: 'talk_vm_pond' },
      { id: 'kid_a',     type: 'npc', x: 19, y: 11, sprite: 'child',      dir: 'left',  move: 'wander', script: 'talk_kid_a' },
      { id: 'kid_b',     type: 'npc', x: 12, y: 18, sprite: 'child',      dir: 'up',    move: 'wander', script: 'talk_kid_b' },
      { id: 'vf_inn',    type: 'npc', x: 22, y: 19, sprite: 'villager_f', dir: 'left',  move: 'wander', script: 'talk_vf_inn' },

      // 宝箱
      { id: 'chest_v1', type: 'chest', x: 1,  y: 1,  item: 'herb', qty: 2 },
      { id: 'chest_v2', type: 'chest', x: 30, y: 20, gold: 80 },
      { id: 'chest_v3', type: 'chest', x: 1,  y: 20, item: 'revive_feather', qty: 1 },
    ],
  },

  // ==================================================================
  // 守灯人的家 13x9（开场所在地）
  // ==================================================================
  home: {
    name: '守灯人的家',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwnwwwwwnwww',
      'w_B___cc__B_w',
      'w_B_______B_w',
      'w___________w',
      'w___________w',
      'w___________w',
      'wx_________Xw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit', type: 'warp', x: 6, y: 8, to: 'village', tx: 26, ty: 5, dir: 'down' },
      // 老格林躺在左边的床旁（npc 不能站在阻挡格上，所以放在床边的地板上）
      { id: 'keeper',  type: 'npc', x: 3, y: 3, sprite: 'keeper', dir: 'left',  move: 'still', script: 'talk_keeper' },
      { id: 'elder_h', type: 'npc', x: 5, y: 4, sprite: 'elder',  dir: 'right', move: 'still', script: 'talk_keeper', hideIf: 'intro_done' },
      { id: 'mira_h',  type: 'npc', x: 7, y: 4, sprite: 'mira',   dir: 'left',  move: 'still', script: 'talk_keeper', hideIf: 'intro_done' },
      { id: 'shelf',   type: 'sign', x: 6, y: 2, script: 'home_shelf' },
    ],
  },

  // ==================================================================
  // 村长家 13x9
  // ==================================================================
  elder_house: {
    name: '村长家',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwwnwwwnwwww',
      'wXX_______XXw',
      'w___ccccc___w',
      'w___________w',
      'w___________w',
      'w__________Bw',
      'w__________Bw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',  type: 'warp', x: 6, y: 8, to: 'village', tx: 5, ty: 5, dir: 'down' },
      { id: 'elder', type: 'npc', x: 6, y: 4, sprite: 'elder', dir: 'down', move: 'still', script: 'talk_elder', hideIf: 'got_shard' },
      { id: 'desk',  type: 'sign', x: 6, y: 3, script: 'elder_desk' },
    ],
  },

  // ==================================================================
  // 教堂 15x11
  // ==================================================================
  church: {
    name: '晨风村教堂',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwnwwwnwwwnwww',
      'wlsss_____ssslw',
      'wssssscccsssssw',
      'wsssssssssssssw',
      'wsccccsssccccsw',
      'wsssssssssssssw',
      'wsccccsssccccsw',
      'wsssssssssssssw',
      'wsssssssssssssw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',  type: 'warp', x: 7, y: 10, to: 'village', tx: 5, ty: 12, dir: 'down' },
      { id: 'nun',   type: 'npc', x: 7, y: 4, sprite: 'nun', dir: 'down', move: 'still', script: 'talk_nun' },
      { id: 'altar', type: 'sign', x: 7, y: 3, script: 'church_altar' },
      { id: 'vf_pray', type: 'npc', x: 11, y: 8, sprite: 'villager_f', dir: 'up', move: 'still', script: 'talk_vf_pray' },
    ],
  },

  // ==================================================================
  // 杂货店 13x9（隔着柜台交易：调查柜台）
  // ==================================================================
  shop_items: {
    name: '杂货店',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwwnwwwnwwww',
      'wxx_______XXw',
      'w___________w',
      'wcccccccccccw',
      'w___________w',
      'w___________w',
      'wx_________Xw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',     type: 'warp', x: 6, y: 8, to: 'village', tx: 26, ty: 11, dir: 'down' },
      { id: 'merchant', type: 'npc', x: 6, y: 3, sprite: 'merchant', dir: 'down', move: 'still', script: 'shop_items' },
      { id: 'counter',  type: 'sign', x: 6, y: 4, script: 'shop_items' },
    ],
  },

  // ==================================================================
  // 武器防具店 13x9
  // ==================================================================
  shop_arms: {
    name: '武器防具店',
    tiles: [
      'wwwwwwwwwwwww',
      'wwwwnwwwnwwww',
      'wX_________Xw',
      'wX_________xw',
      'w_ccccccccc_w',
      'w___________w',
      'w___________w',
      'wX________xXw',
      'wwwwwwdwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',    type: 'warp', x: 6, y: 8, to: 'village', tx: 5, ty: 18, dir: 'down' },
      { id: 'smith',   type: 'npc', x: 6, y: 3, sprite: 'villager_m', dir: 'down', move: 'still', script: 'shop_arms' },
      { id: 'counter', type: 'sign', x: 6, y: 4, script: 'shop_arms' },
    ],
  },

  // ==================================================================
  // 旅店 15x9
  // ==================================================================
  inn: {
    name: '晨风旅店',
    tiles: [
      'wwwwwwwwwwwwwww',
      'wwwwnwwwwwwnwww',
      'w_________B_B_w',
      'w_________B_B_w',
      'w_ccccc_______w',
      'w_____________w',
      'w_____________w',
      'wx___________xw',
      'wwwwwwwdwwwwwww',
    ],
    encounter: null,
    dark: false,
    events: [
      { id: 'exit',      type: 'warp', x: 7, y: 8, to: 'village', tx: 26, ty: 18, dir: 'down' },
      { id: 'innkeeper', type: 'npc', x: 4, y: 3, sprite: 'innkeeper', dir: 'down', move: 'still', script: 'inn' },
      { id: 'counter',   type: 'sign', x: 4, y: 4, script: 'inn' },
      { id: 'tobin',     type: 'npc', x: 10, y: 6, sprite: 'apprentice', dir: 'left', move: 'still', script: 'talk_tobin_inn', showIf: 'met_tobin' },
    ],
  },

  // ==================================================================
  // 原野 40x30：南端村庄 V(20,26)，北端洞窟 C(20,3)，中部河流、桥(20,14~15)
  // 东侧山口 (39,11) → world(12,51)，第二章开放
  // ==================================================================
  field: {
    name: '晨风原野',
    tiles: [
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^...^^^C^^^...^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^......=......^^^^^^^^^^^^^',
      '^^..................=.................^^',
      '^^.TTTTTT...........=...TTTTT.........^^',
      '^^.TTTTTT...........=...TTTTT..^^^^^..^^',
      '^^.TT..TT......,.,..=...TTTTT..^^^^^..^^',
      '^^.TTT.TT.......,...=..........^^^^^..^^',
      '^^.TTT.TT.....""....=..........^^^^^..^^',
      '^^..........,.......=..,..............==',
      '^^.......,..........=.....""..,...,...^^',
      '^^::::::::::::::::::=:::::::::::::::::^^',
      '^^~~~~~~~~~~~~~~~~~~b~~~~~~~~~~~~~~~~~^^',
      '^^~~~~~~~~~~~~~~~~~~b~~~~~~~~~~~~~~~~~^^',
      '^^::::::::::::::::::=:::::::::::::::::^^',
      '^^........^^^.......=.................^^',
      '^^........^^^.......=.........TTTTTT..^^',
      '^^.TTTTT............=....,....TTTTTT..^^',
      '^^.TTTTT.......,....=.""......TT,,TT..^^',
      '^^.TTTTT............=.........TT,,TT..^^',
      '^^.TTTTT..TTTT..."..=.....^^..TTT,TT..^^',
      '^^........TTTT......=.....^^..TTT,TT..^^',
      '^^......,.TTTT..,...=i..,.............^^',
      '^^..................=.................^^',
      '^^................TTVTT...............^^',
      '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
      '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
      '^TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT^',
    ],
    encounter: { steps: 22, groups: ['f_jelly2', 'f_wolf', 'f_jelly_shroom', 'f_wolf2', 'f_beetle', 'f_shroom3'] },
    dark: false,
    events: [
      { id: 'to_village', type: 'warp', x: 20, y: 26, to: 'village', tx: 15, ty: 1, dir: 'down' },
      { id: 'to_cave',    type: 'warp', x: 20, y: 3,  to: 'cave1',   tx: 17, ty: 23, dir: 'up' },
      { id: 'sign_road',  type: 'sign', x: 21, y: 24, script: 'sign_road' },
      { id: 'tut',        type: 'trigger', x: 20, y: 23, script: 'field_tutorial', once: true },
      { id: 'chest_f1',   type: 'chest', x: 5, y: 8,  item: 'ether_drop', qty: 2 },
      { id: 'chest_f2',   type: 'chest', x: 32, y: 20, item: 'hi_herb', qty: 1 },
      // 第一章毒伞菇提示（STORY 第 9 节 4 号）：过桥进入北半边原野时
      { id: 'tut_poison', type: 'trigger', x: 20, y: 13, script: 'field_poison_tip', once: true },
      // 第二章：东侧山口通往大地图 world（c2_started 之前被巨石挡住）
      { id: 'to_world',   type: 'warp', x: 39, y: 11, to: 'world', tx: 12, ty: 51, dir: 'down', showIf: 'c2_started' },
      { id: 'east_rock',  type: 'block', x: 39, y: 11, sprite: 'boulder', hideIf: 'c2_started', script: 'c2_field_rock' },
    ],
  },

  // ==================================================================
  // 回音洞窟 B1 34x26：入口 <(17,24)，下层 >(30,2)
  // 西厅宝箱、东厅宝箱、西北密室宝箱；中央大厅为布兰事件
  // ==================================================================
  cave1: {
    name: '回音洞窟 B1',
    tiles: [
      '##################################',
      '##################################',
      '##-----####################--->-##',
      '##-----###---------------##-----##',
      '##-----###--R---------R--##-----##',
      '##-----------------------##-----##',
      '##------------R-----------------##',
      '##########------------------R---##',
      '##########---------------##-----##',
      '##########-R-----------*-#########',
      '##########---------------#########',
      '################---###############',
      '##------########-----#############',
      '##------########-----#############',
      '##------########---#######------##',
      '##--R---########---#######------##',
      '##------########---#######--*---##',
      '##-----------------#######------##',
      '##---R--------------------------##',
      '##------########-------------R--##',
      '##------########---#######-*----##',
      '################---#######------##',
      '################---###############',
      '################---###############',
      '################-<-###############',
      '##################################',
    ],
    encounter: { steps: 20, groups: ['c1_bat2', 'c1_imp_bat', 'c1_bones', 'c1_wisp_bat', 'c1_imp2', 'c1_bat3'] },
    dark: true,
    events: [
      { id: 'to_field', type: 'warp', x: 17, y: 24, to: 'field', tx: 20, ty: 4, dir: 'down' },
      { id: 'to_b2',    type: 'warp', x: 30, y: 2,  to: 'cave2', tx: 3,  ty: 18, dir: 'up' },
      { id: 'entry_talk', type: 'trigger', x: 17, y: 22, script: 'cave1_enter', once: true },
      { id: 'save_c1',  type: 'save', x: 20, y: 12 },
      // 布兰事件：踩进大厅入口任意一格触发
      { id: 'bran_t1', type: 'trigger', x: 16, y: 11, script: 'bran_meet', once: true, hideIf: 'bran_joined' },
      { id: 'bran_t2', type: 'trigger', x: 17, y: 11, script: 'bran_meet', once: true, hideIf: 'bran_joined' },
      { id: 'bran_t3', type: 'trigger', x: 18, y: 11, script: 'bran_meet', once: true, hideIf: 'bran_joined' },
      { id: 'bran_npc', type: 'npc', x: 17, y: 6, sprite: 'bran', dir: 'down', move: 'still', script: 'bran_meet', hideIf: 'bran_joined' },
      // 宝箱
      { id: 'chest_c1a', type: 'chest', x: 3,  y: 13, item: 'hi_herb', qty: 2 },
      { id: 'chest_c1b', type: 'chest', x: 30, y: 20, gold: 150 },
      { id: 'chest_c1c', type: 'chest', x: 2,  y: 2,  item: 'echo_blade', qty: 1 },
      { id: 'chest_c1d', type: 'chest', x: 31, y: 8,  item: 'ether_drop', qty: 2 },
    ],
  },

  // ==================================================================
  // 回音洞窟 B2 28x22：入口 <(3,19)，存档室(14,7)，Boss 厅 x18~26
  // ==================================================================
  cave2: {
    name: '回音洞窟 B2',
    tiles: [
      '############################',
      '############################',
      '##################DDDDDDDDD#',
      '#----#############DDDDDDDDD#',
      '#----#############DPDDDDDPD#',
      '#----#############DDDDDDDDD#',
      '###--#######-----#DDDDDDDDD#',
      '###--#######-----#DDDDDDDDD#',
      '###--------------#DDDDDDDDD#',
      '###---------------DPDDDDDPD#',
      '###--#######------DDDDDDDDD#',
      '###--#######-----#DDDDDDDDD#',
      '###--#############DDDDDDDDD#',
      '###--#############DDDDDDDDD#',
      '###--######-----##DDDDDDDDD#',
      '##------###-----##DPDDDDDPD#',
      '##------###--R--##DDDDDDDDD#',
      '##--------------##DDDDDDDDD#',
      '##--------------##DDDDDDDDD#',
      '##-<----###-----############',
      '############################',
      '############################',
    ],
    encounter: { steps: 18, groups: ['cv2_bones2', 'cv2_mix', 'cv2_beetle', 'cv2_wisp2', 'cv2_bat3'] },
    dark: true,
    events: [
      { id: 'to_b1',  type: 'warp', x: 3, y: 19, to: 'cave1', tx: 29, ty: 2, dir: 'left' },
      { id: 'save_c2', type: 'save', x: 14, y: 7 },
      { id: 'tobin',  type: 'npc', x: 2, y: 4, sprite: 'apprentice', dir: 'down', move: 'still', script: 'tobin_found', hideIf: 'met_tobin' },
      { id: 'chest_c2a', type: 'chest', x: 15, y: 14, item: 'starlace_robe', qty: 1 },
      { id: 'chest_c2b', type: 'chest', x: 15, y: 19, item: 'revive_feather', qty: 2 },
      { id: 'pre_boss', type: 'trigger', x: 16, y: 9, script: 'pre_boss', once: true },
      // Boss 厅：灰冕一直站在大厅深处；踏进大厅即触发 Boss 战
      { id: 'boss_t1', type: 'trigger', x: 18, y: 9,  script: 'boss_event', hideIf: 'golem_down' },
      { id: 'boss_t2', type: 'trigger', x: 18, y: 10, script: 'boss_event', hideIf: 'golem_down' },
      { id: 'greycrown', type: 'npc', x: 23, y: 10, sprite: 'greycrown', dir: 'left', move: 'still', script: 'boss_event', hideIf: 'greycrown_gone' },
    ],
  },
};

};
__mods["js/data/music.js"]=function(module,exports,require){
// 《晨灯物语》BGM 曲谱（全部原创）。格式见 docs/MUSIC_SPEC.md，合成器见 js/systems/synth.js。
// 1 step = 16 分音符；4/4 一小节 16 step，3/4 一小节 12 step。
// 每首曲子先写和弦走向（注释），旋律强拍落在和弦音上；伴奏声部由和弦表生成。
// 校验：node tools/render_music.js   乐理检查：node tools/check_music.js

// ---------- 小工具 ----------
const bars = (list) => list.join(' | ');
// 按下标序列展开和弦音：arp('C4+E4+G4', [0,1,2,1], 2) -> 'C4:2 E4:2 G4:2 E4:2'
const arp = (chord, pat, len) => {
  const t = chord.split('+');
  return pat.map((i) => t[i] + ':' + len).join(' ');
};
const times = (s, n) => Array(n).fill(s);

// =====================================================================
// title：D 大调，76 bpm，4/4，16 小节（约 50.5 秒）
// | Dmaj7 | Gmaj7 | Bm7 | Asus4 A | Dmaj7 | Gmaj7 | Em7 | A7sus4 A7 |
// | Bm    | G     | F#m | G       | Em7   | A     | Gmaj7 | Asus4 A |
// 钟琴八分音符琶音 = 星光闪烁；长笛唱主旋律；pad 铺底；贝斯缓慢根音-五音。
// =====================================================================
const TITLE_CH = [
  // [pad 和弦, 钟琴琶音音组, 贝斯根音, 贝斯五音]
  ['F#3+A3+C#4', 'D5+F#5+A5+C#6', 'D2', 'A1'],
  ['F#3+B3+D4', 'D5+F#5+G5+B5', 'G1', 'D2'],
  ['F#3+A3+D4', 'D5+F#5+A5+B5', 'B1', 'F#2'],
  ['A3+D4+E4:8 A3+C#4+E4', 'A4+E5+A5+E5', 'A1', 'E2'],
  ['F#3+A3+C#4', 'D5+F#5+A5+C#6', 'D2', 'A1'],
  ['F#3+B3+D4', 'D5+F#5+G5+B5', 'G1', 'D2'],
  ['G3+B3+D4', 'E5+G5+B5+D6', 'E2', 'B1'],
  ['G3+A3+D4:8 G3+C#4+E4', 'A4+E5+G5+A5', 'A1', 'E2'],
  ['F#3+B3+D4', 'D5+F#5+B5+D6', 'B1', 'F#2'],
  ['G3+B3+D4', 'D5+G5+B5+D6', 'G1', 'D2'],
  ['F#3+A3+C#4', 'C#5+F#5+A5+C#6', 'F#2', 'C#2'],
  ['G3+B3+D4', 'D5+G5+B5+D6', 'G1', 'D2'],
  ['G3+B3+D4', 'E5+G5+B5+D6', 'E2', 'B1'],
  ['A3+C#4+E4', 'C#5+E5+A5+C#6', 'A1', 'E2'],
  ['F#3+B3+D4', 'D5+F#5+G5+B5', 'G1', 'D2'],
  ['A3+D4+E4:8 A3+C#4+E4', 'A4+E5+A5+E5', 'A1', 'E2'],
];
const title = {
  bpm: 76,
  loop: true,
  master: 0.85,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.95,
      notes: bars([
        'A4:4 D5:4 F#5:6 E5:2', 'F#5:8 D5:4 B4:4', 'D5:6 E5:2 F#5:4 A5:4', 'E5:12 R:4',
        'A4:4 D5:4 F#5:6 E5:2', 'B5:8 G5:4 F#5:4', 'E5:6 G5:2 B5:4 A5:4', 'A5:8 G5:4 E5:4',
        'B5:6 A5:2 F#5:8', 'G5:6 F#5:2 D5:8', 'C#6:6 B5:2 A5:8', 'B5:8 G5:4 D5:4',
        'B4:4 E5:4 G5:4 B5:4', 'C#6:12 B5:2 A5:2', 'B5:6 A5:2 F#5:4 D5:4', 'E5:8 C#5:4 E5:4',
      ]),
    },
    { inst: 'bell', vol: 0.6, notes: bars(TITLE_CH.map((c) => arp(c[1], [0, 1, 2, 3, 2, 1, 2, 1], 2))) },
    { inst: 'pad', vol: 1.0, gate: 0.98, notes: bars(TITLE_CH.map((c) => (c[0].includes(':') ? c[0] + ':8' : c[0] + ':16'))) },
    { inst: 'bass', vol: 0.8, notes: bars(TITLE_CH.map((c) => `${c[2]}:12 ${c[3]}:4`)) },
  ],
};

// =====================================================================
// village：G 大调，120 bpm，3/4 圆舞曲，32 小节（48 秒）
// A : | G | G | C | G | Em | Am | D | D7 |
// A': | G | G | C | G | Em | Am D | G | G |
// B : | C | D | Bm | Em | C | D | Em | D7 |
// A'': 同 A'
// 低音在第 1 拍，拨弦和弦在第 2、3 拍（嘭-恰-恰），很轻的鼓。
// =====================================================================
const VG = {
  G: 'B3+D4+G4', C: 'C4+E4+G4', Em: 'B3+E4+G4', Am: 'A3+C4+E4',
  D: 'A3+D4+F#4', D7: 'A3+C4+F#4', Bm: 'B3+D4+F#4',
};
// 每小节：[和弦(第2拍), 和弦(第3拍), 贝斯]
const VBAR = (c, b, c3, b3) => [VG[c], VG[c3 || c], b3 ? `${b}:4 R:4 ${b3}:4` : `${b}:4 R:8`];
const V_A2 = [
  VBAR('G', 'G2'), VBAR('G', 'D2'), VBAR('C', 'C2'), VBAR('G', 'G2'),
  VBAR('Em', 'E2'), [VG.Am, VG.D, 'A1:4 R:4 D2:4'], VBAR('G', 'G2'), VBAR('G', 'G2', null, 'B1'),
];
const V_HARM = [
  VBAR('G', 'G2'), VBAR('G', 'D2'), VBAR('C', 'C2'), VBAR('G', 'G2'),
  VBAR('Em', 'E2'), VBAR('Am', 'A1'), VBAR('D', 'D2'), VBAR('D7', 'D2', null, 'F#2'),
  ...V_A2,
  VBAR('C', 'C2'), VBAR('D', 'D2'), VBAR('Bm', 'B1'), VBAR('Em', 'E2'),
  VBAR('C', 'C2'), VBAR('D', 'D2'), VBAR('Em', 'E2'), VBAR('D7', 'D2', null, 'F#2'),
  ...V_A2.slice(0, 7), VBAR('G', 'G2', null, 'D2'),
];
const V_MEL_A2 = [
  'D5:8 B4:2 C5:2', 'D5:4 G4:4 B4:4', 'E5:8 G5:4', 'G5:8 D5:4',
  'E5:8 B4:4', 'C5:4 E5:4 D5:2 C5:2', 'B4:4 G4:8',
];
const village = {
  bpm: 120,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead2', vol: 1.0, gate: 0.9,
      notes: bars([
        'D5:8 B4:2 C5:2', 'D5:4 G4:4 B4:4', 'E5:8 D5:2 C5:2', 'D5:8 B4:4',
        'E5:4 B4:4 G4:4', 'A4:4 C5:4 E5:4', 'F#5:8 E5:2 D5:2', 'C5:8 A4:4',
        ...V_MEL_A2, 'R:6 G4:2 A4:2 B4:2',
        'C5:4 E5:4 G5:4', 'A5:8 F#5:4', 'F#5:6 E5:2 D5:4', 'E5:8 B4:4',
        'C5:4 E5:4 G5:4', 'F#5:6 G5:2 A5:4', 'G5:6 F#5:2 E5:4', 'F#5:4 D5:4 C5:4',
        ...V_MEL_A2, 'R:4 G4:4 B4:4',
      ]),
    },
    { inst: 'pluck', vol: 0.9, notes: bars(V_HARM.map((h) => `R:4 ${h[0]}:4 ${h[1]}:4`)) },
    { inst: 'bass', vol: 0.8, gate: 0.8, notes: bars(V_HARM.map((h) => h[2])) },
    { inst: 'drums', vol: 0.3, notes: bars(times('K:4 H:4 H:4', 32)) },
  ],
};

// =====================================================================
// field：C 大调，132 bpm，4/4，24 小节（约 43.6 秒）
// A : | C | G | Am | F  | C  | G | F  | G  |
// A': | C | G | Am | Em | F  | C | Dm | G7 |
// B : | Am | F | C | G  | Am | F | Bb | G  |   （Bb = bVII，英雄感）
// =====================================================================
const FC = {
  // [弦乐和弦, 琶音音组, 贝斯 根/五/八]
  C: ['E3+G3+C4', 'C4+E4+G4', ['C2', 'G2', 'C3']],
  G: ['D3+G3+B3', 'B3+D4+G4', ['G1', 'D2', 'G2']],
  Am: ['E3+A3+C4', 'A3+C4+E4', ['A1', 'E2', 'A2']],
  F: ['F3+A3+C4', 'A3+C4+F4', ['F1', 'C2', 'F2']],
  Em: ['E3+G3+B3', 'B3+E4+G4', ['E2', 'B1', 'E2']],
  Dm: ['D3+F3+A3', 'A3+D4+F4', ['D2', 'A1', 'D2']],
  G7: ['D3+F3+B3', 'B3+D4+F4', ['G1', 'D2', 'G2']],
  Bb: ['D3+F3+Bb3', 'Bb3+D4+F4', ['Bb1', 'F2', 'Bb2']],
};
const F_PROG = [
  'C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G',
  'C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G7',
  'Am', 'F', 'C', 'G', 'Am', 'F', 'Bb', 'G',
];
const F_DRUM = 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
const F_FILL = 'K:2 H:2 S:2 H:2 S:2 S:2 S:1 S:1 S:2';
const field = {
  bpm: 132,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.88,
      notes: bars([
        'C5:3 C5:1 G4:4 C5:4 E5:4', 'D5:6 C5:2 B4:4 G4:4', 'A4:3 A4:1 C5:4 E5:4 A5:4', 'A5:6 G5:2 F5:4 C5:4',
        'E5:3 E5:1 G5:4 E5:4 C5:4', 'D5:6 E5:2 D5:4 B4:4', 'A4:4 C5:4 F5:6 E5:2', 'D5:10 R:2 G4:2 B4:2',
        'C5:3 C5:1 G4:4 C5:4 E5:4', 'G5:6 F5:2 D5:4 B4:4', 'C5:3 C5:1 E5:4 A5:4 G5:4', 'G5:6 E5:2 B4:8',
        'A4:4 C5:4 F5:4 A5:4', 'G5:6 F5:2 E5:4 C5:4', 'D5:4 F5:4 A5:4 F5:4', 'G5:8 F5:4 D5:4',
        'E5:6 D5:2 C5:4 E5:4', 'F5:8 C5:4 A4:4', 'G4:4 C5:4 E5:4 G5:4', 'G5:6 A5:2 G5:4 D5:4',
        'A5:6 G5:2 E5:4 C5:4', 'F5:6 E5:2 C5:4 A4:4', 'D5:4 F5:4 Bb5:8', 'B5:8 G5:2 F5:2 D5:2 B4:2',
      ]),
    },
    { inst: 'arp', vol: 0.8, gate: 0.7, notes: bars(F_PROG.map((c) => arp(FC[c][1], [0, 2, 1, 2, 0, 2, 1, 2], 2))) },
    { inst: 'strings', vol: 0.9, gate: 0.98, notes: bars(F_PROG.map((c) => FC[c][0] + ':16')) },
    {
      inst: 'bass', vol: 0.75, gate: 0.75,
      notes: bars(F_PROG.map((c) => { const [r, f, o] = FC[c][2]; return `${r}:4 ${r}:2 ${f}:2 ${o}:4 ${f}:2 ${r}:2`; })),
    },
    { inst: 'drums', vol: 0.5, notes: bars(F_PROG.map((c, i) => ((i + 1) % 8 === 0 ? F_FILL : F_DRUM))) },
  ],
};

// =====================================================================
// cave：D 小调，72 bpm，4/4，12 小节（40 秒）
// | Dm | Dm | Bb/D | Dm7 | Gm/D | Gm/D | Eb/D | Dm |  （D 持续低音，Eb = 弗里几亚 bII）
// | Bb | Gm | Eb   | A   |                           （A 大三和弦，导音 C# 回到 Dm）
// 钟琴零星“滴水”，底鼓轻轻的心跳。
// =====================================================================
const CAVE_PAD = [
  'D3+F3+A3', 'D3+F3+A3', 'D3+F3+Bb3', 'F3+A3+C4', 'D3+G3+Bb3', 'D3+G3+Bb3',
  'Eb3+G3+Bb3', 'D3+F3+A3', 'D3+F3+Bb3', 'D3+G3+Bb3', 'Eb3+G3+Bb3', 'C#3+E3+A3',
];
const cave = {
  bpm: 72,
  loop: true,
  master: 0.8,
  channels: [
    {
      inst: 'flute', vol: 0.9, gate: 0.95,
      notes: bars([
        'D5:8 R:4 A4:4', 'F5:6 E5:2 D5:8', 'D5:12 R:4', 'R:8 C5:4 A4:4',
        'Bb4:6 A4:2 G4:8', 'D5:6 C5:2 Bb4:8', 'Eb5:8 D5:4 Bb4:4', 'A4:12 R:4',
        'F5:8 D5:4 Bb4:4', 'G4:4 Bb4:4 D5:8', 'G4:8 Bb4:4 Eb5:4', 'E5:8 C#5:8',
      ]),
    },
    {
      inst: 'bell', vol: 0.6,
      notes: bars([
        'R:10 A5:2 R:4', 'R:4 D6:2 R:10', 'R:12 F5:2 R:2', 'R:6 C6:2 R:8',
        'R:10 G5:2 R:4', 'R:2 D6:2 R:12', 'R:8 G5:2 R:6', 'R:14 A5:2',
        'R:4 F5:2 R:10', 'R:10 D6:2 R:4', 'R:6 Bb5:2 R:8', 'R:8 E5:2 R:2 A5:2 R:2',
      ]),
    },
    { inst: 'pad', vol: 1.0, gate: 0.98, notes: bars(CAVE_PAD.map((c) => c + ':16')) },
    {
      inst: 'bass', vol: 0.9, gate: 0.98,
      notes: bars([...times('D2:16', 8), 'Bb1:16', 'G1:16', 'Eb2:16', 'A1:16']),
    },
    { inst: 'drums', vol: 0.35, notes: bars(times('K:2 K:14', 12)) },
  ],
};

// =====================================================================
// battle：E 小调，160 bpm，4/4，24 小节（36 秒）
// A : | Em | Em | C | D | Em | Em | Am | B  |   （B 大三和弦，和声小调 D#）
// A': | Em | Em | C | D | G  | D  | C  | B  |
// B : | Am | Em | Am | Em | F | C | B  | B7 |   （F = 那不勒斯和弦）
// =====================================================================
const BC = {
  // [十六分琶音音组, 贝斯 根, 贝斯 跳音, 弦乐和弦]
  Em: ['E4+G4+B4', 'E2', 'B1', 'E3+G3+B3'],
  C: ['C4+E4+G4', 'C2', 'C3', 'E3+G3+C4'],
  D: ['D4+F#4+A4', 'D2', 'A1', 'D3+F#3+A3'],
  Am: ['A3+C4+E4', 'A1', 'A2', 'E3+A3+C4'],
  B: ['B3+D#4+F#4', 'B1', 'B2', 'D#3+F#3+B3'],
  B7: ['B3+D#4+A4', 'B1', 'A2', 'D#3+A3+B3'],
  G: ['D4+G4+B4', 'G1', 'G2', 'D3+G3+B3'],
  F: ['C4+F4+A4', 'F1', 'F2', 'F3+A3+C4'],
};
const B_PROG = [
  'Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B',
  'Em', 'Em', 'C', 'D', 'G', 'D', 'C', 'B',
  'Am', 'Em', 'Am', 'Em', 'F', 'C', 'B', 'B7',
];
const B_DRUM = 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
const B_CRASH = 'K+C:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
const B_FILL = 'K:2 H:2 S:2 H:2 K:2 S:2 S:1 S:1 S:2';
const B_TOMS = 'K:2 H:2 S:2 H:2 T:2 T:2 S:1 S:1 S:2';
const battle = {
  bpm: 160,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.85,
      notes: bars([
        'E5:3 B4:3 E5:2 G5:4 F#5:2 E5:2', 'B4:8 R:4 B4:2 D5:2', 'E5:3 C5:3 E5:2 G5:4 E5:4', 'F#5:6 E5:2 D5:4 A4:4',
        'E5:3 B4:3 E5:2 G5:4 A5:2 B5:2', 'B5:6 A5:2 G5:4 E5:4', 'C6:6 B5:2 A5:4 E5:4', 'F#5:8 D#5:4 B4:4',
        'E5:3 B4:3 E5:2 G5:4 F#5:2 E5:2', 'B4:8 R:4 B4:2 D5:2', 'E5:3 C5:3 E5:2 G5:4 E5:4', 'F#5:6 E5:2 F#5:4 A5:4',
        'B5:8 G5:4 D5:4', 'A5:8 F#5:4 D5:4', 'C6:6 B5:2 G5:4 E5:4', 'F#5:4 D#5:4 B4:4 D#5:4',
        'A4:2 C5:2 E5:2 A5:2 E5:4 C5:4', 'B4:2 E5:2 G5:2 B5:2 G5:4 E5:4', 'C5:2 E5:2 A5:2 C6:2 A5:4 E5:4', 'G5:6 F#5:2 E5:4 B4:4',
        'A5:6 G5:2 F5:4 C5:4', 'G5:6 F5:2 E5:4 C5:4', 'D#5:4 F#5:4 B5:8', 'A5:4 F#5:4 D#5:4 B4:4',
      ]),
    },
    { inst: 'arp', vol: 0.75, gate: 0.6, notes: bars(B_PROG.map((c) => arp(BC[c][0], [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1], 1))) },
    { inst: 'strings', vol: 0.8, gate: 0.98, notes: bars(B_PROG.map((c) => BC[c][3] + ':16')) },
    {
      inst: 'bass', vol: 0.75, gate: 0.6,
      notes: bars(B_PROG.map((c) => { const [, r, o] = BC[c]; return `${r}:2 ${r}:2 ${o}:2 ${r}:2 ${r}:2 ${o}:2 ${r}:2 ${o}:2`; })),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(B_PROG.map((c, i) => (i === 23 ? B_TOMS : (i + 1) % 8 === 0 ? B_FILL : i % 8 === 0 ? B_CRASH : B_DRUM))),
    },
  ],
};

// =====================================================================
// boss：C 小调，168 bpm，4/4，32 小节（约 45.7 秒）
// 前奏: | Cm | Cm | Db | G |                         （Db = 那不勒斯 bII，半音压迫感）
// A : | Cm | Cm | Ab | G7 | Cm | Cm | Db | G7 |
// B : | Fm | Fm | Cm | Cm | Ab | Bb | G  | G7 |
// C : | Cm | G7/B | Cm/Bb | F/A | Fm/Ab | G | Ab | G |   （半音下行低音 C-B-Bb-A-Ab-G）
// 尾 : | Ab | Bb | B°7 | G7 |                      （低音 Ab-Bb-B 半音上行回到 C）
// =====================================================================
const KC = {
  // [弦乐和弦, 十六分琶音音组, 贝斯 根, 贝斯 八度]
  Cm: ['G3+C4+Eb4', 'C4+Eb4+G4', 'C2', 'C3'],
  Db: ['F3+Ab3+Db4', 'Db4+F4+Ab4', 'Db2', 'Db3'],
  G: ['G3+B3+D4', 'B3+D4+G4', 'G1', 'G2'],
  G7: ['F3+B3+D4', 'B3+D4+F4', 'G1', 'G2'],
  Ab: ['Ab3+C4+Eb4', 'C4+Eb4+Ab4', 'Ab1', 'Ab2'],
  Fm: ['F3+Ab3+C4', 'C4+F4+Ab4', 'F1', 'F2'],
  Bb: ['F3+Bb3+D4', 'D4+F4+Bb4', 'Bb1', 'Bb2'],
  'G7/B': ['G3+B3+D4+F4', 'B3+D4+F4', 'B1', 'B2'],
  'Cm/Bb': ['G3+Bb3+Eb4', 'Bb3+Eb4+G4', 'Bb1', 'Bb2'],
  'F/A': ['F3+A3+C4', 'A3+C4+F4', 'A1', 'A2'],
  'Fm/Ab': ['F3+Ab3+C4', 'Ab3+C4+F4', 'Ab1', 'Ab2'],
  Bdim7: ['Ab3+B3+D4+F4', 'B3+D4+F4+Ab4', 'B1', 'B2'],
};
const K_PROG = [
  'Cm', 'Cm', 'Db', 'G',
  'Cm', 'Cm', 'Ab', 'G7', 'Cm', 'Cm', 'Db', 'G7',
  'Fm', 'Fm', 'Cm', 'Cm', 'Ab', 'Bb', 'G', 'G7',
  'Cm', 'G7/B', 'Cm/Bb', 'F/A', 'Fm/Ab', 'G', 'Ab', 'G',
  'Ab', 'Bb', 'Bdim7', 'G7',
];
const K_DRUM = 'K:2 H:2 S:2 K:2 K:2 H:2 S:2 H:2';
const K_CRASH = 'K+C:2 H:2 S:2 K:2 K:2 H:2 S:2 H:2';
const K_FILL = 'K:2 T:2 S:2 T:2 S:1 S:1 T:2 S:1 S:1 S:2';
const boss = {
  bpm: 168,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.85,
      notes: bars([
        'C5:2 G4:2 C5:2 D5:2 Eb5:2 D5:2 C5:2 G4:2', 'C5:2 G4:2 C5:2 D5:2 Eb5:2 F5:2 G5:4',
        'Ab5:2 F5:2 Db5:2 F5:2 Ab5:2 F5:2 Db5:2 F5:2', 'G5:2 D5:2 B4:2 D5:2 G5:2 F5:2 D5:2 B4:2',
        'C5:4 G4:2 C5:2 Eb5:4 D5:2 C5:2', 'G5:6 F5:2 Eb5:4 D5:4', 'C5:4 Eb5:4 Ab5:6 G5:2', 'G5:6 F5:2 D5:4 B4:4',
        'C5:4 G4:2 C5:2 Eb5:4 D5:2 C5:2', 'Eb5:2 F5:2 G5:4 C6:8', 'Ab5:6 F5:2 Db5:4 F5:4', 'B4:6 C5:2 D5:4 F5:4',
        'F5:4 Ab5:4 C6:6 Bb5:2', 'Ab5:6 G5:2 F5:8', 'G5:4 Eb5:4 C5:6 D5:2', 'Eb5:8 G5:4 C6:4',
        'C6:6 Bb5:2 Ab5:4 Eb5:4', 'F5:6 Eb5:2 D5:4 Bb4:4', 'B4:4 D5:4 G5:8', 'F5:4 D5:4 B4:4 G4:4',
        'G5:12 Eb5:4', 'G5:8 F5:4 D5:4', 'Eb5:8 G5:4 Bb5:4', 'A5:8 F5:4 C5:4',
        'Ab5:8 F5:4 C5:4', 'G5:8 D5:4 B4:4', 'Eb5:4 Ab5:4 C6:8', 'B5:8 G5:4 D5:4',
        'C6:4 Ab5:4 Eb5:4 C5:4', 'D5:4 F5:4 Bb5:8', 'B5:4 Ab5:4 F5:4 D5:4', 'G5:4 F5:4 D5:4 B4:4',
      ]),
    },
    {
      inst: 'arp', vol: 0.7, gate: 0.6,
      notes: bars(K_PROG.map((c) => {
        const n = KC[c][1].split('+').length;
        return arp(KC[c][1], n === 4 ? times([0, 1, 2, 3], 4).flat() : times([0, 1, 2, 1], 4).flat(), 1);
      })),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: bars(K_PROG.map((c) => KC[c][0] + ':16')) },
    {
      inst: 'sbass', vol: 1.8, gate: 0.7,
      notes: bars(K_PROG.map((c) => { const [, , r, o] = KC[c]; return `${r}:2 ${r}:2 ${o}:2 ${r}:2 ${r}:2 ${o}:2 ${r}:2 ${o}:2`; })),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(K_PROG.map((c, i) => ([3, 11, 19, 27, 31].includes(i) ? K_FILL : [0, 4, 12, 20, 28].includes(i) ? K_CRASH : K_DRUM))),
    },
  ],
};

// =====================================================================
// victory：F 大调，150 bpm，3 小节（4.8 秒 + 余音），不循环
// | F | Bb C7 | F |   旋律上行琶音 -> 下行级进 -> 导音 E 解决到主音 F
// =====================================================================
const victory = {
  bpm: 150,
  loop: false,
  master: 1.0,
  channels: [
    { inst: 'lead', vol: 0.9, gate: 0.9, notes: 'C5:2 F5:2 A5:3 G5:1 A5:2 C6:6 | Bb5:3 A5:1 G5:2 F5:2 G5:2 Bb5:2 G5:2 E5:2 | F5:12 R:4' },
    { inst: 'lead2', vol: 0.8, gate: 0.9, notes: 'A4:2 C5:2 F5:3 E5:1 F5:2 A5:6 | F5:3 F5:1 D5:2 D5:2 E5:2 G5:2 E5:2 C5:2 | C5:12 R:4' },
    { inst: 'pad', vol: 1.0, notes: 'F3+A3+C4:16 | F3+Bb3+D4:8 G3+Bb3+C4+E4:8 | F3+A3+C4:12 R:4' },
    { inst: 'bass', vol: 0.8, notes: 'F2:6 F2:2 C2:4 F2:4 | Bb1:6 Bb1:2 C2:6 C2:2 | F2:12 R:4' },
    { inst: 'drums', vol: 0.5, notes: 'K+C:4 S:4 K:4 S:2 S:2 | K:4 S:4 K:2 S:2 S:1 S:1 S:1 S:1 | K+C:12 R:4' },
  ],
};

// =====================================================================
// tension（灰冕登场）：A 小调，66 bpm，4/4，8 小节（约 29 秒）
// | Am | Bb/A | Am | D#°/A | F | Dm | E | E7 |
// A 持续低音上的半音（Bb）与三全音（D#）制造阴冷感；拨弦像钟摆一样滴答。
// =====================================================================
const tension = {
  bpm: 66,
  loop: true,
  master: 0.9,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.95,
      notes: bars([
        'E4:4 F4:4 E4:8', 'Bb4:8 A4:4 F4:4', 'E4:4 F4:4 E4:4 A4:4', 'A4:4 D#5:12',
        'C5:6 B4:2 A4:8', 'D5:4 C5:4 A4:8', 'G#4:8 B4:4 E5:4', 'D5:4 B4:4 G#4:8',
      ]),
    },
    {
      inst: 'pluck', vol: 0.7,
      notes: bars([
        'A4:4 E5:4 A4:4 E5:4', 'A4:4 F5:4 A4:4 F5:4', 'A4:4 E5:4 A4:4 E5:4', 'A4:4 F#5:4 A4:4 F#5:4',
        'A4:4 F5:4 A4:4 F5:4', 'A4:4 D5:4 A4:4 F5:4', 'G#4:4 E5:4 B4:4 E5:4', 'G#4:4 D5:4 B4:4 D5:4',
      ]),
    },
    {
      inst: 'strings', vol: 1.1, gate: 0.98,
      notes: bars(['A3+C4+E4', 'Bb3+D4+F4', 'A3+C4+E4', 'A3+D#4+F#4', 'A3+C4+F4', 'A3+D4+F4', 'G#3+B3+E4', 'G#3+B3+D4'].map((c) => c + ':16')),
    },
    { inst: 'bass', vol: 0.75, gate: 0.98, notes: bars([...times('A1:16', 4), 'F1:16', 'D2:16', 'E2:16', 'E2:8 E1:8']) },
    { inst: 'drums', vol: 0.4, notes: bars(times('T:4 R:8 T:2 T:2', 8)) },
  ],
};

// =====================================================================
// ending（星灯重燃）：Eb 大调，88 bpm，4/4，16 小节（约 43.6 秒）
// | Eb | Bb/D | Cm | Ab | Eb/G | Ab | Fm7 | Bbsus4 Bb |
// | Ab | Bb   | Gm | Cm | Fm7  | Bb | Ab  | Ab/Bb Bb7 |
// 低音从 Eb 级进下行（Eb-D-C-Ab-G-Ab-F-Bb），钟琴琶音 = 重新亮起的星灯。
// =====================================================================
const EC = [
  // [弦乐, 钟琴琶音(半小节可用 ; 分开), 贝斯 根, 贝斯 五]
  ['G3+Bb3+Eb4', 'Eb4+G4+Bb4+Eb5', 'Eb2', 'Bb1'],
  ['F3+Bb3+D4', 'D4+F4+Bb4+D5', 'D2', 'F2'],
  ['G3+C4+Eb4', 'C4+Eb4+G4+C5', 'C2', 'G2'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['G3+Bb3+Eb4', 'Eb4+G4+Bb4+Eb5', 'G1', 'Bb1'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['F3+Ab3+C4+Eb4', 'C4+Eb4+F4+Ab4', 'F1', 'C2'],
  ['F3+Bb3+Eb4:8 F3+Bb3+D4:8', 'Bb3+Eb4+F4+Bb4;Bb3+D4+F4+Bb4', 'Bb1', 'F2'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['F3+Bb3+D4', 'D4+F4+Bb4+D5', 'Bb1', 'F2'],
  ['G3+Bb3+D4', 'D4+G4+Bb4+D5', 'G1', 'D2'],
  ['G3+C4+Eb4', 'C4+Eb4+G4+C5', 'C2', 'G2'],
  ['F3+Ab3+C4+Eb4', 'C4+Eb4+F4+Ab4', 'F1', 'C2'],
  ['F3+Bb3+D4', 'D4+F4+Bb4+D5', 'Bb1', 'F2'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['Ab3+C4+Eb4:8 F3+Ab3+D4:8', 'C4+Eb4+Ab4+C5;D4+F4+Ab4+Bb4', 'Bb1', 'F2'],
];
const ending = {
  bpm: 88,
  loop: true,
  master: 0.9,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.95,
      notes: bars([
        'G5:6 F5:2 Eb5:4 Bb4:4', 'F5:6 Eb5:2 D5:8', 'Eb5:4 G5:4 C6:6 Bb5:2', 'Ab5:8 C5:4 Eb5:4',
        'G5:6 F5:2 Eb5:4 G5:4', 'Ab5:6 Bb5:2 C6:8', 'C6:6 Ab5:2 F5:4 Eb5:4', 'F5:8 D5:8',
        'C5:4 Eb5:4 Ab5:6 G5:2', 'F5:6 G5:2 Bb5:8', 'Bb5:6 Ab5:2 G5:8', 'Eb5:6 F5:2 G5:8',
        'Ab5:6 G5:2 F5:4 C5:4', 'D5:4 F5:4 Bb5:8', 'C6:8 Ab5:4 Eb5:4', 'Eb5:8 D5:4 F5:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.5,
      notes: bars(EC.map((c) => {
        const h = c[1].split(';');
        return h.length > 1 ? arp(h[0], [0, 1, 2, 3], 2) + ' ' + arp(h[1], [0, 1, 2, 3], 2) : arp(h[0], [0, 1, 2, 3, 2, 1, 2, 1], 2);
      })),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: bars(EC.map((c) => (c[0].includes(':') ? c[0] : c[0] + ':16'))) },
    { inst: 'bass', vol: 0.8, gate: 0.85, notes: bars(EC.map((c) => `${c[2]}:6 ${c[2]}:2 ${c[3]}:4 ${c[2]}:4`)) },
    { inst: 'drums', vol: 0.3, notes: bars(EC.map((c, i) => (i === 15 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:4 H:4 S:4 H:4'))) },
  ],
};

// #####################################################################
//  第 2~5 章新增曲目（STORY 12.8）
//  贯穿动机：
//   · 星灯动机 = title 第 1 小节「5-1-3-2-3」（D 大调 A-D-F#-E-F#），出现在 world / mystery / boss2 C 段 /
//     final_boss 中段 / finale / credits
//   · 洛温动机 = 星灯动机在和声小调里的倒影「5-2-#7-1」（D 小调 A-E-C#-D），落在小调大七和弦（DmM7）上，
//     出现在 greycrown / sorrow / abyss
//   · ending 结尾四小节在 finale 中原样回归；credits 串烧 port、oasis、frostbell、village 的开头乐句
// #####################################################################

// ---------- 新曲共用工具 ----------
const NOTE_I = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (n) => {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  return (Number(m[3]) + 1) * 12 + NOTE_I[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
// 把字符串里所有音符移 n 个八度：oct('C4+E4', 1) -> 'C5+E5'
const oct = (s, n) => s.replace(/([A-G][#b]?)(-?\d)/g, (m, p, o) => p + (Number(o) + n));
// 贝斯八度音：优先上八度，超出 E1~D3 就取下八度，都不行则原音
const oct8 = (r) => {
  const m = midiOf(r);
  if (m + 12 <= 50) return oct(r, 1);
  if (m - 12 >= 28) return oct(r, -1);
  return r;
};
// 和弦表条目：p = 铺底和弦，a = 琶音/拨弦音组（或单音），r = 贝斯根音，f = 贝斯五音
const C = (p, a, r, f) => ({ p, a, r, f });
// 按和弦进行生成伴奏声部；进行里 'X,Y' 表示半小节各一个和弦。fn(和弦, step 数, 小节号, 半小节号)
const prog = (tab, list, barLen, fn) => bars(list.map((spec, i) => {
  const parts = spec.split(',');
  const L = barLen / parts.length;
  return parts.map((n, j) => {
    if (!tab[n]) throw new Error('unknown chord ' + n);
    return fn(tab[n], L, i, j);
  }).join(' ');
}));
// 上下往返琶音：updown('C4+E4+G4', 6, 2) -> C4 E4 G4 E4 C4 E4（各 2 step）
const updown = (chord, n, len) => {
  const t = chord.split('+');
  const idx = t.map((_, i) => i);
  for (let i = t.length - 2; i > 0; i--) idx.push(i);
  const out = [];
  for (let k = 0; k < n; k++) out.push(t[idx[k % idx.length]] + ':' + len);
  return out.join(' ');
};
const hold = (c, L) => c.p + ':' + L;
const nth = (c, k) => c.a.split('+')[k];

// =====================================================================
// world（大地图）：D 大调，112 bpm，4/4，24 小节（约 51.4 秒）
// 进行曲。主旋律直接用 title 的星灯动机 A-D-F#-E，改成附点进行曲节奏。
// A : | D | G | D | A | Bm | G | Em | A |
// A': | D | G | D | F#m | G | D | Em A | D |
// B : | Bm | G | D | A | Bm | G | C | A |    （C = bVII，开阔的英雄感）
// =====================================================================
const WD = {
  D: C('F#3+A3+D4', 'D4+F#4+A4', 'D2', 'A1'),
  G: C('G3+B3+D4', 'D4+G4+B4', 'G1', 'D2'),
  A: C('E3+A3+C#4', 'C#4+E4+A4', 'A1', 'E2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
  Em: C('E3+G3+B3', 'B3+E4+G4', 'E2', 'B1'),
  'F#m': C('F#3+A3+C#4', 'C#4+F#4+A4', 'F#1', 'C#2'),
  C: C('E3+G3+C4', 'C4+E4+G4', 'C2', 'G1'),
};
const WD_P = [
  'D', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A',
  'D', 'G', 'D', 'F#m', 'G', 'D', 'Em,A', 'D',
  'Bm', 'G', 'D', 'A', 'Bm', 'G', 'C', 'A',
];
const world = {
  bpm: 112,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'lead', vol: 0.85, gate: 0.88,
      notes: bars([
        'A4:3 A4:1 D5:4 F#5:6 E5:2', 'D5:8 B4:4 G4:4', 'A4:3 A4:1 D5:4 F#5:4 A5:4', 'E5:12 C#5:2 E5:2',
        'F#5:3 F#5:1 D5:4 B4:4 D5:4', 'G5:6 F#5:2 D5:4 B4:4', 'E5:3 F#5:1 G5:4 B5:4 G5:4', 'A5:8 E5:4 C#5:4',
        'A4:3 A4:1 D5:4 F#5:6 E5:2', 'B5:8 G5:4 D5:4', 'A5:3 A5:1 F#5:4 D5:4 F#5:4', 'C#6:8 A5:4 F#5:4',
        'B5:6 A5:2 G5:4 D5:4', 'F#5:6 E5:2 D5:4 A4:4', 'G5:4 E5:4 E5:4 C#5:4', 'D5:10 R:2 A4:2 C#5:2',
        'D5:6 C#5:2 B4:8', 'B4:4 D5:4 G5:8', 'F#5:6 E5:2 D5:4 F#5:4', 'E5:8 C#5:4 A4:4',
        'D5:4 F#5:4 B5:6 A5:2', 'B5:6 A5:2 G5:4 D5:4', 'G5:6 E5:2 C5:4 E5:4', 'E5:8 A4:4 C#5:4',
      ]),
    },
    { inst: 'strings', vol: 0.9, gate: 0.98, notes: prog(WD, WD_P, 16, hold) },
    { inst: 'arp', vol: 0.65, gate: 0.7, notes: prog(WD, WD_P, 16, (c, L) => updown(c.a, L / 2, 2)) },
    {
      inst: 'bass', vol: 0.8, gate: 0.8,
      notes: prog(WD, WD_P, 16, (c, L) => (L === 16 ? `${c.r}:4 ${c.r}:2 ${c.f}:2 ${oct8(c.r)}:4 ${c.f}:4` : `${c.r}:4 ${c.f}:4`)),
    },
    {
      inst: 'drums', vol: 0.45,
      notes: bars(WD_P.map((_, i) => (i % 8 === 7 ? 'K:2 S:2 S:2 S:2 S:1 S:1 S:1 S:1 S:2 S:2'
        : i % 8 === 0 ? 'K+C:4 S:3 S:1 K:4 S:2 H:2' : 'K:4 S:3 S:1 K:4 S:2 H:2'))),
    },
  ],
};

// =====================================================================
// sail（航海）：G 大调，132 bpm，3/4 记谱的 6/8 律动，32 小节（约 43.6 秒）
// 每小节分成两组附点四分（6+6 step），长笛「长-短」摇摆，拨弦在每组后两个八分音上。
// A : | G | G | C | G | Em | C | D | D |
// A': | G | G | C | G | Em | Am | D | G |
// B : | C | D | Bm | Em | C | Am | D | D7 |
// A': 同上（最后一小节用 B-C-C# 半音爬回开头的 D）
// =====================================================================
const SL = {
  G: C('G3+B3+D4', 'B3+D4+G4', 'G2', 'D2'),
  C: C('G3+C4+E4', 'C4+E4+G4', 'C2', 'G1'),
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  Em: C('G3+B3+E4', 'B3+E4+G4', 'E2', 'B1'),
  Am: C('A3+C4+E4', 'A3+C4+E4', 'A1', 'E2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
  D7: C('F#3+A3+C4', 'A3+C4+F#4', 'D2', 'A1'),
};
const SL_A2 = ['G', 'G', 'C', 'G', 'Em', 'Am', 'D', 'G'];
const SL_P = ['G', 'G', 'C', 'G', 'Em', 'C', 'D', 'D', ...SL_A2, 'C', 'D', 'Bm', 'Em', 'C', 'Am', 'D', 'D7', ...SL_A2];
const SL_MEL_A2 = [
  'D5:4 G5:2 B5:4 A5:2', 'B5:4 D6:2 B5:4 G5:2', 'C6:4 B5:2 A5:4 G5:2', 'G5:4 B5:2 D6:6',
  'E5:4 G5:2 B5:4 G5:2', 'C6:4 B5:2 A5:4 E5:2', 'F#5:4 A5:2 D5:4 E5:2',
];
const sail = {
  bpm: 132,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.9,
      notes: bars([
        'D5:4 G5:2 B5:4 A5:2', 'B5:6 G5:4 D5:2', 'E5:4 G5:2 C6:4 B5:2', 'B5:4 A5:2 G5:6',
        'G5:4 E5:2 B4:4 E5:2', 'G5:4 E5:2 C5:4 E5:2', 'F#5:4 E5:2 D5:4 E5:2', 'A5:6 F#5:4 E5:2',
        ...SL_MEL_A2, 'G5:6 R:2 B4:2 D5:2',
        'E5:6 G5:6', 'F#5:6 A5:4 F#5:2', 'D5:6 F#5:4 B5:2', 'B5:12',
        'C6:4 B5:2 A5:4 G5:2', 'A5:4 G5:2 E5:4 C5:2', 'D5:4 E5:2 F#5:4 A5:2', 'C6:6 A5:4 F#5:2',
        ...SL_MEL_A2, 'G5:6 B4:2 C5:2 C#5:2',
      ]),
    },
    { inst: 'pluck', vol: 0.85, notes: prog(SL, SL_P, 12, (c) => `R:2 ${c.a}:2 ${c.a}:2 R:2 ${c.a}:2 ${c.a}:2`) },
    { inst: 'pad', vol: 0.6, gate: 0.98, notes: prog(SL, SL_P, 12, hold) },
    { inst: 'bass', vol: 0.8, gate: 0.8, notes: prog(SL, SL_P, 12, (c) => `${c.r}:6 ${c.f}:6`) },
    { inst: 'drums', vol: 0.3, notes: bars(SL_P.map((_, i) => (i % 8 === 7 ? 'K:2 H:2 H:2 S:2 S:2 S:2' : 'K:2 H:2 H:2 S:2 H:2 H:2'))) },
  ],
};

// =====================================================================
// port（潮鸣港）：D 混合利底亚（还原 C），100 bpm，4/4，20 小节（48 秒）
// 拨弦在反拍上「嘭-恰」模仿手风琴；pad 铺一层雾。最后四小节转到 Bm/Am/Em，雾里的忧郁。
// A : | D | C | G | D | Em | Am | C | D |
// A': | D | C | G | D | Em | Am | C D | D |
// B : | Bm | Am | Em | C |
// =====================================================================
const PT = {
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  C: C('E3+G3+C4', 'G3+C4+E4', 'C2', 'G1'),
  G: C('D3+G3+B3', 'G3+B3+D4', 'G1', 'D2'),
  Em: C('E3+G3+B3', 'G3+B3+E4', 'E2', 'B1'),
  Am: C('E3+A3+C4', 'A3+C4+E4', 'A1', 'E2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
};
const PT_P = [
  'D', 'C', 'G', 'D', 'Em', 'Am', 'C', 'D',
  'D', 'C', 'G', 'D', 'Em', 'Am', 'C,D', 'D',
  'Bm', 'Am', 'Em', 'C',
];
const PORT_MEL = [
  'A4:4 D5:2 E5:2 F#5:4 E5:2 D5:2', 'E5:6 D5:2 C5:4 G4:4', 'B4:4 D5:2 G5:2 G5:4 F#5:2 E5:2', 'F#5:6 E5:2 D5:8',
  'B4:4 E5:2 F#5:2 G5:4 F#5:2 E5:2', 'C5:4 E5:2 A5:2 A5:4 G5:2 E5:2', 'G5:6 E5:2 C5:4 D5:4', 'D5:12 R:4',
  'A4:4 D5:2 E5:2 F#5:4 A5:4', 'G5:6 E5:2 C5:4 E5:4', 'D5:4 B4:2 D5:2 G5:4 A5:2 B5:2', 'A5:6 F#5:2 D5:8',
  'E5:4 G5:2 B5:2 B5:4 A5:2 G5:2', 'A5:6 G5:2 E5:4 C5:4', 'E5:4 G5:4 F#5:4 A5:4', 'D5:8 A4:4 C5:4',
  'B4:8 D5:4 F#5:4', 'E5:8 C5:4 A4:4', 'B4:6 G4:2 E4:8', 'G4:8 C5:4 E5:4',
];
const port = {
  bpm: 100,
  loop: true,
  master: 1.0,
  channels: [
    { inst: 'lead', vol: 0.8, gate: 0.85, notes: bars(PORT_MEL) },
    { inst: 'pluck', vol: 0.9, notes: prog(PT, PT_P, 16, (c, L) => times(`R:2 ${c.a}:2`, L / 4).join(' ')) },
    { inst: 'pad', vol: 0.8, gate: 0.98, notes: prog(PT, PT_P, 16, hold) },
    { inst: 'bass', vol: 0.8, gate: 0.7, notes: prog(PT, PT_P, 16, (c, L) => times(`${c.r}:4 ${c.f}:4`, L / 8).join(' ')) },
    { inst: 'drums', vol: 0.25, notes: bars(times('K:4 H:4 K:4 H:2 H:2', 20)) },
  ],
};

// =====================================================================
// academy（群星书院）：F 大调，90 bpm，3/4，24 小节（48 秒）
// 巴洛克二声部：长笛唱四分音符的主题，钟琴以八分音符走反向的对题；拨弦当羽管键琴，贝斯走步。
// | F | C | Dm | Bb | Gm | C | F | C |
// | F | Bb | Gm | C | Am | Dm | Gm C | F |
// | Dm | Gm | C | F | Bb | Gm | C | C7 |   （五度圈下行）
// =====================================================================
const AC = {
  F: C('F3+A3+C4', 'A3+C4+F4', 'F2', 'C2'),
  C: C('E3+G3+C4', 'G3+C4+E4', 'C2', 'G1'),
  Dm: C('F3+A3+D4', 'A3+D4+F4', 'D2', 'A1'),
  Bb: C('F3+Bb3+D4', 'Bb3+D4+F4', 'Bb1', 'F2'),
  Gm: C('G3+Bb3+D4', 'Bb3+D4+G4', 'G1', 'D2'),
  Am: C('E3+A3+C4', 'A3+C4+E4', 'A1', 'E2'),
  C7: C('E3+G3+Bb3', 'G3+Bb3+E4', 'C2', 'G1'),
};
const AC_P = [
  'F', 'C', 'Dm', 'Bb', 'Gm', 'C', 'F', 'C',
  'F', 'Bb', 'Gm', 'C', 'Am', 'Dm', 'Gm,C', 'F',
  'Dm', 'Gm', 'C', 'F', 'Bb', 'Gm', 'C', 'C7',
];
const academy = {
  bpm: 90,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.9,
      notes: bars([
        'C5:4 F5:4 A5:4', 'G5:4 E5:2 F5:2 G5:4', 'F5:4 D5:4 A5:4', 'F5:6 D5:2 Bb4:4',
        'Bb5:4 A5:2 G5:2 D5:4', 'E5:4 G5:4 C6:4', 'A5:6 G5:2 F5:4', 'G5:8 E5:4',
        'F5:4 A5:4 C6:4', 'D6:6 C6:2 Bb5:4', 'Bb5:4 G5:4 D5:4', 'C6:6 Bb5:2 G5:4',
        'A5:4 E5:4 C5:4', 'D5:4 F5:4 A5:4', 'Bb5:4 A5:2 G5:4 E5:2', 'F5:8 C5:4',
        'A5:4 F5:2 E5:2 D5:4', 'D5:4 G5:2 A5:2 Bb5:4', 'C6:4 G5:4 E5:4', 'A5:4 F5:2 G5:2 A5:4',
        'F5:4 Bb5:4 D6:4', 'D6:4 Bb5:2 A5:2 G5:4', 'G5:4 E5:4 C5:4', 'G5:4 E5:4 Bb4:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.55,
      notes: bars([
        'A4:2 G4:2 F4:2 G4:2 A4:2 F4:2', 'G4:2 A4:2 G4:2 F4:2 E4:2 C4:2', 'D4:2 E4:2 F4:2 E4:2 D4:2 F4:2', 'Bb4:2 A4:2 G4:2 F4:2 D4:2 F4:2',
        'G4:2 A4:2 Bb4:2 A4:2 G4:2 Bb4:2', 'C5:2 Bb4:2 G4:2 Bb4:2 C5:2 E5:2', 'F4:2 A4:2 C5:2 A4:2 F4:2 A4:2', 'C5:2 D5:2 E5:2 C5:2 G4:2 Bb4:2',
        'A4:2 C5:2 A4:2 F4:2 A4:2 C5:2', 'Bb4:2 A4:2 Bb4:2 D5:2 F5:2 D5:2', 'G4:2 Bb4:2 D5:2 Bb4:2 G4:2 F4:2', 'E4:2 G4:2 C5:2 G4:2 E4:2 G4:2',
        'C5:2 B4:2 A4:2 G4:2 A4:2 E4:2', 'F4:2 E4:2 D4:2 F4:2 A4:2 D5:2', 'D5:2 C5:2 Bb4:2 C5:2 E5:2 G4:2', 'A4:2 C5:2 F5:2 C5:2 A4:2 G4:2',
        'F4:2 A4:2 D5:2 A4:2 F4:2 D4:2', 'Bb4:2 A4:2 G4:2 D4:2 G4:2 Bb4:2', 'E4:2 G4:2 C5:2 E5:2 C5:2 G4:2', 'F4:2 C5:2 A4:2 C5:2 F5:2 C5:2',
        'D5:2 C5:2 Bb4:2 A4:2 Bb4:2 F4:2', 'G4:2 F4:2 G4:2 A4:2 Bb4:2 G4:2', 'E4:2 G4:2 C4:2 G4:2 E4:2 G4:2', 'Bb4:2 C5:2 Bb4:2 G4:2 E4:2 G4:2',
      ]),
    },
    { inst: 'pluck', vol: 0.8, notes: prog(AC, AC_P, 12, (c, L) => times(`${c.a}:6`, L / 6).join(' ')) },
    {
      inst: 'bass', vol: 0.8, gate: 0.75,
      notes: prog(AC, AC_P, 12, (c, L) => (L === 12 ? `${c.r}:4 ${c.f}:4 ${oct8(c.r)}:4` : `${c.r}:4 ${c.f}:2`)),
    },
  ],
};

// =====================================================================
// marsh（雾沼、沉书塔）：G 小调，76 bpm，4/4，16 小节（约 50.5 秒）
// pad 铺长音，贝斯「咚咚-嗒」的固定音型反复；拨弦零星滴水；长笛低声游走。
// | Gm | Gm | Eb | Eb | Cm | Cm | D | D |
// | Gm | Gm | Eb | Cm | Ab | Ab | D | D7 |   （Ab = 那不勒斯 bII，迷雾加深）
// =====================================================================
const MS = {
  Gm: C('G3+Bb3+D4', 'D5+G5+Bb5', 'G1', 'D2'),
  Eb: C('G3+Bb3+Eb4', 'Eb5+G5+Bb5', 'Eb2', 'Bb1'),
  Cm: C('G3+C4+Eb4', 'C5+Eb5+G5', 'C2', 'G1'),
  D: C('F#3+A3+D4', 'D5+F#5+A5', 'D2', 'A1'),
  Ab: C('Ab3+C4+Eb4', 'C5+Eb5+Ab5', 'Ab1', 'Eb2'),
  D7: C('F#3+A3+C4', 'A4+C5+F#5', 'D2', 'A1'),
};
const MS_P = ['Gm', 'Gm', 'Eb', 'Eb', 'Cm', 'Cm', 'D', 'D', 'Gm', 'Gm', 'Eb', 'Cm', 'Ab', 'Ab', 'D', 'D7'];
const marsh = {
  bpm: 76,
  loop: true,
  master: 0.9,
  channels: [
    {
      inst: 'flute', vol: 0.9, gate: 0.95,
      notes: bars([
        'D5:12 R:4', 'R:4 A4:4 Bb4:4 D5:4', 'Eb5:12 D5:4', 'Bb4:16',
        'C5:8 Eb5:4 D5:4', 'G5:12 R:4', 'F#5:6 E5:2 D5:8', 'A4:12 R:4',
        'G5:6 F5:2 D5:8', 'Bb4:6 A4:2 G4:8', 'G5:6 F5:2 Eb5:8', 'Eb5:6 D5:2 C5:8',
        'C5:8 Eb5:4 Ab5:4', 'Ab5:12 G5:4', 'F#5:8 A5:4 F#5:4', 'C5:8 A4:4 F#4:4',
      ]),
    },
    {
      inst: 'pluck', vol: 0.6,
      notes: prog(MS, MS_P, 16, (c, L, i) => (i % 2 === 0 ? `R:6 ${nth(c, 2)}:2 R:6 ${nth(c, 1)}:2` : `R:2 ${nth(c, 0)}:2 R:10 ${nth(c, 2)}:2`)),
    },
    { inst: 'pad', vol: 1.1, gate: 0.98, notes: prog(MS, MS_P, 16, hold) },
    { inst: 'bass', vol: 0.85, gate: 0.85, notes: prog(MS, MS_P, 16, (c) => `${c.r}:3 ${c.r}:1 ${c.f}:4 ${c.r}:3 ${c.r}:1 ${oct8(c.r)}:4`) },
    { inst: 'drums', vol: 0.3, notes: bars(times('K:4 R:4 R:2 H:2 H:2 R:2', 16)) },
  ],
};

// =====================================================================
// eileen（艾琳主题 / 海灯重燃）：A 大调，84 bpm，4/4，16 小节（约 45.7 秒）
// 钟琴唱旋律：上行六度的跳进和同音反复（「A-A-」「B-B-」）是她的倔强，落点总在和弦音上。
// | A | E | F#m | D | A | E | D | E |
// | F#m | C#m | D | A | Bm | C#m | D | E |   （停在属和弦，接回开头）
// =====================================================================
const EL = {
  A: C('E3+A3+C#4', 'A3+C#4+E4', 'A1', 'E2'),
  E: C('E3+G#3+B3', 'G#3+B3+E4', 'E2', 'B1'),
  'F#m': C('F#3+A3+C#4', 'A3+C#4+F#4', 'F#1', 'C#2'),
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  'C#m': C('E3+G#3+C#4', 'G#3+C#4+E4', 'C#2', 'G#1'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
};
const EL_P = ['A', 'E', 'F#m', 'D', 'A', 'E', 'D', 'E', 'F#m', 'C#m', 'D', 'A', 'Bm', 'C#m', 'D', 'E'];
const eileen = {
  bpm: 84,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'bell', vol: 1.0,
      notes: bars([
        'E5:4 A5:4 C#6:6 B5:2', 'B5:6 G#5:2 E5:8', 'C#5:4 F#5:4 A5:6 G#5:2', 'A5:6 F#5:2 D5:4 F#5:4',
        'E5:4 A5:4 C#6:6 D6:2', 'B5:6 C#6:2 B5:4 G#5:4', 'A5:4 F#5:4 D5:6 E5:2', 'E5:12 R:4',
        'A5:3 A5:1 G#5:4 F#5:4 C#5:4', 'E5:3 E5:1 G#5:4 C#6:8', 'D6:6 C#6:2 A5:4 F#5:4', 'C#6:6 B5:2 A5:8',
        'B5:3 B5:1 D6:4 F#5:4 B5:4', 'G#5:6 E5:2 C#5:4 E5:4', 'F#5:4 A5:4 D6:4 C#6:2 B5:2', 'B5:4 E5:2 G#5:2 B5:8',
      ]),
    },
    { inst: 'pluck', vol: 0.7, notes: prog(EL, EL_P, 16, (c, L) => updown(c.a, L / 2, 2)) },
    { inst: 'strings', vol: 0.9, gate: 0.98, notes: prog(EL, EL_P, 16, hold) },
    { inst: 'bass', vol: 0.75, gate: 0.85, notes: prog(EL, EL_P, 16, (c) => `${c.r}:6 ${c.r}:2 ${c.f}:8`) },
    { inst: 'drums', vol: 0.22, notes: bars(EL_P.map((_, i) => (i % 8 === 7 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:6 H:2 S:4 H:4'))) },
  ],
};

// =====================================================================
// oasis（萨鲁姆绿洲）：E 弗里几亚（F 还原），104 bpm，4/4，20 小节（约 46.2 秒）
// lead2 带装饰音的旋律；拨弦像乌德琴、贝斯与之同走 3+3+2 节奏；鼓组模仿手鼓「咚-嗒嗒-咚」。
// A : | Em | F | Em | F | Dm | C | F | Em |
// A': | Em | F | Em | G | Am | Dm | F | Em |
// B : | Am | G | F | Em |    （弗里几亚终止 F -> Em）
// =====================================================================
const OA = {
  Em: C('E3+G3+B3', 'E4+G4+B4', 'E2', 'B1'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
  Dm: C('D3+F3+A3', 'D4+F4+A4', 'D2', 'A1'),
  C: C('E3+G3+C4', 'C4+E4+G4', 'C2', 'G1'),
  G: C('D3+G3+B3', 'G3+B3+D4', 'G1', 'D2'),
  Am: C('E3+A3+C4', 'A3+C4+E4', 'A1', 'E2'),
};
const OA_P = [
  'Em', 'F', 'Em', 'F', 'Dm', 'C', 'F', 'Em',
  'Em', 'F', 'Em', 'G', 'Am', 'Dm', 'F', 'Em',
  'Am', 'G', 'F', 'Em',
];
const OASIS_MEL = [
  'E5:4 F5:2 E5:2 B4:4 E5:4', 'F5:4 G5:2 F5:2 C5:4 A4:4', 'G5:3 F5:1 E5:4 B4:4 G4:4', 'A4:4 C5:4 F5:6 E5:2',
  'D5:4 F5:2 A5:2 A5:4 G5:2 F5:2', 'E5:4 G5:2 E5:2 C5:8', 'F5:4 A5:2 G5:2 F5:4 E5:2 F5:2', 'E5:12 R:4',
  'B5:4 A5:2 G5:2 E5:4 G5:4', 'A5:4 G5:2 F5:2 C5:4 F5:4', 'G5:4 F5:2 E5:2 E5:4 F5:2 G5:2', 'B5:6 A5:2 G5:4 D5:4',
  'C6:4 B5:2 A5:2 E5:4 A5:4', 'F5:6 E5:2 D5:4 A4:4', 'C5:4 F5:4 A5:4 G5:2 F5:2', 'E5:6 F5:2 E5:8',
  'A4:4 C5:4 E5:4 A5:4', 'G5:6 A5:2 B5:4 D6:4', 'C6:6 B5:2 A5:4 F5:4', 'G5:4 F5:4 E5:8',
];
const OA_DRUM = 'K:2 H:1 H:1 T:2 H:2 K:2 T:1 T:1 S:2 H:2';
const OA_FILL = 'K:2 H:1 H:1 T:2 H:2 T:1 T:1 T:1 T:1 S:2 S:2';
const oasis = {
  bpm: 104,
  loop: true,
  master: 1.0,
  channels: [
    { inst: 'lead2', vol: 1.0, gate: 0.88, notes: bars(OASIS_MEL) },
    { inst: 'pluck', vol: 0.85, notes: prog(OA, OA_P, 16, (c) => `${nth(c, 0)}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2 ${nth(c, 0)}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2`) },
    { inst: 'pad', vol: 0.6, gate: 0.98, notes: prog(OA, OA_P, 16, hold) },
    { inst: 'bass', vol: 0.8, gate: 0.75, notes: prog(OA, OA_P, 16, (c) => `${c.r}:3 ${c.r}:3 ${c.f}:2 ${c.r}:3 ${c.r}:3 ${oct8(c.r)}:2`) },
    { inst: 'drums', vol: 0.45, notes: bars(OA_P.map((_, i) => (i % 4 === 3 ? OA_FILL : OA_DRUM))) },
  ],
};

// =====================================================================
// ruins（赤砂荒原、沙眠神殿）：A 弗里几亚（Bb 还原），88 bpm，4/4，16 小节（约 43.6 秒）
// 贝斯和 pad 只铺长音，lead 带颤音的长音像热风；拨弦零星两三下，鼓只剩一点干涩的底鼓和镲。
// | Am | Am | Bb | Am | Gm | Bb | Am | Am |
// | Dm | C | Bb | Am | F | Gm | Bb | Am |
// =====================================================================
const RU = {
  Am: C('E3+A3+C4', 'A4+C5+E5', 'A1', 'E2'),
  Bb: C('F3+Bb3+D4', 'Bb4+D5+F5', 'Bb1', 'F2'),
  Gm: C('G3+Bb3+D4', 'G4+Bb4+D5', 'G1', 'D2'),
  Dm: C('F3+A3+D4', 'D5+F5+A5', 'D2', 'A1'),
  C: C('E3+G3+C4', 'C5+E5+G5', 'C2', 'G1'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
};
const RU_P = ['Am', 'Am', 'Bb', 'Am', 'Gm', 'Bb', 'Am', 'Am', 'Dm', 'C', 'Bb', 'Am', 'F', 'Gm', 'Bb', 'Am'];
const ruins = {
  bpm: 88,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.8, gate: 0.95,
      notes: bars([
        'E5:12 D5:2 C5:2', 'C5:6 Bb4:2 A4:8', 'D5:8 F5:4 E5:2 D5:2', 'E5:16',
        'D5:8 Bb4:4 C5:2 D5:2', 'F5:12 E5:2 D5:2', 'E5:6 D5:2 C5:8', 'A4:12 R:4',
        'A5:6 G5:2 F5:8', 'E5:6 F5:2 G5:8', 'F5:6 E5:2 D5:8', 'E5:12 R:4',
        'C6:8 A5:4 F5:4', 'Bb5:6 A5:2 G5:8', 'F5:6 G5:2 D5:4 Bb4:4', 'A4:12 R:4',
      ]),
    },
    {
      inst: 'pluck', vol: 0.7,
      notes: prog(RU, RU_P, 16, (c, L, i) => (i % 2 === 0 ? `R:4 ${nth(c, 0)}:2 R:2 ${nth(c, 1)}:2 R:6` : `R:10 ${nth(c, 2)}:2 R:4`)),
    },
    { inst: 'pad', vol: 1.1, gate: 0.98, notes: prog(RU, RU_P, 16, hold) },
    { inst: 'bass', vol: 0.85, gate: 0.97, notes: prog(RU, RU_P, 16, (c) => `${c.r}:16`) },
    { inst: 'drums', vol: 0.28, notes: bars(times('K:6 H:2 R:4 H:2 H:2', 16)) },
  ],
};

// =====================================================================
// mystery（壁画、档案揭秘）：C 小调色彩，60 bpm（每小节 4 秒，听感接近自由速度），12 小节（48 秒），无鼓
// pad 与弦乐铺大七/九和弦，钟琴零星落下；第 5~6 小节钟琴完整奏出一次小调化的星灯动机 G-C-Eb-D-Eb。
// | Cm9 | Abmaj7 | Fm | Gsus4 G | Cm | Ebmaj7 | Dbmaj7 | Gsus4 G |
// | Ab | Fm | Db | G |
// =====================================================================
const MY = {
  Cm9: C('C3+G3+D4+Eb4', '', 'C2', 'G1'),
  Abmaj7: C('Ab3+C4+Eb4+G4', '', 'Ab1', 'Eb2'),
  Fm: C('F3+Ab3+C4', '', 'F1', 'C2'),
  Gsus: C('G3+C4+D4', '', 'G1', 'D2'),
  G: C('G3+B3+D4', '', 'G1', 'D2'),
  Cm: C('G3+C4+Eb4', '', 'C2', 'G1'),
  Ebmaj7: C('Eb3+G3+Bb3+D4', '', 'Eb2', 'Bb1'),
  Dbmaj7: C('Db3+F3+Ab3+C4', '', 'Db2', 'Ab1'),
  Ab: C('Ab3+C4+Eb4', '', 'Ab1', 'Eb2'),
  Db: C('Db3+F3+Ab3', '', 'Db2', 'Ab1'),
};
const MY_P = ['Cm9', 'Abmaj7', 'Fm', 'Gsus,G', 'Cm', 'Ebmaj7', 'Dbmaj7', 'Gsus,G', 'Ab', 'Fm', 'Db', 'G'];
const mystery = {
  bpm: 60,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'bell', vol: 0.9,
      notes: bars([
        'R:4 G5:2 R:2 C6:4 R:4', 'R:4 Eb5:2 R:6 D5:2 R:2', 'R:2 Eb5:2 R:4 C5:2 R:2 Ab4:2 R:2', 'R:4 D5:2 R:6 B4:4',
        'G4:4 C5:4 Eb5:6 D5:2', 'Eb5:8 R:4 Bb4:4', 'R:4 F5:2 R:2 Ab5:4 C6:4', 'R:8 B5:2 R:2 D6:2 R:2',
        'C6:4 R:4 Eb5:2 R:6', 'R:6 Ab5:2 R:8', 'F5:2 R:6 Db5:2 R:6', 'R:4 D5:2 R:2 G4:4 B4:4',
      ]),
    },
    { inst: 'pad', vol: 1.3, gate: 0.99, notes: prog(MY, MY_P, 16, hold) },
    { inst: 'strings', vol: 0.7, gate: 0.99, notes: prog(MY, MY_P, 16, (c, L) => oct(c.p, 1) + ':' + L) },
    { inst: 'bass', vol: 0.8, gate: 0.97, notes: prog(MY, MY_P, 16, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// frostbell（霜钟镇）：B 小调，72 bpm，3/4，20 小节（50 秒），无鼓
// 钟琴在每小节第一拍敲一次低音「大钟」（和弦根音叠八度）；长笛孤零零地唱，拨弦偶尔落下一粒雪。
// | Bm | Bm | G | G | Em | Em | F#sus4 F# | F# |
// | Bm | Bm | G | D | Em | G | F# | F# |
// | G | A | D | F# |
// =====================================================================
const FB = {
  Bm: C('F#3+B3+D4', 'B3', 'B1', 'F#2'),
  G: C('G3+B3+D4', 'G3', 'G1', 'D2'),
  Em: C('G3+B3+E4', 'E3', 'E2', 'B1'),
  'F#sus': C('F#3+B3+C#4', 'F#3', 'F#1', 'C#2'),
  'F#': C('F#3+A#3+C#4', 'F#3', 'F#1', 'C#2'),
  D: C('F#3+A3+D4', 'D4', 'D2', 'A1'),
  A: C('E3+A3+C#4', 'A3', 'A1', 'E2'),
};
const FB_P = [
  'Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#sus,F#', 'F#',
  'Bm', 'Bm', 'G', 'D', 'Em', 'G', 'F#', 'F#',
  'G', 'A', 'D', 'F#',
];
const FROST_MEL = [
  'F#5:8 D5:4', 'B4:8 C#5:2 D5:2', 'G5:8 F#5:2 E5:2', 'D5:12',
  'E5:4 G5:4 B5:4', 'G5:6 F#5:2 E5:4', 'B4:6 A#4:6', 'C#5:12',
  'F#5:8 D5:2 E5:2', 'F#5:4 B5:4 A5:4', 'B5:8 A5:2 G5:2', 'F#5:8 E5:2 D5:2',
  'E5:6 F#5:2 G5:4', 'D5:6 E5:2 G5:4', 'F#5:8 E5:4', 'A#4:12',
  'B4:4 D5:4 G5:4', 'A5:8 E5:4', 'F#5:6 E5:2 D5:4', 'C#5:8 A#4:4',
];
const frostbell = {
  bpm: 72,
  loop: true,
  master: 1.0,
  channels: [
    { inst: 'flute', vol: 1.0, gate: 0.95, notes: bars(FROST_MEL) },
    { inst: 'bell', vol: 0.9, notes: prog(FB, FB_P, 12, (c, L, i, j) => (j === 0 ? `${c.a}+${oct(c.a, 1)}:${L}` : `R:${L}`)) },
    { inst: 'pluck', vol: 0.5, notes: prog(FB, FB_P, 12, (c, L, i) => (L === 12 && i % 2 === 1 ? `R:6 ${oct(c.a, 2)}:2 R:4` : `R:${L}`)) },
    { inst: 'pad', vol: 1.1, gate: 0.98, notes: prog(FB, FB_P, 12, hold) },
    { inst: 'bass', vol: 0.75, gate: 0.97, notes: prog(FB, FB_P, 12, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// monastery（白棘雪原、霜冠修院）：升 C 小调，80 bpm，4/4，16 小节（48 秒）
// 弦乐长音 + 低音空五度，长笛在高音区冷冷地唱；钟琴偶尔一粒冰晶。G# 大三和弦（B# 导音）带来一丝刺骨。
// | C#m | A | F#m | G#sus4 G# | C#m | E | A | B |
// | A | E | F#m | C#m | A | F#m | G# | G# |
// =====================================================================
const MO = {
  'C#m': C('E3+G#3+C#4', 'G#5', 'C#2', 'G#1'),
  A: C('E3+A3+C#4', 'E6', 'A1', 'E2'),
  'F#m': C('F#3+A3+C#4', 'C#6', 'F#1', 'C#2'),
  'G#sus': C('G#3+C#4+D#4', 'D#6', 'G#1', 'D#2'),
  'G#': C('G#3+B#3+D#4', 'B#5', 'G#1', 'D#2'),
  E: C('E3+G#3+B3', 'B5', 'E2', 'B1'),
  B: C('F#3+B3+D#4', 'D#6', 'B1', 'F#2'),
};
const MO_P = ['C#m', 'A', 'F#m', 'G#sus,G#', 'C#m', 'E', 'A', 'B', 'A', 'E', 'F#m', 'C#m', 'A', 'F#m', 'G#', 'G#'];
const monastery = {
  bpm: 80,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 0.95, gate: 0.96,
      notes: bars([
        'G#5:8 E5:4 C#5:4', 'E5:6 D#5:2 C#5:8', 'C#6:6 B5:2 A5:8', 'C#6:8 B#5:8',
        'C#6:4 G#5:4 E5:8', 'B5:8 G#5:4 E5:4', 'C#6:6 B5:2 A5:4 E5:4', 'F#5:12 D#5:4',
        'E5:8 C#5:4 E5:4', 'G#5:8 B5:8', 'A5:6 G#5:2 F#5:8', 'E5:12 R:4',
        'E5:4 A5:4 C#6:8', 'C#6:6 B5:2 A5:4 F#5:4', 'B#5:8 G#5:4 D#5:4', 'G#5:12 R:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.4,
      notes: prog(MO, MO_P, 16, (c, L, i) => (L < 16 ? `R:4 ${c.a}:2 R:${L - 6}` : i % 2 === 0 ? `R:10 ${c.a}:2 R:4` : `R:6 ${c.a}:2 R:8`)),
    },
    { inst: 'strings', vol: 1.1, gate: 0.98, notes: prog(MO, MO_P, 16, hold) },
    { inst: 'pad', vol: 0.9, gate: 0.98, notes: prog(MO, MO_P, 16, (c, L) => `${oct(c.r, 1)}+${oct(c.f, 1)}:${L}`) },
    { inst: 'bass', vol: 0.7, gate: 0.97, notes: prog(MO, MO_P, 16, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// greycrown（灰冕主题：对峙、揭面、堕星战）：D 和声小调，96 bpm，4/4，20 小节（50 秒）
// 旋律开头就是洛温动机 A-E-C#-D：title 星灯动机 A-D-F#-E 的小调倒影（节奏 4-4-6-2 也和 title 一样），
// 落在 DmM7（D-F-A-C#）上——和 title 同主音、却是小调，像同一颗星的背面。
// A : | DmM7 | Bb | Gm | A | DmM7 | F | Gm | A |
// B : | Bb | C | Am | Dm | Gm | Dm/F | Bb | A |    （逐级上扬，高潮在 C#6）
// 尾 : | DmM7 | Bb | E° | A |
// 贝斯八分音符推进、军鼓带进行曲感，可兼作堕星灰冕的战斗曲。
// =====================================================================
const GC = {
  DmM7: C('D3+F3+A3+C#4', 'D4+F4+A4+C#5', 'D2', 'A1'),
  Dm: C('D3+F3+A3', 'D4+F4+A4', 'D2', 'A1'),
  'Dm/F': C('D3+F3+A3', 'D4+F4+A4', 'F1', 'A1'),
  Bb: C('D3+F3+Bb3', 'D4+F4+Bb4', 'Bb1', 'F2'),
  Gm: C('D3+G3+Bb3', 'D4+G4+Bb4', 'G1', 'D2'),
  A: C('E3+A3+C#4', 'C#4+E4+A4', 'A1', 'E2'),
  F: C('F3+A3+C4', 'C4+F4+A4', 'F1', 'C2'),
  C: C('E3+G3+C4', 'C4+E4+G4', 'C2', 'G1'),
  Am: C('E3+A3+C4', 'C4+E4+A4', 'A1', 'E2'),
  Edim: C('E3+G3+Bb3', 'E4+G4+Bb4', 'E2', 'Bb1'),
};
const GC_P = [
  'DmM7', 'Bb', 'Gm', 'A', 'DmM7', 'F', 'Gm', 'A',
  'Bb', 'C', 'Am', 'Dm', 'Gm', 'Dm/F', 'Bb', 'A',
  'DmM7', 'Bb', 'Edim', 'A',
];
const greycrown = {
  bpm: 96,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.85, gate: 0.9,
      notes: bars([
        'A5:4 E5:4 C#5:6 D5:2', 'D5:8 F5:4 Bb5:4', 'Bb5:6 A5:2 G5:4 D5:4', 'C#5:6 D5:2 E5:8',
        'A5:4 E5:4 C#5:6 D5:2', 'C6:8 A5:4 F5:4', 'Bb5:6 A5:2 G5:4 F5:4', 'E5:12 R:4',
        'F5:4 Bb5:4 D6:6 C6:2', 'C6:8 G5:4 E5:4', 'A5:6 G5:2 E5:4 C5:4', 'D5:4 F5:4 A5:8',
        'Bb5:6 A5:2 G5:4 Bb5:4', 'A5:6 G5:2 F5:4 D5:4', 'D6:6 C6:2 Bb5:4 F5:4', 'C#6:8 A5:4 E5:4',
        'D6:8 C#6:4 A5:4', 'Bb5:6 A5:2 F5:8', 'G5:6 F5:2 E5:4 D5:4', 'A4:8 C#5:4 E5:4',
      ]),
    },
    { inst: 'arp', vol: 0.55, gate: 0.6, notes: prog(GC, GC_P, 16, (c, L) => updown(c.a, L, 1)) },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: prog(GC, GC_P, 16, hold) },
    {
      inst: 'bass', vol: 0.8, gate: 0.7,
      notes: prog(GC, GC_P, 16, (c) => { const o = oct8(c.r); return `${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${c.r}:2 ${o}:2 ${c.f}:2 ${c.r}:2`; }),
    },
    {
      inst: 'drums', vol: 0.45,
      notes: bars(GC_P.map((_, i) => ([7, 15, 19].includes(i) ? 'K:2 T:2 T:2 T:2 S:2 S:2 T:1 T:1 S:2'
        : [0, 8, 16].includes(i) ? 'K+C:4 H:2 S:2 K:2 K:2 S:4' : 'K:4 H:2 S:2 K:2 K:2 S:4'))),
    },
  ],
};

// =====================================================================
// sorrow（揭秘之后、洛温之死）：G 小调，66 bpm，4/4，12 小节（约 43.6 秒）
// 长笛独奏 + pad。开头是洛温动机（D-A-F#-G，GmM7 上），中段经 Ab（bII）沉到最低，
// 第 9~10 小节 Eb -> Bb 向上打开，是悲伤里透出的一点暖光。
// | GmM7 | Eb | Cm | D | GmM7 | Eb | Ab | D |
// | Eb | Bb | Cm | D |
// =====================================================================
const SR = {
  GmM7: C('G3+Bb3+D4+F#4', '', 'G1', 'D2'),
  Eb: C('G3+Bb3+Eb4', '', 'Eb2', 'Bb1'),
  Cm: C('G3+C4+Eb4', '', 'C2', 'G1'),
  D: C('F#3+A3+D4', '', 'D2', 'A1'),
  Ab: C('Ab3+C4+Eb4', '', 'Ab1', 'Eb2'),
  Bb: C('F3+Bb3+D4', '', 'Bb1', 'F2'),
};
const SR_P = ['GmM7', 'Eb', 'Cm', 'D', 'GmM7', 'Eb', 'Ab', 'D', 'Eb', 'Bb', 'Cm', 'D'];
const sorrow = {
  bpm: 66,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.97,
      notes: bars([
        'D5:4 A4:4 F#4:6 G4:2', 'G4:8 Bb4:4 Eb5:4', 'Eb5:6 D5:2 C5:4 G4:4', 'F#4:4 A4:4 D5:8',
        'G5:4 D5:4 Bb4:6 A4:2', 'Bb4:6 C5:2 Eb5:8', 'C5:6 Bb4:2 Ab4:8', 'D5:6 C5:2 A4:8',
        'G5:6 F5:2 Eb5:8', 'D5:4 F5:4 Bb5:8', 'G5:6 F5:2 Eb5:4 C5:4', 'F#5:6 E5:2 D5:8',
      ]),
    },
    { inst: 'pad', vol: 1.2, gate: 0.98, notes: prog(SR, SR_P, 16, hold) },
    { inst: 'bass', vol: 0.65, gate: 0.95, notes: prog(SR, SR_P, 16, (c) => `${c.r}:8 ${c.f}:8`) },
  ],
};

// =====================================================================
// boss2（第 3~5 章 Boss 战）：F 小调，172 bpm，4/4，32 小节（约 44.7 秒）
// 比 boss 更厚：弦乐用四音和弦、sbass 八分音符推进、鼓加密。C 段转到 Ab 大调，
// 以星灯动机 Eb-Ab-C-Bb 打开一段反击的光，再被 Db-Eb-Gb-C 拉回 F 小调。
// 前奏: | Fm | Fm | Gb | C |                       （Gb = 那不勒斯 bII）
// A : | Fm | Db | Bbm | C | Fm | Db | Eb | C |
// B : | Db | Eb | Cm | Fm | Db | Eb | E°7 | C |
// C : | Ab | Fm | Db | Eb | Bbm | Eb | C | C7 |
// 尾 : | Db | Eb | Gb | C |
// =====================================================================
const B2 = {
  Fm: C('F3+Ab3+C4', 'F4+Ab4+C5', 'F1', 'C2'),
  Gb: C('Gb3+Bb3+Db4', 'Gb4+Bb4+Db5', 'Gb1', 'Db2'),
  C: C('E3+G3+C4', 'E4+G4+C5', 'C2', 'G1'),
  Db: C('F3+Ab3+Db4', 'F4+Ab4+Db5', 'Db2', 'Ab1'),
  Bbm: C('F3+Bb3+Db4', 'F4+Bb4+Db5', 'Bb1', 'F2'),
  Eb: C('G3+Bb3+Eb4', 'G4+Bb4+Eb5', 'Eb2', 'Bb1'),
  Cm: C('G3+C4+Eb4', 'G4+C5+Eb5', 'C2', 'G1'),
  Edim7: C('E3+G3+Bb3+Db4', 'E4+G4+Bb4+Db5', 'E2', 'Bb1'),
  Ab: C('Ab3+C4+Eb4', 'Ab4+C5+Eb5', 'Ab1', 'Eb2'),
  C7: C('E3+G3+Bb3+C4', 'E4+G4+Bb4+C5', 'C2', 'G1'),
};
const B2_P = [
  'Fm', 'Fm', 'Gb', 'C',
  'Fm', 'Db', 'Bbm', 'C', 'Fm', 'Db', 'Eb', 'C',
  'Db', 'Eb', 'Cm', 'Fm', 'Db', 'Eb', 'Edim7', 'C',
  'Ab', 'Fm', 'Db', 'Eb', 'Bbm', 'Eb', 'C', 'C7',
  'Db', 'Eb', 'Gb', 'C',
];
const B2_DRUM = 'K:2 H:2 S:2 K:1 K:1 K:2 H:2 S:2 H:1 H:1';
const B2_CRASH = 'K+C:2 H:2 S:2 K:1 K:1 K:2 H:2 S:2 H:1 H:1';
const B2_FILL = 'K:2 T:2 S:2 T:2 S:1 S:1 T:1 T:1 S:1 S:1 S:2';
const boss2 = {
  bpm: 172,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.85,
      notes: bars([
        'F4:2 C5:2 F5:2 G5:2 Ab5:4 G5:2 F5:2', 'C5:2 F5:2 Ab5:2 Bb5:2 C6:8', 'Db6:4 Bb5:4 Gb5:4 Db5:4', 'C6:4 G5:2 E5:2 C5:4 E5:4',
        'F5:6 G5:2 Ab5:4 C6:4', 'Db6:6 C6:2 Ab5:4 F5:4', 'Bb5:6 Ab5:2 F5:4 Db5:4', 'E5:4 G5:4 C6:6 Bb5:2',
        'Ab5:6 G5:2 F5:4 C5:4', 'F5:4 Ab5:4 Db6:8', 'Bb5:6 G5:2 Eb5:4 G5:4', 'E5:8 G5:4 Bb5:4',
        'F5:3 F5:1 Ab5:4 Db6:4 C6:4', 'Bb5:3 Bb5:1 G5:4 Eb5:4 G5:4', 'C6:3 C6:1 G5:4 Eb5:4 G5:4', 'Ab5:8 F5:4 C5:4',
        'Db5:2 F5:2 Ab5:2 C6:2 Db6:4 Ab5:4', 'Eb5:2 G5:2 Bb5:2 D6:2 Bb5:4 G5:4', 'Db6:4 Bb5:4 G5:4 E5:4', 'C6:8 G5:4 E5:4',
        'Eb5:4 Ab5:4 C6:6 Bb5:2', 'C6:8 Ab5:4 F5:4', 'F5:6 G5:2 Ab5:4 C6:4', 'Bb5:8 G5:4 Eb5:4',
        'Db6:6 C6:2 Bb5:4 F5:4', 'G5:6 Ab5:2 Bb5:4 Eb5:4', 'C6:6 Bb5:2 G5:4 E5:4', 'E5:4 G5:4 Bb5:4 C6:4',
        'Ab5:4 F5:4 Db5:4 F5:4', 'G5:4 Eb5:4 Bb4:4 Eb5:4', 'Bb5:4 Gb5:4 Db5:4 Gb5:4', 'C6:4 G5:4 E5:4 C5:4',
      ]),
    },
    { inst: 'arp', vol: 0.65, gate: 0.6, notes: prog(B2, B2_P, 16, (c, L) => updown(c.a, L, 1)) },
    { inst: 'strings', vol: 1.1, gate: 0.98, notes: prog(B2, B2_P, 16, hold) },
    {
      inst: 'sbass', vol: 1.8, gate: 0.7,
      notes: prog(B2, B2_P, 16, (c) => { const o = oct8(c.r); return `${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${o}:2`; }),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(B2_P.map((_, i) => ([3, 11, 19, 27, 31].includes(i) ? B2_FILL : [0, 4, 12, 20, 28].includes(i) ? B2_CRASH : B2_DRUM))),
    },
  ],
};

// =====================================================================
// capital（星冠城·废都）：A 小调，70 bpm，4/4，14 小节（48 秒），无鼓
// 长笛用二分、四分音符唱一首庄严的「灯冠院圣咏」，和声却全部换成小调与大七、九和弦，
// 圣咏还在、殿堂已塌；钟琴在弱拍上不规则地敲响，像无人照看的钟。
// | Am | Fmaj7 | Em7 | Am | Dm9 | Dm | Am | Em |
// | Em | Am | Dm | Am | Em7 | Am |
// =====================================================================
const CP = {
  Am: C('A3+C4+E4', 'A2+E3', 'A1', 'E2'),
  Fmaj7: C('F3+A3+C4+E4', 'F2+C3', 'F1', 'C2'),
  Em7: C('E3+G3+B3+D4', 'E2+B2', 'E2', 'B1'),
  Dm9: C('F3+C4+E4', 'D2+A2', 'D2', 'A1'),
  Dm: C('D3+F3+A3', 'D2+A2', 'D2', 'A1'),
  Em: C('E3+G3+B3', 'E2+B2', 'E2', 'B1'),
};
const CP_P = ['Am', 'Fmaj7', 'Em7', 'Am', 'Dm9', 'Dm', 'Am', 'Em', 'Em', 'Am', 'Dm', 'Am', 'Em7', 'Am'];
const capital = {
  bpm: 70,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.97,
      notes: bars([
        'A4:8 C5:4 B4:4', 'E5:6 D5:2 C5:8', 'D5:4 C5:4 B4:8', 'A4:16',
        'C5:8 D5:4 E5:4', 'F5:6 E5:2 D5:8', 'E5:4 D5:4 C5:4 B4:4', 'B4:16',
        'G5:8 E5:4 D5:4', 'C5:6 D5:2 E5:8', 'F5:8 D5:4 C5:4', 'E5:8 C5:4 B4:4',
        'D5:6 C5:2 B4:8', 'A4:12 R:4',
      ]),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: prog(CP, CP_P, 16, hold) },
    { inst: 'pad', vol: 1.0, gate: 0.98, notes: prog(CP, CP_P, 16, (c, L) => `${c.a}:${L}`) },
    { inst: 'bass', vol: 0.7, gate: 0.97, notes: prog(CP, CP_P, 16, (c, L) => `${c.r}:${L}`) },
    {
      inst: 'bell', vol: 0.6,
      notes: prog(CP, CP_P, 16, (c, L, i) => (i % 3 === 1 ? `R:4 ${oct(c.r, 2)}:12` : i % 3 === 2 ? `R:12 ${oct(c.f, 2)}:4` : `R:${L}`)),
    },
  ],
};

// =====================================================================
// tower（灯冠塔）：E 小调，92 bpm，4/4，16 小节（约 41.7 秒），无鼓
// 管风琴感：pad 与弦乐同一和弦叠八度，琶音十六分音符不停地翻滚，lead 只唱二分音符，贝斯踩踏板长音。
// | Em | Em | C | C | Am | B7 | Em | B |
// | Em | Em | F | F | Am | D#°7 | B | B7 |   （F = 那不勒斯，压迫感最重的地方）
// =====================================================================
const TW = {
  Em: C('E3+G3+B3', 'E4+G4+B4', 'E2', 'B1'),
  C: C('C3+E3+G3', 'C4+E4+G4', 'C2', 'G1'),
  Am: C('A2+C3+E3', 'A3+C4+E4', 'A1', 'E2'),
  B7: C('B2+D#3+F#3+A3', 'B3+D#4+F#4+A4', 'B1', 'F#2'),
  B: C('B2+D#3+F#3', 'B3+D#4+F#4', 'B1', 'F#2'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
  'D#dim7': C('D#3+F#3+A3+C4', 'D#4+F#4+A4+C5', 'D#2', 'A1'),
};
const TW_P = ['Em', 'Em', 'C', 'C', 'Am', 'B7', 'Em', 'B', 'Em', 'Em', 'F', 'F', 'Am', 'D#dim7', 'B', 'B7'];
const tower = {
  bpm: 92,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'lead', vol: 0.8, gate: 0.96,
      notes: bars([
        'B4:8 E5:8', 'G5:12 F#5:4', 'E5:8 G5:8', 'C6:12 B5:4',
        'A5:8 E5:8', 'D#5:8 F#5:4 A5:4', 'G5:8 E5:8', 'F#5:16',
        'E5:8 G5:8', 'B5:12 A5:4', 'C6:8 A5:8', 'F5:12 E5:4',
        'E5:8 C5:8', 'C5:8 A4:8', 'B4:8 D#5:8', 'F#5:8 A5:4 D#5:4',
      ]),
    },
    { inst: 'arp', vol: 0.6, gate: 0.7, notes: prog(TW, TW_P, 16, (c, L) => updown(c.a, L, 1)) },
    { inst: 'pad', vol: 1.1, gate: 0.99, notes: prog(TW, TW_P, 16, hold) },
    { inst: 'strings', vol: 0.9, gate: 0.99, notes: prog(TW, TW_P, 16, (c, L) => oct(c.p, 1) + ':' + L) },
    { inst: 'bass', vol: 0.9, gate: 0.98, notes: prog(TW, TW_P, 16, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// abyss（渊喉）：降 B 小调，84 bpm，4/4，16 小节（约 45.7 秒）
// 贝斯每小节半音下行 Bb-A-Ab-G-Gb-F-E-F（哀歌低音），上方和弦几乎不动，只靠低音改变颜色。
// lead2 很少出声；第 9 小节浮出洛温动机 F-C-A-Bb（BbmM7 上），像被吞没的人在深处回响。
// 鼓只剩零星的底鼓、嗵鼓和开镲噪声。
// | Bbm | F/A | Bbm/Ab | Gø7 | Gb | F | E°7 | F |  ×2（第二遍首小节换成 BbmM7）
// =====================================================================
const AB = {
  Bbm: C('Db3+F3+Bb3', '', 'Bb1', 'F2'),
  BbmM7: C('Db3+F3+A3+Bb3', '', 'Bb1', 'F2'),
  'F/A': C('C3+F3+A3', '', 'A1', 'E2'),
  'Bbm/Ab': C('Db3+F3+Bb3', '', 'Ab1', 'Eb2'),
  Gm7b5: C('Db3+F3+Bb3', '', 'G1', 'Db2'),
  Gb: C('Db3+Gb3+Bb3', '', 'Gb1', 'Db2'),
  F: C('C3+F3+A3', '', 'F1', 'C2'),
  Edim7: C('Db3+G3+Bb3', '', 'E1', 'Bb1'),
};
const AB_P = [
  'Bbm', 'F/A', 'Bbm/Ab', 'Gm7b5', 'Gb', 'F', 'Edim7', 'F',
  'BbmM7', 'F/A', 'Bbm/Ab', 'Gm7b5', 'Gb', 'F', 'Edim7', 'F',
];
const AB_DRUMS = ['K:12 O:4', 'R:6 H:2 R:4 T:4', 'K:8 R:8', 'R:4 O:4 T:2 T:2 R:4'];
const abyss = {
  bpm: 84,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead2', vol: 0.9, gate: 0.95,
      notes: bars([
        'R:16', 'R:8 C5:8', 'R:16', 'R:4 Db5:4 Bb4:8',
        'R:16', 'R:16', 'R:8 G4:8', 'A4:16',
        'F5:4 C5:4 A4:6 Bb4:2', 'C5:12 R:4', 'R:16', 'R:8 Db5:6 C5:2',
        'Bb4:16', 'R:16', 'R:16', 'R:8 A4:4 C5:4',
      ]),
    },
    { inst: 'pad', vol: 1.3, gate: 0.99, notes: prog(AB, AB_P, 16, hold) },
    { inst: 'strings', vol: 0.7, gate: 0.99, notes: prog(AB, AB_P, 16, (c, L) => oct(c.p, 1) + ':' + L) },
    { inst: 'bass', vol: 1.0, gate: 0.95, notes: prog(AB, AB_P, 16, (c) => `${c.r}:10 ${c.r}:2 ${c.r}:4`) },
    { inst: 'drums', vol: 0.35, notes: bars(AB_P.map((_, i) => AB_DRUMS[i % 4])) },
  ],
};

// =====================================================================
// final_boss（渊喉之主）：B 小调 -> D 大调 -> B 小调，180 bpm，4/4，40 小节（约 53.3 秒）
// 五声部全开（lead / arp / strings / sbass / drums）。
// 前奏: | Bm | Bm | C | F# |                         （C = 那不勒斯 bII）
// A : | Bm | G | Em | F# | Bm | G | C | F# |
// B : | G | A | F#m | Bm | Em | C | F# | F#7 |
// C（万灯）: | D | Gmaj7 | Bm | A | D | Gmaj7 | Em | A7 | G | A | Bm | D |
//   —— 转到关系大调 D（= title 的调），lead 原样唱出 title 的星灯动机 A-D-F#-E | F#-D-B，
//      琶音放慢升高八度、鼓改成开阔的半拍，象征万盏灯一起亮起；最后停在 D6 长音。
// D : | Bm | G | Em | F# | G | A | C | F# |         （回到决战，接回前奏）
// =====================================================================
const FX = {
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
  C: C('G3+C4+E4', 'C4+E4+G4', 'C2', 'G1'),
  'F#': C('F#3+A#3+C#4', 'A#3+C#4+F#4', 'F#1', 'C#2'),
  G: C('G3+B3+D4', 'B3+D4+G4', 'G1', 'D2'),
  Em: C('G3+B3+E4', 'B3+E4+G4', 'E2', 'B1'),
  A: C('A3+C#4+E4', 'C#4+E4+A4', 'A1', 'E2'),
  'F#m': C('F#3+A3+C#4', 'A3+C#4+F#4', 'F#1', 'C#2'),
  'F#7': C('F#3+A#3+C#4+E4', 'A#3+C#4+E4+F#4', 'F#1', 'C#2'),
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  Gmaj7: C('F#3+G3+B3+D4', 'B3+D4+F#4+G4', 'G1', 'D2'),
  A7: C('G3+A3+C#4+E4', 'C#4+E4+G4+A4', 'A1', 'E2'),
};
const FX_P = [
  'Bm', 'Bm', 'C', 'F#',
  'Bm', 'G', 'Em', 'F#', 'Bm', 'G', 'C', 'F#',
  'G', 'A', 'F#m', 'Bm', 'Em', 'C', 'F#', 'F#7',
  'D', 'Gmaj7', 'Bm', 'A', 'D', 'Gmaj7', 'Em', 'A7', 'G', 'A', 'Bm', 'D',
  'Bm', 'G', 'Em', 'F#', 'G', 'A', 'C', 'F#',
];
const FX_LIGHT = (i) => i >= 20 && i < 32; // 万灯段
const final_boss = {
  bpm: 180,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.86,
      notes: bars([
        'B4:2 F#5:2 B5:2 F#5:2 D6:4 C#6:2 B5:2', 'F#5:2 B5:2 F#5:2 D5:2 B4:8', 'C6:4 G5:4 E5:4 C5:4', 'C#6:4 A#5:4 F#5:4 C#5:4',
        'B5:6 A5:2 F#5:4 D5:4', 'G5:6 F#5:2 D5:4 B4:4', 'E5:4 G5:4 B5:6 A5:2', 'A#5:8 C#6:4 F#5:4',
        'D6:6 C#6:2 B5:4 F#5:4', 'B5:6 A5:2 G5:4 D5:4', 'C6:6 B5:2 G5:4 E5:4', 'F#5:4 A#5:4 C#6:8',
        'B5:3 B5:1 D6:4 B5:4 G5:4', 'A5:3 A5:1 C#6:4 A5:4 E5:4', 'F#5:3 F#5:1 A5:4 C#6:4 A5:4', 'B5:8 F#5:4 D5:4',
        'G5:6 F#5:2 E5:4 B4:4', 'E5:6 D5:2 C5:4 G5:4', 'F#5:4 C#6:4 A#5:4 F#5:4', 'E5:4 C#5:4 A#4:4 C#5:4',
        'A4:4 D5:4 F#5:6 E5:2', 'F#5:8 D5:4 B4:4', 'D5:6 E5:2 F#5:4 A5:4', 'E5:8 A5:4 C#6:4',
        'F#5:4 A5:4 D6:6 C#6:2', 'B5:8 G5:4 F#5:4', 'E5:6 G5:2 B5:4 A5:4', 'A5:8 G5:4 E5:4',
        'B5:6 A5:2 G5:4 D5:4', 'C#6:6 B5:2 A5:4 E5:4', 'B5:4 D6:4 F#5:4 B5:4', 'D6:16',
        'B4:2 F#5:2 B5:2 F#5:2 D6:4 C#6:2 B5:2', 'G5:2 D5:2 G5:2 B5:2 D6:4 B5:2 G5:2', 'E5:2 B4:2 E5:2 G5:2 B5:4 G5:2 E5:2', 'F#5:2 C#5:2 F#5:2 A#5:2 C#6:8',
        'D6:6 B5:2 G5:4 D5:4', 'C#6:6 A5:2 E5:4 A5:4', 'C6:4 G5:4 E5:4 G5:4', 'F#5:4 A#5:4 C#6:4 A#5:4',
      ]),
    },
    {
      inst: 'arp', vol: 0.6, gate: 0.6,
      notes: prog(FX, FX_P, 16, (c, L, i) => (FX_LIGHT(i) ? updown(oct(c.a, 1), L / 2, 2) : updown(c.a, L, 1))),
    },
    { inst: 'strings', vol: 1.1, gate: 0.98, notes: prog(FX, FX_P, 16, hold) },
    {
      inst: 'sbass', vol: 1.8, gate: 0.7,
      notes: prog(FX, FX_P, 16, (c, L, i) => {
        const o = oct8(c.r);
        return FX_LIGHT(i) ? `${c.r}:4 ${c.f}:4 ${o}:4 ${c.f}:4` : `${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${o}:2`;
      }),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(FX_P.map((_, i) => {
        if ([3, 11, 19, 39].includes(i)) return 'K:2 T:2 S:2 T:2 S:1 S:1 T:1 T:1 S:1 S:1 S:2';
        if (i === 31) return 'K+C:4 S:4 T:2 T:2 S:1 S:1 S:1 S:1';
        if (FX_LIGHT(i)) return i % 4 === 0 ? 'K+C:4 H:4 S:4 H:2 K:2' : 'K:4 H:4 S:4 H:2 K:2';
        return [0, 4, 12, 32].includes(i) ? 'K+C:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2' : 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
      })),
    },
  ],
};

// =====================================================================
// finale（万灯仪式、尾声）：降 E 大调，80 bpm，4/4，16 小节（48 秒）
// ending 的变奏，和声走向与 ending 相同（EC 表），声部逐段加入：
//   1~4 小节 钟琴琶音 + 弦乐（灯一盏盏亮起）
//   5~8 小节 长笛进入，以星灯动机 Bb-Eb-G-F 开口
//   9~12 小节 贝斯进入
//   13~16 小节 鼓进入，全奏；长笛原样唱出 ending 的最后四小节
// =====================================================================
const finale = {
  bpm: 80,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.95,
      notes: bars([
        'R:16', 'R:16', 'R:16', 'R:16',
        'Bb4:4 Eb5:4 G5:6 F5:2', 'Ab5:8 Eb5:4 C5:4', 'C5:6 Eb5:2 F5:4 Ab5:4', 'F5:8 D5:8',
        'Eb5:4 Ab5:4 C6:6 Bb5:2', 'Bb5:8 F5:4 D5:4', 'D6:6 C6:2 Bb5:4 G5:4', 'C6:8 G5:4 Eb5:4',
        'Ab5:6 G5:2 F5:4 C5:4', 'D5:4 F5:4 Bb5:8', 'C6:8 Ab5:4 Eb5:4', 'Eb5:8 D5:4 F5:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.55,
      notes: bars(EC.map((c) => {
        const h = c[1].split(';');
        return h.length > 1 ? arp(h[0], [0, 1, 2, 3], 2) + ' ' + arp(h[1], [0, 1, 2, 3], 2) : arp(h[0], [0, 1, 2, 3, 2, 1, 2, 1], 2);
      })),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: bars(EC.map((c) => (c[0].includes(':') ? c[0] : c[0] + ':16'))) },
    {
      inst: 'bass', vol: 0.8, gate: 0.85,
      notes: bars(EC.map((c, i) => (i < 4 ? 'R:16' : i < 8 ? `${c[2]}:16` : `${c[2]}:6 ${c[2]}:2 ${c[3]}:4 ${c[2]}:4`))),
    },
    {
      inst: 'drums', vol: 0.35,
      notes: bars(EC.map((c, i) => (i < 12 ? 'R:16' : i === 12 ? 'K+C:4 H:4 S:4 H:4' : i === 15 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:4 H:4 S:4 H:4'))),
    },
  ],
};

// =====================================================================
// credits（制作人员表）：96 bpm，4/4，20 小节（50 秒），循环
// 串烧：前奏（title 星灯动机，D）-> port 开头 4 小节（D 混合利底亚）-> oasis 开头 4 小节（E 弗里几亚）
//      -> frostbell 开头 4 小节（B 小调，改成 4/4，钟琴接旋律）-> village 开头 4 小节（G 大调，改成 4/4）
//      -> 尾声 G-A 转回 D，接回前奏。
// （STORY 建议约 90 秒，这里按「每首 60 秒以内」的实时合成限制压到 50 秒循环。）
// =====================================================================
const CR = {
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  A: C('E3+A3+C#4', 'A3+C#4+E4', 'A1', 'E2'),
  C: C('E3+G3+C4', 'G3+C4+E4', 'C2', 'G1'),
  G: C('D3+G3+B3', 'G3+B3+D4', 'G1', 'D2'),
  Em: C('E3+G3+B3', 'E4+G4+B4', 'E2', 'B1'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
};
const CR_P = ['D', 'A', 'D', 'C', 'G', 'D', 'Em', 'F', 'Em', 'F', 'Bm', 'Bm', 'G', 'G', 'G', 'G', 'C', 'G', 'G', 'A'];
const CR_SEC = (i) => (i < 2 ? 'intro' : i < 6 ? 'port' : i < 10 ? 'oasis' : i < 14 ? 'frost' : i < 18 ? 'village' : 'outro');
const credits = {
  bpm: 96,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.85, gate: 0.88,
      notes: bars([
        'A4:4 D5:4 F#5:6 E5:2', 'E5:12 R:4',
        ...PORT_MEL.slice(0, 4),
        ...OASIS_MEL.slice(0, 4),
        'R:16', 'R:16', 'R:16', 'R:16',
        'D5:12 B4:2 C5:2', 'D5:4 G4:4 B4:8', 'E5:12 D5:2 C5:2', 'D5:8 B4:8',
        'B4:4 D5:4 G5:6 F#5:2', 'E5:8 C#5:4 A4:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.8,
      notes: prog(CR, CR_P, 16, (c, L, i) => {
        if (CR_SEC(i) === 'frost') return ['F#5:12 D5:4', 'B4:12 C#5:2 D5:2', 'G5:12 F#5:2 E5:2', 'D5:16'][i - 10];
        const t = c.a.split('+').map((n) => oct(n, 1));
        return `R:4 ${t[2]}:2 R:6 ${t[1]}:2 R:2`;
      }),
    },
    {
      inst: 'pluck', vol: 0.85,
      notes: prog(CR, CR_P, 16, (c, L, i) => {
        const s = CR_SEC(i);
        if (s === 'oasis') return `${c.a}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2 ${nth(c, 0)}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2`;
        if (s === 'frost') return `${c.a}:4 R:12`;
        if (s === 'village') return `R:4 ${c.a}:4 R:4 ${c.a}:4`;
        return times(`R:2 ${c.a}:2`, 4).join(' ');
      }),
    },
    {
      inst: 'bass', vol: 0.8, gate: 0.8,
      notes: prog(CR, CR_P, 16, (c, L, i) => {
        const s = CR_SEC(i);
        if (s === 'oasis') return `${c.r}:3 ${c.r}:3 ${c.f}:2 ${c.r}:3 ${c.r}:3 ${oct8(c.r)}:2`;
        if (s === 'frost') return `${c.r}:16`;
        return `${c.r}:4 ${c.f}:4 ${c.r}:4 ${c.f}:4`;
      }),
    },
    {
      inst: 'drums', vol: 0.35,
      notes: bars(CR_P.map((_, i) => {
        const s = CR_SEC(i);
        if (s === 'oasis') return i === 9 ? OA_FILL : OA_DRUM;
        if (s === 'frost') return 'R:16';
        if (s === 'port') return 'K:4 H:4 K:4 H:2 H:2';
        return i === 19 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:4 H:4 S:4 H:4';
      })),
    },
  ],
};

module.exports = {
  title, village, field, cave, battle, boss, victory, tension, ending,
  world, sail, port, academy, marsh, eileen,
  oasis, ruins, mystery, frostbell, monastery, greycrown, sorrow,
  boss2, capital, tower, abyss, final_boss, finale, credits,
};

// ---- 开箱抽奖：欢快、跳跃、带期待感（Leader 追加，原创） ----
module.exports.lottery = {
  bpm: 150,
  loop: true,
  master: 0.9,
  channels: [
    { inst: 'lead', notes: 'C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:2 G5:2 | A5:2 F5:2 A5:2 C6:2 B5:2 A5:2 G5:4 | F5:2 A5:2 C6:2 F6:2 E6:2 C6:2 A5:2 C6:2 | D6:2 B5:2 G5:2 B5:2 D6:4 G5:4 | C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:2 G5:2 | A5:2 F5:2 A5:2 C6:2 B5:2 A5:2 G5:4 | F5:2 A5:2 C6:2 F6:2 E6:2 C6:2 A5:2 C6:2 | D6:2 E6:2 D6:2 B5:2 C6:8', vol: 0.9, gate: 0.7 },
    { inst: 'sbass', notes: 'C3:2 C4:2 G2:2 C4:2 C3:2 C4:2 G2:2 C4:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | G2:2 G3:2 D3:2 G3:2 G2:2 G3:2 D3:2 G3:2 | C3:2 C4:2 G2:2 C4:2 C3:2 C4:2 G2:2 C4:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | G2:2 G3:2 D3:2 G3:2 C3:4 G2:4', vol: 1.1 },
    { inst: 'pad', notes: 'C4+E4+G4:16 | F4+A4+C5:16 | F4+A4+C5:16 | G4+B4+D5:16 | C4+E4+G4:16 | F4+A4+C5:16 | F4+A4+C5:16 | G4+B4+D5:8 C4+E4+G4:8', vol: 0.8 },
    { inst: 'drums', notes: 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 S:1 S:1 S:2 S:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K+C:2 H:2 S:2 H:2 S:1 S:1 S:1 S:1 S:2 S:2', vol: 0.8 },
  ],
};

};
__mods["js/data/scripts.js"]=function(module,exports,require){
// 《晨灯物语》事件脚本。指令集见 docs/DATA_SPEC.md。
// 主要 flag：
//   intro_done   开场结束（米拉入队）
//   elder_gift   村长给过盘缠
//   bran_joined  布兰入队
//   met_tobin    在 B2 找到托宾（之后出现在旅店）
//   golem_down   击败岩心魔像
//   greycrown_gone 灰冕离开
//   got_shard    拿到星核碎片（村长出现在广场）
//   lamp_lit     星灯重燃

module.exports = {
  // ================================================================
  // 开场（start.script，在守灯人的家自动执行）
  // ================================================================
  intro: [
    ['wait', 30],
    ['say', 'sys', '——那一夜，晨风村的星灯熄灭了。'],
    ['say', 'sys', '没有风，也没有人碰过它。\n灯里的光，就那样一点一点地暗了下去。'],
    ['wait', 20],
    ['say', 'keeper', '……咳、咳。塞拉斯……灯呢？\n灯，还亮着吗……'],
    ['say', 'silas', '别说话了，老爹。灯的事交给我。'],
    ['say', 'elder', '我刚去看过。灯芯里的星核……碎了。\n是从里面碎开的。'],
    ['say', 'mira', '格林爷爷从昨夜起就一直发烧。\n修女长说，这不是普通的病。'],
    ['say', 'keeper', '守灯人守了一辈子灯……\n灯一灭，人也就跟着灭了。'],
    ['say', 'silas', '那就把灯点回来。\n村长，要怎么做？'],
    ['say', 'elder', '北边的回音洞窟深处，\n埋着很久以前从天上落下的星核。'],
    ['say', 'elder', '取一块碎片回来，就能重燃星灯。\n可灯一灭，原野上的魔物也就不怕了。'],
    ['say', 'elder', '孩子，这一趟不是去山里采蘑菇。'],
    ['say', 'silas', '我是守灯人的儿子。\n这件事本来就该我去。'],
    ['say', 'mira', '——那我也去。'],
    ['say', 'silas', '米拉？不行，外面太危险——'],
    ['say', 'mira', '你砍得倒魔物，可治不好伤口。\n我已经跟修女长说过了。'],
    ['say', 'mira', '……而且，格林爷爷也是我的家人。'],
    ['say', 'keeper', '呵……塞拉斯，你争不过她的。\n从小到大，一次也没赢过。'],
    ['say', 'silas', '……老爹！'],
    ['say', 'elder', '好。两个人一起，我也放心些。\n出发前到我家来一趟，我有东西给你们。'],
    ['hide', 'elder_h'],
    ['hide', 'mira_h'],
    ['join', 'mira'],
    ['notice', '米拉加入了队伍！'],
    ['set', 'intro_done'],
    ['say', 'sys', '村子北口通往原野，原野尽头就是回音洞窟。\n商店和旅店都在村子里。'],
  ],

  // ================================================================
  // 晨风村
  // ================================================================
  talk_keeper: [
    ['if', 'got_shard', 'keeper_after'],
    ['say', 'keeper', '……塞拉斯，剑握稳。\n别学我年轻时那样，只顾往前冲。'],
    ['say', 'keeper', '米拉，那小子……就拜托你了。'],
  ],
  keeper_after: [
    ['say', 'keeper', '回来了啊……\n去广场吧，灯在等你。'],
  ],
  home_shelf: [
    ['say', 'sys', '柜子上摆着火镰和一壶灯油。\n老格林每天傍晚都要把它们擦一遍。'],
  ],

  talk_elder: [
    ['if', 'elder_gift', 'elder_again'],
    ['say', 'elder', '来了。这是村里凑出来的一点盘缠，\n还有几把疗伤草。'],
    ['gold', 150],
    ['item', 'herb', 3],
    ['say', 'elder', '去武器店换把好剑，再买些药。\n别省这个钱。'],
    ['say', 'mira', '谢谢村长。我们一定把光带回来。'],
    ['set', 'elder_gift'],
  ],
  elder_again: [
    ['if', 'bran_joined', 'elder_bran'],
    ['say', 'elder', '回音洞窟就在村子正北。\n累了就回来住一晚，旅店我打过招呼了。'],
  ],
  elder_bran: [
    ['say', 'elder', '这位矮人师傅是……？\n哦，帮手啊！晨风村欠您一份情。'],
    ['say', 'bran', '哈，先别急着谢。\n活儿还没干完呢。'],
  ],
  elder_desk: [
    ['say', 'sys', '桌上摊着一张旧地图。\n北边山脚下画着一个圈——回音洞窟。'],
  ],

  talk_nun: [
    ['say', 'nun', '愿星光护佑你们。\n来，让我为你们祈祷。'],
    ['heal'],
    ['say', 'sys', '全员的体力和魔力都恢复了。'],
    ['ifnot', 'bran_joined', 'nun_mira'],
  ],
  nun_mira: [
    ['say', 'nun', '米拉，你学的祷文不是为了待在祭坛前的。\n去吧。'],
    ['say', 'mira', '……是，修女长。'],
  ],
  church_altar: [
    ['say', 'sys', '祭坛上供着一只星形的小烛台。\n烛火很稳，没有被风吹动。'],
  ],
  talk_vf_pray: [
    ['say', 'villager_f', '我男人每晚都在原野上放羊……\n灯灭以后，我就只能在这儿祈祷了。'],
  ],

  shop_items: [
    ['say', 'merchant', '欢迎。灯灭以后，药草倒是卖得飞快。\n……这可不是什么值得高兴的事。'],
    ['shop', 'village_items'],
  ],
  shop_arms: [
    ['if', 'bran_joined', 'shop_arms_bran'],
    ['say', 'smith', '要去原野？手里得有把像样的家伙。'],
    ['shop', 'village_arms'],
  ],
  shop_arms_bran: [
    ['say', 'smith', '这位是……同行？'],
    ['say', 'bran', '火候不错，就是淬得急了点。\n凑合能用。'],
    ['say', 'smith', '……你买不买？'],
    ['shop', 'village_arms'],
  ],

  inn: [
    ['say', 'innkeeper', '旅途辛苦了。住一晚二十金币，\n热汤和被褥都给你们备着。'],
    ['inn', 20],
  ],
  talk_tobin_inn: [
    ['say', 'apprentice', '师父！你们回来了！\n我就知道那块大石头拦不住您！'],
    ['say', 'bran', '少拍马屁。明天起，炉子你一个人烧。'],
  ],

  lamp_check: [
    ['if', 'lamp_lit', 'lamp_glow'],
    ['if', 'got_shard', 'relight'],
    ['say', 'sys', '熄灭的星灯。\n灯罩里只剩一捧灰白色的碎屑。'],
  ],
  lamp_glow: [
    ['say', 'sys', '星灯静静地亮着。'],
  ],
  sign_plaza: [
    ['say', 'sys', '「晨风村广场」\n星灯长明，晨风长存。'],
  ],
  sign_north: [
    ['say', 'sys', '「北：晨风原野　回音洞窟」'],
  ],
  well: [
    ['say', 'sys', '井水很凉。\n水面上倒映着熄灭的星灯。'],
  ],

  talk_vm_plaza: [
    ['if', 'got_shard', 'vm_plaza_after'],
    ['say', 'villager_m', '我在这灯底下站了四十年，\n头一回见它黑着。'],
  ],
  vm_plaza_after: [
    ['say', 'villager_m', '那是……星核？\n快，快放进灯里去！'],
  ],
  talk_vf_road: [
    ['say', 'villager_f', '昨晚有狼一直嚎到天亮。\n以前它们可从来不敢靠近村子的。'],
  ],
  talk_vm_pond: [
    ['say', 'villager_m', '原野上那些黏糊糊的苔泥团怕火。\n拿火把一燎就缩成一团。'],
  ],
  talk_kid_a: [
    ['say', 'child', '塞拉斯哥哥要去打怪物吗？\n带我去！我会扔石头！'],
    ['say', 'silas', '等你长到井沿那么高再说。'],
  ],
  talk_kid_b: [
    ['say', 'child', '妈妈说，晚上不许出门。\n灯不亮，影子里会有东西。'],
  ],
  talk_vf_inn: [
    ['say', 'villager_f', '回音洞窟？听说在里面说话，\n会有别人的声音回答你。……我才不去。'],
  ],

  // ================================================================
  // 原野
  // ================================================================
  field_tutorial: [
    ['say', 'mira', '这就是原野……\n比站在村口看的时候，大多了。'],
    ['say', 'silas', '魔物随时会扑上来。\n我在前面，你跟紧。'],
    ['tip', 'ATB 槽蓄满的角色才能行动。打开技能、物品等子菜单时，所有人的时间都会暂停。'],
    ['tip', '点击「自动」，全员会自动使用普通攻击，再点一次取消。适合清理杂兵。'],
    ['say', 'mira', '受伤了就叫我。\n打不过的话……就先逃，好吗？'],
  ],
  // 过桥进入原野北半边时（STORY 第 9 节 4 号）
  field_poison_tip: [
    ['say', 'mira', '那边的蘑菇在冒紫烟……\n小心，好像有毒。'],
    ['tip', '中毒后每次行动前都会损失体力，战斗结束后也不会自愈。用解毒草或米拉的「净化」解除。'],
  ],
  sign_road: [
    ['say', 'sys', '「↑ 回音洞窟　　↓ 晨风村」'],
  ],

  // ================================================================
  // 回音洞窟 B1
  // ================================================================
  cave1_enter: [
    ['say', 'silas', '喂——！'],
    ['wait', 30],
    ['say', 'sys', '……喂——……喂——……'],
    ['say', 'mira', '塞、塞拉斯！别乱喊！'],
    ['say', 'silas', '……抱歉。就是想听听。'],
    ['tip', '发光的存档点：调查即可存档，并完全恢复全员。'],
  ],

  bran_meet: [
    ['if', 'bran_joined', 'bran_idle'],
    ['shake', 20],
    ['say', 'bran', '来啊，骨头架子！\n一个一个上，还是一起上？！'],
    ['say', 'mira', '塞拉斯，前面有人被魔物围住了！'],
    ['say', 'silas', '是矮人？……管他是谁，先救人！'],
    ['say', 'bran', '小子，你们打哪儿冒出来的？\n——算了，帮把手！回头请你们喝酒！'],
    ['join', 'bran'],
    ['notice', '布兰加入了队伍！'],
    ['battle', 'bran_ambush'],
    ['say', 'bran', '呼……好身手。\n我叫布兰，走到哪儿打铁打到哪儿。'],
    ['say', 'silas', '我是塞拉斯，她是米拉。\n我们从晨风村来，要找星核碎片。'],
    ['say', 'bran', '星核？……哼，这洞最近邪门得很。\n魔物一夜之间多了好几倍。'],
    ['say', 'bran', '我徒弟托宾半个月前进洞采矿，\n再也没出来。'],
    ['say', 'bran', '我一路找到这层，\n就被这帮东西堵在这儿了。'],
    ['say', 'mira', '那我们一起往下走吧。\n多一个人，就多一分照应。'],
    ['say', 'bran', '哈！好姑娘。\n那我这把斧子，就借给你们了。'],
    ['set', 'bran_joined'],
    ['hide', 'bran_npc'],
  ],
  bran_idle: [
    ['say', 'bran', '发什么呆？往下走。'],
  ],

  // ================================================================
  // 回音洞窟 B2
  // ================================================================
  tobin_found: [
    ['say', 'apprentice', '师……师父？！'],
    ['say', 'bran', '托宾！你这小兔崽子，还活着！'],
    ['say', 'apprentice', '我在这儿躲了好多天……\n里面那个大石头人，原本是不会动的。'],
    ['say', 'apprentice', '后来来了个穿黑袍的人，\n往它胸口里按进一块黑色的石头。'],
    ['say', 'apprentice', '然后它就……疯了。\n见什么砸什么。'],
    ['say', 'mira', '黑色的石头……'],
    ['say', 'bran', '听着。沿原路回去，\n到晨风村的旅店等我。路上别停。'],
    ['say', 'apprentice', '可是师父——'],
    ['say', 'bran', '去！'],
    ['say', 'apprentice', '……是！这个给你们，\n是我攒下来的灵露。师父千万小心！'],
    ['item', 'ether_drop', 2],
    ['set', 'met_tobin'],
    ['hide', 'tobin'],
    ['say', 'bran', '……臭小子。'],
  ],

  pre_boss: [
    ['say', 'mira', '前面……空气好沉。'],
    ['say', 'bran', '石头在哭。\n我打了三十年铁，没听过这种声音。'],
    ['say', 'silas', '……走吧。灯还在等我们。'],
  ],

  boss_event: [
    ['if', 'golem_down', 'greycrown_talk'],
    ['bgm', 'tension'],
    ['shake', 30],
    ['say', 'greycrown', '……比我预想的来得快。'],
    ['say', 'silas', '你是谁？\n这里的魔物，是你搞出来的？'],
    ['say', 'greycrown', '守护者守着不该守的东西。\n我只是让它换了个主人。'],
    ['say', 'greycrown', '醒来吧，岩心。'],
    ['flash', '#6040a0'],
    ['shake', 60],
    ['say', 'golem', '——嗡嗡嗡嗡嗡嗡——！！'],
    ['say', 'bran', '这块头……！都给我站稳了！'],
    ['say', 'mira', '它胸口那块黑石头——\n就是托宾说的东西！'],
    ['battle', 'boss_golem'],
    ['set', 'golem_down'],
    ['goto', 'greycrown_talk'],
  ],

  greycrown_talk: [
    ['bgm', 'tension'],
    ['say', 'sys', '魔像胸口的黑色晶石碎裂了。\n一块淡金色的碎片滚落在地。'],
    ['say', 'greycrown', '有意思。被腐化的守护者，\n居然会输给几个乡下孩子。'],
    ['say', 'silas', '那是晨风村的星核。\n交出来！'],
    ['say', 'greycrown', '星核从不属于任何村子。\n它们只是暂时……寄放在你们手里。'],
    ['flash', '#ffffff'],
    ['say', 'sys', '黑影一闪——\n碎片在半空中断成了两截。'],
    ['say', 'greycrown', '一半留给你们。\n就当是给守护者的祭品。'],
    ['say', 'mira', '你熄灭那些灯，\n知道会害死多少人吗？'],
    ['say', 'greycrown', '我知道的，比你们清楚得多。\n所以才必须有人去做。'],
    ['say', 'greycrown', '人们叫我「灰冕」。\n下一盏灯熄灭时，你们会再听到这个名字。'],
    ['fadeout'],
    ['hide', 'greycrown'],
    ['set', 'greycrown_gone'],
    ['wait', 30],
    ['bgm', 'cave'],
    ['fadein'],
    ['say', 'bran', '……走了。\n连个脚步声都没留下。'],
    ['say', 'silas', '可恶……！'],
    ['say', 'mira', '塞拉斯。先回村吧。\n半块碎片，也能让灯亮起来。'],
    ['item', 'star_shard', 1],
    ['set', 'got_shard'],
    ['notice', '回到晨风村，在广场点亮星灯吧。'],
    ['warp', 'village', 15, 11, 'up'],
  ],

  // ================================================================
  // 结局：重燃星灯（调查星灯或与广场上的村长对话）
  // ================================================================
  relight: [
    ['say', 'elder', '回来了……你们真的回来了！'],
    ['say', 'silas', '只拿回一半。剩下的，\n被一个叫灰冕的家伙抢走了。'],
    ['say', 'elder', '灰冕……东边镇子逃来的人，\n也提起过这个名字。'],
    ['say', 'mira', '一半……也够吗？'],
    ['say', 'bran', '星核这东西，碎了也还是星核。\n放进去试试。'],
    ['say', 'sys', '塞拉斯把星核碎片放进了灯芯。'],
    ['item', 'star_shard', -1],
    ['wait', 30],
    ['flash', '#fff2b0'],
    ['tile', 15, 10, 'l'],
    ['set', 'lamp_lit'],
    ['bgm', 'ending'],
    ['wait', 30],
    ['say', 'sys', '……淡金色的光从灯罩里溢出来，\n慢慢漫过了整个广场。'],
    ['say', 'mira', '亮了……！'],
    ['say', 'elder', '是暖的。\n和从前一模一样。'],
    ['say', 'silas', '老爹的烧……应该也会退了吧。'],
    ['say', 'bran', '光只有一半，撑不了太久。\n灰冕拿走的那一半，迟早得要回来。'],
    ['say', 'silas', '嗯。下一次，\n我不会再让他走掉。'],
    ['say', 'mira', '是「我们」。'],
    ['wait', 40],
    ['fadeout'],
    // 接第二章（js/data/chapters/ch2.js）
    ['goto', 'c2_start'],
  ],
};

};
__mods["js/data/sprites.js"]=function(module,exports,require){
// 《晨灯物语》像素美术数据（原创）
// Sprite = { pal: { 'a':'#rrggbb', ... }, px: ['....', ...] }，'.' 为透明，每行长度一致。
// 纯数据模块：下面的辅助函数只在加载时做字符串拼接/镜像/叠加，不依赖任何平台 API。
'use strict';

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------
function S(pal, px) { return { pal: pal, px: px }; }
function merge() { // 合并多个调色板
  var o = {};
  for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) o[k] = arguments[i][k];
  return o;
}
// 叠加：layer 中非 '.' 的像素覆盖 base，(dx,dy) 为偏移
function over(base, layer, dx, dy) {
  dx = dx || 0; dy = dy || 0;
  var out = base.map(function (r) { return r.split(''); });
  for (var y = 0; y < layer.length; y++) {
    var ty = y + dy;
    if (ty < 0 || ty >= out.length) continue;
    for (var x = 0; x < layer[y].length; x++) {
      var tx = x + dx, ch = layer[y][x];
      if (ch === '.' || ch === ' ' || tx < 0 || tx >= out[ty].length) continue;
      out[ty][tx] = ch;
    }
  }
  return out.map(function (r) { return r.join(''); });
}
function blank(w, h) { var r = new Array(w + 1).join('.'); var a = []; for (var i = 0; i < h; i++) a.push(r); return a; }
function fill(w, h, ch) { var r = new Array(w + 1).join(ch); var a = []; for (var i = 0; i < h; i++) a.push(r); return a; }
// 循环平移（保持无缝平铺）
function roll(px, dx, dy) {
  var h = px.length, w = px[0].length, out = [];
  for (var y = 0; y < h; y++) {
    var r = px[((y - dy) % h + h) % h], s = '';
    for (var x = 0; x < w; x++) s += r[((x - dx) % w + w) % w];
    out.push(s);
  }
  return out;
}
function clear(px, chars) { // 把指定字符变透明
  return px.map(function (r) { return r.replace(/./g, function (c) { return chars.indexOf(c) >= 0 ? '.' : c; }); });
}
function mirror(px) { return px.map(function (r) { return r.split('').reverse().join(''); }); }
// 字符替换
function swap(px, map) {
  return px.map(function (r) { return r.replace(/./g, function (c) { return map[c] !== undefined ? map[c] : c; }); });
}

// ---------------------------------------------------------------------------
// TILES 16x16（不透明）
// ---------------------------------------------------------------------------
var P_GRASS = { g: '#5cae3e', d: '#3f8c2e', l: '#8ed457', k: '#2c6a26' };

var GRASS = [
  'gggggggggggggggg',
  'gggggggggggglggg',
  'ggglgggggggldggg',
  'ggldggggggggdggg',
  'gggdgggggggggggg',
  'gggggggglggggggg',
  'gggggggldggggggg',
  'gggggggg dgggggg'.replace(' ', 'g'),
  'gggggggggggggggg',
  'glggggggggggglgg',
  'gdggggggggggldgg',
  'gggggglggggggdgg',
  'gggggldggggggggg',
  'ggggggdggggggggg',
  'gggggggggglggggg',
  'gggggggggggdgggg',
];
var GRASS2 = [
  'gggdgggggggggggg',
  'ggldlgggggdgggdg',
  'gldkdggggldlgldl',
  'ggdggggggdkdggdg',
  'gggggggggggggggg',
  'gggggdggggggggggg'.slice(0, 16),
  'ggggldlggggggdgg',
  'gggldkdgggggldlg',
  'ggggdggggggldkdg',
  'gggggggggggggdgg',
  'gdggggggdggggggg',
  'ldlgggggldlggggg',
  'dkdlggggdkdggdgg',
  'gdggggggggdgldlg',
  'gggggggggggldkdg',
  'ggggggggggggdggg',
];
var P_FLOWER = merge(P_GRASS, { w: '#fff6e0', p: '#f070a0', y: '#ffd040' });
var FLOWERS = over(GRASS, [
  '................',
  '..w.............',
  '.wyw.......p....',
  '..w.......pyp...',
  '...........p....',
  '................',
  '.....p..........',
  '....pyp.....w...',
  '.....p.....wyw..',
  '............w...',
  '................',
  '..w.............',
  '.wyw......p.....',
  '..w......pyp....',
  '..........p.....',
  '................',
]);

var P_TREE = merge(P_GRASS, { o: '#173f1c', t: '#2e7d36', L: '#4fa844', u: '#7cc95a', b: '#7a4a26', B: '#4a2c16' });
var TREE = [
  'gggggooooooggggg',
  'gggootLLLLttoogg',
  'ggotLLuuLLLttogg',
  'gotLLuuLLLLtttog',
  'gotLuuLLLtLLttog',
  'otLLLLLttLuLtttO'.replace('O', 'o'),
  'otLLLttLLLLLttto',
  'ottLLLtLuLLttLto',
  'otttttLLLLttLtto',
  'ottLLtttttttttto',
  'gottLtttottttoog',
  'ggoootttotttoogg',
  'ggdggooBbbooddgg',
  'gggggdoBbbodgggg',
  'ggggddoBbBbodggg',
  'gggddoBBoBBoodgg',
];

var P_WATER = { w: '#3a78d4', W: '#2c5cae', l: '#78b4f0', h: '#d0ecff' };
var WATER = [
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwlhhlwwwwwwwww',
  'wwWwwwwWwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwlhhlww',
  'wwwwwwwwwWwwwwWw',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwlhlwwwwwwww',
  'wwwwWwwwWwwwwwww',
  'wwwwwwwwwwwwwwww',
  'hlwwwwwwwwwwwwlh',
  'wwWwwwwwwwwwwWww',
  'wwwwwwwwwwwwwwww',
];
var WATER2 = roll(WATER, 4, 1);

var P_SAND = { s: '#e8cf8e', S: '#c9a862', l: '#f7e7b5', d: '#a88848' };
var SAND = [
  'ssssssssssssssss',
  'sssSsssssslsssss',
  'ssssssssssssssss',
  'slsssssSssssssSs',
  'ssssssssssssssss',
  'sssssssssssdssss',
  'ssSssssslsssssss',
  'ssssssssssssssls',
  'ssssslssssssssss',
  'ssssssssssSsssss',
  'sdssssssssssssss',
  'sssssssSssssslss',
  'ssslssssssssssss',
  'sssssssssssssSss',
  'ssssssssslssssss',
  'sSssssssssssssss',
];

var P_PATH = { p: '#c79a5e', P: '#a3763f', l: '#e0bb80', d: '#86592c' };
var PATH = [
  'pppppppppppppppp',
  'ppppPpppppppplpp',
  'pplpdpppppppPdpp',
  'pppppppppppppppp',
  'pppppppplppppppp',
  'ppPpppppPdpppppp',
  'pppppppppppppPpp',
  'plppppppppppppPp',
  'pPdppppppplppppp',
  'pppppppppPdppppp',
  'pppppPpppppppppp',
  'pppplpPpppppplpp',
  'pppppPdpppppPdpp',
  'pppppppppppppppp',
  'ppPppppplppppppp',
  'pppppppPdppppPpp',
];

var P_MOUNT = merge(P_GRASS, { o: '#3b2a1e', m: '#9c7a56', M: '#6c5038', l: '#cdac7c', w: '#f4f0e6' });
var MOUNTAIN = [
  'gggggggoogggggggg'.slice(0, 16),
  'ggggggowwogggggg',
  'gggggowwlMoggggg',
  'gggggowlmMoggggg',
  'ggggollmmMMogggg',
  'ggggolmlmMMogggg',
  'gggollmmmMMMoggg',
  'gggolmmlmmMMoggg',
  'ggollmmmlMMMMogg',
  'ggolmlmmmMmMMogg',
  'gollmmmmmlMMMMog',
  'golmmlmmmmMMMMog',
  'ollmmmmlmmMmMMMo',
  'olmmmmmmmmMMMMMo',
  'doooooooooooooood'.slice(0, 16),
  'gddggggggggggddg',
];

var P_BRIDGE = merge(P_WATER, { o: '#3a2412', b: '#b07a44', B: '#7c4e26', l: '#d6a266' });
var BRIDGE = [
  'wwwwwwwwwwwwwwww',
  'oooooooooooooooo',
  'llllllllllllllll',
  'BBBBBBBBBBBBBBBB',
  'blbbobbbbobblbbo',
  'bbbbobblbobbbbbo',
  'bbBbobbbbobbbBbo',
  'bbbbobbbbobbbbbo',
  'blbbobBbbobblbbo',
  'bbbbobbbbobbbbbo',
  'bbbBobbblobbbbBo',
  'bbbbobbbbobbbbbo',
  'oooooooooooooooo',
  'llllllllllllllll',
  'BBBBBBBBBBBBBBBB',
  'WwwwwwwwWwwwwwww',
];

var P_HOUSE = {
  b: '#7a4a26', B: '#4a2c16', c: '#ecdcb4', C: '#c8ae7c',
  s: '#9a9aa8', S: '#5e5e70', w: '#9cd2f0', W: '#4a82b8', y: '#f8e08a',
};
var WALL = [
  'BBBBBBBBBBBBBBBB',
  'bbbbbbbbbbbbbbbb',
  'bBccccccccccccCc',
  'bBccccccccccccCc',
  'bBcccccccCccccCc',
  'bBccccccccccccCc',
  'bBccccccccccccCc',
  'bBccCcccccccccCc',
  'bBccccccccccccCc',
  'bBcccccccccCccCc',
  'bBccccccccccccCc',
  'BBBBBBBBBBBBBBBB',
  'sssssSsssssssSss',
  'SSSSSSSSSSSSSSSS',
  'ssSsssssssSsssss',
  'SSSSSSSSSSSSSSSS',
];
var WINDOW = over(WALL, [
  '................',
  '................',
  '...BBBBBBBBBB...',
  '...BwwwwBwwwB...',
  '...BwhwwBwhwB...'.replace(/h/g, 'w'),
  '...BwwWWBwwWB...',
  '...BBBBBBBBBB...',
  '...BwwwwBwwwB...',
  '...BwwWWBwwWB...',
  '...BBBBBBBBBB...',
  '..bbbbbbbbbbbb..',
  '................',
]);
var DOOR = over(WALL, [
  '................',
  '................',
  '...BBBBBBBBBB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbbbB...',
  '...BbCbBbCbbB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbyyB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbbbB...',
  '...BbCbBbCbbB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbbbB...',
  '..SBbbbBbbbbBS..',
  '..sBBBBBBBBBBs..',
  '..SSSSSSSSSSSS..',
]);

var P_ROOF = { r: '#c24a32', R: '#8a2a1e', l: '#ea7c54', k: '#561812' };
var ROOF = [
  'llrrrrrRllrrrrrR',
  'lrrrrrrRlrrrrrrR',
  'rrrrrrRRrrrrrrRR',
  'kkkkkkkkkkkkkkkk',
  'rrRllrrrrrRllrrr',
  'rrRlrrrrrrRlrrrr',
  'rRRrrrrrrRRrrrrr',
  'kkkkkkkkkkkkkkkk',
  'llrrrrrRllrrrrrR',
  'lrrrrrrRlrrrrrrR',
  'rrrrrrRRrrrrrrRR',
  'kkkkkkkkkkkkkkkk',
  'rrRllrrrrrRllrrr',
  'rrRlrrrrrrRlrrrr',
  'rRRrrrrrrRRrrrrr',
  'kkkkkkkkkkkkkkkk',
];

var P_WOOD = { w: '#b47c44', W: '#7c4e28', l: '#d09a5e', o: '#5a3618' };
var FLOOR_WOOD = [
  'wwwwwwwlwwwwwwww',
  'wlwwwwwwwwwwwlww',
  'wwwwwWwwwwwwwwww',
  'WWWWWWWoWWWWWWWW',
  'wwwwwwwowwwwwwww',
  'wwwlwwwowwwwwlww',
  'wwwwwwwowwWwwwww',
  'WWWWWWWWWWWWWWWo',
  'wwwwwwwwwwwwwwwo',
  'wwlwwwwwwwwwwwwo',
  'wwwwwwwwwlwwwwwo',
  'oWWWWWWWWWWWWWWW',
  'owwwwwwwwwwwwwww',
  'owwwwwwlwwwwWwww',
  'owwWwwwwwwwwwwww',
  'WWWWWWWWWWWoWWWW',
];

var P_STONE = { s: '#a4a4b0', S: '#74748a', l: '#c8c8d2', o: '#4a4a5c' };
var FLOOR_STONE = [
  'lllllllolllllllo',
  'lsssssSolsssssSo',
  'lssssssolssssssO'.replace('O', 'o'),
  'lsssssSolssssSSo',
  'lSssssSolsSssssO'.replace('O', 'o'),
  'lsssSSSolssssSSo',
  'lSSSSSSolSSSSSSo',
  'oooooooooooooooo',
  'lllllllllllollll',
  'sssSsssssssoSsss',
  'ssssssssSssolsss',
  'sssssssssssolssS',
  'sSssssSssssolsss',
  'ssssssssssSolsss',
  'SSSSSSSSSSSoSSSS',
  'oooooooooooooooo',
];

var P_FENCE = merge(P_GRASS, { o: '#3a2412', b: '#c08a50', B: '#7c4e26' });
var FENCE = [
  'gggggggggggggggg',
  'ggggggggggggglgg',
  'goooggggggooogdg',
  'gobBoggggobBoggg',
  'oooooooooooooooo',
  'bbbbbbbbbbbbbbbb',
  'BBBBBBBBBBBBBBBB',
  'oobBoooooobBoooo',
  'gobBoggggobBoggg',
  'oooooooooooooooo',
  'bbbbbbbbbbbbbbbb',
  'BBBBBBBBBBBBBBBB',
  'oobBoooooobBoooo',
  'gobBoglgggbBoggg'.replace('gggbB', 'ggobB'),
  'gdooodgggdooodgg',
  'gggggggggggggggg',
];

var P_WELL = { g: '#5cae3e', d: '#3f8c2e', o: '#2a2a36', s: '#a8a8b8', S: '#6e6e84', y: '#d4d4e2', W: '#183668', w: '#5a8ad0' };
var WELL = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggggooooooooggggg'.slice(0, 16),
  'ggooyyyyyyyyoogg',
  'goysooooooooSSog',
  'gossoWWWWWWoSSog',
  'gossoWWwWWWoSSog',
  'gosyoooooooo ySog'.replace(' ', '').slice(0, 16),
  'goyyyyyyyyyyyyog',
  'gosssSssssSsssog',
  'goSSSSSSSSSSSSog',
  'gossSsssssSsssog',
  'goSSSSSSSSSSSSog',
  'goooooooooooooog',
  'ggddddddddddddgg',
  'gggggggggggggggg',
];

var P_SIGN = merge(P_GRASS, { o: '#3a2412', b: '#c89458', B: '#8a5a2e', t: '#5a3618' });
var SIGN = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'goooooooooooooog',
  'obbbbbbbbbbbbbbo',
  'obttbtttbttbtbBo',
  'obbbbbbbbbbbbbBo',
  'obtbttbttbtttbBo',
  'obbbbbbbbbbbbbBo',
  'oBBBBBBBBBBBBBBo',
  'goooooobBooooood'.slice(0, 15) + 'g',
  'ggggggobBogggggg',
  'ggggggobBogggggg',
  'ggglggobBogggggg',
  'ggldggobBoggglgg',
  'gggddoobBooddggg',
  'gggggddddddggggg',
];

var P_COUNTER = merge(P_WOOD, { t: '#e0b070', T: '#9a6232', k: '#3a2210' });
var COUNTER = [
  'kkkkkkkkkkkkkkkk',
  'tttttttttttttttt',
  'tlttttttttttlttt'.replace(/l/g, 't'),
  'tttttttttttttttt',
  'TTTTTTTTTTTTTTTT',
  'kkkkkkkkkkkkkkkk',
  'wWwwwwwWwwwwwwWw',
  'wWwwwwwWwwlwwwWw',
  'wWwwlwwWwwwwwwWw',
  'wWwwwwwWwwwwwwWw',
  'wWwwwwwWwwwwlwWw',
  'wWwwwwwWwwwwwwWw',
  'wWwwwwwWwwwwwwWw',
  'kkkkkkkkkkkkkkkk',
  'oWWWWWWWWWWWWWWo',
  'oooooooooooooooo',
];

var P_BED = merge(P_WOOD, { k: '#3a2210', f: '#8a5428', p: '#f6f2e6', P: '#c8c0b0', c: '#4870c8', C: '#2c4c94', y: '#f0d060' });
var BED = [
  'wwkkkkkkkkkkkkww',
  'wkffffffffffffkw',
  'wkfkkkkkkkkkkfkw',
  'wkkppppppppppkkw',
  'wkpppppppppppPkw',
  'wkpPPPPPPPPPPPkw',
  'wkccccccccccccCw'.slice(0, 15) + 'w',
  'wkcyccccccccycCk'.slice(0, 15) + 'w',
  'wkccccccccccccCk'.slice(0, 15) + 'w',
  'wkcccccccccccCCk'.slice(0, 15) + 'w',
  'wkccccccccccccCk'.slice(0, 15) + 'w',
  'wkcyccccccccycCk'.slice(0, 15) + 'w',
  'wkCCCCCCCCCCCCCk'.slice(0, 15) + 'w',
  'wkfffffffffffffk'.slice(0, 15) + 'w',
  'wkkkkkkkkkkkkkkk'.slice(0, 15) + 'w',
  'WwkWwwwwwwwwkWww',
];

var P_BARREL = merge(P_WOOD, { k: '#3a2210', b: '#a86c36', B: '#6e4220', h: '#d8a064', m: '#8a8a9a', M: '#50505e' });
var BARREL = [
  'wwwwkkkkkkkkwwww',
  'wwkkbhhbbbbBkkww',
  'wkMMMMMMMMMMMMkw',
  'wkbhhbbbbbbbBBkw',
  'kbhhbbbbbbbbbBBk',
  'kbhbbbbbbbbbbbBk',
  'kmmmmmmmmmmmmmMk',
  'kMMMMMMMMMMMMMMk',
  'kbhbbbbbbbbbbbBk',
  'kbhbbbbbbbbbbbBk',
  'kbhbbbbbbbbbbBBk',
  'wkmmmmmmmmmmmMkw',
  'wkMMMMMMMMMMMMkw',
  'wkkbbbbbbbbbBkkw',
  'WWWkkkkkkkkkkWWW',
  'wwwwWWWWWWWWwwww',
];

var P_CRATE = merge(P_WOOD, { k: '#3a2210', c: '#c89050', C: '#8a5a2c', h: '#e8b878' });
var CRATE = [
  'wkkkkkkkkkkkkkkw',
  'kchhhhhhhhhhhhCk',
  'khkkkkkkkkkkkkCk',
  'khkhcccccccCkkCk',
  'khkchcccccCCkCCk'.slice(0, 16),
  'khkcchcccCCCkCCk',
  'khkccchcCCCCkCCk',
  'khkcccchCCCCkCCk',
  'khkccccChCCCkCCk',
  'khkcccCCChCCkCCk',
  'khkccCCCCChCkCCk',
  'khkcCCCCCCChkCCk',
  'khkkkkkkkkkkkkCk',
  'kCCCCCCCCCCCCCCk',
  'kkkkkkkkkkkkkkkk',
  'WWWWWWWWWWWWWWWW',
];

// 星灯（石灯柱），草地底色
var P_LAMP = {
  g: '#5cae3e', d: '#3f8c2e', l: '#8ed457',
  o: '#22222c', s: '#b8b8c8', S: '#767690', D: '#4c4c62',
  x: '#3a3a52', X: '#1a1a26',
};
var LAMP_DARK = [
  'gggggggooggggggg',
  'ggggggoSsogggggg',
  'ggggoossssoogggg',
  'gggoSSSSSSSSoggg',
  'ggggoxXxxXxogggg',
  'ggggoxXxxXxogggg',
  'ggggoxXxxXxogggg',
  'gggoSSSSSSSSoggg',
  'ggggooosSooogggg',
  'ggggggosSogggggg',
  'ggggggosSogggggg',
  'ggggggosSogggggg',
  'gggggoosSSoogggg',
  'ggggosssSSSSoggg',
  'gggdoSSSSSSSDodg',
  'gggddooooooooddg',
];
// 点亮：灯笼内是星蓝色的核心 + 暖黄光，四周有光点（透明背景）
var P_LAMP_LIT = merge(P_LAMP, { y: '#fff0a0', Y: '#ffc040', b: '#7cc8ff', B: '#ecfaff' });
var LAMP_LIT = over(clear(LAMP_DARK, 'gdl'), [
  '..Y....yy....Y..',
  '................',
  '.y............y.',
  '...Y........Y...',
  'Y....yybbyy....Y',
  '.....ybBBby.....',
  'Y....yybbyy....Y',
  '...Y........Y...',
  '.y............y.',
  '..Y..........Y..',
]);


var P_CAVE = { k: '#18141e', a: '#352c3e', b: '#4c4058', c: '#6c5e7a', d: '#271f2f' };
var CAVE_WALL = [
  'abadkcadkkkdkdbb',
  'bbbbcadkcccadkab',
  'bbbbadkacbbadkdb',
  'bbaadkkdbbbbadkc',
  'aaddkadkcabbadka',
  'ddkkcadkcbbbadkd',
  'kkcccadkcbbbadkk',
  'cccbbadkcbbadkkk',
  'cbbbadkdaaaddkcc',
  'bbbbadkkdddkkccb',
  'bbaadkadkkkaccbb',
  'aaddkccbadkdbbba',
  'ddkkacbbbadkaaad',
  'kkdkdbbbbadkdddk',
  'ccadkcbbaddkkkkc',
  'bbadkcbadkkadacc',
];
var P_CAVEF = { f: '#4a3e38', F: '#3a302c', l: '#62544a', k: '#2a221f' };
var CAVE_FLOOR = [
  'ffffffffffffffff',
  'fflfffffffFfffff',
  'fFkfffffffffffff',
  'ffffffffffffflff',
  'ffffffFfffffFkff',
  'fffffffffffffff f'.replace(' ', '').slice(0, 16),
  'fffffffflfffffff',
  'flffffffFkffffff',
  'Fkffffffffffffff',
  'ffffffffffffffFf',
  'ffffflffffffffff',
  'ffffFkfffffflfff',
  'ffffffffffffFkff',
  'fffffffffFffffff',
  'flffffffffffffff',
  'ffffffffffffffff',
];
var STAIRS_DOWN = [
  'kkkkkkkkkkkkkkkk',
  'kllllllllllllllk',
  'kFFFFFFFFFFFFFFk',
  'kkkkkkkkkkkkkkkk',
  'kflllllllllllffk'.replace('ff', 'Fk').slice(0, 16),
  'kFFFFFFFFFFFFFFk',
  'kkkkkkkkkkkkkkkk',
  'kFffffffffffFFkk'.slice(0, 16),
  'kkFFFFFFFFFFFFkk',
  'kkkkkkkkkkkkkkkk',
  'kkFFFFFFFFFFFFkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
];
var STAIRS_UP = [
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kfffffffffffffff'.slice(0, 15) + 'k',
  'kkkkkkkkkkkkkkkk',
  'ffffffffffffffff',
];

var P_ROCK = merge(P_CAVEF, { o: '#1c1820', r: '#7a6e7e', R: '#52485a', h: '#a498a6' });
var ROCK = [
  'ffffffffffffffff',
  'fffffooooooFffff',
  'ffffohhrrrRoffff',
  'fffohhrrrrrRofff',
  'ffohrrrrrrRRRoff',
  'fohhrrrrrrrRRoff',
  'fohrrrrrrrRRRRof',
  'forrrrrrrRRRRRof',
  'ohrrrrrrrRRoRRRo',
  'ohrrrrrRRRoRRRRo',
  'orrrrRRRRRRRRRRo',
  'oRrRRRRRRRRRRRRo',
  'oRRRRRRRRRRRRRRo',
  'koooooooooooooook'.slice(0, 16),
  'fkkkkkkkkkkkkkkf',
  'ffffffffffffffff',
];
var P_ORE = merge(P_ROCK, { y: '#ffe070', s: '#a0e0ff', S: '#3a7ad0', w: '#ffffff' });
var ORE = over(clear(ROCK, 'fFlk'), [
  '................',
  '................',
  '.....w..........',
  '....sSk.....w...',
  '...sSSk....sSk..',
  '....Sk....sSSk..',
  '..........SSk...',
  '.....yw...Sk....',
  '....yyk.........',
  '.....k..........',
  '..........w.....',
  '.........sSk....',
  '..........k.....',
]);

// 大地图村庄图标：草地底色上的两间小屋
var P_VILLAGE = merge(P_GRASS, { o: '#2a1a14', r: '#c84a32', R: '#8a2a1e', c: '#f0e0b8', C: '#b8986a', b: '#6a3e1c', y: '#ffe48a' });
var VILLAGE = [
  'gggggggggggggggg',
  'ggggggggggoogggg',
  'ggggggggggorrogg'.slice(0, 15) + 'g',
  'ggggggggoorrrRog',
  'gggooggorrrrRRRo',
  'ggorrooorRRRRRRo',
  'gorrrrRooccccCCo',
  'orrrrRRRocobyCCo',
  'oRRRRRRRocobcCCo',
  'goccccCCooobooog'.replace('ooobooog', 'oooooogg').slice(0, 16),
  'gocyocCCoggggggg',
  'gocbccCCoggglggg',
  'gooboooooggggdgg',
  'gggggggggggggggg',
  'ggglggggggglgggg',
  'gggdgggggggdgggg',
];

// 洞窟入口：山体上的洞口
var P_CAVEIN = merge(P_MOUNT, { k: '#0c0a10', K: '#241c2a' });
var CAVE_ENTRANCE = over(MOUNTAIN, [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......oo.......',
  '.....ooKKoo.....',
  '....oKKkkKKo....',
  '...oKkkkkkkKo...',
  '...oKkkkkkkKo...',
  '...oKkkkkkkKo...',
  '..ooKkkkkkkKoo..',
  '..oKkkkkkkkkKo..',
  '...dkkkkkkkkd...',
]);

var P_DARK = { a: '#2a2238', b: '#3a3050', c: '#4e4268', k: '#140f1e', p: '#7a4ab0' };
var DARK_FLOOR = [
  'cbbbbbbkcbbbbbbk',
  'baaaaaakbaaaaaak',
  'baaaaaakbaapaaak',
  'baaaaaakbaaaaaak',
  'baapaaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'kkkkkkkkkkkkkkkk',
  'cbbbbbbkcbbbbbbk',
  'baaaaaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'baaaaaakbaaaapak',
  'baaaaaakbaaaaaak',
  'baaapaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'kkkkkkkkkkkkkkkk',
];
var P_PILLAR = merge(P_DARK, { s: '#9a94b0', S: '#625c7a', l: '#c8c2dc', o: '#18141f' });
var PILLAR = [
  'cbooooooooooobbk',
  'boSllllllllsSSok'.slice(0, 15) + 'k',
  'boSSSSSSSSSSSSok',
  'bkooooooooooookk',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'kkolsssssSSSokkk',
  'cbolsssssSSSobbk',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'bkooooooooooookk',
  'boSllllllllsSSok',
  'boSSSSSSSSSSSSok',
  'kooooooooooooooo',
];

var VOID = fill(16, 16, 'k');

// ===========================================================================
// 完整版新增 TILES（ENGINE_V2 第 9 节）
// ===========================================================================
// ---- 雪原 ----
var P_SNOW = { w: '#eef3fa', s: '#cddbee', l: '#ffffff', b: '#a9bedb' };
var SNOW = [
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwlwwww',
  'wwwlwwwwwwwsswww',
  'wwssbwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwlwwwwwww',
  'wwwwwwwsswwwwwww',
  'wlwwwwwwwwwwwssw',
  'wwwwwwwwwwwwwwbw',
  'wwwwwwwwwwwwwwww',
  'wwwwwlwwwwwwwwww',
  'wwwwssbwwwwwlwww',
  'wwwwwwwwwwwsswww',
  'wwwwwwwwwwwwwwww',
  'sswwwwwwwlwwwwww',
  'wwwwwwwwwwwwwwws',
];
var P_SNOWTREE = merge(P_SNOW, { o: '#12301c', t: '#1f5634', u: '#3a8050', n: '#5a3a22', N: '#3a2414' });
var SNOW_TREE = [
  'wwwwwwwoowwwwwww',
  'wwwwwwollowwwwww',
  'wwwwwolllttowwww',
  'wwwwwouuuttowwww',
  'wwwwollllttttoww',
  'wwwwouuuutttowww',
  'wwwollllllttttow',
  'wwwouuuuuutttoww',
  'wwolllllllltttto',
  'wwouuuuuuuttttow',
  'wolllluuuuttttto',
  'woouuuuuttttttoo',
  'wsoooooonNoooows',
  'wwssssssnNsssssw',
  'wwwwwwwsnNswwwww',
  'wwwwwwwwssswwwww',
];
var P_ICE = { i: '#bfe6f4', I: '#9ccfe8', l: '#effbff', d: '#78b2d4' };
var ICE = [
  'iiiiiiiiiiiiiiii',
  'iiliiiiiiiiiiiIi',
  'iiilliiiiiiiiIii',
  'iiiiilliiiiiiiii',
  'iiiiiiiiiiiiiiii',
  'iIiiiiiiiidiiiii',
  'iiIiiiiiiidIiiii',
  'iiiiiiiiidIiiiii',
  'iiiiiiiiiiidiiil',
  'iiiiiiiiiiiidiii',
  'iiiiliiiiiiiiiii',
  'iiiiilliiiiiiiii',
  'iiiiiiilliiiiiii',
  'iiiIiiiiiiiiiiii',
  'iiIiiiiiiiiiilli',
  'iiiiiiiiiiiiiiil',
];
// ---- 沙漠 ----
var P_CACTUS = { o: '#1a3418', c: '#4a9a3a', C: '#2e6a2a', l: '#8ccc64', p: '#f4ecc0', f: '#f06aa0' };
var CACTUS = [
  '................',
  '.......ff.......',
  '......offo......',
  '.....olcpCo.....',
  '.....olccCo.oo..',
  '.oo..olcpCo.olo.',
  'olco.olccCo.lCo.',
  'olpo.olccCo.lCo.',
  'olCo.olcpCoolCo.',
  'olcCoolccCCcCCo.',
  '.olcCClccCCCCo..',
  '..oolcccpCooo...',
  '....olccCCo.....',
  '....olcpcCo.....',
  '....olccCCo.....',
  '.....oooooo.....',
];
var DUNE = [
  'ssssssssssssssss',
  'sssssssssllllsss',
  'llsssslllSSSSlll',
  'SSllllSSSssssSSS',
  'ssSSSSssssssssss',
  'sssdddssssssssss',
  'ssssllllssssssss',
  'slllSSSSlllllsss',
  'lSSSssssSSSSSlll',
  'SssssssssssssSSS',
  'dsssssssssssssdd',
  'lllssssssssssssl',
  'SSSlllllsssslllS',
  'sssSSSSSllllSSSs',
  'ssssssssSSSSssss',
  'sssssssssdddssss',
];
var P_SANDROCK = { o: '#4a2614', r: '#c8845a', R: '#94583a', h: '#eab48a', d: '#6e3a22' };
var SAND_ROCK = [
  '................',
  '................',
  '....ooo.........',
  '...ohhro........',
  '...ohrrRo.......',
  '..ohrrrRo.ooo...',
  '..ohdddRooohro..',
  '..ohrrrRRohrrRo.',
  '.ohrrrrRRohrrRo.',
  '.oddddddddddddo.',
  '.ohrrrrrRRrrRRo.',
  'ohrrrrrRRRRRRRRo',
  'oRRrrRRRRRRRRRdo',
  'oddddddddddddddo',
  '.oooooooooooooo.',
  '................',
];
// ---- 火山 ----
var P_LAVA = { y: '#ffd040', w: '#fff4b0', o: '#ff7a1a', r: '#d43c12', R: '#8e1e0c' };
var LAVA = [
  'rroyoRroyyoooRRR',
  'rrRooroyoooRRRrr',
  'oorrroyooRRrrroo',
  'yyoooyooRRroooyy',
  'royyyoorRroyyyoo',
  'RrroyrRRRroywooR',
  'RRroyoRRrroyoRRR',
  'RRRroyrrooyrrRRR',
  'RRRroyooywyoorrR',
  'RRrroyyyoroyyorr',
  'rrroyooooRRroyoo',
  'oooyooRRRRRroyyy',
  'yyyroRRRRrRroyoy',
  'royoRRRRrrroyooo',
  'RroyoRRrorooyoRR',
  'RroyoRroyoyyooRR',
];
// 第二帧：熔岩缓慢流动（平移 1px）+ 亮纹明暗交替
var LAVA2 = swap(roll(LAVA, 1, 1), { y: 'o', o: 'y', w: 'y' });
var P_ASH = { a: '#5c5458', A: '#4a4248', l: '#7c7276', d: '#342e34', e: '#e0662a' };
var ASH = [
  'aaaaaaaaaaaaaaaa',
  'aaAAaaaaaalaaaaa',
  'aAAAAaaaaaaaaaaa',
  'aaAAaaaadaaaaaaa',
  'aaaaaaaaaaaaaAAa',
  'aaaaalaaaaaaAAAA',
  'aaaaaaaaaaaaaAAa',
  'adaaaaaaaeaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaAAaaaaalaa',
  'aaaaaAAAAaaaaaaa',
  'alaaaaAAaaaaaada',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaalaaaaa',
  'aaadaaaaaaaaaaaa',
  'AaaaaaaeaaaaaaAA',
];
// ---- 城墙/遗迹 ----
var P_SWALL = { s: '#9c98a4', S: '#706c7a', l: '#c4c0ca', o: '#3a3644', m: '#6a8a3e' };
var STONE_WALL = [
  'lllllllolllllllo',
  'lsssssSolsssssSo',
  'lSSSSSSolSSSSSSo',
  'oooooooooooooooo',
  'lllolllllllollll',
  'ssSolsssssSolsss',
  'SSSolSSSoSSolSSS',
  'oooooooooooooooo',
  'lllllllolllllllo',
  'lsssssSolssmmsSo',
  'lSSSSSSolSSSmSSo',
  'oooooooooooooooo',
  'lllolllllllollll',
  'ssSolsssssSolsss',
  'SSSolSSSSSSolSSS',
  'oooooooooooooooo',
];
var P_RUIN = { f: '#b8ae96', F: '#968c76', l: '#d6ccb2', o: '#5e5646', m: '#6a8a3e', M: '#8aae4e' };
var RUINS_FLOOR = [
  'lllllllollllllll',
  'lfffffFolfffffff',
  'lfffffFolffffoff',
  'lffoffFolfffoFff',
  'lfffoFFolffffFff',
  'lfffffFolfffffFf',
  'FFFFFFFoFFFFFFFF',
  'oooooooooooMoooo',
  'lllllllllllollll',
  'fffffffffFFolfff',
  'ffffffffffFolfff',
  'fffoooffffFolfff',
  'ffffffoffFFolfff',
  'ffffffffffFolfff',
  'FFFFFFFFFFFoFFFF',
  'oomMoooooooooooo',
];
// 天使石像（展开双翼）
var P_STATUE = { o: '#26242e', s: '#a8a6b4', S: '#74727e', l: '#d6d4e0', d: '#4e4c58' };
var STATUE = [
  '......oooo......',
  'oo...olssSo...oo',
  'olo..olssSo..oSo',
  'olso..oSSo..osSo',
  'olsso.olSo.osSSo',
  'olssoolssSooSSSo',
  '.olssolssSoSSSo.',
  '..olsolssSoSSo..',
  '...ooolssSooo...',
  '.....olssSSo....',
  '....olsssSSo....',
  '....olssssSSo...',
  '..oooooooooooo..',
  '..ollllllsssSo..',
  '..oSSSSSSSSSdo..',
  '..oooooooooooo..',
];
// ---- 城堡内部 ----
var P_CARPET = { r: '#b0283a', R: '#801c2c', y: '#e8b840', Y: '#a87a20' };
var CARPET = [
  'rrrrrrrRrrrrrrrr',
  'rrrrrrRyRrrrrrrr',
  'rrrrrRyYyRrrrrrr',
  'rrrrrrRyRrrrrrrr',
  'rrrrrrrRrrrrrrrr',
  'rrrrrrrrrrrrrrrr',
  'rrRrrrrrrrrrrRrr',
  'rrrrrrrrrrrrrrrr',
  'RrrrrrrrrrrrrrrR',
  'yRrrrrrrrrrrrrRy',
  'YyRrrrrrrrrrrRyY',
  'yRrrrrrrrrrrrrRy',
  'RrrrrrrrrrrrrrrR',
  'rrrrrrrrrrrrrrrr',
  'rrRrrrrrrrrrrRrr',
  'rrrrrrrrrrrrrrrr',
];
var P_SHELF = { o: '#2a160c', w: '#8a5428', l: '#b07a40', W: '#5a3418', r: '#c03a3a', b: '#3a6ac0', g: '#3a9a4a', y: '#e8c040', p: '#8a4ab0', c: '#e8e0c8' };
var BOOKSHELF = [
  'oooooooooooooooo',
  'olllllllllllllWo',
  'owoooooooooooowo',
  'owrbbgoyrpcbbowo',
  'owrbbgyyrpcbgowo',
  'owrbbgyyrpcbgowo',
  'owllllllllllllWo',
  'owoooooooooooowo',
  'owggpcybbroo.owo'.replace('.', 'W'),
  'owggpcybbrrcyowo',
  'owggpcybbrrcyowo',
  'owllllllllllllWo',
  'owoooooooooooowo',
  'owyyrrbcopgbbowo',
  'owyyrrbcppgbbowo',
  'oooooooooooooooo',
];
var P_ALTAR = { o: '#26242e', s: '#a8a6b4', S: '#74727e', l: '#d6d4e0', w: '#f4f0e6', W: '#c8c0b0', y: '#f0c850', c: '#9ae8ff', C: '#3a8ad0', f: '#ffb030' };
var ALTAR = [
  '.......oo.......',
  '......occo......',
  '..f..ocCcCo..f..',
  '.oyo..ocCo..oyo.',
  '.owo...oo...owo.',
  'oooooooooooooooo',
  'olllllllllllllSo',
  'owwwwwwwwwwwwwWo',
  'oyyyyyyyyyyyyyyo',
  'owwWwwwwwwwwWwWo',
  'ooolssssssssSooo',
  '..olssssssssSo..',
  '..olssssssssSo..',
  '.oollllllsssSoo.',
  '.oSSSSSSSSSSSSo.',
  '.oooooooooooooo.',
];
// ---- 魔塔 ----
var P_TWALL = { o: '#120a1c', a: '#2e1e44', b: '#44306a', c: '#5e4490', g: '#c890ff' };
var TOWER_WALL = [
  'cccccccoccccccco',
  'cbbbbbaocbbbbbao',
  'caaaaaaocaaaaaao',
  'oooooooooooooooo',
  'cccocccccccocccc',
  'bbaocbbgbbaocbbb',
  'aaaocagggaaocaaa',
  'oooooooooooooooo',
  'cccccccoccccccco',
  'cbbbbbaocbbbbbao',
  'caaaaaaocaaaaaao',
  'oooooooooooooooo',
  'cccocccccccocccc',
  'bbaocbbbbbaocbbb',
  'aaaocaaaaaaocaaa',
  'oooooooooooooooo',
];
var P_TFLOOR = { a: '#2a2040', b: '#382a56', c: '#4a3a70', k: '#161024', p: '#9a6ae0' };
var TOWER_FLOOR = [
  'kccccccckccccccc',
  'kcbbbbbbkcbbbbbb',
  'kcbbbbbbkcbbbbbb',
  'kcbbpbbbkcbbbbbb',
  'kcbpapbbkcbbbbbb',
  'kcbbpbbbkcbbbbbb',
  'kcbbbbbakcbbbbba',
  'kkkkkkkkkkkkkkkk',
  'kccccccckccccccc',
  'kcbbbbbbkcbbbbbb',
  'kcbbbbbbkcbbbbbb',
  'kcbbbbbbkcbbpbbb',
  'kcbbbbbbkcbpapbb',
  'kcbbbbbbkcbbpbbb',
  'kabbbbbakabbbbba',
  'kkkkkkkkkkkkkkkk',
];
var P_SWAMP = { m: '#3e4a2a', M: '#2a321c', a: '#5a6e34', A: '#7e9646', w: '#8e9c7a', p: '#4e8a34', P: '#7cb84c' };
var SWAMP = [
  'mmmmmmmmmmmmmmmm',
  'mmaAAammmmmmwwmm',
  'maAAAAammmmmmmmm',
  'mmaAaammmmmmmmmm',
  'mmmmmmmmmMMmmmmm',
  'mmmmmmmmmmmmmmmm',
  'mwwmmmmmmmmppmmm',
  'mmmmmmmmmmpPPpmm',
  'mmmmmmmmmpPPMpmm',
  'mmmmMmmmmmpppmmm',
  'mmmmmmmmmmmmmmmm',
  'mmmmmmmmmmmmmwwm',
  'mmmmmmaammmmmmmm',
  'aammmaAAammmmmma',
  'AammmmaammmmmmaA',
  'mmmmmmmmmmmMmmmm',
];
// ---- 大地图图标（与 village 同风格：草地底、深色描边）----
var P_CITY = merge(P_GRASS, { o: '#2a1a14', s: '#b4b0bc', S: '#76727e', r: '#c84a32', R: '#8a2a1e', b: '#4a6ac8', B: '#2c4490', c: '#f0e0b8', C: '#b8986a', y: '#ffe48a' });
var CITY = [
  'gggggggoogggggggg'.slice(0, 16),
  'ggggggorRoggggggg'.slice(0, 16),
  'gggggorrRRoggggg',
  'ggooooccyCooooog',
  'gobbBocccCobbBBo',
  'obbbBBocyCobbBBo',
  'occyCcocccocyCco',
  'occcCcocccoccCco',
  'osssssssssssssso',
  'osysSosysSosysSo',
  'osssssooosssssso',
  'oSSSSSoooSSSSSSo',
  'oSSSSSoooSSSSSSo',
  'gooooooooooooood'.slice(0, 15) + 'g',
  'gggdgggggggggdgg',
  'gggggggggggggggg',
];
var P_CASTLE = merge(P_GRASS, { o: '#22182a', s: '#c4c0cc', S: '#86828f', b: '#4a6ac8', B: '#2c4490', r: '#e04848', k: '#2a2030', y: '#ffe48a' });
var CASTLE = [
  'gggggggorrgggggg',
  'ggoogggogggggoog',
  'gobBoggoogggobBg',
  'obbBBoobBoobbBBo',
  'gosSoobbBBoosSog',
  'gosSoosssSoosSog',
  'goySoosyySooySog',
  'gosSoosssSoosSog',
  'gosSoooooooosSog',
  'gosSossssssSosSo',
  'goySossookSSoySo',
  'gosSosokkoSSosSo',
  'goSSoSokkoSSoSSo',
  'goooooookkoooooo',
  'gggdggggggggdggg',
  'gggggggggggggggg',
];
var P_TOWERICON = merge(P_GRASS, { o: '#140c1e', a: '#3a2a5a', b: '#5a4488', c: '#7c64b0', r: '#2a1a40', R: '#4a2e70', y: '#d8a0ff' });
var TOWER_ICON = [
  'ggggggggoggggggg',
  'gggggggoRoggg..g'.replace(/\./g, 'g'),
  'ggggggorRRoggggg',
  'gggggorrRRRogggg',
  'ggggorrrRRRRoggg',
  'gggooooooooooggg',
  'ggggocbbbbaoggdg',
  'ggggocbyybaogggg',
  'ggggocbbbbaogggg',
  'ggggocbbbbaogggg',
  'ggggocbbyyaogggg',
  'ggggocbbbbaogggg',
  'gggocbbooobaoggg',
  'gggocbbokobaoggg',
  'ggdooooooooooggg',
  'gggggggggggdgggg',
];
var P_DOCK = { o: '#3a2412', b: '#b07a44', B: '#7c4e26', l: '#d6a266', n: '#2a1a0e' };
var DOCK = [
  'llllllllllllllll',
  'bbbbbnbbbbbbbbbb',
  'bbbbbbbbbbbbbnbb',
  'BBBBBBBBoBBBBBBB',
  'oooooooooooooooo',
  'lllloLllllllllll'.replace('L', 'l'),
  'bbbbobbbbbnbbbbb',
  'bnbbobbbbbbbbbbb',
  'BBBBoBBBBBBBBBBB',
  'oooooooooooooooo',
  'lllllllllllollll',
  'bbbbbbbbbbbobbbb',
  'bbbbbbbnbbbobbnb',
  'BBBBBBBBBBBoBBBB',
  'oooooooooooooooo',
  'oooooooooooooooo',
];
var P_SNOWMT = merge(P_SNOW, { o: '#2a2e40', m: '#8a96aa', M: '#5e6a80', r: '#b8c4d4', W: '#ffffff' });
var SNOW_MOUNTAIN = [
  'wwwwwwwoowwwwwww',
  'wwwwwwoWWowwwwww',
  'wwwwwoWWWsowwwww',
  'wwwwoWWWWssowwww',
  'wwwwoWrWssMowwww',
  'wwwoWrmWsMMMowww',
  'wwwormmrmMMMowww',
  'wwormmmmmMMMMoww',
  'wwormWmmmMMMMoww',
  'worWWmmmmMWMMMow',
  'wormmmmmmWWsMMow',
  'ormmmmmmmMMMMMMo',
  'ormmmmrmmmMMMMMo',
  'ommmmmmmmmMMMMMo',
  'boooooooooooooob',
  'wbbwwwwwwwwwwbbw',
];

var tiles = {
  grass: S(P_GRASS, GRASS),
  grass2: S(P_GRASS, GRASS2),
  flowers: S(P_FLOWER, FLOWERS),
  tree: S(P_TREE, TREE),
  water: S(P_WATER, WATER),
  water2: S(P_WATER, WATER2),
  sand: S(P_SAND, SAND),
  path: S(P_PATH, PATH),
  mountain: S(P_MOUNT, MOUNTAIN),
  bridge: S(P_BRIDGE, BRIDGE),
  wall_house: S(P_HOUSE, WALL),
  roof: S(P_ROOF, ROOF),
  door: S(P_HOUSE, DOOR),
  window: S(P_HOUSE, WINDOW),
  floor_wood: S(P_WOOD, FLOOR_WOOD),
  floor_stone: S(P_STONE, FLOOR_STONE),
  fence: S(P_FENCE, clear(FENCE, 'gdl')),
  well: S(P_WELL, clear(WELL, 'gd')),
  sign: S(P_SIGN, clear(SIGN, 'gdl')),
  counter: S(P_COUNTER, COUNTER),
  bed: S(P_BED, clear(BED, 'wW')),
  barrel: S(P_BARREL, clear(BARREL, 'wW')),
  crate: S(P_CRATE, clear(CRATE, 'wW')),
  lamp_dark: S(P_LAMP, clear(LAMP_DARK, 'gdl')),
  lamp_lit: S(P_LAMP_LIT, LAMP_LIT),
  cave_wall: S(P_CAVE, CAVE_WALL),
  cave_floor: S(P_CAVEF, CAVE_FLOOR),
  stairs_down: S(P_CAVEF, STAIRS_DOWN),
  stairs_up: S(P_CAVEF, STAIRS_UP),
  rock: S(P_ROCK, clear(ROCK, 'fFlk')),
  ore: S(P_ORE, ORE),
  village: S(P_VILLAGE, VILLAGE),
  cave_entrance: S(P_CAVEIN, CAVE_ENTRANCE),
  dark_floor: S(P_DARK, DARK_FLOOR),
  pillar: S(P_PILLAR, clear(PILLAR, 'abckp')),
  void: S({ k: '#000000' }, VOID),
  // 完整版新增
  snow: S(P_SNOW, SNOW),
  snow_tree: S(P_SNOWTREE, SNOW_TREE),
  ice: S(P_ICE, ICE),
  cactus: S(P_CACTUS, CACTUS),
  dune: S(P_SAND, DUNE),
  lava: S(P_LAVA, LAVA),
  lava2: S(P_LAVA, LAVA2),
  ash: S(P_ASH, ASH),
  stone_wall: S(P_SWALL, STONE_WALL),
  ruins_floor: S(P_RUIN, RUINS_FLOOR),
  statue: S(P_STATUE, STATUE),
  carpet: S(P_CARPET, CARPET),
  bookshelf: S(P_SHELF, BOOKSHELF),
  altar: S(P_ALTAR, ALTAR),
  tower_wall: S(P_TWALL, TOWER_WALL),
  tower_floor: S(P_TFLOOR, TOWER_FLOOR),
  swamp: S(P_SWAMP, SWAMP),
  city: S(P_CITY, CITY),
  castle: S(P_CASTLE, CASTLE),
  tower: S(P_TOWERICON, TOWER_ICON),
  dock: S(P_DOCK, DOCK),
  snow_mountain: S(P_SNOWMT, SNOW_MOUNTAIN),
  sand_rock: S(P_SANDROCK, SAND_ROCK),
};

// ---------------------------------------------------------------------------
// OBJECTS 16x16（可透明）
// ---------------------------------------------------------------------------
var P_CHEST = { k: '#2a160c', b: '#a8642c', B: '#6e3c18', h: '#d08a44', y: '#ffd84a', Y: '#c08a18', i: '#1a1010' };
var CHEST_CLOSED = [
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '.khhhhhhhhhhhhk.',
  '.kbbbbbyybbbbbk.',
  '.kYYYYYyyYYYYYk.',
  '.kkkkkyYYykkkkk.',
  '.kbhbbykkybbhbk.',
  '.kbhbbbyybbbbBk.',
  '.kyhbbbbbbbbbyk.',
  '.kYbbbbbbbbbBYk.',
  '.kbBBBBBBBBBBBk.',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
];
var CHEST_OPEN = [
  '................',
  '..kkkkkkkkkkkk..',
  '.kbhhhhhhhhhhbk.',
  '.kbbbbbbbbbbbbk.',
  '.kYYYYYYYYYYYYk.',
  '.kiiiiiiiiiiiik.',
  '.kiiiyiiiiyiiik.',
  '.kkkkkkkkkkkkkk.',
  '.kbhbbbyybbbhbk.',
  '.kbhbbbyybbbbBk.',
  '.kyhbbbbbbbbbyk.',
  '.kYbbbbbbbbbBYk.',
  '.kbBBBBBBBBBBBk.',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
];
// 存档点：悬浮的星石 + 星形魔法阵
var P_SAVE = { k: '#1c2a5a', b: '#4a8cf0', B: '#a8d8ff', w: '#ffffff', y: '#ffe680', c: '#3a5ec0' };
var SAVE_POINT = [
  '.......w........',
  '......kBk.......',
  '.....kBwbk......',
  '....kBwbbck.....',
  '.....kbbck......',
  '..w...kck....w..',
  '.......k........',
  '.......y........',
  '...c..yyy..c....',
  '..cyyyyyyyyyc...',
  '.c..yyBwByy..c..',
  'c....yBbBy....c.',
  '.c..yy...yy..c..',
  '..ccy.....ycc...',
  '....ccccccc.....',
  '................',
];
// 标题画面用的大星灯（24x48）：石柱 + 灯笼，灯笼里燃烧着星核
function center(w, s) { var l = (w - s.length) >> 1; return new Array(l + 1).join('.') + s + new Array(w - l - s.length + 1).join('.'); }
var P_TITLE_LAMP = {
  o: '#1e1c2a', l: '#e0e0ea', s: '#b4b4c6', S: '#78788e', D: '#4c4c62',
  y: '#fff0a0', Y: '#ffb840', b: '#7cc8ff', B: '#f0fbff',
};
var TITLE_LAMP = over([
  '', '', '',
  'oooo',
  'olsSDo',
  'oollssSSoo',
  'oolllsssSSDDoo',
  'oSSSSSSSSSSSSDDo',
  'oooooooooooooooo',
  'oSYyyyyyyyyYDo',
  'oSyyyybbyyyyDo',
  'oSyyybBBbyyyDo',
  'oSybbBBBBbbyDo',
  'oSybbBBBBbbyDo',
  'oSyyybBBbyyyDo',
  'oSyyyybbyyyyDo',
  'oSYyyyyyyyyYDo',
  'oooooooooooooooo',
  'ollllllssssSSSDo',
  'oooooooooooo',
  'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD',
  'oooooooooo', 'ollsssSSDo', 'oooooooooo',
  'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD',
  'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD',
  'oooooooooooo',
  'olllsssssSDo',
  'oooooooooooooooo',
  'olllssssssssSSDo',
  'ollsssssssssSSDDDo'.slice(0, 18),
  'oSSSSSSSSSSSSSDDDo'.slice(0, 18),
  'oooooooooooooooooo',
].map(function (r) { return center(24, r); }), [
  '...........BB...........',
  '...........bb...........',
  '.....y.....bb.....y.....',
  '..Y..................Y..',
  '........................',
  '.y....................y.',
  '........................',
  '..Y..................Y..',
  '........................',
  'y......................y',
  '..Y..................Y..',
  '........................',
  'Y......................Y',
  '........................',
  '..Y..................Y..',
  '........................',
  '.y....................y.',
]);
// ---------------------------------------------------------------------------
// 完整版新增 OBJECTS（迷宫机关等，16x16 透明底）
// ---------------------------------------------------------------------------
var P_BOULDER = { o: '#1e1a20', r: '#8e8478', R: '#62584e', h: '#bcb2a2', d: '#443c36' };
var BOULDER = [
  '................',
  '.....oooooo.....',
  '...oohhhrrrroo..',
  '..ohhhrrrrrrRRo.',
  '..ohhrrrrrrrrRo.',
  '.ohhrrrrrrdrrRRo',
  '.ohrrrrrrdrrrRRo',
  '.orrrrrrrrdrRRRo',
  '.orrrrrrrrrRRRRo',
  '.orrrdrrrrRRRRRo',
  '.oRrrrdrrRRRRRdo',
  '..oRRrrRRRRRRdo.',
  '..oRRRRRRRRRddo.',
  '...ooRRRRdddoo..',
  '.....oooooo.....',
  '................',
];
var P_PLATE = { o: '#2a2630', s: '#8a8696', S: '#5e5a6a', l: '#b4b0c0', g: '#3a6a8a', G: '#7ae0ff', w: '#e8fcff' };
var PLATE = [
  '................',
  '................',
  '..oooooooooooo..',
  '..olllllllllSo..',
  '..olsssssssSSo..',
  '..olssssgsssSo..',
  '..olsssgsgssSo..',
  '..olssgsssgsSo..',
  '..olsssgsgssSo..',
  '..olssssgsssSo..',
  '..olsssssssSSo..',
  '..oSSSSSSSSSSo..',
  '..oooooooooooo..',
  '..oSSSSSSSSSSo..',
  '..oooooooooooo..',
  '................',
];
var PLATE_ON = [
  '................',
  '................',
  '................',
  '................',
  '..oooooooooooo..',
  '..oSSSSSSSSSSo..',
  '..oSsssssssslo..',
  '..oSssssGsssso..',
  '..oSsssGwGsslo..',
  '..oSssGwswGsso..',
  '..oSsssGwGsslo..',
  '..oSssssGssslo..',
  '..oSllllllllso..',
  '..oooooooooooo..',
  '................',
  '................',
];
var P_SWITCH = { o: '#1e1a22', m: '#8a8a9a', M: '#585868', l: '#c4c4d0', t: '#7a4a24', r: '#e03c3c', R: '#8a1e1e', g: '#5ae070', G: '#1e8a3a' };
var SWITCH_OFF = [
  '................',
  '..oo............',
  '.orRo...........',
  '.oRRo...........',
  '..oto...........',
  '...oto..........',
  '....oto.........',
  '.....oto........',
  '...ooooooooo....',
  '...olllllllMo...',
  '...olmmoommMo...',
  '...olmmRRmmMo...',
  '...olmmoommMo...',
  '...oMMMMMMMMo...',
  '...oooooooooo...',
  '................',
];
var SWITCH_ON = [
  '................',
  '............oo..',
  '...........ogGo.',
  '...........oGGo.',
  '...........oto..',
  '..........oto...',
  '.........oto....',
  '........oto.....',
  '...ooooooooo....',
  '...olllllllMo...',
  '...olmmoommMo...',
  '...olmmgGmmMo...',
  '...olmmoommMo...',
  '...oMMMMMMMMo...',
  '...oooooooooo...',
  '................',
];
var P_GATE = { o: '#16141c', m: '#6e6e82', M: '#44445a', l: '#a4a4b8' };
var GATE = [
  'oooooooooooooooo',
  'olllllllllllllMo',
  'oMMMMMMMMMMMMMMo',
  'oooooooooooooooo',
  '.olo.olo.olo.olo'.slice(0, 16),
  '.oMo.oMo.oMo.oMo'.slice(0, 16),
  '.oMo.oMo.oMo.oMo',
  'oooooooooooooooo',
  'ollllllllllllllo',
  'oooooooooooooooo',
  '.olo.olo.olo.olo',
  '.oMo.oMo.oMo.oMo',
  '.oMo.oMo.oMo.oMo',
  '.oMo.oMo.oMo.oMo',
  '.oMo.oMo.oMo.oMo',
  '..o...o...o...o.',
];
var P_ICEBLOCK = { o: '#2a5a7a', i: '#a8dcf2', I: '#78bce0', d: '#5a98c4', l: '#e8faff', w: '#ffffff' };
var ICE_BLOCK = [
  '................',
  '.oooooooooooooo.',
  '.owllllllllllio.',
  '.oliiiiiiiiiiIo.',
  '.oliwiiiiiiiiIo.',
  '.oliiwiiiiiiIIo.',
  '.oliiiiiidiiiIo.',
  '.oliiiiiidIiiIo.',
  '.oliiiiidiiiiIo.',
  '.oliiiiiiidiiIo.',
  '.oliiiiiiiiiwIo.',
  '.oliiiiiiiiiiIo.',
  '.oIIIIIIIIIIIIo.',
  '.oddddddddddddo.',
  '.oooooooooooooo.',
  '................',
];
var P_SEAL = { k: '#3a1060', p: '#a050f0', P: '#d8a0ff', w: '#ffffff', c: '#7ae0ff' };
var SEAL = [
  '................',
  '.....kpppk......',
  '...kpPkkkPpk....',
  '..pPk..w..kPp...',
  '..pk..wcw..kp...',
  '.pPk.k.c.k.kPp..',
  '.pk...kwk...kp..',
  '.pk.wccwccw.kp..',
  '.pk...kwk...kp..',
  '.pPk.k.c.k.kPp..',
  '..pk..wcw..kp...',
  '..pPk..w..kPp...',
  '...kpPkkkPpk....',
  '.....kpppk......',
  '................',
  '................',
];
var P_STELE = { o: '#1c2030', s: '#7a8296', S: '#525a70', l: '#a4acbe', c: '#8ae0ff', C: '#4a9ad8', g: '#bdf2ff' };
var STELE = [
  '.....g....g.....',
  '....oooooo......',
  '..oolllllsoo..g.',
  '.olllllllssSo...',
  '.olscssssssSo...',
  'golsCsssscsSo...',
  '.olssCCsssCSo...',
  '.olsssscCsCSo.g.',
  '.olssssCsssSo...',
  '.olsscssssssSo..'.slice(0, 16),
  '.olssCsssssSSo..'.slice(0, 16),
  'golsssCCcsssSo..'.slice(0, 16),
  '.olssssssssSSo..'.slice(0, 16),
  'oooooooooooooooo',
  'olllllssssssSSSo',
  'oooooooooooooooo',
];
var P_SHIP = { o: '#2a1a10', b: '#a86a34', B: '#6e4220', l: '#d09050', w: '#f6f2e6', W: '#c8c0b0', r: '#d03c3c', m: '#5a3a1e' };
var SHIP = [
  '.......r........',
  '.......orr......',
  '.......o........',
  '....oooooooo....',
  '...owwwwwwwWo...',
  '...owrrrrrrWo...',
  '...owwwwwwwWo...',
  '...owrrrrrrWo...',
  '...owwwwwwwWo...',
  '....ooooomooo...',
  '.oo.....m....oo.',
  '.olooooooooooolo',
  '.olllllllllllbo.',
  '..obbbbbbbbbbBo.',
  '...oBBBBBBBBBo..',
  '....ooooooooo...',
];
var P_ANVIL = { o: '#16141a', m: '#6a6a7a', M: '#3e3e4c', l: '#a8a8bc', b: '#a8743e', B: '#6e4622', n: '#d09858' };
var ANVIL = [
  '................',
  '................',
  '................',
  '.ooooooooooooo..',
  'ollllllllllllMo.',
  '.oommmmmmmmmMMo.',
  '...oommmmmMMoo..',
  '.....ommmMMo....',
  '.....ommmMMo....',
  '....ommmmMMMo...',
  '...oMMMMMMMMMo..',
  '...ooooooooooo..',
  '...onnnnnnnnbo..',
  '...obbbbbbbbBo..',
  '...obBbbbbBbBo..',
  '....ooooooooo...',
];

var objects = {
  chest_closed: S(P_CHEST, CHEST_CLOSED),
  chest_open: S(P_CHEST, CHEST_OPEN),
  save_point: S(P_SAVE, SAVE_POINT),
  title_lamp: S(P_TITLE_LAMP, TITLE_LAMP),
  boulder: S(P_BOULDER, BOULDER),
  plate: S(P_PLATE, PLATE),
  plate_on: S(P_PLATE, PLATE_ON),
  switch_off: S(P_SWITCH, SWITCH_OFF),
  switch_on: S(P_SWITCH, SWITCH_ON),
  gate: S(P_GATE, GATE),
  ice_block: S(P_ICEBLOCK, ICE_BLOCK),
  seal: S(P_SEAL, SEAL),
  stele: S(P_STELE, STELE),
  ship: S(P_SHIP, SHIP),
  anvil: S(P_ANVIL, ANVIL),
};

// ---------------------------------------------------------------------------
// CHARS 16x16 行走图（头部模板 + 身体模板 + 配件叠加，每个角色共享一个调色板）
// 字母约定：k 描边 s 肤色 h 发色 g 发色暗部 c 衣服 d 衣服暗部 p 裤子 b 靴/腰带
//           w/v/a/y/e 为各角色附加色
// ---------------------------------------------------------------------------
var HEAD = {
  short: {
    down: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..kghhhhhhhhgk..',
      '..kkhhshhshhkk..',
      '...kssksskssk...',
      '...kssksskssk...',
      '....kssssssk....',
    ],
    up: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..kghhhhhhhhgk..',
      '..kkhhhhhhhhkk..',
      '...khhhhhhhhk...',
      '...kghhhhhhgk...',
      '....kggggggk....',
    ],
    left: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhgk..',
      '..kshhhhhhhhgkk.',
      '..kssksshhhhgk..',
      '..kssksshshhgk..',
      '...kssssshhgk...',
    ],
  },
  long: {
    down: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhsssssshhk..',
      '..khsskssksshk..',
      '..khsskssksshk..',
      '..khgssssssghk..',
      '..khk......khk..',
      '..kk........kk..',
    ],
    up: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..kghhhhhhhhgk..',
      '..kgghhhhhhggk..',
      '...kkkkkkkkkk...',
    ],
    left: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..kshhhhhhhhhk..',
      '..kssksshhhhhk..',
      '..kssksshhhhgk..',
      '...kssssshhhgk..',
      '.......khhhggk..',
      '........kkkkk...',
    ],
  },
  veil: {
    down: [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '..kwvvvvvvvvwk..',
      '..kwhhhhhhhhwk..',
      '..kwsskssksswk..',
      '..kwsskssksswk..',
      '..kwwsssssswwk..',
      '..kwwk....kwwk..',
      '..kkk......kkk..',
    ],
    up: [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '..kwvvvvvvvvwk..',
      '..kwwwwwwwwwwk..',
      '..kwwwwwwwwwwk..',
      '..kwwwwwwwwwwk..',
      '..kgwwwwwwwwgk..',
      '..kggwwwwwwggk..',
      '...kkkkkkkkkk...',
    ],
    left: [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '..kvvvvvvwwwwk..',
      '..khhhhwwwwwgk..',
      '..ksskswwwwwgk..',
      '..ksskswwwwwgk..',
      '...ksssssswwgk..',
      '.......kwwwggk..',
      '........kkkkk...',
    ],
  },
  // 老人：头顶秃、两侧白发（elder）
  bald: {
    down: [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...ksssssswsk...',
      '..khsssssssshk..',
      '..khsssssssshk..',
      '..khsskssksshk..',
      '..khsskssksshk..',
      '...kssssssssk...',
    ],
    up: [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...kssssssssk...',
      '..khsssssssshk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '...khhhhhhhhk...',
      '....kggggggk....',
    ],
    left: [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...ksswssssk....',
      '..kssssssshhk...',
      '..ksssssshhhk...',
      '..kssksshshhk...',
      '..kssksshhhgk...',
      '...kssssshggk...',
    ],
  },
  hat: {
    down: [
      '......kkkk......',
      '.....kaaaak.....',
      '....kaaaaaak....',
      '....kyyyyyyk....',
      '.kkaaaaaaaaaakk.',
      '..kkksksskskkk..',
      '...khsssssshk...',
      '....kggggggk....',
    ],
    up: [
      '......kkkk......',
      '.....kaaaak.....',
      '....kaaaaaak....',
      '....kyyyyyyk....',
      '.kkaaaaaaaaaakk.',
      '..kkkhhhhhhkkk..',
      '...khhhhhhhhk...',
      '....kggggggk....',
    ],
    left: [
      '......kkkk......',
      '.....kaaaak.....',
      '....kaaaaaak....',
      '....kyyyyyyk....',
      '.kkaaaaaaaaaakk.',
      '..kkskshhhhkk...',
      '..kssssshhhgk...',
      '...kgggsshgk....',
    ],
  },
  hood: {
    down: [
      '....a..aa..a....',
      '...kakkaakkak...',
      '..kcaaaaaaaack..',
      '..kcccccccccck..',
      '..kccggggggcck..',
      '..kcggeggeggck..',
      '..kcggggggggck..',
      '..kccggggggcck..',
      '..kdcccccccdk...',
    ],
    up: [
      '....a..aa..a....',
      '...kakkaakkak...',
      '..kcaaaaaaaack..',
      '..kcccccccccck..',
      '..kcccccccccck..',
      '..kcccccccccck..',
      '..kdccccccccdk..',
      '..kdccccccccdk..',
      '...kddddddddk...',
    ],
    left: [
      '.....a.aa.a.....',
      '....kakaakak....',
      '...kaaaaaaaak...',
      '..kcccccccccck..',
      '..kgggcccccccdk.',
      '..kegggcccccdk..',
      '..kggggcccccdk..',
      '..kcgggcccccdk..',
      '...kccccccccdk..',
    ],
  },
};
// 胡子（叠加在脸下方，可覆盖身体）
var BEARD = {
  long: {
    down: [
      '................', '................', '................', '................',
      '................', '................',
      '..khhsssssshhk..',
      '..khhhhhhhhhhk..',
      '..khhhgggghhhk..',
      '...khhhhhhhhk...',
      '....khhhhhhk....',
      '.....khhhhk.....',
      '......kkkk......',
    ],
    left: [
      '................', '................', '................', '................',
      '................', '................', '................',
      '..khhhhhh.......',
      '..khhhhhhk......',
      '..kghhhhhk......',
      '...khhhhhk......',
      '....khhhhk......',
      '.....kkkk.......',
    ],
  },
  short: {
    down: [
      '................', '................', '................', '................',
      '................', '................', '................',
      '...khhgggghhk...',
      '....khhhhhhk....',
      '.....khhhhk.....',
      '......kkkk......',
    ],
    left: [
      '................', '................', '................', '................',
      '................', '................', '................',
      '..khhhhhk.......',
      '...khhhhk.......',
      '....kkkk........',
    ],
  },
};
// 艾琳：银白长发、高马尾（紫色发带 a）
HEAD.pony = {
  down: [
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhk...',
    '..khhhhhhhhhhkk.',
    '..khhshhhhshhkhk',
    '..khsskssksshkhk',
    '..kgsskssksshkgk',
    '..kgkssssssgk.k.',
  ],
  up: [
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhk...',
    '..khhhhhhhhhhk..',
    '..khhhhaahhhhk..',
    '..kghhhhhhhhgk..',
    '..kgghhhhhhggk..',
    '...kkkghhgkkk...',
    '......khhk......',
    '......kghk......',
    '.......kk.......',
  ],
  left: [
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhkkk.',
    '..khhhhhhhhhahhk',
    '..kshhhhhhhhkghk',
    '..kssksshhhhgkhk',
    '..kssksshshhgkgk',
    '...kssssshhgk.kk',
  ],
};

// 身体（8 行，放在第 8~15 行）：每个方向 [帧0 站立/迈步, 帧1 下沉 1px 的跨步]
// 帧1 的第一行留空（头部整体下移 1px 盖住它），手臂一前一后摆动；长袍的袍摆在两帧间左右摆
var BODY = {
  tunic: {
    down: [[
      '...kkcccccckk...',
      '..kdkcccccckdk..',
      '..kdkcccccckdk..',
      '..kskbbbbbbksk..',
      '...kkppppppkk...',
      '....kppkkppk....',
      '....kbbkkbbk....',
      '....kkkkkkkk....',
    ], [
      '................',
      '...kkcccccckk...',
      '..kskcccccckdk..',
      '...kkcccccckdk..',
      '....kbbbbbbksk..',
      '....kppppppkk...',
      '....kppkkbbk....',
      '....kbbk.kk.....',
    ]],
    left: [[
      '.....kccccck....',
      '....kccddcck....',
      '....kccddcck....',
      '....kbbssbbk....',
      '.....kppppk.....',
      '.....kppppk.....',
      '....kbbbbbk.....',
      '....kkkkkkk.....',
    ], [
      '................',
      '.....kccccck....',
      '....kcddccck....',
      '...ksdcccccsk...',
      '....kbbbbbbk....',
      '....kppkkppk....',
      '...kbbk..kbbk...',
      '...kkk....kkk...',
    ]],
  },
  robe: {
    down: [[
      '...kkcccccckk...',
      '..kdkcccccckdk..',
      '..kdkcccccckdk..',
      '..kskccccccksk..',
      '...kcccccccck...',
      '...kccccccccck..',
      '...kddddddddddk.',
      '....kkkkkbbkkk..',
    ], [
      '................',
      '...kkcccccckk...',
      '..kskcccccckdk..',
      '...kkcccccckdk..',
      '...kcccccccksk..',
      '..kccccccccckk..',
      '.kddddddddddk...',
      '..kkkbbkkkkk....',
    ]],
    left: [[
      '.....kccccck....',
      '....kccddcck....',
      '....kccddcck....',
      '....kccsscck....',
      '....kcccccck....',
      '...kccccccck....',
      '...kdddddddk....',
      '..kbbkkkkkk.....',
    ], [
      '................',
      '.....kccccck....',
      '....kcddccck....',
      '...ksdccccccsk..',
      '....kcccccccck..',
      '....kccccccccck.',
      '.....kdddddddddk',
      '...kbbkkkkkkkk..',
    ]],
  },
  stout: {
    down: [[
      '..kkcccccccckk..',
      '.kdkcccccccckdk.',
      '.kdkcccccccckdk.',
      '.kskbbbbbbbbksk.',
      '..kkcccccccckk..',
      '...kppppppppk...',
      '...kbbbkkbbbk...',
      '...kkkkkkkkkk...',
    ], [
      '................',
      '..kkcccccccckk..',
      '.kskcccccccckdk.',
      '..kkcccccccckdk.',
      '..kkbbbbbbbbksk.',
      '...kcccccccckk..',
      '...kppppkbbbk...',
      '...kbbbk.kkk....',
    ]],
    left: [[
      '....kkccccckk...',
      '...kcccdddccck..',
      '...kcccdddccck..',
      '...kbbbsssbbbk..',
      '....kcccccccck..',
      '....kppppppk....',
      '...kbbbbbbk.....',
      '...kkkkkkkk.....',
    ], [
      '................',
      '....kkccccckk...',
      '...kccdddcccck..',
      '..ksdcccccccsk..',
      '...kbbbbbbbbk...',
      '...kppk..kppk...',
      '..kbbbk..kbbbk..',
      '..kkkkk..kkkkk..',
    ]],
  },
  // 艾琳：深紫短斗篷（a 亮 A 暗，y 金扣）罩在深色连衣裙外
  cloak: {
    down: [[
      '..kaaakyykaaak..',
      '.kaaaakcckaaaak.',
      '.kAAAkccccdkAAk.',
      '..kskddddddksk..',
      '...kccccccccck..',
      '....kppkkppk....',
      '....kbbkkbbk....',
      '....kkkkkkkk....',
    ], [
      '................',
      '..kaaakyykaaak..',
      '.kAsakcccckaaak.',
      '..kkAkccccdkAAk.',
      '...kcddddddksk..',
      '...kcccccccckk..',
      '....kppkkbbk....',
      '....kbbk.kk.....',
    ]],
    up: [[
      '..kaaaaaaaaaak..',
      '.kaaaaaaaaaaaak.',
      '.kaaaaaaaaaaaak.',
      '.kAAAAAAAAAAAAk.',
      '...kccccccccck..',
      '....kppkkppk....',
      '....kbbkkbbk....',
      '....kkkkkkkk....',
    ], [
      '................',
      '..kaaaaaaaaaak..',
      '.kaaaaaaaaaaaak.',
      '.kaaaaaaaaaaaAk.',
      '.kAAAAAAAAAAAk..',
      '...kcccccccckk..',
      '....kppkkbbk....',
      '....kbbk.kk.....',
    ]],
    left: [[
      '.....kyaaaak....',
      '....kcaaaaaak...',
      '....kcaaaaaaak..',
      '....kssAAAAAAk..',
      '.....kcccckkk...',
      '.....kppppk.....',
      '....kbbbbbk.....',
      '....kkkkkkk.....',
    ], [
      '................',
      '.....kyaaaak....',
      '....kcaaaaaaak..',
      '...kscaaaaaaaak.',
      '....kkcAAAAAAAk.',
      '....kcckkpkkkk..',
      '...kbbk..kbbk...',
      '...kkk....kkk...',
    ]],
  },
};
BODY.tunic.up = BODY.tunic.down;
BODY.robe.up = BODY.robe.down;
BODY.stout.up = BODY.stout.down;
// 小孩身体（6 行，放在第 10~15 行）
var BODY_CHILD = {
  down: [[
    '....kkcccckk....',
    '...kdkcccckdk...',
    '...kskccccksk...',
    '....kkppppkk....',
    '.....kbkkbk.....',
    '.....kkkkkk.....',
  ], [
    '................',
    '....kkcccckk....',
    '...kskcccckdk...',
    '....kkppppksk...',
    '.....kpkkbk.....',
    '.....kbk.kk.....',
  ]],
  left: [[
    '.....kcccck.....',
    '....kccdcck.....',
    '....kcbsbck.....',
    '.....kpppk......',
    '.....kbbbbk.....',
    '.....kkkkkk.....',
  ], [
    '................',
    '.....kcccck.....',
    '...kscdccsk.....',
    '....kbbbbbk.....',
    '....kbkkbk......',
    '....kk..kk......',
  ]],
};
BODY_CHILD.up = BODY_CHILD.down;

// 配件叠加（16 行坐标，'' 表示空行）。帧1 自动随身体下移 1px；
// 若某方向写成 [帧0, 帧1] 两组，则按帧取用（手持物跟随摆臂）
var ACC = {
  sword: { // 背剑（塞拉斯）
    down: ['', '', '', '', '', '............kk..', '...........kwwk.', '...........kbk..'],
    up: [
      '', '', '', '',
      '............kk..',
      '...........kbbk.',
      '..........kbbk..',
      '.........kwwwk..',
      '.........kwwk...',
      '........kwwk....',
      '.......kwwk.....',
      '......kwwk......',
      '.....kwwk.......',
      '......kk........',
    ],
    left: ['', '', '', '', '', '', '', '.............kk.', '............kbbk', '...........kwwk.', '...........kwk..'],
  },
  axe: { // 背斧（布兰）
    down: ['', '', '', '', '', '', '', '', '.............kk.', '............kaak', '............kak.', '.............k..'],
    up: [
      '', '', '', '', '', '',
      '..........kkkk..',
      '.........kaaaak.',
      '.........kaaakbk',
      '..........kkkbk.',
      '...........kbk..',
      '..........kbk...',
      '.........kbk....',
      '..........k.....',
    ],
    left: ['', '', '', '', '', '', '', '', '............kkk.', '...........kaaak', '...........kaaak', '............kbk.', '............kbk.'],
  },
  apron: { // 围裙（旅店老板）
    down: ['', '', '', '', '', '', '', '', '', '....kwwwwwwk....', '....kwwwwwwk....', '....kwwwwwwk....', '....kwwwwwwk....', '.....kwwwwk.....'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '', '...kwwk.........', '...kwwk.........', '...kwwk.........', '...kwwk.........', '....kk..........'],
  },
  goggles: { // 学徒护目镜
    down: ['', '', '', '', '...kakkaakkak...'],
    up: ['', '', '', '', '...kkkkkkkkkk...'],
    left: ['', '', '', '', '..kaakkkkkkkk...'],
  },
  staff: { // 艾琳的短杖（t 杖身，e/Y 杖头宝石），握在画面右侧的手里
    down: [[
      '', '', '',
      '.............kk.',
      '............kYek',
      '............keek',
      '.............kk.',
      '.............t..',
      '.............t..',
      '.............t..',
      '.............t..',
      '............ksk.',
      '.............t..',
      '.............t..',
      '.............k..',
    ], [
      '', '', '', '', '',
      '.............kk.',
      '............kYek',
      '............keek',
      '.............kk.',
      '.............t..',
      '.............t..',
      '.............t..',
      '............ksk.',
      '.............t..',
      '.............k..',
    ]],
    up: [[
      '', '', '',
      '..kk............',
      '.keYk...........',
      '.keek...........',
      '..kk............',
      '..t.............',
      '..t.............',
      '..t.............',
      '..t.............',
      '.ksk............',
      '..t.............',
      '..t.............',
      '..k.............',
    ], [
      '', '', '', '', '',
      '..kk............',
      '.keYk...........',
      '.keek...........',
      '..kk............',
      '..t.............',
      '..t.............',
      '..t.............',
      '.ksk............',
      '..t.............',
      '..k.............',
    ]],
    left: [[
      '', '', '', '',
      '..kk............',
      '.kYek...........',
      '.keek...........',
      '..kk............',
      '...t............',
      '...t............',
      '...t............',
      '...ks...........',
      '...t............',
      '...t............',
      '...k............',
    ], [
      '', '', '', '', '',
      '.kk.............',
      'kYek............',
      'keek............',
      '.kk.............',
      '..t.............',
      '..t.............',
      '..ts............',
      '...t............',
      '...t............',
      '...k............',
    ]],
  },
};
function pad16(rows) { return rows.map(function (r) { return r === '' ? '................' : r; }); }

function makeChar(pal, o) {
  var out = {};
  ['down', 'up', 'left'].forEach(function (dir) {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var child = o.body === 'child';
      var hy = (child ? 2 : 0) + f; // 帧1 整体下沉 1px
      var px = blank(16, 16);
      var accAt = function (a) {
        var v = ACC[a][dir];
        if (!v || !v.length) return;
        if (Array.isArray(v[0])) px = over(px, pad16(v[f]), 0, child ? 2 : 0);
        else px = over(px, pad16(v), 0, hy);
      };
      px = over(px, child ? BODY_CHILD[dir][f] : BODY[o.body][dir][f], 0, child ? 10 : 8);
      (o.under || []).forEach(accAt);
      px = over(px, HEAD[o.head][dir], 0, hy);
      if (o.beard && BEARD[o.beard][dir]) px = over(px, BEARD[o.beard][dir], 0, hy);
      (o.acc || []).forEach(accAt);
      frames.push(S(pal, px));
    }
    out[dir] = frames;
  });
  return out;
}

// @@HERO_BEGIN
// ---------------------------------------------------------------------------
// 四位主角 32x32 战斗图（面朝左，按官方立绘重画）
// 行格式：'N|内容' 表示从第 N 列开始写内容（前面补 '.'），普通字符串原样使用；
// 先只画填色和内部线条，最后由 outline() 自动描 1px 外轮廓（FX 字符不参与描边）。
// ---------------------------------------------------------------------------
function grid(list, w, h) {
  w = w || 32; h = h || 32;
  var dots = new Array(w + 1).join('.');
  var out = list.map(function (r) {
    var m = /^(\d+)\|(.*)$/.exec(r);
    if (m) r = dots.slice(0, +m[1]) + m[2];
    return (r + dots).slice(0, w);
  });
  while (out.length < h) out.push(dots);
  if (out.length > h) throw new Error('行数超过 ' + h);
  return out;
}
// 自动外描边：透明像素若 4 邻域有非 skip 的实色像素，则填 ink
function outline(px, ink, skip) {
  skip = '.' + (skip || '');
  var h = px.length, w = px[0].length;
  var solid = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && skip.indexOf(px[y][x]) < 0; };
  return px.map(function (r, y) {
    return r.replace(/./g, function (c, x) {
      if (c !== '.') return c;
      return (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) ? ink : '.';
    });
  });
}
function stack(w, h, list) { // [[rows, dx, dy], ...] 依次叠加
  var out = blank(w, h);
  list.forEach(function (l) { if (l) out = over(out, l[0], l[1] || 0, l[2] || 0); });
  return out;
}
function rotL(px) { // 逆时针旋转 90°（头顶朝左）
  var h = px.length, w = px[0].length, out = [];
  for (var y = 0; y < w; y++) { var s = ''; for (var x = 0; x < h; x++) s += px[x][w - 1 - y]; out.push(s); }
  return out;
}
function crop(px, x, y, w, h) { return px.slice(y, y + h).map(function (r) { return r.substr(x, w); }); }
function line(px, x0, y0, x1, y1, ch) { // 在 px 上画直线（Bresenham）
  var out = px.map(function (r) { return r.split(''); });
  var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
  for (;;) {
    if (y0 >= 0 && y0 < out.length && x0 >= 0 && x0 < out[0].length) out[y0][x0] = ch;
    if (x0 === x1 && y0 === y1) break;
    var e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return out.map(function (r) { return r.join(''); });
}
// 16x16 行走图：base = 帧0；帧1 = 上半身（0..split-1 行）下沉 1px，再叠加 f1 覆盖层（摆臂/迈腿）
function walk2(pal, base, split, f1) {
  var top = base.slice(0, split), bot = base.slice(split);
  var sunk = over(blank(16, 16), bot.map(function (r) { return r; }), 0, split);
  sunk = over(sunk, top, 0, 1);
  return [S(pal, outline(base, 'k')), S(pal, outline(over(sunk, f1 || []), 'k'))];
}
function hero16(pal, d) {
  return {
    down: walk2(pal, grid(d.down, 16, 16), d.split || 12, d.down1 && grid(d.down1, 16, 16)),
    up: walk2(pal, grid(d.up, 16, 16), d.split || 12, d.up1 && grid(d.up1, 16, 16)),
    left: walk2(pal, grid(d.left, 16, 16), d.split || 12, d.left1 && grid(d.left1, 16, 16)),
  };
}
function shear(px, shifts) { // shifts: [[起始行, dx], ...] 用于后仰
  return px.map(function (r, y) {
    var dx = 0;
    shifts.forEach(function (s) { if (y >= s[0]) dx = s[1]; });
    if (dx > 0) return (new Array(dx + 1).join('.') + r).slice(0, r.length);
    if (dx < 0) return (r + new Array(-dx + 1).join('.')).slice(-dx);
    return r;
  });
}
function rot180(px) { return mirror(px).reverse(); }
function R(n) { var a = []; for (var i = 0; i < n; i++) a.push(''); return a; }
// ---- 塞拉斯 ----
var HERO_SILAS = (function () {
var PAL = { k: '#24182a', e: '#24182a', s: '#f6d2aa', S: '#d8a07a', h: '#a85a3a', H: '#d08a58', g: '#6a3020',
  c: '#34466e', C: '#5470a4', d: '#1e2846', y: '#c89a48', a: '#e8a838', A: '#fad878', p: '#2e2a30', b: '#8a5a36',
  w: '#e8eef6', W: '#8e98ac', l: '#fad878', q: '#e8eef6' };
var head = grid([
  '12|h.hh..h',
  '11|hhhhhhhh.h',
  '10|hhHHhhhhhhhg',
  '10|hHhhHhhhhhhgg',
  '9|hhHhhhhhhhhhggg',
  '9|hhhhhhhhhhhhhggg',
  '8|hhhshhsshhhhhhgg',
  '9|hssssssshhhhhgg',
  '9|sskssskSShgggg',
  '9|sskssssySShhgg',
  '10|sssssSSShgg',
  '10|skkssSSgg',
]);
var headHurt = grid([
  '12|h.hh..h',
  '11|hhhhhhhh.h',
  '10|hhHHhhhhhhhg',
  '10|hHhhHhhhhhhgg',
  '9|hhHhhhhhhhhhggg',
  '9|hhhhhhhhhhhhhggg',
  '8|hhhshhsshhhhhhgg',
  '9|hskssskSShhhhgg',
  '9|ssskssskSShgggg',
  '9|sskssssskShhgg',
  '10|skkssSSShgg',
  '10|skkssSSgg',
]);
var torso = grid(R(11).concat([
  '17|ycd',
  '17|ycd',
  '11|wwyCcccddd',
  '11|Cwycccccdd',
  '11|CCycccccdd',
  '11|CCycccccdd',
  '11|CCyccccddd',
  '11|CCycccccdd',
  '11|byybbbbbbb',
  '11|cCycccccdd',
]));
var legs = grid(R(20).concat([
  '12|pppppppp',
  '11|pppppppppp',
  '11|pppp.ppppp',
  '10|ppppp.ppppp',
  '10|ppppp..pppp',
  '9|HHHHHg.HHHHHg',
  '9|bbbbbg.bbbbbg',
  '9|bbbbbg.bbbbbg',
  '8|bbbbbbg.bbbbbg',
  '7|bbbbbbbg.bbbbbbg',
  '7|ggggggg..gggggg',
]));
var tails = grid(R(21).concat([
  '9|cCCc.......cccd',
  '9|cCCc.......cccdd',
  '8|cCCcy.......ccddd',
  '8|cCCcy........cdddd',
  '8|cCcy..........cdddy',
  '8|yyy............yyy',
]));
var arm = grid(R(13).concat([
  '11|CCC',
  '10|CCCCc',
  '10|CCCcc',
  '10|CCcck',
  '10|CCcck',
  '9|yCCCy',
  '8|ssssS',
  '7|sssS',
  '7|sss',
]));
var sword = grid(R(19).concat([
  '9|b',
  '8|b',
  '5|WwwW',
  '6|wW',
  '5|wW',
  '4|wW',
  '3|wW',
  '2|wW',
  '1|wW',
  '0|wW',
  '0|W',
]));
var lantern = grid(R(19).concat([
  '21|k',
  '20|yyy',
  '20|lAl',
  '20|lll',
  '20|yyy',
]));
var scarf = grid(R(9).concat([
  '23|.AAa',
  '20|aaaAAaaa',
  '19|aaAaaayaAa',
  '10|aAAAaaaayyaaaAa',
  '10|yaaaaaayy....yaaA',
  '13|aAay.........yay',
  '13|aAa...........y',
  '14|y',
]));
// attack
var armA = grid(R(13).concat([
  '9|CCCC',
  '6|yCCCCcc',
  '4|ssyCCcc',
  '3|sssy',
  '4|sS',
]));
var swordA = grid(R(6).concat([
  '0|wW',
  '1|wW',
  '2|wW',
  '2|.wW',
  '3|.wW',
  '4|.wW',
  '5|wW',
  '1|WWWbb',
  '4|b',
]));
var legsA = grid(R(20).concat([
  '10|pppppppppp',
  '9|ppppppppppp',
  '8|pppp...pppppp',
  '7|pppp.....pppp',
  '6|ppppp......pppp',
  '5|HHHHHg......pppp',
  '5|bbbbbg.......pppp',
  '5|bbbbbg.......HHHHg',
  '4|bbbbbbg......bbbbbg',
  '3|bbbbbbbg.....bbbbbbbg',
  '3|ggggggg......gggggggg',
]));
var tailsA = grid(R(21).concat([
  '8|cCCc........cccdd',
  '7|cCCc..........ccddd',
  '7|cCcy............cdddd',
  '7|yyy..............ddyy',
  '27|yy',
]));
var scarfA = grid(R(9).concat([
  '25|aAAa',
  '20|aaaAAaaaaAAa',
  '19|aaAaaayaAaaAyy',
  '8|aAAAaaaayyaa..yyy',
  '8|yaaaaaayy',
  '11|aAay',
  '11|aAa',
  '12|y',
]));
var slash = grid(R(2).concat([
  '6|qq',
  '8|q',
  '9|q',
  '9|q',
  '9|q',
]));
var idle = outline(stack(32,32,[[torso],[legs],[tails],[lantern],[sword],[arm],[scarf],[head]]), 'k');
var attack = outline(stack(32,32,[[torso,-2,1],[legsA],[tailsA],[lantern,-2,1],[swordA],[armA],[scarfA],[head,-2,1]]), 'k', 'q');
var armC = grid(R(13).concat([
  '11|CCC',
  '10|CCCCc',
  '9|CCCCc',
  '8|yCCCy',
  '6|sssSS',
  '5|ssss',
  '5|sSS',
]));
var swordC = grid(R(3).concat([
  '6|w',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '3|WWWWWWW',
  '6|b',
  '6|b',
  '6|b',
  '6|y',
]));
var cast = outline(stack(32,32,[[torso],[legs],[tails],[lantern],[scarf],[head],[swordC],[armC]]), 'k');
cast = over(cast, grid(['6|A', '', '3|A.l.A', '', '6|A']), 0, 0);
cast = over(cast, grid(R(19).concat(['19|l...l', '', '18|l', '24|l'])));
var HURT_SH = [[0, 3], [8, 2], [14, 1], [20, 0]];
var hurt = outline(shear(stack(32,32,[[torso],[legs],[tails],[lantern],[sword],[arm],[scarf],[headHurt]]), HURT_SH), 'k');
hurt = over(hurt, grid(['27|q', '26|qq', '26|qq', '', '', '', '', '', '', '', '0|q', '1|q', '', '0|qq']));
// ko
var headKO = grid([
  '12|h.hh..h',
  '11|hhhhhhhh.h',
  '10|hhHHhhhhhhhg',
  '10|hHhhHhhhhhhgg',
  '9|hhHhhhhhhhhhggg',
  '9|hhhhhhhhhhhhhggg',
  '8|hhhshhsshhhhhhgg',
  '9|hssssssshhhhhgg',
  '9|ssssssssShgggg',
  '9|skksskkSSShhgg',
  '10|sssssSSShgg',
  '10|sskssSSgg',
]);
var koHead = rotL(mirror(crop(headKO, 7, 0, 18, 12)));
var koBody = grid(R(21).concat([
  '25|.AAa',
  '10|aaAaa..aaaAa',
  '10|aaaaCCCCCCCCyy..bb',
  '10|yaaCCCCCCCCCCCpppbbb',
  '11|ccCCCCyCCCcpppppbbbb',
  '11|cccccccbccppppppbbbb',
  '11|dcccccyccpppppppbbbb',
  '12|dddddyddpppppppHHbg',
  '13|yyyydd..........',
  '2|wwwwwwwwwwwWW',
]));
var ko = outline(stack(32,32,[[koBody],[koHead, 0, 13]]), 'k');
var P16 = { k: '#24182a', s: '#f6d2aa', S: '#d8a07a', h: '#a85a3a', H: '#d08a58', g: '#6a3020',
  c: '#34466e', C: '#5470a4', d: '#1e2846', y: '#c89a48', a: '#e8a838', A: '#fad878', p: '#2e2a30', b: '#8a5a36',
  w: '#e8eef6', W: '#8e98ac', l: '#fad878' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '',
    '4|h.hhh.h',
    '3|hhhhhhhhhh',
    '2|hhHHhhhhhhhg',
    '2|hHhhshhhshhg',
    '2|hhssssssssgg',
    '2|hsskssssksSg',
    '3|ssssssssSS',
    '4|AAaaaaay',
    '2|CCCyAaycccdaA',
    '2|sCCcyaycccds.aa',
    '2|sCbbbybbbbds..a',
    '3|cCcpppccdl',
    '4|ppp..ppp',
    '4|bbb..bbb',
  ],
  down1: R(11).concat([
    '2|.',
    '2|sC',
    '3|cCcpppccdl',
    '4|ppp..bbb',
    '4|bbb',
  ]),
  up: [
    '',
    '4|h.hhh.h',
    '3|hhhhhhhhhh',
    '2|hhHhhhhhhhhg',
    '2|hHhhhhhhhhhg',
    '2|hhhhhhhhhhgg',
    '2|hhhhhhhhhhgg',
    '3|hhhhhhhhgg',
    '3|aaAAaaaaaa',
    '2|CCcaAAacccdaa',
    '2|sCccaaaccds.aA',
    '2|sCyyyyyyyds..a',
    '3|cCcccccccd',
    '4|ppp..ppp',
    '4|bbb..bbb',
  ],
  up1: R(11).concat([
    '2|.',
    '2|sC',
    '3|cCcccccccd',
    '4|ppp..bbb',
    '4|bbb',
  ]),
  left: [
    '',
    '5|h.hh.h',
    '4|hhhhhhhh',
    '3|hHHhhhhhhh',
    '3|hHhhhhhhhhg',
    '2|hhsshhhhhhg',
    '2|ssssssShhgg',
    '2|skssSShhggg',
    '3|ssSSSaayy',
    '4|AAaaaaaaaA',
    '4|CCyccdd.aaA',
    '4|sCyccdl...a',
    '4|cCcpppdd',
    '5|ppp.pp',
    '4|bbbb.bbb',
  ],
  left1: R(12).concat([
    '',
    '5|Cccccd',
    '5|ppppp',
    '4|bbbbbb',
  ]),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// ---- 米拉 ----
var HERO_MIRA = (function () {
var PAL = { k: '#2a2234', e: '#2a7a8a', s: '#fadcc0', S: '#e2b096', h: '#eccb72', H: '#fff0b4', g: '#b88e44',
  w: '#fbf8f0', W: '#bcc4da', b: '#94c0e4', B: '#5a86bc', n: '#26386a', y: '#d8a440', m: '#8890a8', q: '#9ad8ff' };
var head = grid(R(1).concat([
  '12|hhhhhh',
  '10|hhHHHhhhhh',
  '9|hHHhhhhhhhhh',
  '9|hHhhhhhhhhhhg',
  '8|hhhhhhhhhhh.wg',
  '8|hhhsshhhhhwWwgg',
  '8|hssssssShhhwhhg',
  '8|hskSssskShhhhhg',
  '8|hseSsssehhhhhgg',
  '9|sssssSSShhhggg',
  '9|sskssSSShhgggg',
  '10|sssSShhhggg',
]));
var torso = grid(R(12).concat([
  '13|wbwww',
  '11|wwwbywWWw',
  '10|wwwwbyyWWWw',
  '10|wwwwbbbWWWWw',
  '10|wwwwbbbbWWWW',
  '10|wwwwbbbbWWWW',
  '10|wwwwbbbbWWWW',
  '10|yyyyyyyyyyyy',
  '10|wwwwbybbWWWW',
]));
var braid = grid(R(11).concat([
  '15|hh',
  '15|Hg',
  '14|hHg',
  '14|gHh',
  '14|hHg',
  '14|gHh',
  '14|hHg',
  '14|gHh',
  '14|hHg',
  '14|yyy',
  '14|hhg',
  '14|H.g',
]));
var cape = grid(R(12).concat([
  '18|wwww',
  '17|wwwwwW',
  '18|WwwwWnn',
  '19|WwWnnnn',
  '20|nnwnnnn',
  '20|nnnnnwnn',
  '20|nnnwnnnnn',
  '21|nnnnnwnnn',
  '21|wnnnnnnnnW',
  '22|nnnwnnnWWW',
  '23|nnnnWW..',
  '24|WWW',
]));
var skirt = grid(R(21).concat([
  '9|wwwwbybbWWWWW',
  '8|wwwwwbybbWWWWWW',
  '8|wwwwwbybbbWWWWW',
  '7|wwwwwwbybbbWWWWWW',
  '7|WwwwwwbbbbbbWWWWW',
  '8|WWWWWyyyyyWWWW',
]));
var legs = grid(R(26).concat([
  '10|bbbbb.bbbbb',
  '10|wWwWw.wWwWw',
  '10|wwWww.wwWww',
  '10|wWwWw.wWwWw',
  '9|wwwwww.wwwwwW',
]));
var staffTop = grid([
  '4|w',
  '1|mm.w.mm',
  '1|m.www.m',
  '2|wwWww',
  '0|wwwWwWwww',
  '2|wwWww',
  '1|m.www.m',
  '1|mm.w.mm',
  '4|w',
]);
var bells = grid(['1|m', '0|www', '0|wWw', '0|y.y']);
var pole = grid(R(9).concat(R(22).map(function () { return '4|W'; })).concat(['4|m']));
var staff = stack(32, 32, [[pole], [staffTop], [bells, 0, 8]]);
var arm = grid(R(13).concat([
  '11|ww',
  '10|wwwW',
  '9|wwwWW',
  '7|bwwwWW',
  '3|sssbbwWW',
  '3|sssk.wWW',
  '7|bwwW',
  '5|bbbwwW',
  '3|sssbb',
  '3|sss',
]));
var hairBack = grid(R(10).concat([
  '19|hgg',
  '19|hhgg',
  '19|hhgg',
  '20|hgg',
  '20|hg',
]));
var idle = outline(stack(32,32,[[cape],[hairBack],[torso],[skirt],[legs],[head],[braid],[staff],[arm]]), 'k');
var headClosed = over(head, grid(R(8).concat(['9|ssSssssS', '9|skksskkh'])));
var headHurt = over(head, grid(R(7).concat(['10|k....k', '10|sk...sk', '10|k....k', '', '10|skk'])));
// attack：铃杖向前挥出
var poleA = line(blank(32, 32), 7, 16, 19, 22, 'W');
var staffA = stack(32, 32, [[poleA], [staffTop, -1, 12], [bells, 3, 20]]);
var armA = grid(R(13).concat([
  '11|ww',
  '10|wwwW',
  '9|wwwwWW',
  '9|bwwwWW',
  '8|sbbbwWW',
  '7|sssbbWW',
  '8|ss..sss',
  '13|ssbb',
]));
var attack = outline(stack(32,32,[[cape,1,0],[hairBack,-1,1],[torso,-1,1],[skirt],[legs],[head,-2,1],[braid,-2,1],[staffA],[armA]]), 'k');
attack = over(attack, grid(R(9).concat(['2|q', '0|q', '', '', '', '', '', '', '', '', '', '', '0|q', '2|q'])));
// cast：闭眼祈祷，星环发光
var cast = outline(stack(32,32,[[cape],[hairBack],[torso],[skirt],[legs],[headClosed],[braid],[staff],[arm]]), 'k', 'y');
cast = over(cast, grid(['8|y', '', '9|H', '0|H', '', '', '9|y', '', '', '0|y', '', '1|H']));
var hurt = outline(shear(stack(32,32,[[cape],[hairBack],[torso],[skirt],[legs],[headHurt],[braid],[staff],[arm]]), [[0, 3], [8, 2], [14, 1], [20, 0]]), 'k');
hurt = over(hurt, grid(['27|q', '26|qq', '26|qq']));
var koHead = rotL(mirror(crop(over(head, grid(R(8).concat(['9|ssSssssS', '9|skksskkh']))), 7, 0, 18, 13)));
var koBody = grid(R(21).concat([
  '11|hHhHhHhy',
  '12|wwwwwwwwnnnn',
  '11|wwwwwbbbbbwwwnnwnn',
  '11|wwwwwbbbbbwwwwWWWsswwW',
  '11|wwwwwyyyyywwwwWWWsswwww',
  '11|WWwwwbbbbbWWWWWWW..wwww',
  '12|WWWWWWWWWWnnnn',
  '13|nnwnnnnnwnn',
  '1|mmmmmmmmmmmmmmmmmmmmmmm',
]));
var ko = outline(stack(32,32,[[koBody],[koHead, 0, 12]]), 'k');
var P16 = { k: '#2a2234', e: '#2a7a8a', s: '#fadcc0', S: '#e2b096', h: '#eccb72', H: '#fff0b4', g: '#b88e44',
  w: '#fbf8f0', W: '#bcc4da', b: '#94c0e4', B: '#5a86bc', n: '#26386a', y: '#d8a440', m: '#8890a8' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '0|.w',
    '0|wWw.hhhhh',
    '0|.W.hhHHhhhh',
    '1|WhhHhhhhhhw',
    '1|WhhsshhsshWh',
    '1|Whsssssssshh',
    '1|Whsessssesgh',
    '1|WhssssssSShH',
    '1|WhwwbywwWhg',
    '0|swwwbywWWHhW',
    '0|sWwwbywwWWgWW',
    '1|Wyyyyyyyyhw',
    '1|WwwwbbwwWWy',
    '1|WwwwbbwwWWW',
    '1|W.bb...bb',
    '4|ww..ww',
  ],
  down1: R(12).concat(['1|W', '1|W', '1|W.bb..bb', '1|W.ww..ww']),
  up: [
    '',
    '4|hhhhh.w',
    '3|hhHHhhhwWw',
    '2|hhHhhhhhhWh',
    '2|hhhhhhhhhhh',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhgg',
    '2|hhhhhhhhhgg',
    '2|wwhhhhhgHwW',
    '1|wwwwhhgwwHhwW',
    '1|wwwwwwwwwhHwW',
    '1|wWwwwwwwwWyyW',
    '2|nWwwwwwwWnHW',
    '2|nnWWWWWWnnW',
    '3|.bb...bb.W',
    '4|ww...ww..W',
  ],
  up1: R(12).concat(['', '', '3|.bb..bb', '3|.ww..ww']),
  left: [
    '1|w',
    '0|wWw',
    '1|W.hhhhh',
    '1|WhhHHhhhh',
    '1|WhHhhhhhhg',
    '1|Whsshhw.hg',
    '1|WssssShWhhg',
    '1|WesssShhhgg',
    '1|WssSSHhgg',
    '0|sswbyHhwnn',
    '0|ssWbygwwnnn',
    '1|WyyyHyywnnn',
    '1|WwwbywWWnn',
    '1|WwwbbwWWW',
    '1|W..bbb.b',
    '1|W..www.w',
  ],
  left1: R(13).concat(['1|W', '1|W..bbbb', '1|W..wwww']),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// ---- 布兰 ----
var HERO_BRAN = (function () {
var PAL = { k: '#24161a', e: '#24161a', s: '#f6caa6', S: '#d4906e', r: '#9c4228', R: '#c8643a', D: '#5e2414',
  t: '#a8443a', T: '#6c2a26', a: '#a87848', A: '#d0a064', B: '#5a3c2c', o: '#c8963c', O: '#a8d0dc',
  m: '#7c7e8c', M: '#d4d8e0', n: '#e48c74', q: '#a8d0dc' };
var head = grid(R(6).concat([
  '12|sssss',
  '10|sssssssS',
  '9|sssssssssSr',
  '8|ooooooosssSrr',
  '8|oOOooOOosSSrrr',
  '8|ooooooooosSrrD',
  '8|rrsssrrssSrrrD',
  '8|skssskssSSrrD',
  '6|nnnssssSSSrrrD',
  '6|nnnsssssSrrrD',
]));
var beard = grid(R(14).concat([
  '7|rRrkkkrrrrD',
  '7|rRrrrrrrrrD',
  '7|rrRrrrrrrDD',
  '8|rrrrrrrrDD',
  '8|rRrrrrRrD',
  '8|mMm..mMm',
  '8|rRr..rRr',
  '8|mMm..mMm',
  '9|rD...rD',
  '9|r....r',
]));
var body = grid(R(15).concat([
  '14|tttttT',
  '12|ttttttttTT',
  '9|tttAAaaaaattTTT',
  '8|ttaAAaaaaaatTTTT',
  '8|ttaAaaaaaaaTtTTT',
  '8|ttaAaaaaaaaTtSST',
  '8|BBBBoBBBBBBBsSST',
  '8|aAaaaaaaaaBmsST',
  '8|aAaaaaaaaaBmT',
  '8|aAaaaaaaaaBmT',
  '9|aaaaaaaaaB',
  '9|BBBB..BBBB',
  '8|BBBBB..BBBBB',
  '7|mmBBBB..mmBBBB',
  '7|MmBBBB..MmBBBB',
]));
var axeHead = grid([
  '19|MMMMMM',
  '17|MMmmmmmmM',
  '16|MmmmmMmmmmm',
  '15|MRmmmmmmmmmm',
  '15|MRmmmMmmmmmmm',
  '15|MRmmmmmmmmBBmm',
  '16|MRmmmmmmmBBmmmm',
  '17|RRRmmmmmBBmmmm',
  '19|RRRmmmBBMmm',
  '25|.BB.m',
]);
function axeAt(x0, y0, x1, y1, hx, hy) {
  return stack(32, 32, [[line(line(blank(32, 32), x0, y0, x1, y1, 'a'), x0, y0 - 1, x1, y1 - 1, 'A')], [axeHead, hx, hy]]);
}
var axe = axeAt(0, 19, 26, 7, 0, 0);
var arm = grid(R(14).concat([
  '2|ssssk',
  '1|sSssSk',
  '1|sSsSSk',
  '2|SSSk',
]));
var idle = outline(stack(32,32,[[body],[axe],[head],[beard],[arm]]), 'k');

var headHurt = over(head, grid(R(13).concat(['8|k...k', '9|k...k', '8|k...k'])));
var beardHurt = over(beard, grid(R(14).concat(['9|kkkkk', '9|kRRRk'])));
var headClosed = over(head, grid(R(13).concat(['8|skkskks'])));
var hurt = outline(shear(stack(32,32,[[body],[axe],[headHurt],[beardHurt],[arm]]), [[0, 3], [10, 2], [16, 1], [22, 0]]), 'k');
hurt = over(hurt, grid(R(4).concat(['24|q', '23|qq', '23|qq', '', '', '', '', '', '', '', '', '', '0|q', '1|q', '', '0|qq'])));
var koHead = rotL(mirror(crop(over(head, grid(R(13).concat(['8|skkskks']))), 5, 6, 18, 10)));
var koBody = grid(R(20).concat([
  '26|MM',
  '25|mmBB',
  '11|rRrmMmr...ttt.BBBBB',
  '10|rRrrrrrrrtttttTBBBBB',
  '10|rrRrrAAaaaaaaaaBBB',
  '9|mMmrrrAaaaaaaaaaBBBB',
  '9|rRrrrrrAaaaaaaaaaBBBmM',
  '10|DrrrrDaaaaaaaaaBBBmmm',
  '11|mMm.TTTTTTTTTTT',
  '12|rD',
]));
var koAxe = grid(R(25).concat([
  '18|MMMM',
  '16|MmmmmmmBB',
  '15|MRmmmmmmBBaaaaaaaaaa',
  '16|RRmmmmmBB',
  '18|RRmm',
]));
var ko = outline(stack(32,32,[[koAxe, -13, 2],[koBody],[koHead, 0, 14]]), 'k');

var armA = grid(R(16).concat([
  '14|ssssk',
  '13|sSssSk',
  '13|sSsSSk',
  '14|SSSk',
]));
var axeA = stack(32, 32, [[line(line(blank(32, 32), 5, 24, 16, 18, 'a'), 5, 23, 16, 17, 'A')], [rot180(axeHead), 0, 0]]);
// attack：前倾，大斧向前劈下
var attack = outline(stack(32,32,[[body, -1, 0],[head,-3,2],[beard,-3,2],[axeA],[armA]]), 'k', 'q');
attack = over(attack, grid(R(14).concat(['0|q', '0|q', '1|q', '', '', '', '', '', '', '', '', '', '', '', '18|qq'])));
// cast：闭眼运劲，斧刃迸出锻火
var cast = outline(stack(32,32,[[body],[axe],[headClosed],[beard],[arm]]), 'k');
cast = over(cast, grid(['14|R..A', '', '13|A', '', '30|R', '31|A', '', '', '', '', '13|R', '', '', '', '', '', '0|A', '', '1|R']));
var P16 = { k: '#24161a', s: '#f6caa6', S: '#d4906e', r: '#9c4228', R: '#c8643a', D: '#5e2414',
  t: '#a8443a', T: '#6c2a26', a: '#a87848', A: '#d0a064', B: '#5a3c2c', o: '#c8963c', O: '#a8d0dc',
  m: '#7c7e8c', M: '#d4d8e0', n: '#e48c74' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '9|MMMM',
    '8|MmmmmmM',
    '9|mmBBmm',
    '4|sssss.aA',
    '3|sssssssa',
    '2|ooooooooo',
    '2|oOOoOOoor',
    '2|rsksskssr',
    '2|rRnnnnRrr',
    '1|ttRrrkrrrtT',
    '1|ttrRrrrRrtT',
    '1|smMaAaamMTs',
    '1|sraAaaaarTs',
    '2|BBBoBBBBB',
    '2|mBBB.mBBB',
    '2|MmBB.MmBB',
  ],
  down1: R(13).concat(['', '2|mBBB.BBBB', '2|MmBB.mmBB']),
  up: [
    '10|MMMM',
    '9|MmmmmmM',
    '10|mmBBmm',
    '4|sssss.aA',
    '3|sssssssa',
    '2|sssssssss',
    '2|oooooooooA',
    '2|rrSsssSrra',
    '2|rrrsssrrr',
    '1|tttttttttTT',
    '1|ttTttttttTT',
    '1|sttTBTTtTTs',
    '1|sttTBTtttTs',
    '2|BBBBBBBBB',
    '2|BBBB.BBBB',
    '2|BBBB.BBBB',
  ],
  up1: R(13).concat(['', '2|BBBB.BBBB', '2|BBBB.BBBB']),
  left: [
    '10|MMMM',
    '9|MmmmmmM',
    '10|mmBBmm',
    '5|sssss.a',
    '4|ssssssa',
    '3|oooooossrr',
    '3|oOOoossrrr',
    '2|nnksssSrrD',
    '1|nnnRsSrrrD',
    '2|RrrrRrtttT',
    '2|rrRrrrttTT',
    '2|mMrmMaaTsT',
    '2|AaaaaaaTs',
    '2|BBBoBBBB',
    '3|mBBB.BBB',
    '2|MmBB..mBB',
  ],
  left1: R(13).concat(['', '3|mBBBBBB', '3|MmBBBB']),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// ---- 艾琳 ----
var HERO_EILEEN = (function () {
var PAL = { k: '#1e1824', s: '#f8dcc4', S: '#dcaa92', h: '#e2e4ee', g: '#9ca2bc', v: '#6c4a9e', V: '#9070c0',
  u: '#3c2862', w: '#f6f2ea', G: '#4c4854', p: '#26222c', b: '#40343a', t: '#946038', y: '#dcb450', j: '#4a8ae8',
  r: '#ea4c38', e: '#3c2862', q: '#9ca2bc' };
var head = grid(R(2).concat([
  '13|hhhhh',
  '11|hhhhhhhhh',
  '10|hhhhhhhhghhg',
  '9|hhhhhhhhhghhg',
  '9|hhghhhhhhhghgg',
  '9|hhhshhhgshhhgg',
  '9|hsssshssSShhgg',
  '9|sskSssskSShgg',
  '9|sseSsseSShgg',
  '10|sssssSShhg',
  '10|skkssShgg',
  '11|ssSS',
]));
var tail = grid([
  '21|hhh',
  '17|Vv.vhhhg',
  '17|vvuvhhhhg',
  '18|u.uhhhhhg',
  '23|hhhhg',
  '24|hhhhg',
  '24|hhhhg',
  '25|hhhg',
  '25|hhhg',
  '26|hhg',
  '26|hhg',
  '27|hg',
  '27|g',
]);
var cloak = grid(R(10).concat([
  '18|Vu',
  '17|Vvu',
  '12|VVVvVvvvvu',
  '11|VVVvvvvvvvvu',
  '11|Vvvu.vvvvvvvu',
  '11|vvvu.vvvvvvvvu',
  '12|vu..vvvvvvvvvu',
  '17|vvvvvvvvuu',
  '18|vvvvvvvuu',
  '19|vvvvvuu',
  '20|vvvuu',
  '21|uu',
]));
var torso = grid(R(13).concat([
  '12|wwGGGG',
  '11|wwGGyGGG',
  '11|wGGGGGGG',
  '11|wGGyGGGG',
  '11|wGGGGGGG',
  '11|GGGyGGGG',
  '11|pppppppp',
]));
var skirt = grid(R(19).concat([
  '10|pppppppppppp',
  '9|ppGpppGppppGpp',
  '9|ppGpppGppppGpp',
  '8|pppGppppGpppGppp',
  '8|ppGpppGppppGpppp',
]));
var legs = grid(R(24).concat([
  '11|ss...ss',
  '10|bbbb..bbbb',
  '10|bbbb..bbbb',
  '10|bbbb..bbbb',
  '9|bbbbb..bbbb',
  '8|bbbbbb.bbbbb',
  '8|pppppp.ppppp',
]));
var book = grid(R(18).concat([
  '16|g',
  '17|g',
  '17|tttt',
  '17|tyyt',
  '17|tyyt',
  '17|tttt',
]));
var arm = grid(R(14).concat([
  '12|vvu',
  '8|wwwvvu',
  '5|sswwwwu',
  '5|ss',
]));
var wand = stack(32, 32, [[line(blank(32, 32), 7, 15, 2, 10, 't')], [grid(R(7).concat(['1|w', '0|jwj', '1|j']))]]);
var idle = outline(stack(32,32,[[tail],[cloak],[torso],[skirt],[legs],[book],[head],[wand],[arm]]), 'k');
var headClosed = over(head, grid(R(9).concat(['9|ssSsssSS', '9|skkssskk'])));
var headHurt = over(head, grid(R(8).concat(['10|k....k', '10|sk...sk', '10|k....k', '', '10|skk'])));
// attack：短杖前指，放出光弹
var armA = grid(R(14).concat([
  '5|sswwwwvvu',
  '4|ssss',
]));
var wandA = stack(32, 32, [[line(blank(32, 32), 6, 14, 1, 14, 't')], [grid(R(13).concat(['0|w', '0|j', '0|j']))]]);
var attack = outline(stack(32,32,[[tail,-1,1],[cloak,0,0],[torso,-1,1],[skirt],[legs],[book],[head,-1,1],[wandA],[armA]]), 'k', 'jq');
attack = over(attack, grid(R(12).concat(['0|q', '', '0|q'])));
// cast：短杖高举，红蓝金三颗光球环绕
var armC = grid(R(10).concat([
  '5|ss',
  '5|sss',
  '6|www',
  '7|wwwvv',
  '9|wwvvu',
  '11|vvu',
]));
var wandC = stack(32, 32, [[line(blank(32, 32), 6, 10, 3, 5, 't')], [grid(R(2).concat(['2|w', '1|jwj', '2|j']))]]);
function orb(c) { return grid(['1|' + c, '0|' + c + 'w' + c, '1|' + c]); }
var cast = outline(stack(32,32,[[tail],[cloak],[torso],[skirt],[legs],[book],[headClosed],[wandC],[armC]]), 'k', 'rjy');
cast = stack(32, 32, [[cast], [orb('r'), 0, 15], [orb('j'), 27, 17], [orb('y'), 1, 23], [grid(R(14).concat(['4|r', '5|r', '', '26|j', '25|j', '', '', '', '', '', '', '5|y', '6|y', '', '', '']))], [grid(['0|j', '', '6|j'])]]);
var hurt = outline(shear(stack(32,32,[[tail],[cloak],[torso],[skirt],[legs],[book],[headHurt],[wand],[arm]]), [[0, 3], [8, 2], [14, 1], [20, 0]]), 'k');
hurt = over(hurt, grid(['26|q', '25|qq', '25|qq', '', '', '', '', '', '', '', '0|q', '1|q', '', '0|qq']));
var koHead = rotL(mirror(crop(headClosed, 7, 0, 17, 14)));
var koBody = grid(R(21).concat([
  '',
  '12|vvvvvvvv',
  '11|VVvvvvvvvvvu..bbb',
  '11|wwwGGyGGppppppbbbbbb',
  '11|wwwGGGGGpGppGppsbbbbbbb',
  '11|vvvGGyGGppGppppsbbbbbbb',
  '12|uuuuuuupppppp...',
  '14|tttt',
  '14|tyyt',
  '2|hhhhhhhhhggg',
]));
var ko = outline(stack(32,32,[[koBody],[koHead, 0, 14]]), 'k');
var P16 = { k: '#1e1824', s: '#f8dcc4', S: '#dcaa92', h: '#e2e4ee', g: '#9ca2bc', v: '#6c4a9e', V: '#9070c0',
  u: '#3c2862', w: '#f6f2ea', G: '#4c4854', p: '#26222c', b: '#40343a', t: '#946038', y: '#dcb450', j: '#4a8ae8', e: '#5a4a8a' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '5|vVvVv',
    '4|hhhvhhh',
    '3|hhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhshhhhshhg',
    '2|hsssssssshg',
    '2|hsesssseshg',
    '2|hsssssssSSg',
    '2|VVvwwwwvVvu',
    '1|VVvvwGGwvvvu',
    '1|sVvwGyGGwvus',
    '1|svuwGyGGwuus',
    '2|vpppppppptt',
    '3|pGppGppGtyt',
    '4|bbb..bbb',
    '4|bbb..bbb',
  ],
  down1: R(12).concat(['', '3|pGppGppGtyt', '4|bbb..bbb', '4|bbb']),
  up: [
    '5|vVvVv',
    '4|hhhvhhh',
    '3|hhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhgg',
    '2|ghhhhhhhhgg',
    '2|vvvhhhhgvvu',
    '1|VVvvvhhgvvvu',
    '1|sVvvvvhvvvus',
    '1|sVvvvvgvvvus',
    '2|vvvvvvvvvuu',
    '3|ppGppGppGp',
    '4|bbb..bbb',
    '4|bbb..bbb',
  ],
  up1: R(12).concat(['', '3|ppGppGppGp', '4|bbb..bbb', '4|bbb']),
  left: [
    '7|vVv',
    '5|hhhvhhh',
    '4|hhhhhhhhhh',
    '3|hhhhhhhhhhhh',
    '3|hhhshhhhggghh',
    '2|ssssshhhhg..hg',
    '2|sesssShhgg...h',
    '2|sssSShhgg',
    '4|SVVvvvvu',
    '3|wwwVvvvvu',
    '2|jsswGVvvvu',
    '1|j..wGGVvvvu',
    '3|ppppttvvu',
    '3|pGppGytp',
    '4|bbb.bbb',
    '4|bbb.bbb',
  ],
  left1: R(12).concat(['', '3|pGppGytp', '4|bbbbbb', '4|bbb']),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// @@HERO_END

var K = '#24182a';      // 统一描边色
var SKIN = '#f6c79a';
var chars = {
  silas: HERO_SILAS.chars, // 按立绘重画，见上方 @@HERO 段
  mira: HERO_MIRA.chars, // 按立绘重画，见上方 @@HERO 段
  bran: HERO_BRAN.chars, // 按立绘重画，见上方 @@HERO 段
  elder: makeChar({ k: K, s: SKIN, h: '#f0f0f0', g: '#b8b8c8', w: '#ffe8d0', c: '#3a9a4a', d: '#246830', p: '#246830', b: '#5a3a20' },
    { head: 'bald', beard: 'long', body: 'robe' }),
  keeper: makeChar({ k: K, s: SKIN, h: '#a8a8b4', g: '#6e6e80', c: '#7a5a3a', d: '#523a26', p: '#523a26', b: '#3a2a1a' },
    { head: 'short', beard: 'short', body: 'robe' }),
  villager_m: makeChar({ k: K, s: SKIN, h: '#7a4a24', g: '#4e2c14', c: '#5a9a3a', d: '#3a6a24', p: '#8a6a40', b: '#4e2c14' },
    { head: 'short', body: 'tunic' }),
  villager_f: makeChar({ k: K, s: SKIN, h: '#a0542a', g: '#6a3218', c: '#d0604a', d: '#9a3a2e', p: '#9a3a2e', b: '#5a3020' },
    { head: 'long', body: 'robe' }),
  child: makeChar({ k: K, s: SKIN, h: '#f09030', g: '#b05a18', c: '#e8c040', d: '#b08a20', p: '#4a6ab0', b: '#6a3a1a' },
    { head: 'short', body: 'child' }),
  merchant: makeChar({ k: K, s: SKIN, a: '#6a4a8a', y: '#e8c040', h: '#5a3a20', g: '#5a3a20', c: '#3a8a8a', d: '#246060', p: '#6a4a30', b: '#3a2a1a' },
    { head: 'hat', body: 'tunic' }),
  innkeeper: makeChar({ k: K, s: SKIN, h: '#6a4a30', g: '#4a3020', w: '#f4f0e4', c: '#c86a3a', d: '#8a4426', p: '#5a4a3a', b: '#3a2a1a' },
    { head: 'bald', body: 'stout', acc: ['apron'] }),
  nun: makeChar({ k: K, s: SKIN, h: '#8a8a9a', w: '#2a2a48', v: '#f0f0f8', g: '#1a1a30', c: '#2a2a48', d: '#1a1a30', p: '#1a1a30', b: '#1a1a30' },
    { head: 'veil', body: 'robe' }),
  greycrown: makeChar({ k: '#0e0a14', s: SKIN, c: '#2c2438', d: '#1a1424', g: '#0e0a14', e: '#c0a0ff', a: '#a8a8b8', p: '#1a1424', b: '#0e0a14' },
    { head: 'hood', body: 'robe' }),
  apprentice: makeChar({ k: K, s: SKIN, h: '#8a5a2a', g: '#5a3a18', c: '#b08a50', d: '#7a5a30', p: '#4a5a7a', b: '#3a2a1a', a: '#7ad0e0' },
    { head: 'short', body: 'stout', acc: ['goggles'] }),
  eileen: HERO_EILEEN.chars, // 按立绘重画，见上方 @@HERO 段
};

// ---------------------------------------------------------------------------
// BATTLERS：四位主角 32x32 战斗图见上方 @@HERO 段
// ---------------------------------------------------------------------------
var battlers = { silas: HERO_SILAS.bat, mira: HERO_MIRA.bat, bran: HERO_BRAN.bat, eileen: HERO_EILEEN.bat };

// @@EN_BEGIN
// ---------------------------------------------------------------------------
// ENEMIES（面朝右）
// ---------------------------------------------------------------------------
var enemies = {
  e_jelly: S({'k': '#123a48', 'c': '#38c8d8', 'l': '#8ef0f0', 'd': '#1a8494', 'w': '#ffffff', 'e': '#10202a'}, [
    '........................',
    '........................',
    '........................',
    '............kkk.........',
    '..........kklllk........',
    '........kklllccck.......',
    '.......klllwccccck......',
    '......kllwwccccccdk.....',
    '......klwccccccccck.....',
    '.....klwcccccccccldk....',
    '....kkwcccccccccccck....',
    '...klllccccccccccccck...',
    '..kllcccccccccceccceck..',
    '.kllcccccccccccecccecdk.',
    '.kllcccccccccccccccccdk.',
    '.klccccccccccccceeeccdk.',
    '.klccccccccccccccccccdk.',
    '.kdcclccccccccccccclddk.',
    '.kddcccccccccccccccdddk.',
    '..kdddcccccccccccddddk..',
    '...kddddddddddddddddk...',
    '....kkddddddddddddkk....',
    '......kkkkkkkkkkkk......',
    '........................',
  ]),
  e_wolf: S({'k': '#1c1c28', 'g': '#8a8ea0', 'l': '#c0c4d4', 'd': '#585c72', 'n': '#3a3c50', 'y': '#ffd040', 'w': '#ffffff'}, [
    '.....................k..........',
    '....................klk.........',
    '....................kldk........',
    '.................k..klgk........',
    '................knk.klggk.......',
    '................kgkkllgggk......',
    '................kgdklgddggkk....',
    '..kkk.........k.kgdnlggdggglk...',
    'kklllk.......kgkkgnnlggggykgdk..',
    'dllgggk......kgdggnnlggggggggkk.',
    'klgggggkkkkkkggdddndlgggggggggk.',
    'kdgggggglllldgddddndggggggkkkkkk',
    'kddgggggggggdndddddndggggggwgwdk',
    '.kdgggggggggdnnddddndddgggdddddk',
    '..klgggggggggdnnndddndggggdddddk',
    '..klggggggggggdnnndddnnlgwdkkkk.',
    '..klgggggggggggddnnnnndlgwddk...',
    '..klgggggggggggggdnnnndgggdk....',
    '..kdggggggggggggggddndlggddk....',
    '..kddgggggggggggggggdlgggddk....',
    '...kddggggggggggggggggggddk.....',
    '....kdddggggggggggggggddddk.....',
    '.....kdddgggdddddgggdddddk......',
    '....kgnndgggdddddggddddnnk......',
    '....kgdnklggdkkkklgddnngnk......',
    '....kgdnklggdk..klgdkkgdnk......',
    '....kgdnklggdk..klgdkkgddk......',
    '...kngnnklgddk..klgdkknddnk.....',
    '...knnnndkdkdk.kdddkkknknnnk....',
    '....knnkkdddk..kddddk.knnnk.....',
    '.....kk..kkk....kkkk...kkk......',
    '................................',
  ]),
  e_bat: S({'k': '#1a1020', 'b': '#6a4a7a', 'l': '#9a78aa', 'd': '#432c52', 'm': '#4e2e5e', 'n': '#2e1a3a', 'r': '#ff4040', 'w': '#ffffff'}, [
    '........................',
    '........................',
    '........................',
    '........................',
    '.k.......k.....k......k.',
    'kbk.....klk...kdk....knk',
    'kbmk....klbkkkldk...kbnk',
    'kbmmk...klbbllldk.kkbbnk',
    'bbmmmkk.klbbbbbdkkbbbmmk',
    'bmmmmmbkklbbbbbbkbbmmmmn',
    'bmmmmmmnllbbbbbbdnmmmmmn',
    'nmmmmmmnlbbbbrbrdnmmmmnn',
    'nmmmmmmnlbbbbbbbdnmmmmnn',
    'kbnnnmmndbbbbwbwdnnnnmnk',
    'knnnnmnnddbbbbdddnnnnnnk',
    'knnkknnnndddddddnnnkknnk',
    '.kk.knnkkndddddkknnk.kk.',
    '.....kk..kkkdkk..kk.....',
    '............k...........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
  ]),
  e_shroom: S({'k': '#24122a', 'p': '#a03ab8', 'P': '#d070e0', 'q': '#601a78', 'y': '#d8f060', 's': '#f0dcb0', 'S': '#fff4d8', 't': '#c0a070'}, [
    '........................',
    '........................',
    '.......kkkkkkkkkk.......',
    '.....kkPPPPPPPPPPkk.....',
    '...kkPPPpyypppppppPkk...',
    '..kPyPppyyypppppypppPk..',
    '.kPyyypppppppppyyypppqk.',
    '.kPpypppppyypppppyppppk.',
    'kPPppppppyyyypppppppppqk',
    'kPyyppppppyypppppppyypqk',
    'kPpppppppppppppppppyppqk',
    'kqqqqqqqqqqqqqqqqqqqqqqk',
    'kqqqqqqqqqqqqqqqqqqqqqqk',
    '.kkkkkkSSSSkSSSktkkkkkk.',
    '......kSssskkskktk......',
    '......kSsskksssktk......',
    '......kSsssskkkstk......',
    '......kSsssssssstk......',
    '......kSsssssssstk......',
    '......kSsssssssssk......',
    '.....kttstttttstttk.....',
    '.....kttttttttttttk.....',
    '......kkttkkkkttkk......',
    '........kk....kk........',
  ]),
  e_imp: S({'k': '#200c14', 'r': '#d04040', 'l': '#f27a5a', 'd': '#8a2028', 'm': '#5a2a6a', 'n': '#3a1648', 'h': '#4a3a3a', 'y': '#ffe040', 'e': '#200c14', 'w': '#ffffff'}, [
    '.........k............k.....',
    '........khk..........khk.k..',
    '.........khk........khhh.h..',
    '.........khhk.kkkkkkhhhhhh..',
    '.........khhhkllllllhhk.....',
    '..k.......khhllrrrrrrhkk....',
    '.knk......khllrrrrrrrrhhk...',
    '.knmk.....kllrrrrkkrrkdhk...',
    '.knmmk....klrrrrryerryehk...',
    '.knmmmk..kdlrrrrrrrrrrddk...',
    '..knmmmk..kdrrrrrrkwkwkhk...',
    '..knmmmmk.klrrrrrrrkkkdhk...',
    '..knmmmmmk.klrrrrrrrddhhk...',
    '..knnnmmmnkllrrrrrrrrkhhk...',
    '.knnnnnmmnllrrrrrrrrdddhk...',
    '.knnnknmmnlrrrrrrrdddddhk...',
    'knkkk.knnnlrrrrrrrdddkhhk...',
    '.k....knnnlrrrrrrrdkkkhhk...',
    '.......knklrrrrrrddk.khhk...',
    '........kklrrrrrrddk.khhk...',
    '........kdlrddddrrk..khhk...',
    '......kkddrrddddrrdk.khhk...',
    '...kkkdddklrdkkklrdk.khhk...',
    '.kkddddkkklddk.kdrdk.khhk...',
    'kddddkk..klddk.kdrdk.khhk...',
    '.kddk....kddk...kddk.khhk...',
    '..kk.....kddk...kddk..kk....',
    '..........kk.....kk.........',
  ]),
  e_bones: S({'k': '#1a1418', 'b': '#e6dcc0', 'l': '#fffaea', 'd': '#a89c80', 'r': '#8a5a2a', 'R': '#b07a3a', 'q': '#5a3a1a', 's': '#b8c0cc', 'w': '#fffaea', 'S': '#6e7686', 'i': '#6e7686', 'I': '#b8c0cc', 'j': '#3a2a1a', 'e': '#ff3030', 'y': '#b07a3a'}, [
    '................................',
    '.............kkkkkkkk...........',
    '............kIIIIIIIIk..........',
    '...........kIIiiiiiiiik......kk.',
    '..........kIIiiiiiiiiijk....kSSk',
    '..........kjjjjjjjjjjjjk....kSSk',
    '..........kjjjjjjjjjjjjk...kSSk.',
    '...........klllllllkkdk....kSSk.',
    '...........kdbbbbbbkedk...kSSk..',
    '...........kddbbbbbbbdk...kSSk..',
    '............klbbbkbkbkk..kSSk...',
    '......kkkk.kkklbbbbbddk.kwSSk...',
    '.....kRRRRkdlllbbbbbddk.kSSk....',
    '....kRRrrrrddbkbkbkbdk.kwSSk....',
    '...kRRrrrrqrdbkbkbkbddkkSSk.....',
    '..kRRrqrrrrrqlbbbbbddjdSSSk.....',
    '..kRrrryrrrrqlbbbbdddjjjSk......',
    '..kRrryRyrqrqlbbbbddkkjjjk......',
    '..kRqrryrrrrqlbbbbdk.kdSjjk.....',
    '..kqqrrrrrrqqlbbbbdk..kkkjk.....',
    '..kqqrrrrrqqqddddbddk....k......',
    '...kqqrrrqqqlddddbdk............',
    '....kqqqqqqkldkkkldk............',
    '.....kqqqqkkldk.klbk............',
    '......kkkkklddk.kdbdk...........',
    '..........klddk.kdbdk...........',
    '..........kldk...kldk...........',
    '..........kldk...kldk...........',
    '..........klbk...klbkk..........',
    '.........kddddk..kddddk.........',
    '.........kddddk..kddddk.........',
    '..........kkkk....kkkk..........',
  ]),
  e_wisp: S({'k': '#141440', 'p': '#5a6ae0', 'P': '#9aa8ff', 'q': '#3a3aa0', 'c': '#c8f0ff', 'w': '#ffffff'}, [
    '........................',
    '........................',
    '.........k..............',
    '........kqk.............',
    '..k.....kPk.....k.......',
    '.kqk....kPpk...kqk......',
    '.kqpk..kPPpqk.kPqk......',
    '..kPpk.kPpppkkPPqk......',
    '..kPppkkPppppPPppk......',
    '..kPpppkPqqqqqqppqk.....',
    '..kqppppqqqqqqqqpqk.....',
    '..kqpppqqqwwwwwqqpk.....',
    '...kPppqqwwcccccqpqk....',
    '...kqppqwwckcckccPqk....',
    '...kqppqwcckcckccPqk....',
    '....kPpqcccccccccPqk....',
    '....kqppcccckkcccqqk....',
    '....kqqppcccccccqqqk....',
    '.....kqqppcccccqqqk.....',
    '......kqqqqqqqqqqk......',
    '.......kqqqqqqqqk.......',
    '........kkkkkkkk........',
    '........................',
    '........................',
  ]),
  e_beetle: S({'k': '#18121a', 'r': '#8a7a6a', 'l': '#b8a890', 'd': '#5a4a40', 's': '#6e5e52', 'h': '#3e3448', 'H': '#6e6284', 'L': '#9a8eb0', 'y': '#ffb030'}, [
    '................................',
    '................................',
    '................................',
    '................................',
    '............................kk..',
    '...........................khhk.',
    '..........kkkkkkk...........kLk.',
    '.......kkklllllllkkk........kLHk',
    '.....kkllllrrrkrrrllkk..k...kLhh',
    '....klllrrrrrkrrrrrrrkkkhk..kLhh',
    '...kllkrrrrsrkrrrrrrrdkLhk..kLhk',
    '..kllrrkrrrrksrrsrrsdddkHk..kLhk',
    '.kllssrrkrsskrsrrrrdddLkHhk.kLhk',
    '.klrrrrrksrrkrrsrsdddLkHHHkkLLhk',
    '.klsrrskrsrrrkssssddLLkHHHhkLhhk',
    '.klrrrrkrsrrsrkrsrdLLkHHHhhhLhhk',
    '.klsrsrrrrrrrrkrrrdLHkHhhhhLLhk.',
    '.klrrrrrssrsrrrsrrdLHHHhhhhLhhk.',
    '.kdrrrsrrrrrrrrrrrdhHHHhLLhhhhhk',
    '.kddrrsrrrrsrrrrrrshhHHhLHyhhhhk',
    '..kdddddddddddddddddhhHhhhHhhhhk',
    '...kdddddddddddddddddhhhhhhhhhhk',
    '....kkhhkkkkkhhkkkkhHkhhhkhhhhkk',
    '....khhhk...khhk...khhkkk.kkkhhh',
    '....khhk....khk....khhhk.....kkh',
    '..kkhhk....kHhk.....khhkkk.....k',
    '.khhhhk....khhk......khhhhk.....',
    '.khhkk.....khhk......khhhhk.....',
    '..kk........kk........kkkk......',
    '................................',
    '................................',
    '................................',
  ]),
  boss_golem: S({'k': '#140f14', 'b': '#8a7e72', 'l': '#b6aa98', 'd': '#5a5048', 's': '#6e6458', 'B': '#5e564e', 'D': '#3c3632', 'g': '#5e8e3a', 'v': '#2a0838', 'V': '#9a48e0', 'W': '#f0c8ff'}, [
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '.............................kggkgggkkkk........................',
    '............................kgggggggglllk.......................',
    '...........................kllbgbbgbbbsbbk......................',
    '..........................kllbbbbbbbbbbbbdk.....................',
    '..........................klbbbbbbbbbbbbbdk.....................',
    '..........................klbbbbsbkkkkkkkdk.....................',
    '..........................klbbbbbbbkVWWVkbkkkkkkkk..............',
    '..........................klbbbbbbbskVVkbbsgggglllkk............',
    '.........kgggkkkk........kklbbbbbbbbbbbbbbggbsggbbblk...........',
    '........kggbggbbbk....kkklllsbsbbbbbbbbbbbbbbsbbbbbbbk..........',
    '.......kbbBBBBBBBBk.kkllllbbbbbbbbbbkdkkbsbbbbbbbbbbbdk.........',
    '......kbbBDBBBBBBDDklllbbbsbbbbbbsbbbbkbbbbbbbbbbbsbbdk.........',
    '.....kbbBBBBBBBBDDDllbbbbbbbbbbbbbbbbbbbbsbbbbbbbbsbbdk.........',
    '.....kbBBBDDBBBDDDldbbbsbbbsbbsbbbbbbVbbsbbbbbbbbbbbbdk.........',
    '.....kbBBBBBBBDDDllbdbbbbbbbbbbbbbbbbbVbbbbbbbbbbbsbsdk.........',
    '.....kbBBBBBBDDDllbbddbbbbbbbbbbsbbbsbbVbbsbbbbbsbbbbdk.........',
    '.....kDBBDDBBBDllbbbbbdbbsbVbbbbbbbbbbbbVbbbbbbbbbbbddk.........',
    '.....kDDBBBBBDDlbbbbbbbbbbbbVsddddVVdbbbVbbbbbbbsbbbddk.........',
    '......kDBBBBBDDlbbbbbbbbbbbbbVdddvvvvdbVbbbbbbbbbbbbdk..........',
    '.......kbBBBBDllbbbbbbbbbbbbbdVVvVWWVvVVbsbbbbbbbbbbdk..........',
    '.......kbBBBBDlbbbbbbbbbbbbbbdVvVWWWWVvbbbbbbbbbsbbbdk..........',
    '......kbbBDBBDlbsbbbbbbbbbbbbdVvWWWWWWvVbbbbbbbbbbbbbk..........',
    '......kbDBBBBDlbbsbbbbbbbbbbbdVvVWWWWVvbbbbbbsbbbbbbbdk.........',
    '......kbBDBBBDdbbbbbbbbbbsbbVVVvvVWWVvvVVVbbbbbbbbdbbdk.........',
    '......kbBBBBBDdbbbbbsbbbbbbVbdvvvvvvvvdbbVbbsbbsbbbdbdk.........',
    '......kbBDBBBBDlsbbbbsbbbVbbbdvvVvvvvVdbbbVbbbbbbbbddbk.........',
    '......kbBBBDBDDdbbbbbbbbVbsbsbdVvvvvvdVbbbbVbbbbbbbbbbdk........',
    '.....kbbBBBBBDDddbbbbbbbbbbbbbbdVddddlbbbbbsddbbbbsbsbdk........',
    '.....kbBBBBBBDkkddbbbbsbbbbbbbbbVbbbbbbbbbbdddbbsbbbbsdk........',
    '.....kbBBBBBBDk.kddbbbbbbbbbbbsbbbbbbbbbbbdddkdbbbbbbbbk........',
    '.....kbBBBBBBDk..kddsbbbdddbbbbbbbbbbbbbsbdddkdbbbbbbbbdk.......',
    '.....kbBDBBDBDk...klbbbbbbbddbbbsbbbbbbbbsdk..klbbbbsbbdk.......',
    '.....kbBBDBBDDk....klsbbbbbbbbbbbbsbsbbbbbbk..klbbbsbbbdk.......',
    '....kbbBBBBBDDk...kllbbssbsbbbbbbbbbbbbbbbbbk.kdbbbbsbbbk.......',
    '....kbBBBDBDDk...kllbsbbbbbbbbbbbbbbbbbsbbbbdkklbbbsbbbbbk......',
    '....kbBBBBBBBk...klbbbbbbbbbbbbbbbbbbbbbbbbbdk.klbbbbbbbbbk.....',
    '...kbbBBBBBBBDk..klbbbbbbbbbbbbbbbbsbbbsbbbbdkkllbbbbsbbbbbk....',
    '...kbBBDBBBBBDk..klbbbbsbbbbsbbbbbbbbbbbbbbbdkllbbbbddsbbbsdk...',
    '..kbbBBBBBBBBBDk.kdbbbbsbbbbbbbsbbbbbbbssbbddklbsbbdbbbbbbbdk...',
    '..kbBBBBBBBBBBDk.kddbbbsbbbbbbbbbbbsbssbsbbddklbbbbbbbbbbbbdk...',
    '..kDBBBBBBBBBDDk..kddddddddddddddbbbbbbsbbbdkklbbbbbbbbbbbbdk...',
    '..kDBBBBBBBBBDDk..kDdddddddddddddbbbbbbbbbbdkkdbbbsbbsbbsbddk...',
    '...kDDBBBBBDDDk...kbDDDDDDDDDkkkklbbbbbbbbbdkkddbsbbbbbbsdddk...',
    '...kDDDDDDDDDDk...kbBBBBDBBBDk..klbbsdbbbbbdk.kddbbbbbbbdddk....',
    '....kkDDDDDDkk....kbBBBBBBBBDk..klbbbddbbbbdk..kddddddddddk.....',
    '......kkkkkk......kbBBBBBBBBDk..klbbbbsdbbbdk...kddddddddk......',
    '..................kbBBBBBBBBDk..klbbbbbsbbbdk....kkkkkkkk.......',
    '................kkkbBBDDBBBBBk..klbbbbbbbbbbkkk.................',
    '...............kbbbbBBBBBBBBBBkkllbbbbbbbbbbbllk................',
    '..............kbbBBBBBBBBBBBBBDllsbbsbsbbsbbbbsdk...............',
    '..............kbBBBBBBBDBBBBBBDlbsbbbsbbbbbbbbbdk...............',
    '..............kbBBBBBBBBBBBBBBDlbbbbbbbbbbbbssbdk...............',
    '..............kDDBBBBBBBBBDBBDDdbbbbbbbsbbbbbbddk...............',
    '..............kDDDDDDDDDDDDDDDDdddddddddddddddddk...............',
    '...............kDDDDDDDDDDDDDDkkdddddddddddddddk................',
    '................kkkkkkkkkkkkkk..kkkkkkkkkkkkkkk.................',
    '................................................................',
  ]),
};
// @@EN_END

module.exports = {
  tiles: tiles,
  objects: objects,
  chars: chars,
  battlers: battlers,
  enemies: enemies,
};

};
__mods["js/data/sprites_ch.js"]=function(module,exports,require){
// 《晨灯物语》完整版追加美术（美术 A）：第 2~5 章 NPC 行走图、新地块、新物件
// 格式与 sprites.js 相同（docs/GDD.md 4.1），由引擎 mergeSpr 合并进 sprites.js。
// Sprite = { pal: { 'a':'#rrggbb', ... }, px: ['....', ...] }，'.' 为透明，每行长度一致。
// 纯数据模块：辅助函数只做字符串拼接/叠加，不依赖任何平台 API。
// 角色沿用 sprites.js 的「头部模板 + 身体模板 + 配件叠加」做法与字母约定：
//   k 描边 s 肤色 h 发色 g 发色暗部 c 衣服 d 衣服暗部 p 裤子 b 靴/腰带，其余为各角色附加色。
'use strict';

// ---------------------------------------------------------------------------
// 辅助函数（与 sprites.js 同款）
// ---------------------------------------------------------------------------
function S(pal, px) { return { pal: pal, px: px }; }
function over(base, layer, dx, dy) {
  dx = dx || 0; dy = dy || 0;
  var out = base.map(function (r) { return r.split(''); });
  for (var y = 0; y < layer.length; y++) {
    var ty = y + dy;
    if (ty < 0 || ty >= out.length) continue;
    for (var x = 0; x < layer[y].length; x++) {
      var tx = x + dx, ch = layer[y][x];
      if (ch === '.' || ch === ' ' || tx < 0 || tx >= out[ty].length) continue;
      out[ty][tx] = ch;
    }
  }
  return out.map(function (r) { return r.join(''); });
}
function blank(w, h) { var r = new Array(w + 1).join('.'); var a = []; for (var i = 0; i < h; i++) a.push(r); return a; }
function swap(px, map) {
  return px.map(function (r) { return r.replace(/./g, function (c) { return map[c] !== undefined ? map[c] : c; }); });
}
function pad16(rows) { return rows.map(function (r) { return r === '' ? '................' : r; }); }
// 逐像素修改：fn(ch, x, y) 返回新字符
function mapPx(px, fn) {
  return px.map(function (r, y) { return r.split('').map(function (c, x) { return fn(c, x, y); }).join(''); });
}
function setPx(px, list) { // list: [[x, y, ch], ...]
  return mapPx(px, function (c, x, y) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === x && list[i][1] === y) return list[i][2];
    return c;
  });
}

// ---------------------------------------------------------------------------
// CHARS：头部模板（8~10 行，放在第 0 行起；帧1 整体下沉 1px）
// ---------------------------------------------------------------------------
var HEAD = {
  // 以下 4 个与 sprites.js 同形，保证新旧 NPC 头身比一致
  short: {
    down: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..kghhhhhhhhgk..',
      '..kkhhshhshhkk..', '...kssksskssk...', '...kssksskssk...', '....kssssssk....'],
    up: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..kghhhhhhhhgk..',
      '..kkhhhhhhhhkk..', '...khhhhhhhhk...', '...kghhhhhhgk...', '....kggggggk....'],
    left: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhgk..',
      '..kshhhhhhhhgkk.', '..kssksshhhhgk..', '..kssksshshhgk..', '...kssssshhgk...'],
  },
  long: {
    down: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..',
      '..khhsssssshhk..', '..khsskssksshk..', '..khsskssksshk..', '..khgssssssghk..',
      '..khk......khk..', '..kk........kk..'],
    up: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..kghhhhhhhhgk..',
      '..kgghhhhhhggk..', '...kkkkkkkkkk...'],
    left: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..',
      '..kshhhhhhhhhk..', '..kssksshhhhhk..', '..kssksshhhhgk..', '...kssssshhhgk..',
      '.......khhhggk..', '........kkkkk...'],
  },
  veil: {
    down: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kwvvvvvvvvwk..',
      '..kwhhhhhhhhwk..', '..kwsskssksswk..', '..kwsskssksswk..', '..kwwsssssswwk..',
      '..kwwk....kwwk..', '..kkk......kkk..'],
    up: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kwvvvvvvvvwk..',
      '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kgwwwwwwwwgk..',
      '..kggwwwwwwggk..', '...kkkkkkkkkk...'],
    left: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kvvvvvvwwwwk..',
      '..khhhhwwwwwgk..', '..ksskswwwwwgk..', '..ksskswwwwwgk..', '...ksssssswwgk..',
      '.......kwwwggk..', '........kkkkk...'],
  },
  bald: {
    down: ['.....kkkkkk.....', '....kssssssk....', '...ksssssswsk...', '..khsssssssshk..',
      '..khsssssssshk..', '..khsskssksshk..', '..khsskssksshk..', '...kssssssssk...'],
    up: ['.....kkkkkk.....', '....kssssssk....', '...kssssssssk...', '..khsssssssshk..',
      '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '...khhhhhhhhk...', '....kggggggk....'],
    left: ['.....kkkkkk.....', '....kssssssk....', '...ksswssssk....', '..kssssssshhk...',
      '..ksssssshhhk...', '..kssksshshhk...', '..kssksshhhgk...', '...kssssshggk...'],
  },
  // 水手：红色头巾（r 亮 R 暗），脑后打结
  bandana: {
    down: ['.....kkkkkk.....', '....krrrrrrk....', '...krrrrwrrrk...', '..kRrrrrrrrrRk..',
      '..kkRRRRRRRRkk..', '...kssksskssk...', '...kssksskssk...', '....kssssssk....'],
    up: ['.....kkkkkk.....', '....krrrrrrk....', '...krrrrrrrrk...', '..kRrrrrrrrrRk..',
      '..khRRRrrRRRhk..', '...khhkRRkhhk...', '...kghkrRkhgk...', '....kggkkggk....'],
    left: ['.....kkkkkk.....', '....krrrrrrk....', '...krrrrwrrrk...', '..krrrrrrrrrRkk.',
      '..ksRRRRRRRRRrRk', '..kssksshhhhgkRk', '..kssksshshhgk.k', '...kssssshhgk...'],
  },
  // 港务长：海军蓝三角帽（a 帽 y 金边），络腮胡（h）
  tricorn: {
    down: ['..kk........kk..', '.kaakkkkkkkkaak.', '.kaaaaaaaaaaaak.', '..kyaaaaaaaayk..',
      '..kkyyyaayyykk..', '..khsskssksshk..', '..khhsssssshhk..', '...khhhsshhhk...',
      '....khhhhhhk....', '.....kkkkkk.....'],
    up: ['..kk........kk..', '.kaakkkkkkkkaak.', '.kaaaaaaaaaaaak.', '.kyaaaaaaaaaayk.',
      '..kyyyyyyyyyyk..', '..khhhhhhhhhhk..', '...khhhhhhhhk...', '....kggggggk....'],
    left: ['...k.......kk...', '..kakkkkkkkaak..', '.kaaaaaaaaaaaak.', 'kyaaaaaaaaaayk..',
      '.kkyyyyyyyyyk...', '..kssksshhhhgk..', '..khhhhshhhhgk..', '...khhhhhhhgk...',
      '...khhhhk.......', '....kkkk........'],
  },
  // 沙漠男子：米色头巾（w 亮 v 暗）缠头并遮住口鼻，只露眼睛
  wrap: {
    down: ['.....kkkkkk.....', '....kwwwwwwk....', '...kvvwwwwwwk...', '..kwwvvvwwwwwk..',
      '..kvvvvvvvvvvk..', '..kwsskssksswk..', '..kwwwwwwwwwwk..', '...kvwwwwwwvk...'],
    up: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwvvk...', '..kwwwwwvvvwwk..',
      '..kwwvvvvwwwwk..', '..kvvwwwwwwwwk..', '..kvwwwwwwwwvk..', '...kvvvwwvvvk...',
      '.......kwk......', '.......kvk......', '........k.......'],
    left: ['.....kkkkkk.....', '....kwwwwwwk....', '...kvvwwwwwwk...', '..kwwvvvwwwwwk..',
      '..kvvvvvvvvvvk..', '..ksskswwwwwvkk.', '..kwwwwwwwwwvkwk', '...kvwwwwwwvkkvk',
      '.............kk.'],
  },
  // 商队长：宽檐沙色帽（a 帽 y 帽带），胡茬（g）
  widehat: {
    down: ['.....kkkkkk.....', '....kaaaaaak....', '....kyyyyyyk....', '.kkaaaaaaaaaakk.',
      'kaaaaaaaaaaaaaak', '.kkkhsksskshkkk.', '...khsssssshk...', '....kggggggk....'],
    up: ['.....kkkkkk.....', '....kaaaaaak....', '....kyyyyyyk....', '.kkaaaaaaaaaakk.',
      'kaaaaaaaaaaaaaak', '.kkkhhhhhhhhkkk.', '...khhhhhhhhk...', '....kggggggk....'],
    left: ['......kkkkkk....', '.....kaaaaaak...', '.....kyyyyyyk...', '..kkaaaaaaaaaakk',
      'kaaaaaaaaaaaaaak', '.kkskshhhhhkk...', '..kssssshhhgk...', '...kgggsshgk....'],
  },
  // 灰衣信徒：尖顶兜帽，兜帽里只有阴影（g），看不见脸
  cowl: {
    down: ['......kkk.......', '.....kccck......', '....kcccccck....', '...kcccccccck...',
      '..kccddddddcck..', '..kcdggggggdck..', '..kcdggggggdck..', '..kccdggggdcck..',
      '..kdccccccccdk..'],
    up: ['......kkk.......', '.....kccck......', '....kcccccck....', '...kcccccccck...',
      '..kcccccccccck..', '..kcccccccccck..', '..kdccccccccdk..', '..kddccccccddk..',
      '..kddddddddddk..'],
    left: ['......kkk.......', '.....kccck......', '....kcccccck....', '...kcccccccck...',
      '..kddcccccccck..', '..kgggdccccccdk.', '..kgggdccccccdk.', '..kggdcccccccdk.',
      '..kdcccccccccdk.'],
  },
  // 霜钟镇男子：皮兜帽（u 皮 v 暗）+ 白毛边（w）
  furhood: {
    down: ['.....kkkkkk.....', '....kuuuuuuk....', '...kuuuuuuuuk...', '..kuwwwwwwwwuk..',
      '..kwwsssssswwk..', '..kwsskssksswk..', '..kwsskssksswk..', '..kwwsssssswwk..',
      '...kwwwwwwwwk...'],
    up: ['.....kkkkkk.....', '....kuuuuuuk....', '...kuuuuuuuuk...', '..kuuuuuuuuuuk..',
      '..kuuuuuuuuuuk..', '..kuuuuuuuuuuk..', '..kvuuuuuuuuvk..', '..kwvvvvvvvvwk..',
      '...kwwwwwwwwk...'],
    left: ['.....kkkkkk.....', '....kuuuuuuk....', '...kuuuuuuuuk...', '..kwwwuuuuuuuk..',
      '..kssswuuuuuvk..', '..ksskswuuuuvk..', '..ksssswuuuuvk..', '...kwwwwuuuuvk..',
      '....kwwwwvvvk...'],
  },
  // 灯卫骑士：银盔（i 亮 I 暗），顶上一颗小星灯（y/Y）
  helm: {
    down: ['.......kk.......', '......kYyk......', '....kkkyykkk....', '...kiiiiiiiik...',
      '..kiiiiIiiiiik..', '..kIkkkkkkkkIk..', '..kiiiiIIiiiik..', '...kIiiiiiiIk...'],
    up: ['.......kk.......', '......kYyk......', '....kkkyykkk....', '...kiiiiiiiik...',
      '..kiiiiiiiiiik..', '..kiiiiiiiiiik..', '..kIiiiiiiiiIk..', '...kIIIIIIIIk...'],
    left: ['.......kk.......', '......kYyk......', '....kkkyykkk....', '...kiiiiiiiik...',
      '..kiiiiiiiiiik..', '..kIkkkiiiiiIk..', '..kiIiiiiiiiIk..', '...kIiiiiiiIk...'],
  },
  // 首座维斯塔：高耸的金色七芒星冠（y/Y，中央 r 宝石），长发（h）
  starcrown: {
    down: ['.......kk.......', '......kYYk......', '...k..kyyk..k...', '..kyk.kyrk.kyk..',
      '..kyykyyyykyyk..', '..kkyyyyyyyykk..', '..khsskssksshk..', '..khsskssksshk..',
      '..khgssssssghk..', '..khk......khk..', '..kk........kk..'],
    up: ['.......kk.......', '......kYYk......', '...k..kyyk..k...', '..kyk.kyyk.kyk..',
      '..kyykyyyykyyk..', '..kkyyyyyyyykk..', '..khhhhhhhhhhk..', '..kghhhhhhhhgk..',
      '..kgghhhhhhggk..', '..kgghhhhhhggk..', '...kkkkkkkkkk...'],
    left: ['.......kk.......', '......kYYk......', '...k..kyyk..k...', '..kyk.kyrk.kyk..',
      '..kyykyyyykyyk..', '..kkyyyyyyyykk..', '..kssksshhhhhk..', '..kssksshhhhgk..',
      '...kssssshhhgk..', '.......khhhggk..', '........kkkkk...'],
  },
};
// 胡子叠加（16 行坐标，帧1 随头部下沉）
var BEARD = {
  long: {
    down: ['', '', '', '', '', '', '..khhsssssshhk..', '..khhhhhhhhhhk..', '..khhhgggghhhk..',
      '...khhhhhhhhk...', '....khhhhhhk....', '.....khhhhk.....', '......kkkk......'],
    left: ['', '', '', '', '', '', '', '..khhhhhh.......', '..khhhhhhk......', '..kghhhhhk......',
      '...khhhhhk......', '....khhhhk......', '.....kkkk.......'],
  },
  short: {
    down: ['', '', '', '', '', '', '', '...khhgggghhk...', '....khhhhhhk....', '.....khhhhk.....', '......kkkk......'],
    left: ['', '', '', '', '', '', '', '..khhhhhk.......', '...khhhhk.......', '....kkkk........'],
  },
};

// ---------------------------------------------------------------------------
// CHARS：身体模板（8 行，放在第 8~15 行）。[帧0, 帧1]，帧1 第一行留空（下沉 1px）、摆臂、袍摆摆动
// ---------------------------------------------------------------------------
var BODY = {
  tunic: {
    down: [[
      '...kkcccccckk...', '..kdkcccccckdk..', '..kdkcccccckdk..', '..kskbbbbbbksk..',
      '...kkppppppkk...', '....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....',
    ], [
      '................', '...kkcccccckk...', '..kskcccccckdk..', '...kkcccccckdk..',
      '....kbbbbbbksk..', '....kppppppkk...', '....kppkkbbk....', '....kbbk.kk.....',
    ]],
    left: [[
      '.....kccccck....', '....kccddcck....', '....kccddcck....', '....kbbssbbk....',
      '.....kppppk.....', '.....kppppk.....', '....kbbbbbk.....', '....kkkkkkk.....',
    ], [
      '................', '.....kccccck....', '....kcddccck....', '...ksdcccccsk...',
      '....kbbbbbbk....', '....kppkkppk....', '...kbbk..kbbk...', '...kkk....kkk...',
    ]],
  },
  robe: {
    down: [[
      '...kkcccccckk...', '..kdkcccccckdk..', '..kdkcccccckdk..', '..kskccccccksk..',
      '...kcccccccck...', '...kccccccccck..', '...kddddddddddk.', '....kkkkkbbkkk..',
    ], [
      '................', '...kkcccccckk...', '..kskcccccckdk..', '...kkcccccckdk..',
      '...kcccccccksk..', '..kccccccccckk..', '.kddddddddddk...', '..kkkbbkkkkk....',
    ]],
    left: [[
      '.....kccccck....', '....kccddcck....', '....kccddcck....', '....kccsscck....',
      '....kcccccck....', '...kccccccck....', '...kdddddddk....', '..kbbkkkkkk.....',
    ], [
      '................', '.....kccccck....', '....kcddccck....', '...ksdccccccsk..',
      '....kcccccccck..', '....kccccccccck.', '.....kdddddddddk', '...kbbkkkkkkkk..',
    ]],
  },
  stout: {
    down: [[
      '..kkcccccccckk..', '.kdkcccccccckdk.', '.kdkcccccccckdk.', '.kskbbbbbbbbksk.',
      '..kkcccccccckk..', '...kppppppppk...', '...kbbbkkbbbk...', '...kkkkkkkkkk...',
    ], [
      '................', '..kkcccccccckk..', '.kskcccccccckdk.', '..kkcccccccckdk.',
      '..kkbbbbbbbbksk.', '...kcccccccckk..', '...kppppkbbbk...', '...kbbbk.kkk....',
    ]],
    left: [[
      '....kkccccckk...', '...kcccdddccck..', '...kcccdddccck..', '...kbbbsssbbbk..',
      '....kcccccccck..', '....kppppppk....', '...kbbbbbbk.....', '...kkkkkkkk.....',
    ], [
      '................', '....kkccccckk...', '...kccdddcccck..', '..ksdcccccccsk..',
      '...kbbbbbbbbk...', '...kppk..kppk...', '..kbbbk..kbbbk..', '..kkkkk..kkkkk..',
    ]],
  },
  // 斗篷（n 亮 N 暗，y 扣子）罩在衣服外
  cloak: {
    down: [[
      '..knnnkyyknnnk..', '.knnnnkcckknnnk.', '.kNNNkccccdkNNk.', '..kskddddddksk..',
      '...kccccccccck..', '....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....',
    ], [
      '................', '..knnnkyyknnnk..', '.kNsnkcccckknnk.', '..kkNkccccdkNNk.',
      '...kcddddddksk..', '...kcccccccckk..', '....kppkkbbk....', '....kbbk.kk.....',
    ]],
    up: [[
      '..knnnnnnnnnnk..', '.knnnnnnnnnnnnk.', '.knnnnnnnnnnnnk.', '.kNNNNNNNNNNNNk.',
      '...kccccccccck..', '....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....',
    ], [
      '................', '..knnnnnnnnnnk..', '.knnnnnnnnnnnnk.', '.knnnnnnnnnnnNk.',
      '.kNNNNNNNNNNNk..', '...kcccccccckk..', '....kppkkbbk....', '....kbbk.kk.....',
    ]],
    left: [[
      '.....kynnnnk....', '....kcnnnnnnk...', '....kcnnnnnnnk..', '....kssNNNNNNk..',
      '.....kcccckkk...', '.....kppppk.....', '....kbbbbbk.....', '....kkkkkkk.....',
    ], [
      '................', '.....kynnnnk....', '....kcnnnnnnnk..', '...kscnnnnnnnnk.',
      '....kkcNNNNNNNk.', '....kcckkpkkkk..', '...kbbk..kbbk...', '...kkk....kkk...',
    ]],
  },
  // 水手：蓝白条纹短衫（c 白 m 蓝条），卷起的裤腿（q），赤脚（s）
  sailor: {
    down: [[
      '...kkcccccckk...', '..kckmmmmmmkck..', '..kskccccccksk..', '..kskbbbbbbksk..',
      '...kkppppppkk...', '....kqqkkqqk....', '....ksskkssk....', '....kkkkkkkk....',
    ], [
      '................', '...kkcccccckk...', '..kskmmmmmmkck..', '...kkcccccckck..',
      '....kbbbbbbksk..', '....kppppppkk...', '....kqqkkssk....', '....kssk.kk.....',
    ]],
    left: [[
      '.....kccccck....', '....kmmcmmmk....', '....kccsccck....', '....kbbssbbk....',
      '.....kppppk.....', '.....kqqqqk.....', '....ksssssk.....', '....kkkkkkk.....',
    ], [
      '................', '.....kccccck....', '....kmcmmmmk....', '...ksscccccsk...',
      '....kbbbbbbk....', '....kqqkkqqk....', '...kssk..kssk...', '...kkk....kkk...',
    ]],
  },
  // 首座：金白长袍拖地，不露脚（y 金色前襟）
  gown: {
    down: [[
      '...kkcyyyyckk...', '..kdkccyycckdk..', '..kdkccyycckdk..', '..kskccyyccksk..',
      '...kcccyyccck...', '..kccccyyccccck.', '..kddddyyddddddk', '..kkkkkkkkkkkkkk',
    ], [
      '................', '...kkcyyyyckk...', '..kskccyycckdk..', '...kkccyycckdk..',
      '...kcccyyccksk..', '.kccccyyccccck..', 'kddddddyyddddk..', 'kkkkkkkkkkkkkk..',
    ]],
    left: [[
      '.....kycccck....', '....kyccddck....', '....kyccddck....', '....kyccssck....',
      '....kycccccck...', '...kyccccccck...', '..kydddddddddk..', '.kkkkkkkkkkkkk..',
    ], [
      '................', '.....kycccck....', '....kycddcck....', '...ksyccccccsk..',
      '....kycccccccck.', '....kyccccccccck', '...kydddddddddk.', '..kkkkkkkkkkkk..',
    ]],
  },
};
BODY.tunic.up = BODY.tunic.down;
BODY.robe.up = BODY.robe.down;
BODY.stout.up = BODY.stout.down;
BODY.sailor.up = BODY.sailor.down;
BODY.gown.up = BODY.gown.down.map(function (f) { return f.map(function (r, i) { return i <= 1 ? r.replace(/y/g, 'c') : r.replace(/y/g, i >= 6 ? 'd' : 'c'); }); });
// 小孩身体（6 行，放在第 10~15 行）
var BODY_CHILD = {
  down: [[
    '....kkcccckk....', '...kdkcccckdk...', '...kskccccksk...', '....kkppppkk....', '.....kbkkbk.....', '.....kkkkkk.....',
  ], [
    '................', '....kkcccckk....', '...kskcccckdk...', '....kkppppksk...', '.....kpkkbk.....', '.....kbk.kk.....',
  ]],
  left: [[
    '.....kcccck.....', '....kccdcck.....', '....kcbsbck.....', '.....kpppk......', '.....kbbbbk.....', '.....kkkkkk.....',
  ], [
    '................', '.....kcccck.....', '...kscdccsk.....', '....kbbbbbk.....', '....kbkkbk......', '....kk..kk......',
  ]],
};
BODY_CHILD.up = BODY_CHILD.down;

// ---------------------------------------------------------------------------
// CHARS：配件（16 行坐标，'' 为空行）。单组 = 随帧下沉；[帧0, 帧1] = 按帧取用（手持物跟着摆臂）
// 叠加层次：back（身体后）→ 身体 → under（头部后）→ 头 → 胡子 → acc（最上层）
// ---------------------------------------------------------------------------
var LANTERN_DOWN = [[
  '', '', '', '', '', '', '', '', '', '', '',
  '............kk..', '...........kkkk.', '...........kLLk.', '...........kLlk.', '...........kkkk.',
], [
  '', '', '', '', '', '', '', '', '', '', '', '',
  '............kk..', '...........kkkk.', '...........kLLk.', '...........kkkk.',
]];
var LANTERN_LEFT = [[
  '', '', '', '', '', '', '', '', '', '', '', '',
  '.......k........', '......kkkk......', '......kLLk......', '......kLlk......',
], [
  '', '', '', '', '', '', '', '', '', '', '', '',
  '...k............', '..kkkk..........', '..kLLk..........', '..kLlk..........',
]];
var ACC = {
  // 提灯（L 灯罩 l 灯底）：老海德是亮的，灰衣信徒是灭的（调色板不同）
  lantern: {
    down: LANTERN_DOWN,
    up: LANTERN_DOWN.map(function (f) { return f.map(function (r) { return r.split('').reverse().join(''); }); }),
    left: LANTERN_LEFT,
  },
  // 学者怀里抱着书（a 封面 w 书页），领口星形徽章（y）
  book: {
    down: ['', '', '', '', '', '', '', '', '', '.......y........',
      '.....kkkkkk.....', '....skaaaaks....', '.....kwwwwk.....', '.....kkkkkk.....'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '', '', '...kkkk.........', '...kaaaks.......', '...kwwwk........', '...kkkk.........'],
  },
  badge: { down: [], up: [], left: ['', '', '', '', '', '', '', '', '', '.....y..........'] },
  // 单片眼镜（m 镜片反光 y 金链）
  monocle: {
    down: ['', '', '', '', '', '.........my.....', '..........y.....'],
    up: [],
    left: ['', '', '', '', '', '....ym..........', '....y...........'],
  },
  // 金纽扣（双排）
  buttons: {
    down: ['', '', '', '', '', '', '', '', '', '......y..y......', '', '......y..y......'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '', '....y...........', '', '.....y..........'],
  },
  // 腰间红布带（沙漠男子）
  sash: {
    down: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '.........bk.....'],
    up: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '......kb........'],
    left: ['', '', '', '', '', '', '', '', '', '', '', '', '.....bbbbbb.....', '..........bk....'],
  },
  // 修士腰绳 + 一串小铃铛（y）
  bells: {
    down: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '.....y.y.y......'],
    up: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '......y.y.y.....'],
    left: ['', '', '', '', '', '', '', '', '', '', '', '', '.....bbbbbb.....', '.....y.y........'],
  },
  // 白色毛绒围巾
  scarf: {
    down: ['', '', '', '', '', '', '', '', '....kwwwwwwk....', '.....kwwwwk.....', '.........kwk....', '..........k.....'],
    up: ['', '', '', '', '', '', '', '', '....kwwwwwwk....'],
    left: ['', '', '', '', '', '', '', '', '....kwwwwwk.....', '.....kwwwwkk....', '.........kwk....', '..........k.....'],
  },
  // 皮围裙（u）
  apron: {
    down: ['', '', '', '', '', '', '', '', '....kuk..kuk....', '....kuuuuuuk....', '...kuuuuuuuuk...',
      '...kuuuuuuuuk...', '...kuuuuuuuuk...', '....kuuuuuuk....'],
    up: ['', '', '', '', '', '', '', '', '', '', '', '...kkkkkkkkkk...'],
    left: ['', '', '', '', '', '', '', '', '', '...kuuk.........', '..kuuuk.........', '..kuuuk.........', '..kuuuk.........', '...kkk..........'],
  },
  // 白色披风（w 亮 v 暗）：正面在身后、背面盖住身体
  cape_back: {
    down: ['', '', '', '', '', '', '', '', '..kwwwwwwwwwwk..', '.kwwwwwwwwwwwwk.', '.kwwwwwwwwwwwwk.',
      '.kwwwwwwwwwwwwk.', '.kvwwwwwwwwwwvk.', '..kvvvvvvvvvvk..', '...kkkkkkkkkk...'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '.........kwk....', '........kwwwk...', '........kwwwwk..',
      '........kwwwwk..', '........kwwwwwk.', '........kvvvvvk.', '.........kkkkk..'],
  },
  cape_front: {
    down: [], left: [],
    up: ['', '', '', '', '', '', '', '', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..',
      '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kvvvvvvvvvvk..', '...kkkkkkkkkk...'],
  },
  // 鼓鼓的行囊（q 布 Q 暗 r 铺盖卷 y 扣）
  pack_back: {
    down: ['', '', '', '', '', '', '.kkkkkkkkkkkkkk.', 'krrrrrrrrrrrrrrk', 'kqqqqqqqqqqqqqqk', 'kqqqqqqqqqqqqqqk',
      'kqqqqqqqqqqqqqqk', 'kQQQQQQQQQQQQQQk', '.kkkkkkkkkkkkkk.'],
    up: [],
    left: ['', '', '', '', '', '', '', '..........krrk..', '.........kqqqqk.', '.........kqqqqk.',
      '.........kqQqqk.', '.........kqqqqk.', '.........kQQQQk.', '..........kkkk..'],
  },
  pack_front: {
    down: [], left: [],
    up: ['', '', '', '', '', '', '....kkkkkkkk....', '...krrrrrrrrk...', '...kkkkkkkkkk...',
      '...kQQQQQQQQk...', '...kqQQQQQQqk...', '...kqqqQQqqqk...', '...kqqqqqqqqk...', '...kQQQQQQQQk...', '....kkkkkkkk....'],
  },
  // 行囊背带（正面）
  straps: { down: ['', '', '', '', '', '', '', '', '....Q......Q....', '....Q......Q....', '....Q......Q....'], up: [], left: [] },
  // 首座的长杖（t 杖身，顶端金色星 y/Y）
  star_staff: {
    down: [[
      '', '', '', '.............k..', '............kYk.', '...........kYyYk', '............kYk.', '.............t..',
      '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............t..', '.............k..',
    ], [
      '', '', '', '', '.............k..', '............kYk.', '...........kYyYk', '............kYk.',
      '.............t..', '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............k..',
    ]],
    up: [[
      '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............', '..t.............',
      '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..t.............', '..k.............',
    ], [
      '', '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............',
      '..t.............', '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..k.............',
    ]],
    left: [[
      '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............', '..t.............',
      '..t.............', '..t.............', '..t.............', '..tks...........', '..t.............', '..t.............', '..k.............',
    ], [
      '', '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............',
      '..t.............', '..t.............', '..t.............', '..t.............', '..tks...........', '..t.............', '..k.............',
    ]],
  },
  // 长老弯头木杖（t）
  crook: {
    down: [[
      '', '', '', '', '...........kkk..', '..........kttk..', '..........kk.tk.', '.............tk.',
      '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............t..', '.............k..',
    ], [
      '', '', '', '', '', '...........kkk..', '..........kttk..', '..........kk.tk.',
      '.............tk.', '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............k..',
    ]],
    up: [[
      '', '', '', '', '..kkk...........', '..kttk..........', '.kt.kk..........', '.kt.............',
      '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..t.............', '..k.............',
    ], [
      '', '', '', '', '', '..kkk...........', '..kttk..........', '.kt.kk..........',
      '.kt.............', '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..k.............',
    ]],
    left: [[
      '', '', '', '', '.kkk............', 'kttk............', 'kt.kk...........', 'kt..............',
      '.t..............', '.t..............', '.t..............', '.tks............', '.t..............', '.t..............', '.k..............',
    ], [
      '', '', '', '', '', '.kkk............', 'kttk............', 'kt.kk...........',
      'kt..............', '.t..............', '.t..............', '.t..............', '.tks............', '.t..............', '.k..............',
    ]],
  },
  // 积灰的铁冠（i 亮 I 暗，x 黑色星核）——洛温揭面后仍戴着
  iron_crown: {
    down: ['...k.kk..kk.k...', '...kikxkkxkik...', '...kiiiIIiiiik..'],
    up: ['...k.kk..kk.k...', '...kikIkkIkik...', '...kiiiIIiiiik..'],
    left: ['...k.kk..kk.k...', '...kxkikkikik...', '...kiiiIIiiiik..'],
  },
};
// 身体部位的手（行 10 以下的 s）换色：手套 / 绷带
function handsTo(ch) {
  return function (px) { return mapPx(px, function (c, x, y) { return y >= 10 && c === 's' ? ch : c; }); };
}
// 手腕上方一格变成金镯
function bracelets(px) {
  return mapPx(px, function (c, x, y) {
    if (y < 9 || (c !== 'd' && c !== 'c')) return c;
    return px[y + 1] && px[y + 1][x] === 's' ? 'y' : c;
  });
}

function makeChar(pal, o) {
  var out = {};
  ['down', 'up', 'left'].forEach(function (dir) {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var child = o.body === 'child';
      var hunch = o.hunch ? 1 : 0;
      var hy = (child ? 2 : 0) + f + hunch;
      var hx = o.hunch && dir === 'left' ? -1 : 0;
      var px = blank(16, 16);
      var accAt = function (a) {
        var v = ACC[a][dir];
        if (!v || !v.length) return;
        if (Array.isArray(v[0])) px = over(px, pad16(v[f]), 0, child ? 2 : 0);
        else px = over(px, pad16(v), 0, f + (child ? 2 : 0));
      };
      (o.back || []).forEach(accAt);
      var body = child ? BODY_CHILD : BODY[o.body];
      px = over(px, body[dir][f], 0, child ? 10 : 8);
      (o.under || []).forEach(accAt);
      var head = HEAD[o.head];
      px = over(px, head[dir] || head.down, hx, hy);
      if (o.beard && BEARD[o.beard][dir]) px = over(px, BEARD[o.beard][dir], hx, hy);
      (o.acc || []).forEach(accAt);
      if (o.headAcc) o.headAcc.forEach(function (a) { px = over(px, pad16(ACC[a][dir]), hx, hy); });
      (o.post || []).forEach(function (fn) { px = fn(px, dir, f, hy); });
      frames.push(S(pal, px));
    }
    out[dir] = frames;
  });
  return out;
}
// 驼背：背后（朝左时在右侧）补一块隆起
function hump(px, dir, f) {
  if (dir !== 'left') return px;
  return over(px, pad16(['', '', '', '', '', '', '', '', '..........kk....', '..........ddk...', '..........ddk...']), 0, f);
}

var K = '#24182a';      // 统一描边色（与 sprites.js 一致）
var SKIN = '#f6c79a';
var SKIN_TAN = '#d89a6a'; // 沙漠居民
var chars = {
  // ---- 第 2 章 潮鸣港 ----
  sailor: makeChar({ k: K, s: SKIN, h: '#5a3a20', g: '#962018', r: '#d83a2a', R: '#962018', w: '#f4f4f4',
    c: '#f4f4f4', m: '#3a5ab0', p: '#d8c8a0', q: '#f4f4f4', b: '#5a3a20' },
  { head: 'bandana', body: 'sailor' }),
  scholar: makeChar({ k: K, s: SKIN, h: '#2a2236', g: '#16121e', c: '#34408a', d: '#222a5e', b: '#1a1a3a',
    y: '#f0c850', a: '#a03a3a', w: '#f4ecd8' },
  { head: 'short', body: 'robe', acc: ['book', 'badge'] }),
  severin: makeChar({ k: K, s: SKIN, h: '#dcdce4', g: '#a0a0b0', w: '#ffe8d0', c: '#2e6a4a', d: '#1c4430', b: '#3a2a1a',
    m: '#c8f0ff', y: '#f0c850' },
  { head: 'bald', beard: 'long', body: 'robe', hunch: true, headAcc: ['monocle'], post: [hump] }),
  captain: makeChar({ k: K, s: SKIN, a: '#1e2850', y: '#e8c040', h: '#4a2e1a', g: '#2e1c10', c: '#26346a', d: '#161e44',
    p: '#e8e4d8', b: '#1a1420' },
  { head: 'tricorn', body: 'stout', acc: ['buttons'] }),
  lightkeeper: makeChar({ k: K, s: SKIN, h: '#f2f2f6', g: '#b0b4c4', c: '#d8a820', d: '#94701a', b: '#5a3a20',
    L: '#fffbe0', l: '#ff9a30' },
  { head: 'short', beard: 'long', body: 'robe', acc: ['lantern'] }),

  // ---- 第 3 章 萨鲁姆绿洲 ----
  desert_m: makeChar({ k: K, s: SKIN_TAN, w: '#ece0c4', v: '#b8a684', c: '#c89a48', d: '#8e6a2c', b: '#c8302a' },
    { head: 'wrap', body: 'robe', acc: ['sash'] }),
  desert_f: makeChar({ k: K, s: SKIN_TAN, w: '#f08a30', v: '#f0c850', h: '#2e1c12', g: '#b8601c',
    c: '#3a3a90', d: '#22225e', b: '#2a1a12', y: '#f8d040' },
  { head: 'veil', body: 'robe', post: [bracelets] }),
  desert_elder: makeChar({ k: K, s: '#c48a5c', w: '#f4f0e6', v: '#d4ccbc', h: '#9a9a9a', g: '#c8c0b0',
    c: '#f4f0e6', d: '#c8c0b0', b: '#6a4a30', t: '#9a6a38' },
  { head: 'veil', body: 'robe', hunch: true, acc: ['crook'], post: [hump] }),
  caravan: makeChar({ k: K, s: SKIN_TAN, a: '#dcc488', y: '#5a3820', h: '#3a2412', g: '#5a3820',
    n: '#5a3820', N: '#3a2412', c: '#dcc488', d: '#a8884e', p: '#3a2412', b: K,
    q: '#8a9a6a', Q: '#5e6c44', r: '#a8402e' },
  { head: 'widehat', body: 'cloak', back: ['pack_back'], under: ['pack_front'], acc: ['straps'] }),
  greyrobe: makeChar({ k: '#1a1820', s: '#a8a4ac', c: '#7e7a86', d: '#56525e', g: '#1a1820', b: '#3a3640',
    L: '#c4c0bc', l: '#9a968f' },
  { head: 'cowl', body: 'robe', acc: ['lantern'] }),

  // ---- 第 4 章 霜钟镇 / 霜冠修院 ----
  snow_m: makeChar({ k: K, s: SKIN, u: '#8a5a34', v: '#5e3a20', w: '#f2ece0', c: '#8a5a34', d: '#5e3a20',
    p: '#4a3a30', b: '#2e2018', m: '#c84a3a' },
  { head: 'furhood', body: 'stout', post: [handsTo('m')] }),
  snow_f: makeChar({ k: K, s: SKIN, h: '#7a4a28', g: '#4a3228', r: '#f07a7a', w: '#f8f6f2',
    n: '#c8343a', N: '#8a2028', y: '#f8f6f2', c: '#6a4a3a', d: '#4a3228', p: '#4a3228', b: '#4a3228' },
  {
    head: 'long', body: 'cloak', acc: ['scarf'],
    post: [function (px, dir, f, hy) { // 冻红的脸颊
      return dir === 'down' ? setPx(px, [[5, 7 + hy, 'r'], [10, 7 + hy, 'r']]) : dir === 'left' ? setPx(px, [[6, 7 + hy, 'r']]) : px;
    }],
  }),
  bellringer: makeChar({ k: K, s: SKIN, h: '#d8a478', g: '#b88458', w: '#ffe8d0', c: '#4e6a72', d: '#34484e',
    p: '#4a3a30', b: K, u: '#6a4428', W: '#ffe8d0' },
  { head: 'bald', body: 'stout', acc: ['apron'], post: [handsTo('W')] }),
  monk: makeChar({ k: K, s: SKIN, h: '#c0c0c8', g: '#8a8a96', w: '#ffe8d0', c: '#cac6c0', d: '#8e8a86', b: '#8a6a40', y: '#f0c850' },
    { head: 'bald', body: 'robe', acc: ['bells'] }),
  knight: makeChar({ k: K, s: SKIN, i: '#dce0ec', I: '#8a90a8', y: '#f8d860', Y: '#fffbe0',
    c: '#c4ccdc', d: '#7e86a0', p: '#7e86a0', b: '#4a5068', w: '#f6f6fa', v: '#c0c4d4' },
  { head: 'helm', body: 'tunic', back: ['cape_back'], under: ['cape_front'], post: [handsTo('d')] }),

  // ---- 第 5 章 星冠城 ----
  high_keeper: makeChar({ k: K, s: SKIN, h: '#f2e6c0', g: '#c8b888', y: '#e8b838', Y: '#fff4c0', r: '#e04a5a',
    c: '#f8f4ea', d: '#d4c8a8', t: '#a07828' },
  { head: 'starcrown', body: 'gown', acc: ['star_staff'] }),
  lowen: makeChar({ k: '#0e0a14', s: SKIN, h: '#d4d4dc', g: '#9a9aac', c: '#2c2438', d: '#1a1424', b: '#0e0a14',
    i: '#7c7870', I: '#4e4a4c', x: '#6a3a9a', r: '#c8606a' },
  {
    head: 'long', body: 'robe', headAcc: ['iron_crown'],
    post: [function (px, dir, f, hy) { // 左脸颊的星纹烫伤
      if (dir === 'down') return setPx(px, [[10, 7 + hy, 'r'], [11, 6 + hy, 'r']]);
      if (dir === 'left') return setPx(px, [[4, 7 + hy, 'r'], [5, 6 + hy, 'r']]);
      return px;
    }],
  }),
  young_lowen: makeChar({ k: K, s: SKIN, h: '#a8482a', g: '#6e2a18', c: '#f6f6f2', d: '#c8ccdc', p: '#e8e8f0', b: SKIN, y: '#f0c850' },
    {
      head: 'short', body: 'child',
      post: [function (px, dir, f) { // 灯童袍的金色领口
        return dir === 'up' ? px : setPx(px, dir === 'down' ? [[7, 10 + f, 'y'], [8, 10 + f, 'y']] : [[6, 10 + f, 'y']]);
      }],
    }),
};

// ---------------------------------------------------------------------------
// TILES 16x16（不透明）
// ---------------------------------------------------------------------------
// M 壁画墙：砂岩墙面刻着星辰坠落、人们仰望的壁画，刻线填着褪色的金（g/G）
var P_MURAL = { l: '#ecd09a', s: '#d2aa6c', S: '#ac844e', o: '#6a4426', g: '#b8963e', G: '#e4c468' };
var MURAL = [
  'llllllllllllllll',
  'sGsSsGsSsGsSsGsS',
  'SSSSSSSSSSSSSSSS',
  'oooooooooooooooo',
  'sssssssssssssGss',
  'ssssssssssssGGGs',
  'sssssssssssssGss',
  'ssssssssssssgsss',
  'sssssssssssgssss',
  'ssossssssSgssoss',
  'sooossssgGssooos',
  'ssosssSGGGSssoss',
  'sososoooooososos',
  'oooooooooooooooo',
  'SlSSSlSSSlSSSlSS',
  'oooooooooooooooo',
];
// e 墨池：浓稠的紫黑墨水，表面一抹紫光反光
var P_INK = { k: '#0e0814', a: '#1c1028', b: '#2a1a3c', p: '#6a3a9a', P: '#c090f0' };
var INK_POOL = [
  'aaaaaaaaaaaaaaaa',
  'aaaabbbbaaaaaaaa',
  'aaabbaabbaaaaaaa',
  'aaaaaaaaaaaaaakk',
  'aaaaaaaaaaaaaaaa',
  'aaPpaaaaaaaaaaaa',
  'aaapPpbaaaaaaaaa',
  'aaaaabbaaaaaaaaa',
  'kaaaaaaaaaabbbba',
  'aaaaaaaaaabbaabb',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaapaa',
  'aakkaaaaaaaapPpa',
  'aaaaaaaaaaaaapaa',
  'aaaaabbbbaaaaaaa',
  'aaaabbaabbaaaaaa',
];
// Z 星纹地板：深蓝石板，中央嵌发光的金色七芒星（程序生成星形，保证 7 个角对称）
var P_STARF = { k: '#0c1230', b: '#1e2a5a', B: '#18224c', l: '#33427e', o: '#8a6a2a', y: '#e8c050', Y: '#fff0a8' };
var STAR_FLOOR = (function () {
  var R = 5.9, r = 2.3, cx = 7.5, cy = 7.7, poly = [];
  for (var i = 0; i < 14; i++) {
    var ang = -Math.PI / 2 + i * Math.PI / 7, rad = i % 2 ? r : R;
    poly.push([cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]);
  }
  function inside(x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  var rows = [];
  for (var y = 0; y < 16; y++) {
    var s = '';
    for (var x = 0; x < 16; x++) {
      var ch;
      if (x === 15 || y === 15) ch = 'k';
      else if (x === 0 || y === 0) ch = 'l';
      else if (inside(x + 0.5, y + 0.5)) {
        var d = Math.sqrt((x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy));
        ch = d < 1.3 ? 'Y' : 'y';
      } else {
        // 星形外缘一圈暗金描边
        var edge = inside(x + 1.5, y + 0.5) || inside(x - 0.5, y + 0.5) || inside(x + 0.5, y + 1.5) || inside(x + 0.5, y - 0.5);
        ch = edge ? 'o' : ((x * 7 + y * 3) % 11 === 0 ? 'B' : 'b');
        if (edge && (x + y) % 2) ch = 'b'; // 外缘只留一半暗金点，避免星形发糊
      }
      s += ch;
    }
    rows.push(s);
  }
  return rows;
})();

var tiles = {
  mural: S(P_MURAL, MURAL),
  star_floor: S(P_STARF, STAR_FLOOR),
  ink_pool: S(P_INK, INK_POOL),
};

// ---------------------------------------------------------------------------
// OBJECTS 16x16（可透明）
// ---------------------------------------------------------------------------
// 石化的人：灰白粗糙石像，双手护在脸前、身体后仰的惊恐姿势，脚边一点灰
var P_STONEP = { o: '#34323a', l: '#dcd8d0', s: '#b4b0a8', S: '#86827c', d: '#5a5650', a: '#9e9a94' };
var STONE_PERSON = [
  '.......oooo.....',
  '..oo..olsssoo...',
  '.olso.lsdsdSo...',
  '.olsooosssSSo.oo',
  '..oslsooSdSo.osl',
  '...oSso.oSSoosSo',
  '....oSsolssosSo.',
  '.....oSlssSsSo..',
  '......olsssSo...',
  '......olsSsSo...',
  '.....olssSSSo...',
  '.....olsSoSSo...',
  '....olsSo.oSSo..',
  '....olSo..oSdo..',
  '..aaoSSoa.oSSoa.',
  '.aaaooooaaaoooaa',
];
// 黑色星核：拳头大的黑晶，表面紫色裂纹在发光
var P_BCORE = { o: '#08060c', k: '#1c1626', K: '#3a3050', p: '#9a50e0', P: '#e8c0ff', g: '#4a2a70' };
var BLACK_CORE = [
  '................',
  '................',
  '.......g........',
  '.......oo.......',
  '......oKko......',
  '.....oKkPko..g..',
  '....oKkkpkko....',
  '....oKkpkkko....',
  '...oKkkpkkkko...',
  '...oKkkkpPkko...',
  '.g.okKkkkpkko...',
  '....okkkpkkko...',
  '.....okpkkko....',
  '......okkko.....',
  '.....gooooog....',
  '................',
];
// 篝火：交叉的木柴 + 橙黄火苗（campfire / campfire2 两帧，引擎暂时只用第 1 帧）
var P_FIRE = { o: '#2a1a10', w: '#9a6436', W: '#5e3a1e', r: '#d8401e', f: '#f8902a', y: '#ffe070', Y: '#fffbe0', a: '#7a7680', A: '#4e4a54' };
var CAMPFIRE = [
  '................',
  '................',
  '.......r........',
  '.......rr.......',
  '......rfr...r...',
  '......rfyr.rr...',
  '.....rffyrrfr...',
  '.....rfyyffyr...',
  '....rffyYyyfr...',
  '....rfyYYYyfr...',
  '..oorffyYyyfroo.',
  '.owwWrrffffrWwwo',
  '.oWwwwWrrrWwwWo.',
  'aAoWWwwwwwwWWoAa',
  '.aAoooWWWWoooAa.',
  '..aAa......aAa..',
];
var CAMPFIRE2 = [
  '................',
  '................',
  '........r.......',
  '.......rr..r....',
  '.......rfr.r....',
  '......ryfrrfr...',
  '.....rryffrfr...',
  '.....rfyyfyfr...',
  '....rffyyYyfr...',
  '....rfyYYYyffr..',
  '..oorfyyYyyfroo.',
  '.owwWrrffffrWwwo',
  '.oWwwwWrrrWwwWo.',
  'aAoWWwwwwwwWWoAa',
  '.aAoooWWWWoooAa.',
  '..aAa......aAa..',
];

// ---------------------------------------------------------------------------
// 建筑门头招牌（16x16，透明背景，画在门正上方的墙面格上）
// 统一底板：两根短链 + 深色描边木板，光源左上（h 亮边 / b 木面 / B 暗边）。
// 图标叠加在木板中央，每个图标只额外用 3 种颜色。
// ---------------------------------------------------------------------------
var P_SIGNB = { o: '#3a2412', h: '#e8bc78', b: '#b07a44', B: '#74461f', S: '#a4a4b4' };
var SIGN_BOARD = [
  '...S........S...',
  '..S.S......S.S..',
  '.oooooooooooooo.',
  '.ohhhhhhhhhhhbo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.obBBBBBBBBBBBo.',
  '.oooooooooooooo.',
];
function signPal(extra) { var p = {}, k; for (k in P_SIGNB) p[k] = P_SIGNB[k]; for (k in extra) p[k] = extra[k]; return p; }
// 旅店：冒泡沫的啤酒杯
var ICON_INN = [
  '...w.w....',
  '.wwwwwww..',
  'owwwwwwo..',
  'oyyyyyYooo',
  'owyyyyYo.o',
  'owyyyyYo.o',
  'owyyyyYo.o',
  'oyyyyyYooo',
  'oYYYYYYo..',
  '.oooooo...',
];
// 教堂：金色十字架
var ICON_CHURCH = [
  '...oooo...',
  '...owyo...',
  'oooowyoooo',
  'owwwwyyyyo',
  'oyyyyyYYYo',
  'ooooyYoooo',
  '...oyYo...',
  '...oyYo...',
  '...oyYo...',
  '...oooo...',
];
// 武器防具店：白十字蓝盾在后，剑斜挎在前（剑尖右上、金色护手、剑柄左下）。整张手绘，底板同 SIGN_BOARD
var SIGN_ARMS_PX = [
  '...S........S...',
  '..S.S......S.S..',
  '.oooooooooooooo.',
  '.ohhhhhhhhhhowo.',
  '.oooooooobbowvo.',
  '.oovvvvvobowvoo.',
  '.oovrwrvoowvoBo.',
  '.oovwwwvowvobBo.',
  '.oovrwrowvobbBo.',
  '.oovrrowvobbbBo.',
  '.ohohowvobbbbBo.',
  '.ohbohobbbbbbBo.',
  '.ohoBohobbbbbBo.',
  '.ooBobbbbbbbbBo.',
  '.ohoBBBBBBBBBBo.',
  '.oooooooooooooo.',
];
// 道具店：红色药水瓶 + 软木塞
var ICON_ITEMS = [
  '...oooo...',
  '...ohbo...',
  '...obBo...',
  '..oowwoo..',
  '...owro...',
  '..owrrRo..',
  '.owrrrrRo.',
  '.orwrrrRo.',
  '.orrrrRRo.',
  '..oRRRRo..',
  '...oooo...',
];
var SIGN_INN = S(signPal({ w: '#fff8e4', y: '#f0b02c', Y: '#b06a18' }), over(SIGN_BOARD, ICON_INN, 3, 4));
var SIGN_CHURCH = S(signPal({ w: '#fff6b8', y: '#f4cc30', Y: '#b07c14' }), over(SIGN_BOARD, ICON_CHURCH, 3, 4));
var SIGN_ARMS = S(signPal({ w: '#eef2f8', v: '#8c94ac', r: '#3a5cb0' }), SIGN_ARMS_PX);
var SIGN_ITEMS = S(signPal({ w: '#ffffff', r: '#e83040', R: '#982030' }), over(SIGN_BOARD, ICON_ITEMS, 3, 3));

var objects = {
  stone_person: S(P_STONEP, STONE_PERSON),
  black_core: S(P_BCORE, BLACK_CORE),
  campfire: S(P_FIRE, CAMPFIRE),
  campfire2: S(P_FIRE, CAMPFIRE2),
  sign_inn: SIGN_INN,
  sign_church: SIGN_CHURCH,
  sign_arms: SIGN_ARMS,
  sign_items: SIGN_ITEMS,
};

module.exports = { tiles: tiles, objects: objects, chars: chars, battlers: {} };

};
__mods["js/data/sprites_en.js"]=function(module,exports,require){
// 《晨灯物语》第 2~5 章新敌人与 Boss 像素数据（原创）
// 由 tools/enemy_gen/build_enemies_en.js 生成，请改 gen_defs_en.js 后重新生成。引擎会把本文件合并进 sprites。
'use strict';

function S(pal, px) { return { pal: pal, px: px }; }

var enemies = {
  e_bogfrog: S({ k: '#14201c', g: '#5f7a72', l: '#8aa69a', d: '#3c524c', c: '#c8c49a', C: '#e8e2b8', m: '#4f7a2a', M: '#8cbc3e', r: '#c8503a', w: '#f0e4c8', y: '#e8d040' }, [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '........kkk.....................',
    '.......krwrk..kk.......kkk......',
    '.......krrrk.krrk.....klllk.....',
    '........kwk..kwk.....kllgggk....',
    '........kwkkkkMMkkk.kllgyygdk...',
    '......kkkMMMmmMMmllklldgykdgk...',
    '.....kmMMmmMgMMmgggdlgdgykgggk..',
    '....kmmMmmmmmmMggggggdggggggggk.',
    '.....kmmgmmgmggdggdggggggggdggdk',
    '....kllgddggggggggggggggggdgggdk',
    '...kllgggdgggggggggdggdgggggggdk',
    '...kldggggggdggggggggggggggggddk',
    '...klgdggdgggggggggggdgggdkkkkkk',
    '..klldgggggggdggggggdggdgkgdddk.',
    '..klgggggdgdggdddddddddggddddk..',
    '..kdgggggggggdddddddddddgdddk...',
    '..kdggggggggdddCCCCCCCCdggkk....',
    '...klgggggdgddgCcccccccglgdk....',
    '...kldggggggddgggggggggglggkkkk.',
    '...kdggggddddddgggggggggdddddddk',
    '..kddddddddddkkkkkkkkkkkdddddddk',
    '...kkddddddkk...........kkkkkkk.',
    '.....kkkkkk.....................',
  ]),
  e_fogmoth: S({ k: '#26222e', w: '#c4c2c8', W: '#eeecea', v: '#8a8696', f: '#a89884', F: '#d4c6ae', h: '#6e6050', o: '#4a3a5a', y: '#e0a838' }, [
    '................................',
    '...........kk......kk...........',
    '..........khhk....khhk..........',
    '....kkkk..khhk....khhk..kkk.....',
    '..kkWWWWk..khhk..khhk..kWWWkkk..',
    '.kWWWwwwwk..kkhkkhkk..kWWwwwWvk.',
    '.kWWwwwwwwk..kFFFhk..kWWwwwwwvk.',
    '.kWwwooowwwk.kFkfkk.kWWwooowwvk.',
    '.kWwoWyyowwwkkFyfykkWWwoWyyowvk.',
    '.kWwoykyowwwvkFfffkWWwwoykyowvk.',
    '.kWwoyyyowwwvFFfffhWwwwoyyyowvk.',
    '.kvwwooowwwwvhfffhhWwwwwooowvvk.',
    '.kvvwwwwvwwwwhhfhhhWwwwvwwwvvvk.',
    '..kvvwvwwwwwvvhhhhWWwwwwwvvvvk..',
    '...kvvvvwvvvvvvhhvvvvvwvvvvvk...',
    '....kvvvvvvvvhFFFhvvvvvvvvvk....',
    '.....kkwvvwwwhFffhwwwvvvwkk.....',
    '.....kwwvwwvvhFhfhwvvvwwwvk.....',
    '....kwwvvvvvvhFffhwvvvvvvvhk....',
    '....kwvvvvvvvhFhfhwvvvvvvvvk....',
    '...kwwvovvvvhhFffhhvvvvvovvhk...',
    '...khvvvoovhhhhhhhhhvvoovvhhk...',
    '...khvvvvvhhhkhhhhkhhvvvvvhhk...',
    '....khhhhhhhk.khhk.khhhhhhhk....',
    '....khhhhhhk...kk...khhhhhhk....',
    '.....kkkkkk..........kkkkkk.....',
    '................................',
    '................................',
  ]),
  e_reedsnake: S({ k: '#0e2016', g: '#3e9a62', l: '#74d08a', d: '#226640', b: '#c8dc94', r: '#a89848', q: '#6a4a26', y: '#f0e040', t: '#d84060' }, [
    '....................kk..kk......',
    '................kk.krqkkrqk.....',
    '...............krqkkqqkkrqk.....',
    '...............kqqkkqqkkqqk.....',
    '...............kqqk.kqkkqqk.....',
    '................kkqkkqkkqk......',
    '.................kqkkqkkqk......',
    '.................klllllllk......',
    '...............kkllgggggggkk....',
    '..............kllldgdggggyklk.k.',
    '..............klgggggggggddddktk',
    '..............kldgdddddddddddttk',
    '..............klggbbdddddkkkkktk',
    '..............kdgggbbkkkkk....k.',
    '..............kdddggbkk.........',
    '...............kddgggbbk........',
    '................kddggdbk........',
    '.................kddddbbk.......',
    '...........kkkk...klgdbk........',
    '........kkkllllkkkklgdbk........',
    '.......kllllggggllkdgbbk........',
    '......kdldgggggggggdbdk.........',
    '.kkk..klgggggdggggdbddk.........',
    'kddlkkdklggggggggdbdkk..........',
    'kddddllllgdgdddddddk............',
    '.kkdddddddddddddddk.............',
    '...kkddddddddkkkkk..............',
    '.....kkkkkkkk...................',
  ]),
  e_bookworm: S({ k: '#2a2028', w: '#e6ded0', l: '#fffaf0', d: '#b0a494', p: '#e89a9a', m: '#6a4a3a', P: '#ecdaa4', q: '#b49a64', i: '#5a3a6a' }, [
    '.................................',
    '.................................',
    '.................................',
    '.................................',
    '.................................',
    '.................................',
    '.................................',
    '...............kkk...............',
    '..............klldkkkkk.......k..',
    '.............klllddllllk.....kqk.',
    '..........kkklllddllwwwwk...kPqk.',
    '.........klldlwwdllwwwwwdk.kPPqk.',
    '........kllddlwddlppwkkwdkkPiiqk.',
    '......kkllwdllwddlwwwklddkPPPPqk.',
    '.....kldlwwdlwwdllwwwwdddPiiiPik.',
    '...kklldlwwdlwwddwwwwwmdPPPPPPqk.',
    '.kkdllwdlwwddwwwdwwwwmmPPPiPiiik.',
    'klldlwwdlwwwdwwwdlwwwwmPPPPPPPqk.',
    'klwddwwddwwwdlwwddwwwwdPPPiiiPik.',
    'kdddddwwddwwddwwwddwwwdPPPPPPqqk.',
    'kddddddddddddddwwddddddqqqqiiqqk.',
    '.kkdkkdddkdddddddddddddqqqqqqqk..',
    '...k..kkk.kkkkkdddkkkkkkqkkqqk...',
    '...............kkk......k..kk....',
    '.................................',
    '.................................',
  ]),
  e_inkpuppet: S({ k: '#14121c', b: '#6e6e84', l: '#a2a2b8', d: '#44445a', n: '#241a34', F: '#c08848', v: '#b070ff', V: '#f0d0ff' }, [
    '............................',
    '..........kkkkkkkk..........',
    '.........kllllllldk.........',
    '.........klbbbbbbdk.........',
    '.........klbVVbVVdk.........',
    '.........klbvvbvvdk.........',
    '.........kldddddbdk.........',
    '.........kddnnnnddk.........',
    '.........kddddddddk.........',
    '.......kkkkkddddkkkkk.......',
    '...kkkkldddddddddddldkkkkk..',
    '..kllldldddddddddddbdlllldk.',
    '..klnnnldFFFFFFFFFnldlnbndk.',
    '..klnndldFnnnnnnnnnldlnnndk.',
    '..kdnddldFnlnnlnlnnlddndndk.',
    '..kddddldFnlnlnllnnlddddddk.',
    '.klllldldFnnnnnnnnnldklllldk',
    '.klnnndldFnlnllnlnnldklnnndk',
    '.klnnbdldnnnnnnnnnnldklbnbdk',
    '.kdnnndlbnnnnnnnnnnldkddnddk',
    '.kdddddddddddddddddddkdddddk',
    '.klllllddddddddddddddllllldk',
    '.klbbbndkkllnllllldkklbnnndk',
    '.klbbbndkkddnddddddkklbnbndk',
    '.kddnnndkkddnddddddkkddnnndk',
    '.kddddddklllldklllldkddddddk',
    '..kkkkkkklnnndklnnndkkkkkkk.',
    '........klnnbdklbnbdk.......',
    '........kdnnndkddnddk.......',
    '........kdddddkdddddk.......',
    '.......kllllldkllllldk......',
    '.......klnbnbdklbnnndk......',
    '.......kdnnnddkddnnddk......',
    '.......kdndnddkddndddk......',
    '........knkkkk.kkkkkk.......',
    '.........k..................',
  ]),
  e_inkghost: S({ k: '#08040e', n: '#2a1a40', l: '#4c3670', d: '#160c24', v: '#05020a', p: '#b070ff', P: '#f0d0ff' }, [
    '............................',
    '...........kkkkk............',
    '..........klllllkk..........',
    '.........kllndddddk.........',
    '........kllndddddddk........',
    '.......kllnlddvvvvdk........',
    '.......klnlddvvvvvvdk.......',
    '.......klnndvvvvvvvvk....k..',
    '......kllnndvvvPvvPvdk..kpk.',
    '......klnnndvvvpvvpvdk.kpk..',
    '......klnnndvvvvvvvvdk.kPk..',
    '......klnnnnvvvvvvvvdkkpPpk.',
    '......kldnnnnvvvvvvllkpPPpk.',
    '......klnnnnnnvvvvllndkppk..',
    '.....kllnnnnnnnllllnnnkkk...',
    '.....klnnnnnnnnnnnnnnnndk...',
    '.....klnndnnnnnnnnnnnnnnk...',
    '.....klnnnnnnnnnnnnnnddddk..',
    '.....klnnnnndnnnnnnnnddddk..',
    '.....klnnnnnnnnnnnnnndkkk...',
    '....kllnnndnnnnnnnnnnnk.....',
    '....klnnnnnnnndnnnnnnndk....',
    '...kllnnnnnnnnnnnnnnnndk....',
    '...klnnnddnnnnnnnnnnnndk....',
    '..kddndddddnnndddnnddddk....',
    '...kdddddkddndddddddddddk...',
    '....kddkk.kddddkkdddkkkddk..',
    '...knkk....kddk..kdk.knkk...',
    '...knk....knkk....knkknk....',
    '....knk...knk.....knk.k.....',
    '.....k....knk......k........',
    '...........k................',
  ]),
  e_flypage: S({ k: '#2a2018', p: '#e6d6a6', l: '#fff4d0', d: '#b49c68', s: '#c8b080', n: '#160e22', v: '#8040c0', w: '#ffffff', i: '#8a6a9a' }, [
    '........kk................kk........',
    '.......kwwk..............kwwk.......',
    '......kwwlsk............kwwlsk......',
    '...kkkswlilk............kwilsskkk...',
    '..kwwkksllilk..........kwilsskkwwk..',
    '.kwwllkssillsk........kwwlisskwwlsk.',
    '.kwllllksllllk........kwllsskwwllsk.',
    'kssslliisslllsk......kwwlsswiilssssk',
    '.kssillllsssssk......kssssswllsissk.',
    '..kksssllsssssskkkkkkssssswwsssskk..',
    '.kwkksssllsllllllllllllldswsssskkwk.',
    'kwwlwwwsssslppppppppppppdsssswwwwwsk',
    'kwiillllssslipinnnnppipidssswwlliisk',
    'ksssilillwslppnnvvnnppppdswwwilisssk',
    'ksssssssslslpnnvwvvnnpppdwsssssssssk',
    '.kkkssssssslppnnvvnnppppdssssssskkk.',
    '....kkkkksslpppnnnnppiipdsskkkkk....',
    '.........kkddddddndddddddkk.........',
    '..........kddddddndddddddk..........',
    '...........kdsdsdsdsdsdsk...........',
    '...........kdsdsdsdsdsddk...........',
    '...........kddddddddddddk...........',
    '............kkkkkkkkkkkk............',
    '....................................',
    '....................................',
    '....................................',
  ]),
  e_sandfin: S({ k: '#3a2414', f: '#a8763a', F: '#d4a058', D: '#6a4620', s: '#e8cc8a', S: '#faecc0', t: '#c09a5a', e: '#140a04', w: '#fff4dc' }, [
    '....................................',
    '...........k........................',
    '..........kDkkk.....................',
    '..........kDfFFk....................',
    '...........kFfffk...................',
    '...........kFffffk..................',
    '...........kDfffffk.................',
    '............kFfffffk................',
    '............kFffDffDk...............',
    '............kFfDffffk...............',
    '............kFffffffDs..............',
    '............kFffDffffk........s.....',
    '..k.........kFfffffffDkS..........s.',
    '.kFkk.......kFfDDfffffk.........S...',
    '.kFfFs......kFffffffffDk............',
    '.sDffDk....kFFfDffffffDs....kkkk..S.',
    '.kDfffkS...kDDDDDDDDDDDk...kFFFFkk..',
    '..SDDDDk.kkkDDDDDDDDDDDDk.kDFfeffDk.',
    '..kDDDDDkSSSSSSSSSSSSSSSSkDDDDfDDDk.',
    '...kkkSSttssssssssstssssssSSDkkkkDk.',
    '...kSSSsstttsssssssststtssssswDwDk..',
    '..kSSssssssssssssssssssssstsssskk...',
    '.kSSsssssssssstssssstssssssssssskk..',
    '.kSssstsssssssssssssssssssssssssstk.',
    '.ktttttttttttttttttttttttttttttttttk',
    '.kttttttttttttttttttttttttttttttttk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
    '....................................',
  ]),
  e_scorpion: S({ k: '#2a0e0a', r: '#b05a30', l: '#e08e56', d: '#74301a', j: '#4e200e', g: '#9ad04a', G: '#e4ffb0', y: '#ffd040' }, [
    '................................',
    '................................',
    '.........kkk....................',
    '........klllkkk.................',
    '......kkdlrddGgkk...............',
    '.....klldddddjgGjk..............',
    '....kllrddddkjjjgk..............',
    '....kdrddkkk.kjjkk...........kk.',
    '....kddddk....kkkgk.......kkkldk',
    '...kllddk.......kGk......klllldk',
    '..kllrrdk........k......kllrrrdk',
    '..kdrrddk...............kdrrrkdk',
    '..kdddddk...............klddddkk',
    '...kdddlk................kddddk.',
    '...klllldk..........kkk.kddkkk..',
    '...kdrrddk..kkkkk.kklldkdddk....',
    '...kddddddkklllldklllrddddk.....',
    '....kdddddlllrrrjllrrrrykyk.....',
    '.....kdlddlrrjrrdlrrrrddddk.....',
    '.....kddrdlrrjrrddrrrrddddk.kk..',
    '......kdddddrrrrddddrrddddkkllk.',
    '.......kddddddddjdddddddddddlkdk',
    '........kkkjdddddkrjdddkkkdddddk',
    '..........kjkkkjkkrjkkjjk.kkddk.',
    '.........kjjk.kjkkjjk.kjk...kk..',
    '.........kjk.kjjkkjjk.kjk.......',
    '..........k...kk..kk...k........',
    '................................',
  ]),
  e_mirage: S({ o: '#a0688a', a: '#f2c070', A: '#fff0c4', b: '#e8a0b0', c: '#b8a0e0', C: '#e4d6ff', w: '#ffffff' }, [
    '..........................',
    '..........................',
    '...........oooo...........',
    '..........oAAAAo..........',
    '.........oAAaaabo.........',
    '.........oAaaaabo.........',
    '..........oAaawawo........',
    '........obaabbbo......oo..',
    '.........obbaabbo.....oAbo',
    '...........oAaabo......obb',
    '.......oooAAaaoooo...obbo.',
    '.......oAAAAAaaaAAAo..obo.',
    '......oAAaaaaaaabbbaoobbo.',
    '.....oAbbaAaaaaabbbbabbo..',
    '......obbbaaaaaaaboobbbbo.',
    '...occcoabbbbbbco.occo....',
    '....occooabbbbbbco..oo....',
    '....oaco.oabbbbbbco.......',
    '..occo.oabbbbbbco.........',
    '...occo.oabbbbbbbo........',
    '..oaco.oaabbbbbbbco.......',
    '..occo.oabbbbbbbbco.......',
    '...occo.oabbbbbbbbco......',
    'occo..oCccccccccco........',
    '.occo.oCCccccccccco.......',
    '...oo..oCccccccccccco.....',
    '.....oCcccccocccoco.......',
    '......oCocccocococoo......',
    '......oocococccoccco......',
    '.....oocococccococcco.....',
    '......ococococccccocoo....',
    '.....oooooooooooooo.......',
    '..........................',
    '..........................',
  ]),
  e_sandsoldier: S({ k: '#2e1c10', s: '#c89a62', l: '#ecc890', d: '#8a6038', c: '#5e4026', M: '#a4b0a0' }, [
    '...........kkkkk............',
    '..........klldddk.....k.....',
    '..........kdcddkk....kck....',
    '.........kdddclllk...kck....',
    '.........klllllsdsk..kMk....',
    '........kllsssssssdk.kcck...',
    '........kddddddcdddk.kcck...',
    '........kdddddddcddk.kck....',
    '.........kdldlllldk..kck....',
    '.........kddddslldk..kck....',
    '.......kkkkddddddkkkkkck....',
    '......klllkkddddkklllkck....',
    '.....kllssdllllldlddddck....',
    '.....kdssddlsssscdddddck....',
    '.....kdddddcsssssddlldck....',
    '......kdddllcsssssddsdck....',
    '.....klddlldccssdssdsdck....',
    '.....klddlsssscssssdlsck....',
    '.....kldklssssssscsddssk....',
    '....klldkdsdssssssdddssdk...',
    '....klsdkdddddddddddklsdk...',
    '...kdlddlkkkkkkkkkkkkdddk...',
    '...kddddcsslllllllllkdddk...',
    '....kddllsccssssssssdkck....',
    '.....kklsssscsssscdsdkck....',
    '......kddddddddddddddkck....',
    '......kddddddddddddddkck....',
    '.......kkkllldkllldkkkck....',
    '.........klcsdklssdk.kck....',
    '.........klssdklcsdk.kck....',
    '.........kddddkddddk.kck....',
    '.........kddddkddddk.kck....',
    '........klllldklllldkkck....',
    '........kdddddkdddddkkck....',
    '........kdddddkdddddkkck....',
    '.........kkkkk.kkkkk..k.....',
  ]),
  e_greyrobe: S({ k: '#18181e', g: '#7a7a84', l: '#a8a8b2', d: '#4c4c56', f: '#24202a', s: '#c8a088', b: '#6a5a46', i: '#34343c', G: '#9a9aa4' }, [
    '.............................',
    '.............................',
    '............kk...............',
    '..........kkllkk.............',
    '.........klllgddk............',
    '........kllgdddddk...........',
    '.......kllggdddfddk..........',
    '.......klgggdfffffk..........',
    '.......klgggdfffffk..........',
    '.......klgggdfffkfk..........',
    '......kllgggdfffffk..........',
    '......klgggggfffsfk..........',
    '......klgggggglfssk..........',
    '......klgggggggglk...........',
    '......klggggggggggk.kkkk.....',
    '.....kllgggggggggggkllldk....',
    '.....klgggggggggggdddddssk...',
    '.....klggggggggggddddddsk....',
    '.....klgbbbbbbbbbbdkkkkkk....',
    '.....klgggggbgggggk.....k....',
    '.....klgggggbgggggdk...kik...',
    '....kllgggggbgggggdk..kiiik..',
    '....klgggggdggdgggdk..iGlGi..',
    '....klggggggggggggdk..iGGGi..',
    '....klggggdggggggggk..iGdGi..',
    '....klgggggggggdgggdk.kiiik..',
    '....klgggdgggggggggdk..kkk...',
    '...kllggggggggggdggdk........',
    '...kddggggdddddgggddk........',
    '...kddddddddddddddddk........',
    '....kkdddddkkkkddddk.........',
    '......kkkkk....kkkk..........',
    '.............................',
    '.............................',
  ]),
  e_seaeel: S({ k: '#08202a', e: '#2a8a86', l: '#56c2b0', d: '#165660', b: '#b0dcb8', g: '#c8ff60', y: '#ffe060', w: '#f0fff8' }, [
    '....................................',
    '....................................',
    '....................................',
    '....................................',
    '.........................k..........',
    '.......................kkdk.........',
    '....................kkkddddkkkkk....',
    '...................kddglllglllllk...',
    '..................kddllleeeeeeykek..',
    '..................kllleeeeeeeeeeddk.',
    '.................kdleeedddeeeeeeddk.',
    '.................klleddddddddeekkkk.',
    '................kdleedddkkdbbddwdwk.',
    '................klgeddbk..kkkdbdddk.',
    '...............klleedbk......kkkkk..',
    '...............kleeddk..............',
    '...............kleeddk..............',
    '...............klegdbk..............',
    '..............kkleedk...............',
    '.kk..........kddleddkk..............',
    'kddkkk...kkkkddlleddbbk.............',
    'kdddddkkkddgddllgddkkk..............',
    'kdllgddddddddllddddbk...............',
    'kddddllllllllldddkkk................',
    'kddddddgddddddddbk..................',
    '.kkkkddddddddddkk...................',
    '.....kkdkbkkkbk.....................',
    '.......k.k...k......................',
  ]),
  e_reefcrab: S({ k: '#0e1430', c: '#3a5a9a', l: '#6a92d0', d: '#22346a', o: '#f07860', O: '#ffb898', q: '#a83a48', w: '#f0e4c8', y: '#ffe040', s: '#d8d0a8' }, [
    '....................................',
    '.........k....k.....................',
    '........kqk..kqk..k.................',
    '.......kOqqkkOqqkkqk................',
    '....kk.kkqk..kqkkqqqk...............',
    '...kqqkOOqk.kOOkqqqk.k..............',
    '...kqqqOoqk.kOqqqkk.kqk.............',
    '....kkqqoqk.kOqqk..kqqqk............',
    '......kOoqk.kOqk...kqqk.............',
    '.......kqok.kOqk..kqqk..........kkk.',
    '......kqqoqkkOqk..kqqk..k......kllwk',
    '.......kkqqkkqqOkkqqkykkyk...kkllcdk',
    '..kkk...kqqqkqqkkkqqkdkkdk.kklllcddk',
    '.klldk...kqqklllllqkkdkkdkklllcccdwk',
    'kddcddkkkOllllccccclllkkdkklccckkkk.',
    '.kdddkklllccccccccckkkcldkklcckccdk.',
    '..kddkllccccccccccccwcwcclllcccccdk.',
    '...kddlcccdccccccccccccdcddddcsdddk.',
    '....kdccccccccccccccccccddddddddddk.',
    '.....kdcccccccdccccccccdddkkkdddkk..',
    '.....kdddccccccccccdcddddk...kkk....',
    '......kddddddccccdddddddk...........',
    '......kdddddddddddddddkddk..........',
    '.....kddkkkdkdddddkkdk.kddk.........',
    '....kddk.kddkkkkkk.kddk.kddk........',
    '....kdk..kdk........kdk..kddk.......',
    '.....k..kddk........kddk..kk........',
    '.........kk..........kk.............',
  ]),
  e_icestag: S({ k: '#14304a', b: '#7ac0e8', l: '#c4ecff', d: '#3a7cb0', c: '#a8f4ff', C: '#f0ffff', D: '#4aa8d0', w: '#ffffff', e: '#16365e', h: '#2a5a88' }, [
    '...................kDDk...kDkkCDk...',
    '....................kDDk..kDkkCwk...',
    '...................kCkCckkDk.kDDkk..',
    '....................kkwDckDkkDDDDDk.',
    '...................kDDDDDDDkkDDkkk..',
    '....................kkkkDckkDDk.....',
    '.....................kdkkDDlDk......',
    '......................kdlDDlbdk.....',
    '.......................klblebbkk....',
    '.......................klbbwbdddk...',
    '......................klldddddddk...',
    '.....................klldlddddkk....',
    '....................kklbwdkkkk......',
    '....kk.............klllbdk..........',
    '...kddk....kkkkkkkkllbbbbk..........',
    '....kdk.kkklllllllllbbbbbdk.........',
    '.....k.kllwlbbbbbbbbbbbbbdk.........',
    '......kllbbbbbwbbbbbbbbbbdk.........',
    '.....kllbbbbbbbbbbbbbwbbbdk.........',
    '.....kdbbbbbbbbbbbbbbbbbbdk.........',
    '.....kddbbbdbbbbbbbbbbbbddk.........',
    '......kddddbbbbddbddbbbdddk.........',
    '.......kdddbddddddddddbddk..........',
    '........khhldddddddbdddbk...........',
    '........khhldkkkkkkbhkdbdk..........',
    '........khkldk....khhkkldk..........',
    '.......kbhkldk....khhkkldk..........',
    '.......khhkldk.....kbkkldk..........',
    '.......khhkldk.....kbhkdbk..........',
    '.......khkkldk.....kbhkdbdk.........',
    '......kbhkkddk.....kbhkkldk.........',
    '......khhkkddk.....khhkkddk.........',
    '......khhhkkhhk....khhkkhhk.........',
    '.......kkk..kk......kk..kk..........',
    '....................................',
    '....................................',
  ]),
  e_frostquill: S({ k: '#1c2a3a', f: '#b89878', F: '#dcc0a0', h: '#7a6048', w: '#e4eef8', W: '#ffffff', d: '#90a8c4', i: '#6ec8ec', I: '#c8f4ff', n: '#2a1a1a' }, [
    '..............................',
    '..............................',
    '..............................',
    '..............k...............',
    '.........k..kkIk..............',
    '........kIkkWkik..............',
    '...k...k.kiWWwik..............',
    '..kIk.kdk.kiwwwWk.k...........',
    '...kikkdwkkWwwwwwkIk..........',
    '..kdkikkWwWWwwwwwiWk..........',
    '..kkddWkWiwwwwwwiwwwk.........',
    '.kIkkWwwWwwwwwwwwwdddk........',
    '.kkikkiwwwwwwwwwwddddkkk......',
    'kdddiWWwwwwwwwwwdddFFFFFk.....',
    '.kkkWwwwwwwiwwwwddFFfffWfk....',
    '.kIikWwwwwwwwwwwdFFffffnffk...',
    '.kkdidwwwwwwwwwwdFffffffffhkk.',
    'kddddwwwwiwwwwwwdhffffffhhhhnk',
    '.kkkkkdddddwwwwwwhhffFfhhhhkk.',
    '....kdddddddwwddddhhhhhhhkhk..',
    '...kddkkdFhdwddddddhhhhhk.k...',
    '....kk.khhhhWddhhhhkkkkk......',
    '.......kdhhkddkhhhhk..........',
    '........kkkkddkkkkdk..........',
    '............kk....k...........',
  ]),
  e_snowcap: S({ k: '#1c2236', c: '#c4cce0', C: '#eaeef8', q: '#8a94b4', s: '#ffffff', S: '#b8d4f0', t: '#e8dcc4', T: '#b8a890', i: '#9ad8f4', n: '#3a3048', p: '#a8e0c0' }, [
    '......k...................',
    '.....kpk..................',
    '......k....kkkkkk.....k...',
    '..........kssssssk...kpk..',
    '......kkkkssssssssk...k.k.',
    '.....kssssssssssssSk...kpk',
    '....kssssssssssssssk....k.',
    '..kkSsssssssssssssSSk.....',
    '.kpkSSsssssssssssSSSkk....',
    '..kkCSSSSSSSSSSSSSSCCCk...',
    '..kCCcSSSSSSSSSSSSCCccck..',
    '.kCCcccCCCCCCCCCCCCqcccqk.',
    '.kCcSccccccccccccccccccqk.',
    '.kCcccqccccccccccccccccqk.',
    '.kCcccccccccccccccccqccqk.',
    '.kqqqqqqqqqqqqqqqqqqqqqqk.',
    '.kqqqqqqqqqqqqqqqqqqqqqqk.',
    '..kkikkkissssssisTkkikik..',
    '....k..kittttttitTk.kkik..',
    '.......kstkktkkitTk...k...',
    '.......ksttttttttTk.......',
    '.......ksttnnntttTk.......',
    '.......ksttttttttTk.......',
    '...k...ksttttttttTk.......',
    '..kpk..ksttttttttTk.......',
    '...k...kstttttttttk.......',
    '......kTTTTTTTTTTTTk......',
    '......kTTTTTTTTTTTTk......',
    '.......kkkkkkkkkkkk.......',
    '..........................',
  ]),
  e_greyeye: S({ k: '#16161c', g: '#727480', l: '#a2a4b0', d: '#46474f', b: '#b4ac94', s: '#34343e', e: '#d8dae8', W: '#ffffff', n: '#2a2a30', a: '#c4c4cc' }, [
    '......................................',
    '......................................',
    '......................................',
    '......................................',
    '......................................',
    '......................................',
    '......................................',
    '......................................',
    '...................................a..',
    '..............................e.......',
    '.................................a....',
    '.............k..kk..kk..kakkkkkkk.....',
    '..........k.kskksskksskksklllkkklk....',
    '.........ksksssssssssssssllgkeeekdk...',
    '........ksssssllllllllssllgdeWnekgdk..',
    '.........kkllllgggggggdllgggkeeekgdk..',
    '.........kllgggdgdgggdgggdgggkkkgdddk.',
    '........kllgggggggggdgggggddddddddddk.',
    '......kkllgdgdgggggdgggdgddddddkkkkk..',
    '.....klllddggggdggggdggggddkkkdkkk....',
    '.kkkkllddddgbbbbbbbbbbbbddk...k.......',
    'kdddddddddslgdbbbbbbbbdddgk...........',
    'kdddkdddksslddddddddddssdggk..........',
    '.kkk.kkkssllddkkkkkkkkksddggk.........',
    '......ksssdddk........kssddddk........',
    '.....ksssddddk.........ksdddddk.......',
    '......kkkkkkk...........kkkdkk........',
    '...........................k..........',
  ]),
  e_frozenmonk: S({ k: '#141c2c', r: '#5e5068', R: '#6a7aa8', b: '#e4ddc8', B: '#bcd6ea', i: '#a8d8f0', I: '#e4f8ff', D: '#6aa0c8', w: '#ffffff', n: '#1a1a2a', M: '#7e98ac' }, [
    '..............................',
    '..............................',
    '..............................',
    '..............k...............',
    '...........kkkRkkk............',
    '..........kRRRnnnnk...........',
    '.........kRRrnnnnnnk..........',
    '.........kRrnnnwwwnk.....k....',
    '....k....kRrnnwwbbbk....kDk...',
    '..kkIk..knRrnwwnnbnnk...kwk...',
    '.kDkwk...kRrnBbbnbnBk..kDDk...',
    '..kIk....knrrBBbbnBBk..kDk....',
    '..kDik..kRnnnnBbnbnbk.kIDk....',
    '..kDiik.kRrnnnnBbbbkkkkIDk....',
    '...kIiikDRrrRRnRDDRRDIIIDk..k.',
    '...kDiiiDRRRRRRRRDDRRDiiDk.kDk',
    '...kDiiiDRRRRRRRRRDDRDDiDkkDDk',
    '....kIIDRRRRRRRRRRRDDDDDikIDk.',
    '....kIIDRRRRRRRRRRRDDDBDiiIDk.',
    '...kIIiDRRRRRRRRRRRDDDBBBiDDk.',
    '...kIiiDMMMMMMMMMMMDDiDBiiDDk.',
    '...kIiiDRRRRMRRRRRRDDiiMiiDk..',
    '..kIIiiDRRRRMRRRDRRRDiMMMIDk..',
    '..kIiiDRRRRRMRRRRRRRDMBDBIDk..',
    '..kIiiDRRRRDRRRRRRRRDMBDwMDk..',
    '..kIiiDRRRRRRRRRRRRRDMBBBMDk..',
    '..kIiiDRRRDRRRRRDRRRDwMMMiDk..',
    '..kDiiDRwRRRRRRRRRRRDDiiiiDk..',
    '..kDiiDRIDRRRRRRRRRRIDiiiDDk..',
    '...kIDRRRRRRRRRRRRDRIDDiiDDk..',
    '...kIDDDDDDDDDDDDDDDDDDiiDk...',
    '...kDDDDDDDDDDDDDDDDDDDiDDk...',
    '...kDDDDDDDDDDDDDDDDDDDDDDk...',
    '....kkkkkkkkkkDDDDDDDDDDDk....',
    '..............kkkkkkkkkkk.....',
    '..............................',
  ]),
  e_lampknight: S({ k: '#1a1e2a', a: '#a8b0c4', A: '#e8eef8', d: '#666e88', w: '#f2f0ea', c: '#b4b8cc', g: '#d8b048', G: '#fff0a0', y: '#fff8d8', n: '#2a3048' }, [
    '...............ky.............',
    '.............ykyyk.y..........',
    '.............kygggy.....kk....',
    '..............kggk.....kAdk...',
    '..............kddk.....kAdk...',
    '.............kkAdk.....kAAk...',
    '............kAAAaAk....kAAk...',
    '...........kAAaaaaak...kAAk...',
    '..........kAAagaaaadk..kAdk...',
    '..........kAagaaaaadk..kAdk...',
    '..........kdaaaannnnk..kAdk...',
    '.........kkddaaaanndk..kAdk...',
    '........kcccdddddddk...kAdk...',
    '.......kcAAccdadddkAkk.kAdk...',
    '.......kAAaacccAkAAAadkkAdk...',
    '......kdAaaddAAAdAaaadkkAdk...',
    '......kddadddAagddddddkkAdk...',
    '.....kwwddddAAgGgdddddkkddk...',
    '.....kwwwddAAgggggAddAAkddkk..',
    '....kwwwwcAAaaggaaadkdaaAdddk.',
    '....kwwwwcAaaaaaaaadkdddddkk..',
    '....kwwwwcAaaaaaaaadkkddddk...',
    '...kwwwwwcdaaaaaaaddk.kkddk...',
    '...kwwwwccddddddddddk...kk....',
    '...kwwwwccggggggggggk.........',
    '...kwwwwcAAaAAAAAAAAk.........',
    '...kwwwwcddddddddddddk........',
    '..kwwwwwwddddddddddddk........',
    '..kwwwwwwwcAAAdkAAAdk.........',
    '..kwwwwwwwcAaadkAaadk.........',
    '..kwwwwwwwcAaadkAaadk.........',
    '..kcwwwwwccddddkddddk.........',
    '..kcwwwccccddddkddddkk........',
    '...kccccccAAAAdcAAAAAdk.......',
    '...kcccckkdddddcddddddk.......',
    '...kckkk.kdddddkddddddk.......',
    '....k.....kkkkk.kkkkkk........',
    '..............................',
  ]),
  e_candelabra: S({ k: '#2a1608', g: '#d0a040', G: '#f8dc80', D: '#8a5c1c', w: '#f2eadc', W: '#c8b8a0', o: '#ff8a28', O: '#ffd050', Y: '#fff8d0', e: '#5a0a10', v: '#ffffff' }, [
    '...............k..............',
    '..............kok.............',
    '.....k........kok........k....',
    '....kok......koOok......kok...',
    '...koOok....koOYOok....koOok..',
    '..koOYOok...kOvvvok...koOYOok.',
    '..kOvvvok...kOkevok...kOvvvok.',
    '..kOvekok...koOYOok...kOvekok.',
    '..koOYOok....koOok....koOYOok.',
    '...koOok......kkk......koOok..',
    '...kwwwWk....kwwWk....kwwwWk..',
    '...kwWwWk....kwwWk....kwWwWk..',
    '...kWWWWk....kWWWk....kWWWWk..',
    '...kWWWWk...kkWWWk....kWWWWk..',
    '..kDDGDDk..kDDGDDDk..kDGDDDk..',
    '...kDgDk....kkGDkk....kGDDk...',
    '....kDgk.....kGDk.....kDDk....',
    '....kDDDk....kGDk....kDDDk....',
    '.....kDDDkkkkkGgkkkkkDDDk.....',
    '......kkDDDDGGGggDDDDDkk......',
    '........kkDDDgggDDDDkk........',
    '..........kkDDGDDDkk..........',
    '............kDgDDk............',
    '.............kGDk.............',
    '.............kGgk.............',
    '............kDGDDk............',
    '............kDgDDk............',
    '............kkGDk.............',
    '...........kDkGDkk............',
    '............kkGDkDk...........',
    '.............kGgkk............',
    '...........kkDDDgk............',
    '..........kDDDDDDDkk..........',
    '.........kDDDDkkDDDDk.........',
    '........kDDDkk..kkDDDk........',
    '.........kkk......kkk.........',
    '..............................',
  ]),
  e_abyssworm: S({ k: '#08040c', b: '#2c2236', l: '#4e4060', d: '#140e1a', s: '#3c2e4a', v: '#b050ff', V: '#f0c8ff', r: '#d84818', R: '#ff9030', Y: '#ffe070', c: '#4a1a10', w: '#d8d0e0' }, [
    '................................',
    '................................',
    '...................kkkkk........',
    '.................kklllllkk......',
    '................klllbbbbddk.....',
    '................klbbbbbdddVk....',
    '...............kllbbkbbkdVVvk...',
    '...............klbkbbbbdVVwvdk..',
    '..............kdlbbbbbbdVvvvkk..',
    '...............klbbbbbbdVvVwVk..',
    '...............klbbbbbbddvvdVk..',
    '...............klbbbbbbdddddkk..',
    '..............kssbbbddddddwdk...',
    '..............klssbdddddkkdk....',
    '.............kllbsbddkkk..k.....',
    '...........kkllbbbddk...........',
    '..........ksslbbbdddk...........',
    '..........klssbbdddk............',
    '.........kllbsbdddk.............',
    '.........klbbbbddk..............',
    '........kssbbbddk...............',
    '........klsssbddk...............',
    '........klbbbddk................',
    '.......kllbbbddk................',
    '.......ksssbbdk.................',
    '......kllssssdk.................',
    '......klbbbbddk.................',
    '...k..klbbbbdk..................',
    '..kYk.klssssbk...........k......',
    '...kRkklbssssdkkkkkkkkk.kYk.....',
    '....kkkdbbbbbdRRRRRRRRRkRkkk....',
    '..kkRRRdbbbbbdRrrrrrrrrrRYRRkk..',
    '.kRRRrYRRbbbbdRRrrrrRYRrrrrrrck.',
    'kcccRYYRcbbbbdRrrrrrrrRRYrccccck',
    '.kcrrcccdbbbddRrrrccrrccccrccck.',
    '..kkccccdddddYcccccccccccccckk..',
    '....kkkkkddddcccccccccckkkkk....',
    '.........kkkkkkkkkkkkkk.........',
  ]),
  e_ashhand: S({ k: '#181616', h: '#8a8682', l: '#b8b4ae', d: '#5a5654', c: '#3a3636', a: '#d4d0c8', g: '#4a4038', G: '#6e5e50' }, [
    '............................',
    '..........kk................',
    '.........kldk....kkk........',
    '.........klhk...klddk.a.....',
    '.....kk..kdddk..klddk.......',
    '....kldk.kdhdk.klddk......a.',
    '....kddk..klhk.klddk.kkk....',
    '....kddhk.klhdkllddkkdddk...',
    '.....kdhckklhdklhdk.klddk...',
    '.....kdhhkklhdklhdkkldca....',
    '......klddklddklhdkklddk....',
    '......klhdklddklhckladk.....',
    '......kdhdkchhklhhklddk.....',
    '......kdhhklhhhldhhadk..kk..',
    '.......klhalhhhhhhhddk.kldk.',
    '.......klhhhdhahhhhdk.klddk.',
    '.......klhahhccdhhhdk.klddk.',
    '.......klhhhhhahhhhdkklddk..',
    '.......klhahhdhchhhhkldddk..',
    '.......klhhhhhacchhhddddk...',
    '.......klhhhhcdhhhhddddk....',
    '.......kdhhhcdahhhdddkk.....',
    '.......kddhhhhhhhcddk.......',
    '........kdhhhdhdhddk....a...',
    '.........klchhhhhdk.......a.',
    '.........klhchhhhdk.........',
    '.........klhcdhhhdk.........',
    '.........klhhchhhdk.........',
    '.........klhhchhhhk.........',
    '........kllhhhcchddk........',
    '...kkkk.kddddddddddkkkkkk...',
    '..kGGGGkkddddddddddGGGGGck..',
    '.kGGggggGGGGGGGGGGGGGgGgGk..',
    '.kGggGgggGgGgGgGgggGgGgggck.',
    'kcccccggGGgggggGggGggcccccck',
    '.kcccccccccccccccccccccccck.',
    '..kkkkcccccccccccccccckkkk..',
    '......kkkkkkkkkkkkkkkk......',
  ]),
  e_voidspawn: S({ k: '#04020a', b: '#1e1430', l: '#3c2c5c', d: '#0e0818', h: '#7a6aa8', y: '#fff0a0', c: '#a0e4ff', p: '#ffb0e0', w: '#e8e0ff' }, [
    '..............................',
    '..............................',
    '..............................',
    '..............................',
    '.................kkkk.........',
    '...............kkllllkk.......',
    '......kkkkkk..klllhbbblk......',
    '.....kllllllkkllhhbbbbbdk.....',
    '....kllhhbbbbklbbbbbbbbdk.....',
    '...kllhbbbbbbblbbpbbbbbdk.....',
    '...klbbbbbbbbbbbbbpbbbbbkkk...',
    '..kdlbbbbbbbbcbbbpbbbbbbbllk..',
    '...klbbbbybbbbpbbbbbbwbwbbbdk.',
    '...klbbbyyybbbbbbbbbbwbwbbbdk.',
    '..kllbbbbybbbbbbbbbbbbbbbbbdk.',
    '..klcbbbbbbbcbbbbbbbbbbbbbbdk.',
    '..klbbpbbbbbcbbbbbbbbbbbbbddk.',
    '..kdbbbbbbbbbbbcbbbbbbbbbdddk.',
    '..kddbbbbbbybbbbbbbbbbbbdddk..',
    '...kdbbbbbbbbbbbbbybbbbbddk...',
    '....klddbbbbbbbbbbbbbdddck....',
    '....kldddddbbbbbbbbbddddddk...',
    '....kddkdddbdddddddbddkkkddk..',
    '....kddkkkkddddddddddk...kdk..',
    '....kdk...kddkkkkkkddk....k...',
    '....kdk....kk......kdk........',
    '.....k..............k.........',
  ]),
  e_stardrake: S({ k: '#1a1418', b: '#d8d0b8', l: '#f6f0de', d: '#968c74', m: '#4a3e5e', M: '#6a5a82', n: '#221a2c', s: '#8a90c0', S: '#d4dcf8', c: '#7ae4ff' }, [
    '........................................',
    '........kk..............................',
    '......kkldk..............kk.............',
    '....kkdllbk............kkddk.kk.........',
    '..kkddlnlbbk..........kdddnkkdlk........',
    '.kdddnnlldddk........kddMnnk.klbkkkk....',
    '.kdMnndlbdddk........kdMMnk..klbblldk...',
    '.knnndlbbdMdbk......kddMmnkkkllbbbbbkk..',
    '.knnndndbdMnddk.....kdMMnnklddbbbcbdddk.',
    '..kndnddbdMmddk....kddMmnnlddddddddddkk.',
    '..kddndnldMmmdbk...kdMMnnldddkddddddkk..',
    '..kdkndnldMmmnddk.kddMnnndddk.kkkdbkbk..',
    '...kkddnldMmmmddk.kMMMnnlddk.....kdddk..',
    '....kdnnldMmmmmdbkknnnnlddk.......kkk...',
    '....kdnkldMmmmmnddnnnnndddk.............',
    '....kdkkldnnnmnnddkkkklddk..............',
    '.....k.kldnnnmnnkkknnlddkk..............',
    '.......kddnkknnbbbbbbbbbbbk.............',
    '.......kddk.knbnbnnbndbnbk..............',
    '........kk...kbnbnnbsmbnbnk.............',
    '...........kknbnbnnsSsbnbnnk............',
    '..........kldnbnbnsSSSsnbnnk............',
    '.........klldnbnbnnsSsbnbnnk............',
    '........kllbbnbnbnnmsnbnbnnk............',
    '.......kklbdddnbnbnnnbnbnnk.............',
    '......kllldddddndnnnnndddk..............',
    '.....kdddbddkkkkndddddndbk..............',
    '.....kddbddk....kkknnkkkldk.............',
    '....kddkkddk.......kk..kddk.............',
    '...kdddkddk............kdbk.............',
    '...kddkkdbk.............kddk............',
    '..kddk..kldk............kddk............',
    '..kdbk..kddk...........kldk.............',
    '...kddk.klbk...........kldk.............',
    '...kddk..kddkk.........kddkk............',
    '....kddkkdddddk.......kdddddk...........',
    '.....kk..kkdkk.........kkdkk............',
    '...........k.............k..............',
    '........................................',
    '........................................',
  ]),
  e_maw_hand: S({ k: '#08080a', h: '#3e3c44', l: '#605e68', d: '#24222a', n: '#15131a', T: '#f4f0e4', q: '#9a968a', v: '#7a3ab0', V: '#d090ff' }, [
    '........k.k.............................',
    '.....d.d.d.kk...........................',
    '..n...n.n.nndk..........................',
    '.....n.n.nnnnnk.........................',
    '.n..n.n.nnnnnnnk........................',
    '...n.n.nnnnnnnnnkk......................',
    '..k.n.nnnnnnnnnnnnk.....................',
    '...k.nnnnnnnnnnnnnkkkkkk................',
    '....knnnnnnnnnllllllllllkkk.............',
    '....knnnnnnnlllhhdhhhhhhhldkk...........',
    '.....kknnnnllhhhdhhhhhhhdhhllkkk........',
    '.......knnlldhhhhhhhdhhhhhhhdhllk.......',
    '........knldhhhhddddddhdhhhhhhhhdk......',
    '........kllhhhhkkhhhdkkhhhhhddhhhk......',
    '........klhhhhhkvVVvkkhhhhhhdddhhhk.....',
    '........klhhdhhhkkkkkhhhhhdddkdddddk....',
    '........kdhddhhhkhkhkhhhhhhddkkdddddk...',
    '........kdhhhhhkhdhhdkhhdhhddk.kddTqk...',
    '.........klhdhhdhhhhhhdhhdhdk..kdqqqk...',
    '.........kldhhdhhhhhhhhhhhhdk...kkqqk...',
    '........kllhhdhhhhhhhhhddhhhk.....kqk...',
    '........klhhdddhhhdhhdhddhhhdk.....k....',
    '........klhhddhhhhhdhhhdkdhhhk..........',
    '........klhhdklhhhddhhhdkdhhhdk.........',
    '.......kllhhdklhhhddhhhdkkdhdhk.........',
    '.......klhhddklhhhdklhhhkkdhdhdk........',
    '.......klhdddklhdddklhdhdkklhhdk........',
    '.......klhhdkklhhddklhhddkkddddk........',
    '.......klhhdkklhhdkkddhhdkkddddk........',
    '.......kddddkklhhdkkdhhhdk.kqqqk........',
    '.......kddddkklhhdk.kddddk.kqqqk........',
    '.......kqTqk.kddddk.kddddk..kqk.........',
    '.......kqqqk.kddddk.kqTqqk..kqk.........',
    '........kqqk.kqTqqk.kdTqqk...k..........',
    '........kqk...kTqk...kqqk...............',
    '........kqk...kqqk...kqqk...............',
    '.........k....kqqk....kqk...............',
    '...............kqk.....k................',
    '................k.......................',
    '........................................',
  ]),
  e_maw_hand_r: S({ k: '#08080a', h: '#3e3c44', l: '#605e68', d: '#24222a', n: '#15131a', T: '#f4f0e4', q: '#9a968a', v: '#7a3ab0', V: '#d090ff' }, [
    '.............................k.k........',
    '...........................kk.d.d.d.....',
    '..........................kdnn.n.n...n..',
    '.........................knnnnn.n.n.....',
    '........................knnnnnnn.n.n..n.',
    '......................kknnnnnnnnn.n.n...',
    '.....................knnnnnnnnnnnn.n.k..',
    '................kkkkkknnnnnnnnnnnnn.k...',
    '.............kkkllllllllllnnnnnnnnnk....',
    '...........kkdlhhhhhhhdhhlllnnnnnnnk....',
    '........kkkllhhdhhhhhhhdhhhllnnnnkk.....',
    '.......kllhdhhhhhhhdhhhhhhhdllnnk.......',
    '......kdhhhhhhhhdhddddddhhhhdlnk........',
    '......khhhddhhhhhkkdhhhkkhhhhllk........',
    '.....khhhdddhhhhhhkkvVVvkhhhhhlk........',
    '....kdddddkdddhhhhhkkkkkhhhdhhlk........',
    '...kdddddkkddhhhhhhkhkhkhhhddhdk........',
    '...kqTddk.kddhhdhhkdhhdhkhhhhhdk........',
    '...kqqqdk..kdhdhhdhhhhhhdhhdhlk.........',
    '...kqqkk...kdhhhhhhhhhhhhdhhdlk.........',
    '...kqk.....khhhddhhhhhhhhhdhhllk........',
    '....k.....kdhhhddhdhhdhhhdddhhlk........',
    '..........khhhdkdhhhdhhhhhddhhlk........',
    '.........kdhhhdkdhhhddhhhlkdhhlk........',
    '.........khdhdkkdhhhddhhhlkdhhllk.......',
    '........kdhdhdkkhhhlkdhhhlkddhhlk.......',
    '........kdhhlkkdhdhlkdddhlkdddhlk.......',
    '........kddddkkddhhlkddhhlkkdhhlk.......',
    '........kddddkkdhhddkkdhhlkkdhhlk.......',
    '........kqqqk.kdhhhdkkdhhlkkddddk.......',
    '........kqqqk.kddddk.kdhhlkkddddk.......',
    '.........kqk..kddddk.kddddk.kqTqk.......',
    '.........kqk..kqqTqk.kddddk.kqqqk.......',
    '..........k...kqqTdk.kqqTqk.kqqk........',
    '...............kqqk...kqTk...kqk........',
    '...............kqqk...kqqk...kqk........',
    '...............kqk....kqqk....k.........',
    '................k.....kqk...............',
    '.......................k................',
    '........................................',
  ]),
  boss_tome: S({ k: '#140a14', c: '#6e2a2a', C: '#9e4836', e: '#3e1418', g: '#c89a3a', G: '#f4d270', p: '#e2cc98', P: '#fbf0c8', q: '#a88e5a', v: '#9a50e0', V: '#e4b8ff', n: '#1e1230', N: '#46306a', o: '#05020a', W: '#ffffff' }, [
    '....................k......................k....................',
    '...................knk....................knk...................',
    '..kkkk.............knnkk................kknnk.............kkkn..',
    '.kneeekkkk..........knnNkkk..........kkknnnk..........kkkkeeCek.',
    '.kCeeeeeeekkk.......knnnnNNk........kNnnnnnk.......kkkeeeeeecek.',
    '.kCePqqeeeeeekkk.....kknnnnnk......kNnnnnkk.....kkkeeeeeeqPqCek.',
    '.kCePqqqqqqeeeeekkk....kknnnnk....knnnnkk....kkkeeeeeqqqqqpqCek.',
    '.kCePqPqqqqqqqeeeeekkk...knnnnkkkknnnnk...kkkeeeeeqqqqqqqqPqCek.',
    '.kCePqPpqqqqqqqqqqeeeekk..knCCCCCCCenk..kkeeeeqqqqqqqqqPPqPqCek.',
    '.kCePqPpqqqqqqqqqqqqqeeekk.kCccccccek.kkeeeqqqqqqqqqqqqppqPqCek.',
    '.kCePqPpqPPPqqqqqqqqqqqeeekkCccccccckkeeeNqqqqqqqqqqPPqPpqPqCek.',
    '.kCePqPqqPpppPPPqqqqqqqqqeeeCcccccceeeeqqqqqqqqqPPPPPpqqpqPqCek.',
    '.kCePqPqqPpppppppPPqqqqqqqqecggggggeeqqqqqqqqPPPPppppppqpqPqCek.',
    '.kCePqPqPPppppppppppPPqqqqqqCGGGGGGeqqqqqqPPPPpppppppppqPqPqCek.',
    '.kCePqPqPppppppppppppppPPqqqCcccccceqqqPPPPppppppppppppqPqPqCek.',
    '.kCePqPqPpppppppppppppppppPqCcccccceqPPPpppppppppppppppqPqPqCek.',
    '.kCePqPqPppppppppppppppppppqCccccccePPpppppppppppppppppqPqPqCek.',
    '.kCePqPqPppppppppppppppppppqCccccccePppppppppppppppppppqPqPqCek.',
    '.kCePqPqqpppppppppvpvvvvVpvqCccccccePvpVvvvvpvppppppppqqPqPqCek.',
    '.kCePqPpqppppppppppppppppppqCccccccePpppppppppppppppppqqPqPqCek.',
    '.kCePqqpqPpppppppppppppppppqCccccccePpppppppppppppppppqPqqPqCek.',
    '.kCePpqpqPpppppvvvpvvpvvpvpqCgccccgePpvpvvpvvpvvvpppppqPqqPqCek.',
    '.keePpqPqPpppppppppppppppppqCccccccePpppppppppppppppppqPqPPqeek.',
    '.keeqpqPqPpppppppppppppppppqeeeeeecePpppppppppppppppppqPqPqqeek.',
    '..keqpqPqPpppvvpvvppvpvppvvqeeeveeeePvvppvpvppvvpvvpppqPqPqqek..',
    '..keeqqqqqppppppppppppppppqqennVnneePppppppppppppppppqqqqqqeek..',
    '...kCqpqpqppppppppppppppppqqnnnonnnePppppppppppppppppqqqqqqek...',
    '...keePqPqPpppvpVppvVppvpqqnnooooonnqvppvppVvppVpvpppqPqPqeek...',
    '...keeqqqqqqqppppppppppppqqnoovooooNqpppppppppppppqqqqqqqqeek...',
    '....keqqqqqqqqpppppppppppqNnoooNoooNnPpppppppppppqqqqqqqqqek....',
    '.....kkkeePqPqvVvvpVvvpvpqvnooNVNoonnvvpvpvvVpvvVqqqqqeekkk.....',
    '........keqqPqPpppppppppppnnoNVWVNonnPpppppppppppqPqqqek........',
    '........kCqqqqPpppppppppppqnooNVNoonPPpppppppppppqqqqqek........',
    '........keeqqqqqqqpvpvvvpvvnnooNoonnPvvpvvvpvqqqqqqqqeek........',
    '........keeqqqqqqqpppppppppqnnnonnnePppppppppqqqqqqqqeek........',
    '.........kkkkkeqqqPppppppppqCnnnnnCePppppppppqqqqekkkkk.........',
    '.............keqqqqvvvVvppvqCcCCVCCePvppvVvvqqqqqek.............',
    '.............keeqqqqqqqppppqCcccvccePpppqqqqqqqqeek.............',
    '..............keqqqqqqqppppqCccccccePpppqqqqqqqqek..............',
    '..............keqqqqqqqqppvqCccccccePvpqqqqqqqqqek..............',
    '..............keeqqqqqqqpppqCgccccgePppqqqqqqqqeek..............',
    '...............kkkkkeqqqqppqCccccccePpqqqqqekkkkk...............',
    '....................keqqqqvqCccccccePqqqqqek....................',
    '...................kkeqqqqqqCcccccceqqqqqqekk...................',
    '..................knkkeqqqqqCcccccceqqqqqekknk..................',
    '.................knnkkeqqqqqCcccccceqqqqqekknnk.................',
    '..................kNk.keeqqqCcccccceqqqeek..kk..................',
    '...................k..kkeeqqCcccccccqqeekk......................',
    '.....................kNNNNeeCggggggeeeNNNNk.....................',
    '...............k...kkNNnnnnecGGGGGGeeNNnnnnkk...k...............',
    '..............knkkknnnnnnnnnCcccccceNNnnnnnnNkkknk..............',
    '..............knnnnnnnnnnnnnCcccccceNnnnnnnnnnNnnk..............',
    '...............knnnnkkkkkNnnCcccccceNnnkkkkknnnnk...............',
    '...............knnkk...kNNnnCcccccceNnnnk...kknnk...............',
    '................kk..kkkNNnnneeeeeeeennnnnkkk..kk................',
    '.................kkkNNNNnnnneeeeegeennnnnnNNkkk.................',
    '...........k...kkNNNNnnnnnnkNNnnngNnknnnnnnnnNNkk...k...........',
    '..........knkkkNnnnnnnnnnnkkNnnnnGnnkknnnnnnnnnnNkkknk..........',
    '........n.knnNnnnnnnnnknnkkNnnnkggnnnkknnknnnnnnnnNnnk..........',
    '...........knnnnnkkkkk.kkkNnnnk.kgnnnnkkk.kkkkknnnnnk...........',
    '.....N.....knnnkk.....knkNnnnk...kknnnnknk.....kknnnk...........',
    '............kkk.......knnnnnk......knnnnnk.......kkk....n.......',
    '.........n.............kknnk........knnkk...........N...........',
    '.........................kk..........kk.........................',
  ]),
  boss_mirage: S({ k: '#2a1420', s: '#e8c880', S: '#faeaae', t: '#b88c58', a: '#c8903a', A: '#ecc062', D: '#8a5424', B: '#5e3418', m: '#d898b0', M: '#f6cada', n: '#9a6094', v: '#a894d8', V: '#e0d6fa', o: '#08040c' }, [
    '................................................................',
    '..............kk.................k..............................',
    '............kVn...............kkVkk.............................',
    '..............knvk...........k.kVVVvVk..........................',
    '..............knvnk.........knkVVvnvvnk.........................',
    '.............knvk........kVn.VvvkkVvk...........................',
    '...............knvnk......kVVnVVvkookvn...........V.............',
    '...............kVvk.....kVVvnnvvvoovnn..........................',
    '...............knvvk....VVvvnnvvnvvvnnk.....v...................',
    '...............knnmmk..kVvvvnknmmmnnnk..........................',
    '......V.........knmmn..kVvvvnknmmmmnn...........................',
    '.................knmmk.nVvvvnkkMmmMnk...........................',
    '................knnmmMnnvvvnkkMmmmn....................v........',
    '...................knnmmmnnnnnkkMmmmnk..........................',
    '....................knnmmmnnnnkMMmmmmkk..................kk.kk..',
    '...................knnmmmMnMMMmmmmmmMkk................MMMnnk...',
    '....v.................knnnmmmMmmmmmmmmmmMk..............kMmnnnk.',
    '.....................kVnnmmmmmmmmmmmmmmmmkk..........kknnnnnk...',
    '....................kVVvnMmmmmmmmmmmnmmmmmMkk.......kMnnnnn.....',
    '.....................VvvnMmmmmmmmmmmmmmmmmmmMk.kkk.kMnnnkn......',
    '....................kVvvnMmmmMMmmmmmmmmnnnnmmmMMMMMnnnnk........',
    '...................kVVvvnnmmmmmmmmmmmmmnnnnnnmnnnnnnnnk.........',
    '..................kVvvvvnmmmmmmmMMMmmmnkkknnnnnnnnn.k...........',
    '....................kVvvvnnMmmmmmmmmmmmmnk..kknnkkkkk...........',
    '.........V..........VVvvvnnnmmmmmmmmmmmnn.....k.................',
    '.................kVvvvvnknmmmMMmmmmmmnnk........................',
    '..................kVVvvvnnkknmmmmmmmmmmnk.......................',
    '.................kVvvvvnnkknmmmmmmmmmnnk........................',
    '................kVVvvvnnk...Mmmmmmmmmnnk......S.................',
    '................kVvvvnnn...knnnnnnnnnnk.........................',
    '................kVvvvnnk....nnnnnnnnnnk...................S.....',
    '...............kVVvvnn......kMMMMMMMnk..........................',
    '..............kVvvvnn.......nmmmmmmmk...........................',
    '...............kVVvvnnk......knmmmmmmmmk........................',
    '................Vvvnnnk.......kMmmmmmmmnk.......................',
    '.............VVnnnnk........kMmmmmmmmmk.........................',
    '..............knnnnnk.........kMmmmmmmmmnk..........S...........',
    '.............nnnnkk..........kMmmmmmmmmm........................',
    '............knnkk.............DaaaaaaaaaD.......................',
    '...........knkk..............kDaaaaaaaaaak......................',
    '...A........k............kkkkADDaaaaaaaaaDkkk...................',
    '......................kkkAAAAAaDaaaaaaaaaaDAAkkk................',
    '.....................kAAAAaaaAaDDAaaaAaaaaDAaaAAk...........A...',
    '....................kAAaaBaBaBaBDBaBaBaaaaDAaaaaak..............',
    '...................kAAaaaaBaaaBaDDBaaaaaaDDAaaaaaDk.............',
    '...................kDaaaaaaaaaaaaDaaaaaaaDDAaaaaDDk.............',
    '......S...........kkDDaaaaaaaaaaaDDDaaaDDDAAaaaDDDk.............',
    '..............kkkkAAADDDDaaaaaaaaaDDDDDDDDAaDDDDDk..............',
    '............kkAAAAAaaaADDDADDaAaaaAADDADDDDDDDDDkk..............',
    '...........kAABaBaBaBaBABDBDBDBDBDBDBDBDDDDDDAAAAAk.............',
    '..........kAAaaBaaaBaaaBaaABADDBDDDBDDDBDAAAAAaaaaak............',
    '.........kAAaaaaaaaaaaaaaaaaaaAAAAAAAAAAAAaaaaaaaaaDk...........',
    '.........kDaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaDDk...........',
    '.........kDDaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaDDDk...........',
    '..........kDDDaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaDDDDk............',
    '........kkAADDDADDaAaaaAaaaAaaaAaaaAaaaAaaaADDDDDDk.............',
    '...kkkkkAAAaaDDBDBDBDBDBaBaBaBaBaBaBaBDBDBDBDDDDSSkkkkkk........',
    '..kDDDDDDDDDDDDDBSDDBDDDBDDDBDDDBDDDBDDDBDDDSSSSSssSSSSSkkkk....',
    '..kDDDDDDDDDDDSSSSsSSSSDDDDDDDDDDDDDDDDSSSSSSssssssssssssSSSkk..',
    '.kSSSSSSSSSSSSSsssstssssSSSSSSSSSSSSSSSSsssssststssstsssststsSk.',
    'ktSsssssstssssssssssssssssstsssssssstsssstsssssssssssssssssssttk',
    'kttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttk',
    '.kttttttttttttttttttttttttttttttttttttttttttttttttttttttttttttk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk..',
  ]),
  boss_greycrown: S({ k: '#0c0a10', n: '#2a2232', N: '#463c52', D: '#17121c', s: '#dcc4b2', S: '#f4e2d4', z: '#a0806e', h: '#c4c0cc', H: '#f0eff4', x: '#7e7a8a', i: '#5a5662', I: '#8e8a96', o: '#05030a', v: '#9a6ad0', g: '#a8a8b8', G: '#ececf4', a: '#6a6472', r: '#b8645a' }, [
    '...........................k..kik..k............................',
    '..........................kik.kik.kik...........................',
    '..........................khk.khk.khk...........................',
    '..........................khIkkIIkIhIkk.........................',
    '....................a.....khIoohoohooIik........................',
    '..........................koiovivoioviok........................',
    '.........................kHiiiiiiiiiiiik........................',
    '........................kHHhHxxHxxxxxxk.........................',
    '............a..........kHHhhhxxxxxSSzk..........................',
    '.......................kHhhhxxSxxSSxxk..........................',
    '.......................kHhhhxxSsSSskSk..........................',
    '.......................kHhhhxSSsrsrszk..........................',
    '..................g....kHxxxxSsssrrzzzk.........................',
    '......................kHHxxxxzssrsrzzk..........................',
    '........x.............kHhxnDHzzzzrzzzk..................x.......',
    '......................kxxxnDxxzzzzzknDk.........................',
    '......................kxxxnDxxxxzkkknDk...........G...........a.',
    '......................kxnnnDDnnnnnnnDDk.............a...........',
    '......................knnDDDDDDDDDDDDDDkk.......g.........g.....',
    '.....................knnDDDDDDDDDDDDDNNNNk.........kkkkk........',
    '............a.......knnDDDDDDDDDDDDDNNnnnnk.......kGGGGGk.......',
    '...................knnDDDDDDDDDDDDDDNnnnnnnk.....kGGgggggk......',
    '..................knnDDDDDDDDDDDDDDDDnnnnnnnk...kGGggggggak.....',
    '..................knDDDDDDDDDDDDDDDDNnnnnnnnnk..kGggggggggk.....',
    '..................knDDNDDDDDDDDDDDDDDNnnnnnnnnkkaGgggGGggaak....',
    '.................knnDDDNDDDDDDDDDDDNNNnnnnnnnnnkagggGHGggaak....',
    '......g..........knDDDDDDNNNNDDDNNNNnnnnnnnnnnnDkagggGggaak.....',
    '.................knDDDDDDNnnnnNNNnnnnnnnnnnnnnnDDaaggggaaak.....',
    '.................knDDDDDNNnnnnnnnnnnnnnnDDDnnnnDSSaaaagaak......',
    '.................knDDDDDNnnnnnnnnnnnnnnnDDDDDnnDzzzaaaaak.......',
    '................knnDDDDDIiIiIiIiIiIiIiInDkkDDDDnzzzzkkkk........',
    '................knDDDDDNNnnnnnninnnnnnnnnk.kkDDDDDkk............',
    '...............knnDDDDDNnnnnnnnninnnnnnnnDk..kkDDk..............',
    '.........a.....knDDDDDNNnnnNnnnInnnnnnNnnDk....kk...............',
    '...............knDDDDDNnnnnNnnnnnNnnnnNnnDk.....................',
    '..............knnDDDDDNDnnnNnnnnnNnnnnNnnnk.....................',
    '..............knDDDDDDNnnnnNnnnnnnnnnnNnnnDk....................',
    '..............knDDDDDDNDnnNnnnnnnNnnnnnNnnDk....................',
    '..............knDDDDDDNnnnNnnnnnnNDnnnnNnnDk....................',
    '..............knDDDDDDNDnnNnnnnnnnnnnnnNnnDk....................',
    '.....x........knDDDDDDNnnnNnnnnnnNnnnnnNnnnk....................',
    '..............kDDDDDDNNDnNnnnnnnnNnnnnnnNnnDk...................',
    '..............kDDSSSDNnnnNnnnnnnnnnnnnnnNnnDk...................',
    '..............kDzSszzNDnnNnnnnnnnNnDnnnnNnnDk...................',
    '...............kzzzzzNnnnNnnnnnnnNnnnnnnNnnDk...................',
    '.........a......kzzzNNDnNnnnnnnnnnnnnnnnnNnnk...................',
    '.................kNNNnnnNnnnnnnnnNnnnnnnnNnnDk..................',
    '.................kNnnnDnNnnnnnnnnNnnnDnnnNnnDk..................',
    '................kNNnnknnDnnnnnnnnnnnnnnnnnnnDk..................',
    '................kNnknnnnnnnnnnnnnnnnnnnnnnnnnk..................',
    '................kknnnnnnnnnnnnnnnnnknnannnnnnDk.................',
    '................kNkknnnnnnknnnannnknNnknNnnknDk.................',
    '......x.........kNnnnnkkknknnnnnnnnnknknnknnnkk.................',
    '...............kkkkkkknnknNannnnkknnkknknnknaDk.................',
    '..............kkNnnnknnnkkkknknnk.knnkankknnkkk.................',
    '.............kakNkkkkkknnnknknnnNkknkkkknkknkkDk................',
    '.............kxkkknnannkkknknnnnkknnkakkxknnnnkk................',
    '..............kakknnknkakkkknknknkkkaxNnakkkkk.k................',
    '............a.kNxkak.kkanNkknkkakknkxkknnk..k.kk................',
    '.............kDkkkak.kDDkk..k..kkDDkk.kDNk.kNkak................',
    '.............kkDDkk.x.kkak.kakkDkkkDDkDkkakDaakDk...............',
    '...............kk.......k...k.aaak.kk.k..kNkkk.k................',
    '...............................kk.....a...k.....................',
    '................................................................',
  ]),
  boss_vesta: S({ k: '#1a1420', w: '#ece8de', W: '#ffffff', c: '#b0a8b8', g: '#cfa03e', G: '#f8d878', D: '#86601e', s: '#dcbca2', z: '#a8846c', h: '#dcdce6', H: '#9c9cb2', y: '#fff4b0', b: '#90dcff' }, [
    '................................................................',
    '.............................kk................kk....b..........',
    '..........................k.kGDk.k.......y....kDDk..............',
    '.........................kDkkGgkkDk..........kDDyDk.............',
    '.........................kGgGGggDDk.........kDDWWDDk............',
    '..........................kGgyWygk.........kDDWWbyDDk...........',
    '.........................kDDggWDDDk........kDGWbWbGDk...........',
    '........................kDDDggyDDDDk.......kDGGybGGDk...........',
    '.........................kkkGggDkkk........kDDGGGGDDk...........',
    '..........................kkDDDDkkk.........kDDGGDDk..y.........',
    '.........................kDDDDDDDDDk.........kDgDDk.............',
    '.........................kDGyGyGyGDk..........kGDk..............',
    '.........................kDwwsssszDk........b.kGDk..............',
    '........................kHHwssssssHk..........kGDk..............',
    '........................kHwwssHHsHHk..........kGDk..............',
    '........................kHzssskkskkk..........kGDk..............',
    '........................kWzzzzzzzzzk..........kGDk..............',
    '........................kWhzzzzzzzWk..........kGDk..............',
    '........................kWhhWWWWWWWHk.........kGDk..............',
    '........................kWhhhhhzzhhHk.........kGDk..............',
    '........................kWhhhhhhhHHHk.........kGDk..............',
    '........................kWhhhhhhHHHHkk........kGDk..............',
    '.....................kkkkWhhhhhhHHWWWWk.......kGDk..............',
    '....................kGGGDHhhhhhhHWWwwwwk......kGDk..............',
    '....................kGgggHhhhhhhHWwwwwwwk.....kGDk..............',
    '...................kGGgggDWhhhhhHcwwwwwwwk....kGDk..............',
    '...................kGggggDWhhhhhhccwwwwwwwk...kGDk..............',
    '...................kGggggDWhhhhhhHccwwwwwwwkkkkDDk..............',
    '...................kGggggDHhhhhhhHGccwwwwwwwWWkDDk..............',
    '..................kGGgggggHhhhhhhHGgccwwwwwwwwccDk..............',
    '..................kDggggggDWhhhhHHGggccwwwwwwccwwzk.............',
    '..................kDDgggggyWyhhhHHGggDccwwwwwccwszk.............',
    '...................kDDggggDyhhhHHGGgDDDcccwwwwzwszzk............',
    '...................kWDDgDDDyHhHHHDDDDDckccccccczzzk.............',
    '...................kWwDDDDDWHHHHWDDDDWckkkccccczzzk.............',
    '...................kWwwDDWWWwHHWWwWDWWwk..kkkkkGDk..............',
    '...................kWwwwWWwwwwWWwwwwWwwck.....kGDk..............',
    '..................kWWwwwwwwwwgwwwwwwwwwck.....kGDk..............',
    '..................kWwwwwwwwwwGwwwwwwwwwck.....kGDk..............',
    '..................kWwwwwwwwwwgwwwwwwwwwck.....kGDk..............',
    '..................kWwwwwwwwwwGwwwwwwwwwwk.....kGDk..............',
    '..................kWwwwwwwwwwgwwwwwwwwwwck....kGDk..............',
    '..................kWwwwwwwwwwGwwwwwwwwwwck....kGDk..............',
    '.................kWWwwwwwwwwwgwwwwwwwwwwck....kGDk..............',
    '.................kWwwwwwwwwwwGwwwwwwcwwwck....kGDk..............',
    '.................kWwwwcwwwwwwgwwwwwwwwwwck....kGDk..............',
    '.................kWwwwwwwwwwwGwwwwwwwwwwwk....kGDk..............',
    '.................kWwwwwwwwwwwgwwwwwwwwwwwck...kGDk..............',
    '................kWWwwwwwwwwwwGwwwwwwwwwwwck...kGDk..............',
    '................kWwwwwwwwwwwwgwwwwwwwwwwwck...kGDk..............',
    '................kWwwwcwwwwwwwGwwwwwwwwcwwck...kGDk..............',
    '................kWwwwwwwwwwwwgwwwwwwwwwwwck...kGDk..............',
    '................kWwwwwwwwwwwwGwwwwwwwwwwwwk...kGDk..............',
    '................kWwwcwwwwwwwwgwwwwwwwwwwwwck..kGDk..............',
    '...............kWWwwwwwwwwwwwGwwwwwwwwwwwwck..kGDk..............',
    '...............kWwwwwwwwwwwwwgwwwwwwwwwcwwck..kGDk..............',
    '...............kWwwwwwwwwwwwwGwwwwwwwwwwwwck..kGDk..............',
    '...............kWwwwwwwwwwwwwgwwwwwwwwwwwwck..kGDk..............',
    '...............kWwwwwwwwwwwwwGwwwwwwwwwwwwwk..kGDk..............',
    '..............kWgGgGgGgGgGgGgGgGgGgGgGgGgGgGk.kGDk..............',
    '..............kDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDkkGDk..............',
    '..............kccccccccccccccccccccccccccccck.kDDk..............',
    '...............kkkkkkkkkkkkkkkkkkkkkkkkkkkkk..kDDk..............',
    '...............................................kk...............',
  ]),
  boss_fallen: S({ k: '#08060c', n: '#2a2232', N: '#463c52', s: '#d4bcae', z: '#9a7c6e', h: '#c4c0cc', H: '#f0eff4', I: '#8e8a96', x: '#140c20', X: '#3e2c5e', c: '#a888e8', a: '#8a8a9e', A: '#d4d4e4', q: '#58586a', e: '#ff3a7a', E: '#ffd0e0' }, [
    '................................................................',
    '.................................k..............................',
    '................................kkk..k..........................',
    '..........A................k....kkk.kkk.........................',
    '..........................kkk...kIk.kkk.........................',
    '..........................kIkkk.kkEkIIk.........................',
    '.........................kIkEkkkIEekkEkk................A.......',
    '.........................kkEekkIkkkkEekk........................',
    '.................k.......kkkkkkHkkkkkkkk........................',
    '...kkk..........kxk.......kIIIHIIIIIIHkkkk.................kk...',
    '..kqqAkkkkk......kxk.....kIIIIIIIHzzzHhHHHk............kkkkqqk..',
    '...kqqaAAAAkkkkk.kxxk....kIIXXIIHHkEzHhIIIIk.......kkkkAAqqqk...',
    '...akqqaaaaaAAAAk.kXxk...kIXXxxccsekzHhIIIIIk...kkkAAAAAqqqk....',
    '.....kqqqaaaaaaaakkxxxk..kIXxXxHsXsszIhhkkkIIkkkAAAAaaaqqqk.....',
    '......kqqqaaaaaaaaAxxxxk.kXXxxcHXsszzIIIIk.kkkAAAaaaaaqqqk..c...',
    '.......kkqqaaaaaaaaqxxxxkXXxxxxHsszzzkIIIkkkAAAaaaaaaqqqk.......',
    '.........kqqaaaaaaaaxxxxxxxxxxzHzzzzIkkkIIAAAaaaaaaaqqqk........',
    '..........kqqqqqqqaaqxxxxxxxxxzzzzzIIkkkAAIAaaaaaaaqqqk.........',
    '........kkkkqqqqqqqqqxxxqxXxxxNzzNNNNNNqqqqqqqqqqqqqqk..........',
    '....kkkkAAAAAAAAAAqqqqxqNxxxxNNnNNnnnnnnqqqqqqqqqqqqkkkkkkk.....',
    'kkkkAAAAAaqqaaaaaaaqqqNNNnxxNNnnnnnnnnnnnNqqAAAAAAAAAAAAAAAkkkkk',
    'qqqAAaaaaaqqqqaaaaaqqNNnnnnNNnnnnnnnnnnnnnnqaaaaaaaaaaaaaaaaAqqq',
    'qqqqqqaaaaaxqqqqqqqkEknnnxxnnnnnnnnnnnnnnnnxqaaaaaaaaaaaaaqqqqqq',
    'kkkqqqqqqaaaxXqqqqqEeknnxxxxnnnnnnnnnnnnnnnxqqqaaaaaaaaaqqqqqqkk',
    '...kkkqqqqqqqxxXXqqqNnnxxxcxnnnnnnnnnnnnnnnxqqqqqqaaaqqqqqqkkk..',
    '......kkkqqqqxxxxxxqNnxxxXXxxnnnnnnnnnnnnnnnqqAqqqqqqqqqqkk.....',
    '.........kkkkAxxxxxxNcxxXXxxxnnnnnnnnnnnnnnnnqqaAAqqqqkkk.......',
    '..........kAAAaxxxxqxxxXXxxxxxnnnnnnnnnnnnnnnnqaaaaAkk..........',
    '.........kAAaaaqxxxqxxXXxxxxcxnnnnnnnnnnnnnnnnxAaaaaak..........',
    '........kAAaaaaaxxxqqXXxxxxxxxNnnnnnnnnnnnnnnnxqaaaaaak.........',
    '.......kAAaaaaaqqxqqXXkEkxxxxxNnnnnnnnnnnnnnnnnqaaaaaaakk.......',
    '......kAAqqqqqqqqqqkXxEekxxxxxNnnnnnNnnnnxxnnnnxqaaaaaaaAk......',
    '.....kqqqqqqqqqqkkkkXxxxxxxxxxNnnnnnnNnnnxxxnnnnqqqqqqqqqqk.....',
    '....kqqqqqkkkkkk...kXxxxxxxxxxNnnnnnnnnnnnkxnxxxxqqqqqqqqqqk....',
    '.....kkkkk........kXXxxcxxxxxxNnnnnnnnnnnnxkxxxxxkkkkkkkkkk.....',
    '................kkkXxxxxxxxxxxNnnnnnnnnnnnxkxxHHHk..............',
    '...........kkkkkXxkXxxxxxxxkEkNnnnnnnnnnnnxkkzHszzk...........c.',
    '..........kxxXXXXxkXxxxxxxxEekNnnnnnnnnnnnnkkzzzzzk.............',
    '.........kxxxxxxxxkXxxxxxxxxxNnnnnnnnnnnnnnxkkzzzk..............',
    '..........kkkxxxxxxXxxxxxxxxxNnnnnnnnnnnnnnxk.kkk...............',
    '.............kkxxxkEkxxxxxxxxNnnnnnnnnxnnnnxk...................',
    '...............kkkEekxxxxxxxxNnnnnnnnnnnnnnxk...................',
    '.................kXxxxxxxxxxxNnnnnnnnnnnnnnnk...................',
    '.................kxxxxxxxxxxxNnnnnnnnnnnnnnnxk..................',
    '.................kxxcxxxxxxxxNnnnnnnnnnnnnnnxk..................',
    '................kkXXXxxxxxxxxxnnnnnnnnnnnnnnxk..................',
    '...............kxxxxxxXxxxxxxxnnnnnnnnnnxnnnxk..................',
    '...............kxxxxxxxxkEkxxxNnnnnnnnnnnnnnnk..................',
    '................kkXxxxXxEekxxxNnnnnnnnnnnnnnnxk.................',
    '................kXXxXXxXxxxxxxNnnnnnnnnnnnnnnxk.................',
    '................kXxxxxxXxxxxxxNnnnnnnnnnnnnnnxk...........q.....',
    '................kXxkxxxxxxxxxxxnnnnnnnnnnnnnnxk.................',
    '................kXxxxxxxxxcxxxannnnnnnknnnnnnnk.................',
    '................kkxxxxxkxxxxxxxNnnnnnnnknnnnknxk................',
    '................kXxxxxkkxxkxxxkNnnknnnnnnnnnnnk.................',
    '................kXxxxxxxkxxaxxkNqnknnnnanknnnnxk................',
    '........a......kqXxxkxxkxxkkxxkkkkknknknqknnnkk.................',
    '...............kXXxxkqkkqxxqXXk.kknnnknqnknnnnkk................',
    '................kkxxxxxkxXkkkxxkxkkkknnnXkkkkknkk.a.............',
    '................kxxkxxk.kkkxkkk.kkxk.kxkxxk..kxkk...............',
    '.................kxkkxakkxkxxxk...k.kxXxxk...kxXk...............',
    '............A.....kkqkkkakxkkk..kkk..kqkkk..kakk................',
    '....................k..kXqk...........k......k..................',
    '........................kk......................................',
  ]),
  boss_maw: S({ k: '#050308', r: '#3a2c3c', R: '#5e4c5e', D: '#1e141e', m: '#6a1e34', M: '#9a3048', t: '#2c0c1a', o: '#0a030a', w: '#d8d2c2', W: '#f6f2e6', q: '#8e8678', s: '#6e6c8c', S: '#c4c4e0', v: '#4e2a62', y: '#fff0b0', c: '#9ae0ff' }, [
    '................................................................................',
    '................................................................................',
    '................................................................................',
    '................................................................................',
    '.................................y.kkkkkkkkkk...................................',
    '...............................kkkkDDDDDDDDDDkkkk...............................',
    '............................kkkDDDDDttttttttDDDDRkkk............................',
    '........k.................kkRRDDDDtMttttqttttMDDDrRRkk.................k........',
    '.......kRk...............kRRDDDDttcmtWWqqtWWqqMMDDDrrRk...............kDk.......',
    '......kRRrk............kkRRDDDDttWqMtqwqMtWwqMtttDDDrrrkk............kRRk.......',
    '......kRrrDkk.........kRRRDDDMMtqWqMmqwqMtWqqMttttMDDrrrRk.........kkDRrDk......',
    '......kRrrrDRk.......kRRrrDDttmmqwqMttWqttWqqMtWWqMmDrrrrrk.......kRDRrrDk......',
    '.....kRRrrrrrrk.....kRRDrDDttttmtqqyttqqttWqtMtWqqMmtDrrrrDk..c..kRRrrrrrk......',
    '.....kRrrrrrrrDk...kRRrDDDDtWWtmmqwttmqqmoWqtttqqqMmmDDrDDrrk...kRRrrrrrrDk.....',
    '.....kRrrrrDDrDDk.kRRrrrDDMqqwqMttqqmmtmmoqqmttqqMMtttDDrrrrrk.kDRDrrrrrrDk.....',
    '....kRRrrrDrrrDk.kRRrrrDDMMmqqqtttqqmttttoqqmotqMMtttttDrrrryrk.kRrrrrrrrrk.....',
    '....kRrrrrrrrDDkkRRrrrrDDMmmmqqttmoqmttttoqmmotqtmttqqMDrrrDrrrkkDrDrDrDrrDk....',
    '....kRrrrDrrrDDkRRrrrrDDtttmmtqtmmoqmttttoqmttqmtttqqqMtDrrrrrrDkDrrrrDrrrDk....',
    '...kRRDrrrDrrDkkRrrrrrDDtttmmttqmttqmoooooqmtttmtttqqMMmDyrrrDrDkkRrrDrrrrrk....',
    '...kRrrrDrrrDDkRRrrrrDDttWqtttmmmttooooooooottttooqqMMmmtDrrrrDrrkDrrrrrrrrDk...',
    '...kRrrrrrrrDDrRrrrrrDDMqqqMttmttttooooooooottttotqMMmttmDrDrrrrrDRrrrDrrrrDk...',
    '..kRRrrrrrrDDkRrrrrrrDMMmqqqtmmtttooooooooooottooqotmtttttRrrrrrrrkDrrrrrrrrk...',
    '..kRrrrryrrDrrRrrrrDDDMmmmMqqotttoooooooooooootottmttttWttDrrrrrrDDRrrrDrrrrDk..',
    '..kRrrrrrrrrkRrrDrDrDDMmmmttqoottooooooooooooottqmtottqqqMDrrrrrrrrkRrrrrrrrDk..',
    '.kRRrrrrDrrrDRrrrrrrDtttmmttmqmtooooooooooooooottmtttqqqqMtRrrrrrrrrRrrDDrrrrk..',
    '.kRrrrrrrDrrrrrrcrrDDttttmtmmtqmoooooooooooooootttttoqqMMMtDrrrrrrrrDrDrrrrrrDk.',
    '.kRDrDrrrrrrrrrDrrrDytqWtMtmtttooooooooooooooooottttoMMMmmmDrrrrrrrrrrrrrrrDrDk.',
    '.kRrrrrrrrrrrrDrrrrDMMqqqttmtttooooooooooooooooottttotmmmmmtRrrDrrrrDrrrrrrrrDk.',
    '.kRrrrrrrrrrrrrrrrrDMmmqqqtmtttooooooooooooooooomtttttmtttmtRDrrrrrrrrrrrrrrrDk.',
    '.kRrrrrrrrrrrrrrrrrDMmmmMtmmtttooooooooooovooooomttttottttttRrrrDrrrrrDrrrrrrDk.',
    '.kRrrrrDrrrrrrrrrDrDMmmmmtmttttoooooooooovoooooomttooottqqMtRDDrrrrrrrrrrrrrDDk.',
    '.kRrrrDDrrrDrrrrDrrDMmmmmtmtttooooooooooooooooooottoooqqqqqtRrDDrrrrrrrrDrrrrDk.',
    '.kRrrrrrDDrrrrrrrrrDttttmtmtttoooooovooooooooooootttqqqMMMMtRrrrrrrrrrrDrrrrDDk.',
    '.kRrDrrrrrrrrrrrrrrDttttttoottooooooovoosoooooooomtttoMMmmmtRrrrrrrrrrrrrrrrrDk.',
    '.kRrrrrrrrrDrrrrrrrDtqqqttotttoooooooovosooovoooomtttoMmmmmtRDDrrrrrrrrrrrrDrDk.',
    '.kRrrrrrrrrrrDrrrrrDMqqqqqqqmtooooooooosSsovooooomtttoMmmmmtRrDrrrrrrrrrrrrDrDk.',
    '.kDrrrrrrrrrrrrrrrrDMmMMMtmmmtooooooossSSvssooooomttoottttttRrrrrrrrDrrDrDDrDDk.',
    '.kDrrrrrDrrrrrrrrrDDMmmmmtmtttooooossSSSySvvooooomttoottttttRrDDDrrrrrrrrrrDDDk.',
    '..kRrrDrrrrrrrrDrrrDMmmmmtmtttoooovoossSSSsvooooomtttqqqqqqtRrrrrrcrrryDrDyrDk..',
    '..kRDrrDrrrrrrrrrrrDMmmmmtmtttooooovvoosSsovvoooomtttoMMqqqtRrrDrrrrrrrrDrDrDk..',
    '..kRrrrrrrrDrrrDrrrDttttttmtttooooooovoosooovoooomtttoMmmMMtRrrrDrrrrDrrrrrrDk..',
    '..kRrrrrrrrrrDrrrrrDttttmtmtttoooooooovosoooovooomtttoMmmmmtRrDrrrrrrDrrrrrrDk..',
    '..kRrrrrrrrDrrrrrrrDMqqqqtmtttoooooovoooooooooooomtoooMmmmmtRrrrrrrrrrrrrrrrDk..',
    '..kRrrrrrrrrrrrrrDrDMmqqMtmtttooooovooooooooooooomtooottmmmtRrrrrDrrrrrrrrrrDk..',
    '..kRrDrrrDrrDrrrrrrDMmmMMtmtootoooooooovooooooooomttqqttttmtRDrrrrrrrrrrrrDrDk..',
    '..kRrDrDDrrrrrrrrrrDtmmmmtooottooooooovooooooooommttoqqqttttRrrrrrrrDrrrDrrrDk..',
    '..kRDDrrDrrrrrrrrrcrtmmmttootqmooooooooooooooooomtttooMqqqttRrrrDrrrrrDDrrrrDk..',
    '..kRrrrrrrrrrrrrrrrrDMmttttqqmmooooooooooooooooomtttoMMmqqtRRrrrrrrDrrrrrrrrDk..',
    '..kRrrrrrrrrrryrrrDrDttttqqqmmtooooooooooooooooomtoooMmmmttRrrrDrrrrrrrrrDrrDk..',
    '..kDrrrrrrrrDrrrrrrrrtttqqqomtttoooooooooooooooomtoooMmmmttRrDrrrrrrrrrrrrrDDk..',
    '..kDDrrrrrryrrrrrrrrrDMqqqMottttooooooooooooooommttqottmmtRRDrrrrrrrrrrrrrDDDk..',
    '...kDDrrrrrrrrrrrrrrrDtmqMMtootttooooooooooooooottooqtttttRrrrrrrDrrrrrrrDDDk...',
    '....kDrcDrrrrDrrrrrrrrtmmMmMootttooooooooooooooootooqwqMttRrrrrrrrrrrrrDrDDk....',
    '.....kDrrDrrrrrrrrrrDrDtmmtttqmtooqooooooooooomqoooMtqqqtRRrDrrrrrrrrrDrDDk.....',
    '.....kDDDrrrDrrrDrrrrrrtmtttqqmtootoooooooooommoWooMmqqttRrrrrrrrrrDrrDDDDk.....',
    '......kDDrrrDrrrrrrDrrDDtttWqtoooqmooooooooommtoqqtMmmttRRrrrrrrrrDDrrDDDk......',
    '.......kDrrrrrrrrrrrrrrrttqqqMMooqmtooooooooootoqwttmmtyRrDrrrrrrrrrrrDDk.......',
    '........kDrrrrrrrrDrrrrrDtqqqMtoqqmoomoooommoooooWwtmttRRrrrrrrrrrrrDDDk........',
    '........kDDrrrrrrrrrrrrDrttMMtttqomoootoWqmtoqootqwqtttRrDDrrrrrrrrrDDDk........',
    '........kDDDrDDDrDrrrrrrrrtmmttWqyooWotoWqmtoWoMMqqqttRRrcDrrrrDDrrDDDDk........',
    '.........kDDrrDDrrrrrrrrDrDtmtWWqMooWqmoWqoooWqtmmqqtRRrrrrrrDrDrrrDDDk.........',
    '..........kkDrDkDrDrrrrrrrrtttqqqMtoWqooWqoooWwtmmtttRrrrrrrrrDDkRDDkk..........',
    '...........kDDrkDDDrrrrrrrrrttqqqttWWqooWwoMtWqqttttRRrrrrrryDDDrDDDk...........',
    '............kDDDkDDrrrrrrrrrrtttMytWwqMtWwqMtqqqtttRRrrrDrrrDDDkDDDk............',
    '.............kDDkkDDrrrrDrrrrrRtttqqqqMtqqqMmqqttRRRrrrrrrrDDDkkDDk.............',
    '..........k...kDk.kDDrrrrrrrrrrDttqqqqMmqqqtttttRRrrrDrrrrDDDkkyDk...k..........',
    '.........kDk..kDDk.kDDrrrrrrDrrDrRttttttttttttRRRrrrrrDDrDDDk.kDDk..kDk.........',
    '..........kDk..kDk..kDDrrrrrrrrrcrrRttttttttRRRDrrrDrrrrDDDk..kDk..kDk..........',
    '...........k....k....kDDDrrrrrrrrrrDrRRRRRRRRrrrrrrrDrDDDDk..kDk....k...........',
    '......................kDDDrrrrrrrrDrrrrrDrrrrrrrrrrrrDDDDk....k.................',
    '............kkkkkkkkkkkrrDDDrrrrrrrrrDrrrrrrrrrrrrrDDDDrrkkkkkkkkkkk............',
    '......kkkkkkrrrrrrrrrrrrDDDDDDDryrrrrrrrrrrrrrrrDDDDDDrrrDrrrrrrrrrrkkkkkk......',
    '...kkkrrrrrrrDDDDDDrDDDDrrDrDDDDDDDDDDDDDDDDDDDDDDDDrrrDDrDrDDDDDDDDDrrrrrkkk...',
    '.kkrrrrDDDDDDDDDDDDDDDDDDDrDDrrDDDDDDDDDDDDDDDDDDrrrrDDDDDDDDDDDDDDDDDDDDDDrrkk.',
    'kkkrDDDrDDDDDrDDDDrDDDrDDDDDDDDDrrrrrrrrrrrrrrrrrrDDrDDrDDDDDDDrDDDDDDDDDrrDkkkk',
    'kkkkkkDDDrDDDDDDDDDDDrDDDrDDDDDDDDDDrDDDDDDDrDDDDDDDDDDDrDDDDDDrDDDDDDDrDkkkkkkk',
    '.kkkkkkkkkkkDDDDDDDrDrDDDDDDDDDDDDDDDDrDDDDDDDrDDDDDDDDDrDDDDDDrDDDkkkkkkkkkkkk.',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk...',
    '......kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk......',
    '............kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk............',
  ]),
};

module.exports = { enemies: enemies };

};
__mods["js/data/sprites_mascot.js"]=function(module,exports,require){
// 《晨灯物语》吉祥物像素图（原创）：灯灯企鹅 penguin（32x32）、晨羽鸟 dawnbird（48x48），全部面朝右。
// Sprite = { pal: { 'a':'#rrggbb', ... }, px: ['....', ...] }，'.' 为透明，每行长度一致（见 docs/GDD.md 4.1）。
// 按 art_src/mascot/mascots.jpg 设定图绘制。纯数据模块：下面的小画笔只在加载时用椭圆/印章拼出字符行，
// 再按图层描 1px 深色线（光源左上，2~3 阶明暗），不依赖任何平台 API。
'use strict';

// ---------------------------------------------------------------------------
// 小画笔
// ---------------------------------------------------------------------------
function S(pal, px) { return { pal: pal, px: px }; }
function layer(w, h) {
  var a = [];
  for (var y = 0; y < h; y++) { var r = []; for (var x = 0; x < w; x++) r.push('.'); a.push(r); }
  return { w: w, h: h, a: a };
}
function dot(L, x, y, ch) { if (x >= 0 && y >= 0 && x < L.w && y < L.h && ch && ch !== '.' && ch !== ' ') L.a[y][x] = ch; }
// 椭圆（可旋转 ang 度，屏幕坐标 0=右 90=下）。col 为字符或 function(u,v,x,y)，u/v 为未旋转的归一化坐标。
// clip(x,y) 返回 false 时跳过。
function ell(L, cx, cy, rx, ry, col, ang, clip) {
  var a = (ang || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  var R = Math.max(rx, ry) + 1;
  for (var y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++)
    for (var x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
      var dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      var u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
      if (u * u + v * v > 1) continue;
      if (clip && !clip(x, y)) continue;
      dot(L, x, y, typeof col === 'function' ? col(dx / rx, dy / ry, x, y) : col);
    }
}
// 印章：rows 字符串，'.' 与 ' ' 跳过
function stamp(L, rows, x0, y0) {
  for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) dot(L, x0 + i, y0 + j, rows[j][i]);
}
function flipRows(rows) { return rows.map(function (r) { return r.split('').reverse().join(''); }); }
// 三阶明暗（光源左上）：d>hi 用亮色，d<lo 用暗色
function shade(lit, mid, dark, hi, lo) {
  hi = hi === undefined ? 0.45 : hi; lo = lo === undefined ? -0.3 : lo;
  return function (u, v) { var d = -(u * 0.6 + v * 0.8); return d > hi ? lit : d < lo ? dark : mid; };
}
// 把图层 L 叠到 base；ink 不为空时，在 L 外围 1px 且 base 已有颜色的位置画内描线
function comp(base, L, ink) {
  var x, y;
  if (ink) {
    var ring = [];
    for (y = 0; y < L.h; y++) for (x = 0; x < L.w; x++) {
      if (L.a[y][x] !== '.' || base.a[y][x] === '.') continue;
      var s = function (i, j) { return i >= 0 && j >= 0 && i < L.w && j < L.h && L.a[j][i] !== '.'; };
      if (s(x - 1, y) || s(x + 1, y) || s(x, y - 1) || s(x, y + 1)) ring.push([x, y]);
    }
    ring.forEach(function (p) { base.a[p[1]][p[0]] = ink; });
  }
  for (y = 0; y < L.h; y++) for (x = 0; x < L.w; x++) if (L.a[y][x] !== '.') base.a[y][x] = L.a[y][x];
  return base;
}
// 外轮廓：透明像素若 4 邻域有非 skip 的实色像素则填 ink
function outline(L, ink, skip) {
  skip = '.' + (skip || '');
  var out = layer(L.w, L.h);
  for (var y = 0; y < L.h; y++) for (var x = 0; x < L.w; x++) {
    var c = L.a[y][x];
    if (c !== '.') { out.a[y][x] = c; continue; }
    var s = function (i, j) { return i >= 0 && j >= 0 && i < L.w && j < L.h && skip.indexOf(L.a[j][i]) < 0; };
    if (s(x - 1, y) || s(x + 1, y) || s(x, y - 1) || s(x, y + 1)) out.a[y][x] = ink;
  }
  return out;
}
function rows(L) { return L.a.map(function (r) { return r.join(''); }); }
// 整体平移（超出画布的部分丢弃）
function shift(L, dx, dy) {
  var out = layer(L.w, L.h);
  for (var y = 0; y < L.h; y++) for (var x = 0; x < L.w; x++) dot(out, x + dx, y + dy, L.a[y][x]);
  return out;
}
// 让最低的实色像素贴住画布底边
function ground(L) {
  for (var y = L.h - 1; y >= 0; y--) if (L.a[y].join('').replace(/\./g, '')) return shift(L, 0, L.h - 1 - y);
  return L;
}

// ---------------------------------------------------------------------------
// 灯灯企鹅 penguin 32x32
// ---------------------------------------------------------------------------
var PEN_PAL = {
  k: '#2a2130', // 描线
  n: '#354262', N: '#506088', d: '#222a44', // 海军蓝 中/亮/暗
  w: '#fdfaf2', W: '#cdd2e2', // 白肚皮 / 阴影
  o: '#f7943a', S: '#c4702c', // 嘴脚橙 / 橙暗（兼围巾暗部）
  p: '#f48f9e', // 腮红 / 爱心
  h: '#f3e7cd', H: '#c8b597', // 绒线帽
  s: '#f0b25a', // 琥珀围巾
  f: '#9a6a30', y: '#ffd45e', Y: '#fffbdc', // 灯笼框 / 灯光 / 高光
  b: '#8fd3f5', // 汗滴
};
var PEN_FACE = {
  // 锚点 = 远侧眼睛左上角；近侧眼睛在 +5 列，嘴在 +7 列
  happy: ['Yk...Yk', 'kk...kk', 'kk...kkooo', 'pp...ppoS'],
  strain: ['k....kk', '.kk.kk', '......kooo', 'pp...ppkwk', '.......oS'],
  bow: ['k....k', '.k..k', 'k....k', '.......oo', 'pp...pp'],
  kiss: ['Yk......', 'kk...kkk', 'kk..k...', 'ppp..pppo', '.......oS'],
  cheer: ['.k....k', 'k.k..k.k', '.......ooo', 'pp...ppkp', '.......oo'],
  shock: ['kkk.kkk', 'kYk.kYk', 'kkk.kkkooo', '.......kk', '.p....poS'],
};
// 翅膀：[肩 x, 肩 y, 角度(0=右 90=下 -90=上), 长度, 半宽]
function penguin(o) {
  var W = 32, base = layer(W, W);
  var navy = shade('N', 'n', 'd', 0.4, -0.35);
  var flip = function (list) {
    var L = layer(W, W);
    (list || []).forEach(function (f) {
      var a = f[2] * Math.PI / 180, len = f[3];
      ell(L, f[0] + Math.cos(a) * len / 2, f[1] + Math.sin(a) * len / 2, len / 2 + 0.6, f[4] || 1.8, navy, f[2]);
    });
    return L;
  };
  var feet = function (list) {
    var F = layer(W, W);
    (list || []).forEach(function (f) { stamp(F, f[2] || ['.oo.', 'oooo'], f[0], f[1]); });
    return F;
  };
  comp(base, flip(o.back), 'k'); // 远侧翅膀
  comp(base, feet(o.backFeet), 'k');
  if (o.tail) { var T = layer(W, W); o.tail(T); comp(base, T, 'k'); } // 围巾尾巴
  // 身体 + 白肚皮
  var B = layer(W, W);
  ell(B, o.bx, o.by, o.brx, o.bry, navy, o.bang || 0);
  ell(B, o.bx + (o.bellyDx === undefined ? 1.6 : o.bellyDx), o.by + (o.bellyDy === undefined ? 0.8 : o.bellyDy),
    o.brx - 2.6, o.bry - 1.6, shade('w', 'w', 'W', 1, -0.55), o.bang || 0);
  comp(base, B, 'k');
  comp(base, feet(o.feet), 'k');
  // ---- 头部组（头、脸、帽子、灯笼、表情）单独画，便于整体倾斜 ----
  var G = layer(W, W), hx = o.hx, hy = o.hy;
  var Hd = layer(W, W);
  ell(Hd, hx, hy, 8.3, 7, navy);
  var fx = hx + (o.faceDx === undefined ? 2.4 : o.faceDx);
  ell(Hd, fx - 2.3, hy + 1.8, 3.3, 3.4, 'w');
  ell(Hd, fx + 2.7, hy + 1.8, 3.6, 3.4, 'w');
  ell(Hd, fx + 0.2, hy + 3.2, 5.6, 2.6, 'w');
  comp(G, Hd, null);
  var Ht = layer(W, W), ht = Math.round(hy - 4);
  ell(Ht, hx - 0.2, ht, 8.4, 6.2, function (u, v) { return (u < -0.45 && v > -0.6) ? 'H' : (v < -0.45 && u < 0.25) ? 'Y' : 'h'; },
    0, function (x, y) { return y < ht; });
  for (var x = Math.round(hx - 9); x <= Math.round(hx + 8); x++)
    for (var y = ht - 1; y <= ht; y++) {
      if ((x === Math.round(hx - 9) || x === Math.round(hx + 8)) && y === ht) continue;
      dot(Ht, x, y, (x % 2 === 0) ? 'H' : 'h');
    }
  comp(G, Ht, 'k');
  var Lt = layer(W, W), lx = Math.round(hx - 2.5), ly = ht - 11;
  stamp(Lt, ['..f..', '.fff.', 'fyYyf', 'fYYYf', 'fyYyf', 'fffff'], lx, ly);
  comp(G, Lt, 'k');
  var Fc = layer(W, W);
  stamp(Fc, PEN_FACE[o.face || 'happy'], Math.round(fx - 3 + (o.eyeDx || 0)), Math.round(hy - 1 + (o.eyeDy || 0)));
  comp(G, Fc, null);
  if (o.tilt) G = tiltL(G, o.tilt, hy);
  comp(base, G, 'k');
  // 围巾：[左 x, 右 x, 上沿 y, 斜率]
  var Sc = layer(W, W), sc = o.scarf || [o.bx - 7, o.bx + 7.5, Math.round(hy + 5)];
  for (var sx = Math.round(sc[0]); sx <= Math.round(sc[1]); sx++) {
    var bend = 0, sy = sc[2] + bend + Math.round((sx - sc[0]) * (sc[3] || 0));
    dot(Sc, sx, sy, 's'); dot(Sc, sx, sy + 1, sx % 3 === 0 ? 'S' : 's'); dot(Sc, sx, sy + 2, 'S');
  }
  comp(base, Sc, 'k');
  comp(base, flip(o.front), 'k'); // 近侧翅膀
  if (o.fx) o.fx(base);
  var out = outline(base, 'k');
  if (o.ground !== false) out = ground(out);
  // 灯笼光晕（不描边）
  if (o.glow !== false) {
    var gy = 0; while (gy < W && !out.a[gy].join('').replace(/\./g, '')) gy++;
    var gx = out.a[gy].join('').search(/[^.]/);
    [[-2, 4, 'y'], [4, 4, 'y'], [-1, 2, 'Y'], [3, 2, 'Y']].forEach(function (p) {
      var X = gx + p[0], Y = gy + p[1];
      if (X >= 0 && X < W && Y >= 0 && Y < W && out.a[Y][X] === '.') out.a[Y][X] = p[2];
    });
  }
  if (o.post) o.post(out);
  return S(PEN_PAL, rows(out));
}
// 倾斜：以 cy 为轴，越往上越向右移（k>0）或向左（k<0）
function tiltL(L, k, cy) {
  var out = layer(L.w, L.h);
  for (var y = 0; y < L.h; y++) {
    var d = Math.round((cy - y) * k);
    for (var x = 0; x < L.w; x++) dot(out, x + d, y, L.a[y][x]);
  }
  return out;
}
// 只在透明处盖章（用于汗滴、爱心等飘浮物，自带描线）
function fxStamp(L, r, x0, y0) {
  for (var j = 0; j < r.length; j++) for (var i = 0; i < r[j].length; i++) {
    var X = x0 + i, Y = y0 + j, c = r[j][i];
    if (c !== '.' && X >= 0 && Y >= 0 && X < L.w && Y < L.h) L.a[Y][X] = c;
  }
}
var SWEAT = ['.k..', 'kbk.', 'kbbk', 'kYbk', '.kk.'];
var HEART = ['.k.k.', 'kpkpk', 'kpppk', '.kpk.', '..k..'];
function sparkle(L, x, y, hi) {
  [[0, 0, hi || 'Y'], [-1, 0, 'y'], [1, 0, 'y'], [0, -1, 'y'], [0, 1, 'y']].forEach(function (p) {
    var X = x + p[0], Y = y + p[1];
    if (L.a[Y] && L.a[Y][X] === '.') L.a[Y][X] = p[2];
  });
}
var PEN_IDLE = {
  hx: 16, hy: 15, bx: 15.5, by: 25, brx: 8, bry: 6.4,
  back: [[9, 21, 118, 8]], front: [[22, 21, 64, 7]],
  feet: [[11, 30], [17, 30]],
  tail: function (L) { stamp(L, ['ss', 'sS', 'sS', 'sS', 'SS', 'S.S'], 9, 21); },
};
function P(extra) { var o = {}, k; for (k in PEN_IDLE) o[k] = PEN_IDLE[k]; for (k in extra) o[k] = extra[k]; return penguin(o); }

var PENGUIN = {
  idle: P({}),
  run: [
    P({ hx: 17.5, hy: 15.5, bx: 15.5, by: 25, bang: -12, back: [[10, 21, 200, 8]], front: [[21, 21, -25, 8]],
      backFeet: [[6, 27, ['oo', 'ooo', '.S']]], feet: [[17, 30]], tilt: 0.12,
      tail: function (L) { stamp(L, ['sss', 'sSss.s', '..SsSs', '....S'], 3, 20); } }),
    P({ hx: 17.5, hy: 16, bx: 15.5, by: 25.5, bang: -12, back: [[10, 21, 165, 8]], front: [[21, 21, 15, 8]],
      backFeet: [[10, 30]], feet: [[20, 28, ['.oo', 'oooo', '..S']]], tilt: 0.12,
      tail: function (L) { stamp(L, ['.sss', 'sSsss', 'S.Ss.s', '...S'], 3, 21); } }),
  ],
  pull: P({ face: 'strain', hx: 13, hy: 16, bx: 13.5, by: 25.5, bang: 14, tilt: -0.2,
    back: [], front: [[20, 21, -58, 13, 1.7], [22, 22, -68, 12, 1.7]], feet: [[16, 30], [22, 30]],
    tail: function (L) { stamp(L, ['ss', 'sS', 'sS', 'SS', 'S.S'], 7, 21); },
    post: function (L) { fxStamp(L, SWEAT, 4, 9); } }),
  bow: P({ face: 'bow', hx: 21, hy: 22, bx: 12, by: 26, brx: 8.5, bry: 5.2, bellyDx: 0.5, bellyDy: 1.5, tilt: 0.35, faceDx: 2.6,
    back: [], front: [[17, 28, 8, 8, 1.4]], feet: [[3, 30, ['ooo.', 'oooo']]], tail: null,
    scarf: [10, 17, 24, 0.3], glow: false,
    post: function (L) { fxStamp(L, SWEAT, 11, 12); } }),
  kiss: P({ face: 'kiss', front: [[22, 23, -72, 6, 1.7]],
    post: function (L) { fxStamp(L, HEART, 26, 5); } }),
  cheer: P({ face: 'cheer', hy: 14.5, by: 24.5, bry: 6, back: [[9, 20, -150, 9]], front: [[22, 22, -18, 9]],
    feet: [[10, 29, ['.oo', 'ooo']], [18, 29, ['oo.', 'ooo']]],
    post: function (L) { sparkle(L, 3, 6); sparkle(L, 28, 5); } }),
  hang: P({ face: 'shock', hy: 15, by: 24.5, ground: false, back: [[9, 20, -108, 15, 1.6]], front: [[23.5, 21, -70, 15, 1.6]],
    feet: [[10, 29, ['oo', 'oo', 'So']], [19, 29, ['.oo', 'oo', 'oS']]],
    tail: function (L) { stamp(L, ['ss', 'sS', 'sS', 'SS', 'S.S'], 9, 21); },
    post: function (L) { fxStamp(L, SWEAT, 3, 10); fxStamp(L, SWEAT, 27, 9); } }),
};

// ---------------------------------------------------------------------------
// 晨羽鸟 dawnbird 48x48
// ---------------------------------------------------------------------------
var BIRD_PAL = {
  k: '#4a2a3a', // 描线（暖紫黑）兼项圈
  C: '#ffd3a6', c: '#f8a37c', o: '#df7a6c', // 珊瑚橘 亮/中/暗
  r: '#f2a2b6', R: '#d47fa2', // 粉 中/暗
  v: '#c5a4de', V: '#9a7cc2', // 薰衣草 中/暗
  m: '#fdf0d4', M: '#e4c69c', // 奶油胸毛/喙/脚 亮/暗
  w: '#ffffff', p: '#f7869c', // 高光 / 腮红
  g: '#f2bf48', G: '#ad7628', y: '#fff0a0', // 金色翎羽与铃 / 金暗 / 发光
  b: '#8fd3f5', // 汗滴
};
var BIRD_FACE = {
  // 锚点 = 远侧眼睛左上角；近侧眼睛在 +8 列
  happy: ['.kk.....kk', 'kwkk...kwkk', 'kkkk...kkkk', '.kk.....kk', '', 'pp.....ppp'],
  strain: ['k........k', '.kk....kk', '...k..k', '', 'pp.....ppp'],
  bow: ['k.......k', '.kk...kk', '...k.k', '.kk...kk', 'k.......k', '', 'pp.....pp'],
  kiss: ['.kk', 'kwkk...kkkk', 'kkkk..k', '.kk', '', 'ppp....pppp'],
  cheer: ['.kk.....kk', 'k..k...k..k', '', '', 'pp.....ppp'],
  shock: ['.kkk....kkk', 'kwwwk..kwwwk', 'kwkwk..kwkwk', 'kwwwk..kwwwk', '.kkk....kkk'],
};
var BIRD_BEAK = {
  closed: ['.mmm', 'mmmmmm', 'MMMMM', '.MM'],
  open: ['.mmm', 'mmmmmm', 'kkkk', 'Mpp', '.MMM'],
  grit: ['.mmm', 'mmmmmm', 'wkwk', 'MMMM'],
  kiss: ['.mm', 'mmmm', 'MMk', '.M'],
  shock: ['.mmm', 'mmmmm', 'kkk', 'kpk', 'MMM'],
};
// 体色：纵向珊瑚橘→粉→薰衣草渐变（交界抖动），法线决定明暗
function birdTone(y0, y1) {
  return function (u, v, x, y) {
    var t = (y - y0) / (y1 - y0) + (((x + y) & 1) ? 0.03 : -0.03);
    var d = -(u * 0.6 + v * 0.8);
    if (t < 0.44) return d > 0.45 ? 'C' : d < -0.4 ? 'o' : 'c';
    if (t < 0.7) return d > 0.5 ? 'c' : d < -0.3 ? 'R' : 'r';
    return d < -0.5 ? 'V' : 'v';
  };
}
// 翅膀：[肩 x, 肩 y, 角度, 长度, 半宽]，根部珊瑚粉、羽尖薰衣草并分叉
function birdWing(L, f) {
  var a = f[2] * Math.PI / 180, len = f[3], hw = f[4] || 3.6, ca = Math.cos(a), sa = Math.sin(a);
  var cx = f[0] + ca * len / 2, cy = f[1] + sa * len / 2;
  ell(L, cx, cy, len / 2 + 0.5, hw, function (u, v, x, y) {
    var dx = x + 0.5 - cx, dy = y + 0.5 - cy, t = (dx * ca + dy * sa) / (len / 2), s = (-dx * sa + dy * ca) / hw;
    if (t > 0.3) return s > 0.25 ? 'V' : 'v';
    if (t > -0.25) return s > 0.3 ? 'R' : 'r';
    return s < -0.2 ? 'C' : 'c';
  }, f[2]);
  // 羽尖分叉：在末端挖两个缺口
  for (var i = -1; i <= 1; i += 2) {
    var X = Math.round(f[0] + ca * (len + 0.3) - sa * i * hw * 0.45 - 0.5), Y = Math.round(f[1] + sa * (len + 0.3) + ca * i * hw * 0.45 - 0.5);
    for (var j = 0; j < 2; j++) { var XX = X - Math.round(ca * j), YY = Y - Math.round(sa * j); if (L.a[YY] && L.a[YY][XX] !== undefined) L.a[YY][XX] = '.'; }
  }
}
// 二次贝塞尔线（2px 粗：左亮右暗）
function curve(L, x0, y0, x1, y1, x2, y2, c1, c2) {
  for (var i = 0; i <= 40; i++) {
    var t = i / 40, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    var x = Math.round(a * x0 + b * x1 + c * x2), y = Math.round(a * y0 + b * y1 + c * y2);
    dot(L, x, y, c1); if (c2 && L.a[y] && L.a[y][x + 1] === '.') dot(L, x + 1, y, c2);
  }
}
function bird(o) {
  var W = 48, base = layer(W, W);
  var hx = o.hx, hy = o.hy, bx = o.bx, by = o.by, brx = o.brx || 15.5, bry = o.bry || 12;
  var tone = birdTone(hy - 10, by + 12);
  var wings = function (list) { var L = layer(W, W); (list || []).forEach(function (f) { birdWing(L, f); }); return L; };
  // 腿脚：[x, 脚掌顶 y, 腿长, 脚印章]
  var legs = function (list) {
    var L = layer(W, W);
    (list || []).forEach(function (l) {
      for (var j = 0; j < l[2]; j++) stamp(L, ['mmMM'], l[0], l[1] - l[2] + j);
      stamp(L, l[3] || ['..mmMM', '.mmmMMMm', 'mm.mM.MM'], l[0] - 2, l[1]);
    });
    return L;
  };
  comp(base, wings(o.back), 'k');
  // 尾羽（身后的一小簇）
  if (o.tail !== false) {
    var T = layer(W, W), t0 = o.tail || [bx - brx + 2, by + 1, 0];
    [[220, 'v'], [200, 'V'], [180, 'v']].forEach(function (f, i) {
      var a = (f[0] + t0[2]) * Math.PI / 180;
      ell(T, t0[0] + Math.cos(a) * 4, t0[1] + Math.sin(a) * 4 + i * 0.5, 4.6, 1.7, f[1], f[0] + t0[2]);
    });
    comp(base, T, 'k');
  }
  comp(base, legs(o.backLegs), 'k');
  // 身体（毛茸茸：两侧加小羽簇）
  var B = layer(W, W);
  ell(B, bx, by, brx, bry, tone, o.bang || 0);
  (o.tufts || []).forEach(function (t) {
    ell(B, bx + t[0] * (brx + 0.6), by + t[1] * bry, 1.8, 1.2, tone);
  });
  comp(base, B, 'k');
  comp(base, legs(o.legs), 'k');
  // 胸毛（奶油色，下摆锯齿 V 形）
  var Ch = layer(W, W), cx = bx + (o.chestDx === undefined ? 3.5 : o.chestDx), cy = by + (o.chestDy === undefined ? -1.5 : o.chestDy);
  ell(Ch, cx, cy, 9, 8, function (u, v, x, y) {
    if (v > 0.72 - Math.abs(u) * 0.8 + ((x % 3) ? 0 : 0.2)) return null;
    return (u > 0.5 && v > -0.2) || v > 0.35 ? 'M' : 'm';
  });
  comp(base, Ch, null);
  // ---- 头部组 ----
  var G = layer(W, W), Hd = layer(W, W);
  ell(Hd, hx, hy, 12, 10, tone);
  ell(Hd, hx - 11.6, hy + 3, 1.7, 1.4, tone); ell(Hd, hx + 11.2, hy + 4.5, 1.6, 1.3, tone); // 腮毛
  var fx = hx + (o.faceDx === undefined ? 3 : o.faceDx);
  ell(Hd, fx, hy + 4.2, 8.4, 5.4, function (u, v) { return u > 0.55 && v > 0.1 ? 'M' : 'm'; });
  ell(Hd, fx + 0.5, hy + 0.5, 6.5, 2.2, 'm');
  comp(G, Hd, null);
  // 翎羽：三根向后弯的金色灯芯
  var Cr = layer(W, W), top = hy - 10;
  curve(Cr, hx - 4, top + 2, hx - 6, top - 3, hx - 10, top - 1, 'g');
  curve(Cr, hx, top + 2, hx, top - 6, hx - 5, top - 5, 'g');
  curve(Cr, hx + 3, top + 2, hx + 4, top - 9, hx - 1, top - 7, 'g');
  comp(G, Cr, 'k');
  var Fc = layer(W, W);
  stamp(Fc, BIRD_FACE[o.face || 'happy'], Math.round(fx - 7 + (o.eyeDx || 0)), Math.round(hy - 1 + (o.eyeDy || 0)));
  comp(G, Fc, null);
  var Bk = layer(W, W), kx = Math.round(fx + 4 + (o.beakDx || 0)), ky = Math.round(hy + 2 + (o.beakDy || 0));
  stamp(Bk, BIRD_BEAK[o.beak || 'closed'], kx, ky);
  comp(G, Bk, 'k');
  // 羽尖发光（亮点 + 光晕，光晕不描边）
  var tips = [[hx - 10, top - 1], [hx - 5, top - 5], [hx - 1, top - 7]];
  if (o.tilt) G = tiltL(G, o.tilt, hy);
  comp(base, G, null);
  // 项圈 + 金铃：[左 x, 右 x, y, 斜率]
  var Cl = layer(W, W), cl = o.collar || [hx - 8, hx + 8, Math.round(hy + 8.5), 0];
  for (var x = Math.round(cl[0]); x <= Math.round(cl[1]); x++) {
    var tt = (x - cl[0]) / (cl[1] - cl[0]);
    dot(Cl, x, cl[2] + Math.round(Math.sin(tt * Math.PI) * 1.4 + (x - cl[0]) * cl[3]), 'k');
  }
  var bellX = Math.round(cl[0] + (cl[1] - cl[0]) * 0.7), bellY = cl[2] + Math.round(Math.sin(0.7 * Math.PI) * 1.4 + (bellX - cl[0]) * cl[3]) + 1;
  stamp(Cl, ['.kk.', 'kgyk', 'kggGk'.slice(0, 4), 'kGkG', '.kk.'], bellX - 1, bellY);
  comp(base, Cl, null);
  comp(base, wings(o.front), 'k');
  if (o.fx) o.fx(base);
  // 羽尖发光：亮点 + 不描边的光晕
  tips.forEach(function (p) {
    var X = Math.round(p[0] + (o.tilt ? Math.round((hy - p[1]) * o.tilt) : 0)), Y = Math.round(p[1]);
    [[0, 0, 'w'], [-1, 0, 'y'], [0, -1, 'y'], [-1, -1, 'y'], [1, 0, 'y'], [0, 1, 'y'], [-2, 0, 'y'], [0, -2, 'y']].forEach(function (d) {
      var XX = X + d[0], YY = Y + d[1];
      if (XX >= 0 && YY >= 0 && XX < W && YY < W && (d[2] === 'w' || base.a[YY][XX] === '.' || base.a[YY][XX] === 'k')) base.a[YY][XX] = d[2];
    });
  });
  var out = outline(base, 'k', 'y');
  if (o.ground !== false) out = ground(out);
  if (o.post) o.post(out);
  return S(BIRD_PAL, rows(out));
}
var BIRD_IDLE = {
  hx: 25, hy: 18, bx: 23.5, by: 33,
  back: [], front: [[23, 29, 140, 11, 3.6]],
  backLegs: [[27, 45, 3]], legs: [[17, 45, 3]],
};
function Bd(extra) { var o = {}, k; for (k in BIRD_IDLE) o[k] = BIRD_IDLE[k]; for (k in extra) o[k] = extra[k]; return bird(o); }
var BSWEAT = SWEAT.map(function (r) { return r.replace(/Y/g, 'w'); });
var DAWNBIRD = {
  idle: Bd({}),
  run: [
    Bd({ hx: 28, hy: 18, bx: 24, by: 33, bang: -10, tilt: 0.12, front: [[22, 28, 205, 12, 3.6]],
      backLegs: [[14, 42, 2, ['.mmMM', 'mmmMMm', 'm.mM.M']]], legs: [[28, 45, 3]] }),
    Bd({ hx: 28, hy: 19, bx: 24, by: 34, bang: -10, tilt: 0.12, front: [[22, 29, 130, 12, 3.6]],
      backLegs: [[19, 45, 3]], legs: [[31, 43, 2, ['..mmMM', '.mmmMMMm', 'mm.mM.MM']]] }),
  ],
  pull: Bd({ face: 'strain', beak: 'grit', hx: 19, hy: 19, bx: 21, by: 33, bang: 12, tilt: -0.18,
    back: [[24, 27, -84, 23, 3.2]], front: [[34, 31, -66, 21, 3.4]], backLegs: [[27, 45, 3]], legs: [[34, 45, 3]],
    post: function (L) { fxStamp(L, BSWEAT, 8, 8); } }),
  bow: Bd({ face: 'bow', hx: 33, hy: 31, bx: 18, by: 37, brx: 15, bry: 9, tilt: 0.3, chestDx: 9, chestDy: 0,
    front: [[27, 41, 8, 12, 2.6]], backLegs: [], legs: [[4, 45, 0, ['mmmMM', 'm.mM.M']]], tail: [5, 33, 25],
    collar: [24, 30, 38, 0.15],
    post: function (L) { fxStamp(L, BSWEAT, 20, 16); } }),
  kiss: Bd({ face: 'kiss', beak: 'kiss', front: [[26, 30, -48, 12, 3.4]],
    post: function (L) { fxStamp(L, HEART, 40, 6); } }),
  cheer: Bd({ face: 'cheer', beak: 'open', back: [[17, 28, -145, 15, 3.6]], front: [[33, 34, -12, 13, 3.6]],
    backLegs: [[27, 45, 2, ['.mmMM', 'mmmMMm', 'm.mM.M']]], legs: [[17, 45, 2, ['.mmMM', 'mmmMMm', 'm.mM.M']]],
    post: function (L) { sparkle(L, 4, 10, 'w'); sparkle(L, 44, 8, 'w'); } }),
  hang: Bd({ face: 'shock', beak: 'shock', hy: 21, by: 35, ground: false, back: [[17, 28, -100, 24, 3.2]], front: [[30, 28, -78, 24, 3.2]],
    backLegs: [[27, 46, 3, ['mmMM', 'mmMM', 'm.M.M']]], legs: [[17, 46, 3, ['mmMM', 'mmMM', 'm.M.M']]],
    post: function (L) { fxStamp(L, BSWEAT, 5, 14); fxStamp(L, BSWEAT, 41, 12); } }),
};

module.exports = { mascots: {
  penguin: PENGUIN,
  dawnbird: DAWNBIRD,
} };

};
__mods["js/game.js"]=function(module,exports,require){
// 游戏主控：场景切换、渲染管线、通用流程
const G = require('./core/gfx.js');
const Input = require('./core/input.js');
const Tasks = require('./core/tasks.js');
const DB = require('./data/db.js');
const MAPS = require('./data/maps.js');
const ST = require('./systems/state.js');
const UI = require('./ui/ui.js');
const MENU = require('./ui/menu.js');
const SCRIPT = require('./systems/script.js');
const MapScene = require('./scenes/map.js');
const Battle = require('./scenes/battle.js');
const TitleScene = require('./scenes/title.js');
const AU = require('./systems/audio.js');

class Game {
  constructor(screen, cssW, cssH, info) {
    this.screen = screen;
    this.ctx = screen.getContext('2d');
    this.H = 240;
    this.S = screen.height / this.H;
    // 安全区（刘海/挖孔）：左右留黑边，所有内容画在安全区内
    const cs = cssH / this.H;
    const sa = info && info.safeArea;
    let sl = 0, sr = 0;
    if (sa && sa.width > 0) {
      sl = Math.max(0, Math.min(48, sa.left / cs));
      sr = Math.max(0, Math.min(48, (cssW - sa.right) / cs));
    }
    this.ox = Math.round(sl);
    this.W = Math.floor(screen.width / this.S - sl - sr);
    // 微信右上角胶囊按钮
    let cap = null;
    try {
      cap = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
    } catch (e) {}
    if (cap && cap.width > 0) {
      this.capL = Math.floor(cap.left / cs - this.ox) - 4;
      this.capY = (cap.top + cap.height / 2) / cs;
      this.top = Math.ceil(cap.bottom / cs) + 3;
    } else {
      this.capL = this.W;
      this.capY = 20;
      this.top = 6;
    }
    this.buf = G.newCanvas(this.W, this.H);
    this.bctx = this.buf.getContext('2d');
    this.input = new Input(this.W, this.H, cs, { ox: this.ox, capL: this.capL, capY: this.capY });
    this.input.adEnabled = () => require('./systems/ads.js').enabled();
    this.tasks = new Tasks();
    this.tasks.onError = (e) => {
      this.busy = 0;
      this.ui.length = 0;
      this.errorMsg = String((e && e.message) || e);
      this.errorT = 300;
    };
    this.ui = [];
    this.scene = null;
    this.mapScene = new MapScene(this);
    this.fade = 0;
    this.flash = null;
    this.shake = 0;
    this.busy = 0;
    this.frame = 0;
    this.trans = 0;
    AU.init();
    // 预加载头像 / 立绘
    for (const id in DB.speakers || {}) G.face((DB.speakers[id] || {}).portrait);
    for (const id in DB.heroes) G.standing(id);
    this.audioWarmed = false;
  }
  // ---------- 主循环 ----------
  update() {
    this.frame++;
    const inp = this.input;
    inp.update();
    let top = null;
    for (let i = this.ui.length - 1; i >= 0; i--) {
      if (!this.ui[i].passive) {
        top = this.ui[i];
        break;
      }
    }
    if (top) {
      inp.showPad = false;
      top.update(inp);
      inp.consume();
    }
    if (this.scene) this.scene.update(inp, !top && !this.busy && !this.trans);
    this.tasks.update();
    if (ST.s && this.scene && this.scene.kind !== 'title') ST.s.frames++;
    if (this.shake > 0) this.shake--;
    if (this.flash) {
      this.flash.a -= 0.08;
      if (this.flash.a <= 0) this.flash = null;
    }
    if (this.errorT > 0) this.errorT--;
    AU.update();
  }
  draw() {
    const ctx = this.ctx, b = this.bctx;
    const W = this.W, H = this.H, S = this.S;
    b.imageSmoothingEnabled = false;
    if (this.scene) this.scene.drawWorld(b);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.screen.width, this.screen.height);
    const sx = this.shake > 0 ? Math.round((Math.random() - 0.5) * 4) * S : 0;
    const sy = this.shake > 0 ? Math.round((Math.random() - 0.5) * 3) * S : 0;
    const ox = this.ox * S;
    ctx.drawImage(this.buf, ox + sx, sy, W * S, H * S);
    ctx.setTransform(S, 0, 0, S, ox, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    if (this.trans > 0) this.drawTrans(ctx);
    if (this.scene && this.scene.drawUI) this.scene.drawUI(ctx);
    if (this.fade > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + this.fade + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.flash) {
      ctx.globalAlpha = Math.max(0, this.flash.a);
      ctx.fillStyle = this.flash.color;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    for (const w of this.ui) w.draw(ctx);
    if (this.errorT > 0) {
      G.win(ctx, 4, 4, W - 8, 20, { c1: '#a02020', c2: '#500808' });
      G.text(ctx, '脚本错误：' + this.errorMsg, 10, 8, { size: 10 });
    }
    ctx.restore();
  }
  drawTrans(ctx) {
    // 遇敌过场：碎裂横条
    const W = this.W, H = this.H;
    const k = this.trans;
    ctx.fillStyle = '#000';
    const n = 12;
    for (let i = 0; i < n; i++) {
      const w = Math.max(0, Math.min(1, k * 1.6 - (i % 2 ? 0.3 : 0))) * W;
      const y = (i * H) / n;
      if (i % 2) ctx.fillRect(W - w, y, w, H / n + 1);
      else ctx.fillRect(0, y, w, H / n + 1);
    }
  }
  // ---------- 任务 ----------
  runTask(gen) {
    this.busy++;
    return this.tasks.spawn(gen, () => (this.busy = Math.max(0, this.busy - 1)));
  }
  runScript(id) {
    return this.runTask(SCRIPT.run(this, id));
  }
  *noticeGen(text, o) {
    yield* UI.notice(this, text, o);
  }
  *fadeOut(n) {
    n = n || 20;
    for (let i = 1; i <= n; i++) {
      this.fade = i / n;
      yield 1;
    }
    this.fade = 1;
  }
  *fadeIn(n) {
    n = n || 20;
    for (let i = n - 1; i >= 0; i--) {
      this.fade = i / n;
      yield 1;
    }
    this.fade = 0;
  }
  // ---------- 场景 ----------
  toTitle() {
    this.tasks.clear();
    this.ui.length = 0;
    this.busy = 0;
    this.fade = 0;
    this.trans = 0;
    this.scene = new TitleScene(this);
    this.input.flush();
    AU.playBgm('title');
    if (!this.audioWarmed) {
      this.audioWarmed = true;
      AU.warm(['battle', 'victory', 'village']);
    }
    this.tasks.spawn(this.titleMenu());
  }
  *titleMenu() {
    // 开场：夜空 -> 黎明，点击可跳过
    const sc = this.scene;
    yield () => {
      if (this.input.tap || this.input.pressed.a) sc.skipIntro && sc.skipIntro();
      return !sc.dawn || sc.t >= 560;
    };
    this.input.flush();
    yield 10;
    while (true) {
      const latest = ST.latestSlot();
      const items = [{ text: '新的旅程' }, { text: '继续', disabled: latest < 0 }, { text: '读取存档', disabled: latest < 0 }];
      const list = new UI.List(this, { items, x: 14, y: this.H - 80, w: 104, rowH: 18, size: 12, cancel: false, cursor: latest >= 0 ? 1 : 0 });
      list.alphaWin = true;
      const c = yield* UI.run(this, list);
      if (c === 0) {
        if (latest >= 0 && !(yield* UI.confirm(this, '开始新的旅程吗？（已有存档不会被删除）'))) continue;
        return yield* this.startNew();
      }
      if (c === 1) return yield* this.startLoad(latest);
      if (c === 2) {
        const MENU2 = require('./ui/menu.js');
        const slot = yield* MENU2.saveMenu(this, false);
        if (slot >= 0) return yield* this.startLoad(slot);
      }
    }
  }
  *startNew() {
    yield* this.fadeOut(30);
    ST.newGame();
    const st = DB.start;
    this.mapScene.load(st.map, st.x, st.y, st.dir);
    this.scene = this.mapScene;
    yield* this.fadeIn(30);
    if (st.script) {
      this.busy++;
      try {
        yield* SCRIPT.run(this, st.script);
      } finally {
        this.busy = Math.max(0, this.busy - 1);
      }
    }
  }
  *startLoad(slot) {
    yield* this.fadeOut(30);
    if (!ST.load(slot)) {
      this.fade = 0;
      yield* UI.notice(this, '读取失败。');
      return this.toTitle();
    }
    const s = ST.s;
    this.mapScene.load(s.map, s.x, s.y, s.dir);
    this.scene = this.mapScene;
    yield* this.fadeIn(30);
  }
  openMenu() {
    this.runTask(MENU.mainMenu(this));
  }
  autosave() {
    if (ST.s) ST.save(0);
  }
  *warpTo(map, x, y, dir) {
    if (!MAPS[map]) {
      yield* UI.notice(this, '（地图 ' + map + ' 尚未制作）');
      return;
    }
    yield* this.fadeOut(14);
    this.mapScene.load(map, x, y, dir || this.mapScene.player.dir);
    this.scene = this.mapScene;
    this.autosave();
    yield 4;
    yield* this.fadeIn(14);
  }
  *openChest(ms, e) {
    const key = 'chest_' + e.id;
    if (ST.flag(key)) {
      yield* UI.notice(this, '宝箱是空的。', { auto: 60 });
      return;
    }
    ST.setFlag(key);
    const d = e.def;
    if (d.gold) {
      ST.s.gold += d.gold;
      AU.se('chest');
      yield* UI.notice(this, '打开了宝箱。\n获得了 ' + d.gold + ' 金币！');
    } else if (d.item && DB.items[d.item]) {
      const n = d.qty || 1;
      ST.addItem(d.item, n);
      AU.se('chest');
      yield* UI.notice(this, '打开了宝箱。\n获得了 ' + DB.items[d.item].name + (n > 1 ? ' ×' + n : '') + '！');
    }
  }
  *savePoint() {
    ST.healAll();
    AU.se('save');
    this.flash = { color: '#fff6c0', a: 0.8 };
    yield* UI.notice(this, '星光温暖着你们……\nHP、MP 全部恢复了。');
    if (yield* UI.confirm(this, '要存档吗？')) yield* MENU.saveMenu(this, true);
  }
  *readStele(e) {
    const d = e.def;
    const hid = d.hero || 'mira';
    const sk = DB.skills[d.skill];
    AU.se('holy');
    this.flash = { color: '#a0c8ff', a: 0.6 };
    if (!ST.inParty(hid) || !sk) {
      yield* UI.notice(this, '石碑上刻着闪烁的星图。\n……完全看不懂。');
      return;
    }
    const h = ST.hero(hid);
    if (!ST.learn(h, d.skill)) {
      yield* UI.notice(this, '星图已经铭刻在' + DB.heroes[hid].name + '心中。');
      return;
    }
    if (!ST.flag('_tip_stele')) {
      ST.setFlag('_tip_stele');
      yield* UI.notice(this, '【星图石碑】\n米拉能读懂石碑上的星图，\n从中领悟新的祈祷。各地都散落着这样的石碑。');
    }
    AU.se('levelup');
    yield* UI.notice(this, DB.heroes[hid].name + ' 读懂了石碑上的星图，\n领悟了「' + sk.name + '」！');
  }
  *tip(text) {
    const key = '_tip_' + text.length + '_' + text.slice(0, 8);
    if (ST.flag(key)) return;
    ST.setFlag(key);
    const was = this.tipPause;
    this.tipPause = true;
    yield* UI.notice(this, text);
    this.tipPause = was;
  }
  *chapterCard(n, title) {
    const W = this.W, H = this.H;
    const NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    yield* this.fadeOut(30);
    const card = {
      done: false, t: 0, passive: false,
      update(inp) {
        this.t++;
        if (this.t > 60 && (inp.pressed.a || inp.tap)) this.done = true;
        if (this.t > 300) this.done = true;
      },
      draw(ctx) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, W, H);
        const a = Math.min(1, this.t / 40);
        ctx.globalAlpha = a;
        G.text(ctx, '第' + (NUM[n] || n) + '章', W / 2, H / 2 - 34, { size: 14, align: 'center', color: '#a8b0e8' });
        G.text(ctx, title || '', W / 2, H / 2 - 10, { size: 22, align: 'center', bold: true, color: '#fff2b0' });
        ctx.fillStyle = '#fff2b0';
        ctx.fillRect(W / 2 - 60 * a, H / 2 + 22, 120 * a, 1);
        ctx.globalAlpha = 1;
      },
    };
    AU.se('save');
    yield* UI.run(this, card);
    this.autosave();
    yield* this.fadeIn(30);
  }
  *endGame() {
    this.autosave();
    yield* this.fadeOut(90);
    AU.playBgm(AU.has('credits') ? 'credits' : 'ending');
    const W = this.W, H = this.H;
    const lines = (DB.credits || ['晨灯物语', '', '—— 完 ——']).slice();
    const roll = {
      done: false, t: 0,
      update(inp) {
        this.t++;
        const max = lines.length * 18 + H / 2 - 20;
        this.sc = Math.min(this.t * 0.4, max);
        if (this.sc >= max && (inp.pressed.a || inp.tap)) this.done = true;
      },
      draw(ctx) {
        ctx.fillStyle = 'rgba(6,2,16,' + Math.max(0.35, 0.85 - this.t / 1500) + ')';
        ctx.fillRect(0, 0, W, H);
        lines.forEach((l, i) => {
          const y = H + 20 - (this.sc || 0) + i * 18;
          if (y < -20 || y > H + 10) return;
          const head = /^【/.test(l);
          G.text(ctx, l, W / 2, y, { size: head ? 12 : 11, align: 'center', color: head ? '#ffe680' : '#e0e4ff' });
        });
      },
    };
    this.fade = 0;
    this.scene = new TitleScene(this, 'credits');
    yield* UI.run(this, roll);
    this.toTitle();
  }
  *battleGen(groupId, opts) {
    // 过场
    this.input.showPad = false;
    AU.stopBgm(0);
    AU.se('encounter');
    this.flash = { color: '#ffffff', a: 1 };
    yield 8;
    this.flash = { color: '#ffffff', a: 1 };
    yield 8;
    for (let i = 0; i <= 20; i++) {
      this.trans = i / 20;
      yield 1;
    }
    const prev = this.scene;
    const b = new Battle(this, groupId, opts);
    this.scene = b;
    AU.playBgm(b.bgm && AU.has(b.bgm) ? b.bgm : b.boss ? 'boss' : 'battle', { fade: 0, restart: true });
    this.trans = 0;
    this.fade = 1;
    yield* this.fadeIn(12);
    if (!ST.flag('_tip_battle')) {
      ST.setFlag('_tip_battle');
      yield* this.tip('【战斗】角色名右侧的计量槽（ATB）蓄满就能行动。\n打开指令菜单时时间照常流动，进入子菜单时暂停。\n右上角「自动」可以让大家自动普通攻击。');
    }
    const r = yield b;
    yield* this.fadeOut(16);
    this.scene = prev;
    this.ui.length = 0;
    if (prev && prev.bgm) AU.playBgm(prev.bgm, { fade: 0, restart: true });
    if (r !== 'lose') this.autosave();
    yield* this.fadeIn(12);
    return r;
  }
  *encounter(groupId) {
    const r = yield* this.battleGen(groupId, {});
    if (r === 'lose') yield* this.gameOver();
  }
  *gameOver() {
    AU.stopBgm(60);
    yield* this.fadeOut(40);
    this.fade = 1;
    yield* UI.notice(this, 'GAME OVER\n\n星灯的光芒……熄灭了。', { y: 90 });
    const slot = ST.latestSlot();
    if (slot >= 0) {
      const c = yield* UI.choice(this, '', ['读取最近存档', '回到标题']);
      if (c === 0) {
        this.ui.length = 0;
        return yield* this.startLoad(slot);
      }
    }
    this.toTitle();
  }
  *endDemo() {
    this.autosave();
    yield* this.fadeOut(60);
    this.scene = new TitleScene(this, 'end');
    AU.playBgm('ending');
    yield* this.fadeIn(60);
    yield () => this.input.tap || this.input.pressed.a;
    this.toTitle();
  }
}

module.exports = Game;

};
__mods["js/main.js"]=function(module,exports,require){
// 入口：创建屏幕画布、启动主循环
require('./data/content.js');
const Game = require('./game.js');
const ST = require('./systems/state.js');

const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
let cssW = info.windowWidth, cssH = info.windowHeight;
const dpr = info.pixelRatio || 1;

const screen = typeof canvas !== 'undefined' ? canvas : wx.createCanvas();
screen.width = Math.round(cssW * dpr);
screen.height = Math.round(cssH * dpr);

const game = new Game(screen, cssW, cssH, info);
GameGlobal.__game = game;

// 切后台时自动存档
if (wx.onHide)
  wx.onHide(() => {
    try {
      if (ST.s && game.scene && game.scene.kind === 'map' && !game.busy) ST.save(0);
    } catch (e) {}
  });

let last = 0, acc = 0;
const STEP = 1000 / 60;
function loop(t) {
  if (!last) last = t;
  acc += Math.min(100, t - last);
  last = t;
  let n = 0;
  while (acc >= STEP && n < 4) {
    game.update();
    acc -= STEP;
    n++;
  }
  game.draw();
  requestAnimationFrame(loop);
}
game.toTitle();
requestAnimationFrame(loop);

};
__mods["js/scenes/battle.js"]=function(module,exports,require){
// ATB 侧视战斗
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const ST = require('../systems/state.js');
const UI = require('../ui/ui.js');
const AU = require('../systems/audio.js');
const FX_SE = { slash: 'slash', hit: 'hit', fire: 'fire', ice: 'ice', thunder: 'thunder', holy: 'holy', heal: 'heal', dark: 'dark', charge: 'magic' };

const PANEL_Y = 158;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const ST_NAME = { poison: '中毒', silence: '沉默', sleep: '睡眠', stone: '石化' };
const ST_TAG = { poison: ['毒', '#c080ff'], silence: ['默', '#80d0ff'], sleep: ['睡', '#a0a0ff'], stone: ['石', '#b0b0b0'] };
function isMagic(sk) {
  if (!sk) return false;
  if (sk.magic != null) return !!sk.magic;
  return ['mag', 'heal', 'revive', 'cure'].indexOf(sk.type) >= 0;
}

function weighted(list) {
  let sum = 0;
  list.forEach((x) => (sum += x[1]));
  let r = Math.random() * sum;
  for (const x of list) {
    r -= x[1];
    if (r <= 0) return x[0];
  }
  return list[list.length - 1][0];
}

class Battle {
  constructor(game, groupId, opts) {
    this.game = game;
    this.kind = 'battle';
    this.opts = opts || {};
    const grp = DB.groups[groupId];
    if (!grp) throw new Error('敌人组不存在: ' + groupId);
    this.bg = grp.bg || 'field';
    this.bgm = grp.bgm || null;
    this.t = 0;
    this.fx = [];
    this.pops = [];
    this.queue = [];
    this.ready = [];
    this.acting = null;
    this.submenu = false;
    this.phase = 'intro';
    this.done = false;
    this.result = null;
    this.msg = null;
    this.escapeTries = 0;
    this.heroes = ST.s.party.map((id, i) => this.makeHero(id, i));
    this.enemies = grp.enemies.map((eid, i) => this.makeEnemy(eid, i));
    this.layoutEnemies();
    this.noEscape = this.opts.noEscape || this.enemies.some((e) => e.src.boss);
    this.boss = this.enemies.some((e) => e.src.boss);
    game.input.showPad = false;
    this.mainTask = game.tasks.spawn(this.mainFlow());
    game.tasks.spawn(this.cmdLoop());
  }
  // ---------- 单位 ----------
  makeHero(id, i) {
    const h = ST.hero(id);
    const st = ST.stats(h);
    const d = DB.heroes[id];
    const u = Object.assign({}, st, {
      side: 'hero', id, i, ref: h, name: d.name, battler: d.battler || id,
      hp: Math.min(h.hp, st.mhp), mp: Math.min(h.mp, st.mmp),
      atb: Math.random() * 40, status: (function (o) { const r = {}; if (o.poison) r.poison = true; if (o.stone) r.stone = true; return r; })(ST.normSt(h)), immune: ST.immuneOf(h), special: d.special || null, oath: h.oath || 0, reso: { el: null, n: 0 }, buffs: { atk: 0, def: 0 }, defending: false, waiting: false,
      weak: [], resist: [], ox: 30, oy: 0, pose: 'idle', poseT: 0, flash: 0, alpha: 1, w: 24, h: 24,
    });
    const bimg = G.battler(u.battler, 'idle');
    Object.assign(u, { w: bimg.width || 24, h: bimg.height || 24,
    });
    u.x = this.game.W - 38 - u.w + (i % 2) * 12;
    const n = ST.s.party.length;
    u.y = (n >= 4 ? 52 + i * 25 : 60 + i * 30) + 24 - u.h; // 脚底对齐地面（地平线约 y=64~70），4 人时排得更紧
    return u;
  }
  makeEnemy(eid, i) {
    const d = DB.enemies[eid];
    if (!d) throw new Error('敌人不存在: ' + eid);
    const img = G.enemy(d.sprite);
    const u = {
      side: 'enemy', id: eid, i, src: d, name: d.name, sprite: d.sprite,
      mhp: d.hp, hp: d.hp, mmp: d.mp || 0, mp: d.mp || 0, atk: d.atk, def: d.def, mag: d.mag || 0, mdf: d.mdf || 0, spd: d.spd || 5,
      atb: Math.random() * 30, status: {}, buffs: { atk: 0, def: 0 }, defending: false, waiting: false,
      weak: d.weak || [], resist: d.resist || [], immune: d.immune || [], reso: { el: null, n: 0 },
      ox: -40, oy: 0, flash: 0, alpha: 1, dying: 0, w: img.width, h: img.height,
    };
    return u;
  }
  layoutEnemies() {
    const W = this.game.W;
    const n = this.enemies.length;
    const left = 14, right = Math.min(W - 110, W * 0.58);
    if (n === 1) {
      const e = this.enemies[0];
      e.x = Math.round((left + right) / 2 - e.w / 2);
      e.y = Math.round(Math.min(104, 152 - e.h / 2) - e.h / 2);
      return;
    }
    const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
    const rowsN = Math.ceil(n / cols);
    const cw = (right - left) / cols;
    this.enemies.forEach((e, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const top = rowsN > 1 ? 56 : 70, rh = (150 - top) / rowsN;
      e.x = Math.round(left + c * cw + cw / 2 - e.w / 2 + (r % 2 ? cw * 0.18 : 0));
      e.y = Math.round(Math.max(40, top + r * rh + rh / 2 - e.h / 2 + (c % 2 ? 6 : 0)));
    });
  }
  alive(list) {
    return list.filter((u) => u.hp > 0);
  }
  standing(list) {
    return list.filter((u) => u.hp > 0 && !u.status.stone);
  }
  canAct(u) {
    return u.hp > 0 && !u.status.stone && !u.status.sleep;
  }
  allies(u) {
    return u.side === 'hero' ? this.heroes : this.enemies;
  }
  foes(u) {
    return u.side === 'hero' ? this.enemies : this.heroes;
  }
  center(u) {
    return { x: u.x + u.ox + u.w / 2, y: u.y + u.oy + u.h / 2 };
  }
  // ---------- 主流程 ----------
  *mainFlow() {
    // 入场
    for (let f = 0; f < 24; f++) {
      this.heroes.forEach((h) => (h.ox = Math.max(0, h.ox - 1.5)));
      this.enemies.forEach((e) => (e.ox = Math.min(0, e.ox + 2)));
      yield 1;
    }
    this.heroes.forEach((h) => (h.ox = 0));
    this.enemies.forEach((e) => (e.ox = 0));
    if (this.opts.preempt) this.heroes.forEach((h) => (h.atb = 100));
    this.heroes.forEach((h) => {
      if (h.hp <= 0) h.pose = 'ko';
    });
    this.phase = 'main';
    while (true) {
      if (!this.standing(this.enemies).length) return yield* this.victory();
      if (!this.standing(this.heroes).length) {
        if (yield* this.defeat()) continue; // 看广告复活后继续战斗
        return;
      }
      if (this.escaped) return yield* this.escape();
      if (this.queue.length) {
        const act = this.queue.shift();
        yield* this.execute(act);
        continue;
      }
      yield 1;
    }
  }
  *cmdLoop() {
    while (!this.done) {
      this.ready = this.ready.filter((u) => this.canAct(u) && !u.waiting);
      if (this.phase !== 'main' || !this.ready.length) {
        yield 1;
        continue;
      }
      const u = this.ready[0];
      if (ST.s.autoBattle) {
        const foes = this.alive(this.enemies);
        if (foes.length) {
          u.waiting = true;
          this.ready.shift();
          this.queue.push({ actor: u, kind: 'attack', targets: [pick(foes)] });
        }
        yield 1;
        continue;
      }
      this.activeHero = u;
      const act = yield* this.heroCommand(u);
      this.activeHero = null;
      this.submenu = false;
      if (act === 'next') {
        this.ready.push(this.ready.shift());
        continue;
      }
      if (act && u.hp > 0 && this.phase === 'main') {
        u.waiting = true;
        this.ready = this.ready.filter((r) => r !== u);
        this.queue.push(act);
      }
      yield 1;
    }
  }
  autoRect() {
    return { x: Math.min(this.game.W - 50, this.game.capL - 50), y: 4, w: 46, h: 18 };
  }
  autoInput(inp) {
    if (this.phase === 'end' || this.phase === 'victory') return false;
    const r = this.autoRect();
    if (inp.pressed.menu || (inp.tap && UI.inRect(inp.tap, r.x - 4, r.y - 4, r.w + 8, r.h + 8))) {
      ST.s.autoBattle = !ST.s.autoBattle;
      AU.se(ST.s.autoBattle ? 'ok' : 'cancel');
      inp.consume();
      return true;
    }
    return false;
  }
  update(inp) {
    this.t++;
    inp.showPad = false;
    this.autoInput(inp);
    for (const u of this.heroes.concat(this.enemies)) {
      if (u.flash > 0) u.flash--;
      if (u.poseT > 0 && --u.poseT === 0) u.pose = u.hp > 0 ? 'idle' : 'ko';
    }
    this.fx = this.fx.filter((f) => ++f.t < f.life);
    this.pops = this.pops.filter((p) => ++p.t < 60);
    if (this.msg && --this.msg.t <= 0) this.msg = null;
    if (this.phase !== 'main' || this.acting || this.submenu || this.queue.length || this.game.tipPause) return;
    for (const u of this.heroes.concat(this.enemies)) {
      if (u.hp <= 0 || u.waiting || u.status.stone) continue;
      if (u.status.sleep) {
        if (--u.sleepT <= 0) {
          delete u.status.sleep;
          this.pop(u, '醒来', '#ffffff');
        }
        continue;
      }
      if (u.atb < 100) {
        u.atb += (15 + u.spd * 2.5) / 60;
        if (u.atb >= 100) u.atb = 100;
      }
      if (u.atb >= 100) {
        if (u.side === 'hero') {
          if (this.ready.indexOf(u) < 0) this.ready.push(u);
        } else {
          u.waiting = true;
          this.queue.push(this.enemyAI(u));
        }
      }
    }
  }
  // ---------- 玩家指令 ----------
  *heroCommand(u) {
    const game = this.game;
    const d = DB.heroes[u.id];
    const skills = ST.skillsOf(u.ref);
    while (true) {
      const oathId = u.special === 'oath' && u.oath >= 100 ? ST.oathSkill(u.ref) : null;
      const cmds = [];
      if (oathId) cmds.push({ id: 'oath', text: '誓约', color: '#ffb060' });
      cmds.push({ id: 'attack', text: '攻击' });
      cmds.push({ id: 'skill', text: d.cmdName || '技能', disabled: !skills.length });
      cmds.push({ id: 'item', text: '物品' });
      cmds.push({ id: 'defend', text: '防御' });
      cmds.push({ id: 'escape', text: '逃跑', disabled: this.noEscape });
      let cur = Math.max(0, cmds.findIndex((c) => c.id === (u.lastCmd || 'attack')));
      if (oathId) cur = 0;
      const list = new UI.List(game, {
        items: cmds, x: 4, y: PANEL_Y - 4 - (cmds.length > 5 ? 14 : 0), w: 74, rowH: 14, maxRows: 6, pad: 5, cursor: cur, cancel: true, noOutsideCancel: true,
        abortIf: () => u.hp <= 0 || this.phase !== 'main' || ST.s.autoBattle || !this.canAct(u),
        outsideHit: () => true,
      });
      list.update = ((orig) =>
        function (inp) {
          if (this._battle.autoInput(inp)) return;
          if (inp.tap && !UI.inRect(inp.tap, this.x, this.y, this.w, this.h)) {
            const hit = this._battle.unitAt(inp.tap, 'enemy');
            if (hit) {
              this._tapTarget = hit;
              return this.finish(100);
            }
          }
          return orig.call(this, inp);
        })(list.update);
      list._battle = this;
      if (oathId && !ST.flag('_tip_oath')) {
        ST.setFlag('_tip_oath');
        this.game.tipPause = true;
        yield* UI.notice(game, '【誓约槽】\n塞拉斯的誓约槽满了！受伤或攻击命中都会积累，\n满槽后可使用不耗 MP 的强力「誓约」技。');
        this.game.tipPause = false;
      }
      const c = yield* UI.run(game, list);
      if (c === -2) return null;
      if (c === -1) return this.ready.length > 1 ? 'next' : null;
      if (c === 100) {
        u.lastCmd = 'attack';
        return { actor: u, kind: 'attack', targets: [list._tapTarget] };
      }
      const id = cmds[c].id;
      if (id !== 'oath') u.lastCmd = id;
      if (id === 'oath') {
        const sk = DB.skills[oathId];
        const t = yield* this.selectTarget(u, sk.target, sk);
        if (t) return { actor: u, kind: 'skill', skill: oathId, targets: t, oath: true };
      } else if (id === 'attack') {
        const t = yield* this.selectTarget(u, 'enemy');
        if (t) return { actor: u, kind: 'attack', targets: t };
      } else if (id === 'skill') {
        this.submenu = true;
        const r = yield* this.skillMenu(u, skills);
        this.submenu = false;
        if (r) return r;
      } else if (id === 'item') {
        this.submenu = true;
        const r = yield* this.itemMenu(u);
        this.submenu = false;
        if (r) return r;
      } else if (id === 'defend') {
        return { actor: u, kind: 'defend' };
      } else if (id === 'escape') {
        return { actor: u, kind: 'escape' };
      }
    }
  }
  *skillMenu(u, skills) {
    const game = this.game;
    const W = game.W;
    let cur = 0;
    while (true) {
      const items = skills.map((id) => {
        const sk = DB.skills[id];
        return { text: sk.name, right: sk.mp, disabled: u.mp < (sk.mp || 0), id };
      });
      const list = new UI.List(game, {
        items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 15, maxRows: 5, cursor: cur, tapTwice: true,
        title: DB.heroes[u.id].name + '  MP ' + u.mp + '/' + u.mmp,
        abortIf: () => u.hp <= 0 || this.phase !== 'main' || ST.s.autoBattle,
        onDraw: (ctx, i) => this.drawDesc(ctx, items[i] && DB.skills[items[i].id].desc),
      });
      const c = yield* UI.run(game, list);
      if (c < 0) return null;
      cur = c;
      const sk = DB.skills[items[c].id];
      const t = yield* this.selectTarget(u, sk.target, sk);
      if (t) return { actor: u, kind: 'skill', skill: items[c].id, targets: t };
    }
  }
  *itemMenu(u) {
    const game = this.game;
    const W = game.W;
    let cur = 0;
    while (true) {
      const ids = Object.keys(ST.s.items).filter((id) => {
        const it = DB.items[id];
        return it && it.type === 'use' && it.battle !== false && !(it.effect && (it.effect.expBoost || it.effect.repel));
      });
      const items = ids.map((id) => ({ text: DB.items[id].name, right: '×' + ST.count(id), id }));
      const list = new UI.List(game, {
        items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 15, maxRows: 5, cursor: cur, tapTwice: true, title: '物品', empty: '（没有可用的物品）',
        abortIf: () => u.hp <= 0 || this.phase !== 'main' || ST.s.autoBattle,
        onDraw: (ctx, i) => this.drawDesc(ctx, items[i] && DB.items[items[i].id].desc),
      });
      const c = yield* UI.run(game, list);
      if (c < 0) return null;
      cur = c;
      const it = DB.items[items[c].id];
      let tt = it.target || 'ally';
      if (it.effect && it.effect.revive) tt = 'ally_dead';
      const t = yield* this.selectTarget(u, tt);
      if (t) return { actor: u, kind: 'item', item: items[c].id, targets: t };
    }
  }
  drawDesc(ctx, text) {
    if (!text) return;
    const W = this.game.W;
    const y = this.game.top + 104;
    G.win(ctx, 6, y, W - 12, 22);
    G.text(ctx, text, 14, y + 5, { size: 11 });
  }
  candidates(u, tt) {
    const al = this.allies(u), fo = this.foes(u);
    switch (tt) {
      case 'enemy':
      case 'enemies':
        return this.alive(fo);
      case 'ally':
      case 'allies':
        return this.alive(al);
      case 'ally_dead':
        return al.filter((x) => x.hp <= 0);
      case 'self':
        return [u];
      default:
        return this.alive(fo);
    }
  }
  unitAt(p, side) {
    const list = side === 'enemy' ? this.alive(this.enemies) : this.heroes;
    for (const e of list) {
      if (UI.inRect(p, e.x + e.ox - 4, e.y + e.oy - 4, e.w + 8, e.h + 8)) return e;
    }
    // 英雄状态栏
    if (side !== 'enemy') {
      const W = this.game.W, px = Math.max(Math.round(W * 0.38), 168);
      for (let i = 0; i < this.heroes.length; i++) {
        const rh = this.heroes.length >= 4 ? 18 : 22;
        if (UI.inRect(p, px, PANEL_Y + 10 + i * rh, W - px, rh)) return this.heroes[i];
      }
    }
    return null;
  }
  *selectTarget(u, tt, sk) {
    const cands = this.candidates(u, tt);
    if (!cands.length) {
      yield* UI.notice(this.game, tt === 'ally_dead' ? '没有需要复活的同伴。' : '没有目标。', { auto: 60 });
      return null;
    }
    const all = tt === 'enemies' || tt === 'allies';
    const self = this;
    let idx = 0;
    if (tt === 'ally' && sk && (sk.type === 'heal' || sk.type === 'cure')) {
      // 默认选 HP 比例最低的
      let best = 1e9;
      cands.forEach((c, i) => {
        if (c.hp / c.mhp < best) {
          best = c.hp / c.mhp;
          idx = i;
        }
      });
    } else if (tt === 'ally' && !sk) {
      idx = Math.max(0, cands.indexOf(u));
    }
    const w = {
      done: false, result: null, t: 0,
      update(inp) {
        this.t++;
        if (u.hp <= 0 || self.phase !== 'main' || ST.s.autoBattle) return this.end(null);
        for (let i = cands.length - 1; i >= 0; i--) {
          if (cands[i].hp <= 0 && tt !== 'ally_dead') cands.splice(i, 1);
        }
        if (idx >= cands.length) idx = 0;
        if (!cands.length) return this.end(null);
        if (!all) {
          if (inp.rep.up || inp.rep.left) idx = (idx + cands.length - 1) % cands.length;
          if (inp.rep.down || inp.rep.right) idx = (idx + 1) % cands.length;
        }
        if (inp.pressed.a) return this.end(all ? cands.slice() : [cands[idx]]);
        if (inp.pressed.b) return this.end(null);
        if (inp.tap) {
          const side = cands[0].side === 'enemy' ? 'enemy' : 'hero';
          const hit = self.unitAt(inp.tap, side);
          if (hit && cands.indexOf(hit) >= 0) {
            if (all) return this.end(cands.slice());
            return this.end([hit]);
          }
          if (all && inp.tap.y < PANEL_Y) return this.end(cands.slice());
          if (inp.tap.y < PANEL_Y || !hit) return this.end(null);
        }
      },
      end(r) {
        this.done = true;
        this.result = r;
      },
      draw(ctx) {
        const bob = Math.floor(this.t / 10) % 2;
        const show = all ? cands : [cands[idx]];
        if (all && Math.floor(this.t / 8) % 2) return;
        show.forEach((c) => {
          if (!c) return;
          const cx = c.side === 'enemy' ? c.x + c.ox + c.w / 2 - 6 : c.x + c.ox - 14;
          const cy = c.side === 'enemy' ? c.y + c.oy - 6 : c.y + c.oy + 8;
          if (c.side === 'enemy') {
            G.drawHand(ctx, c.x + c.ox - 14 - bob, c.y + c.oy + c.h / 2 - 4);
          } else G.drawHand(ctx, cx - bob, cy);
        });
        G.win(ctx, 6, 4, 150, 20);
        G.text(ctx, all ? '选择目标：全体' : '选择目标：' + (cands[idx] ? cands[idx].name : ''), 14, 8, { size: 11 });
      },
    };
    return yield* UI.run(this.game, w);
  }
  // ---------- 敌人 AI ----------
  enemyAI(u) {
    const list = u.src.skills && u.src.skills.length ? u.src.skills : [['attack', 1]];
    let id = weighted(list);
    let sk = DB.skills[id];
    if (id !== 'attack' && (!sk || (sk.mp || 0) > u.mp || (u.status.silence && isMagic(sk)))) id = 'attack';
    if (id === 'attack') return { actor: u, kind: 'attack', targets: [this.aiTarget(u, 'enemy')] };
    sk = DB.skills[id];
    let tt = sk.target;
    let targets;
    if (tt === 'enemies' || tt === 'allies') targets = this.candidates(u, tt);
    else if (tt === 'self') targets = [u];
    else if (tt === 'ally') {
      const al = this.alive(this.allies(u));
      targets = [al.sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]];
    } else targets = [this.aiTarget(u, tt)];
    return { actor: u, kind: 'skill', skill: id, targets };
  }
  aiTarget(u) {
    return pick(this.alive(this.foes(u)));
  }
  retarget(act, tt) {
    const u = act.actor;
    let ts = (act.targets || []).filter((t) => t && (tt === 'ally_dead' ? t.hp <= 0 : t.hp > 0));
    if (ts.length) return ts;
    if (tt === 'ally_dead') return [];
    const pool = this.candidates(u, tt === 'self' ? 'self' : tt || 'enemy');
    if (!pool.length) return [];
    if (tt === 'enemies' || tt === 'allies') return pool;
    return [pick(pool)];
  }
  // ---------- 执行 ----------
  *execute(act) {
    const u = act.actor;
    if (u.hp <= 0 || !this.canAct(u)) {
      u.waiting = false;
      u.atb = 0;
      return;
    }
    this.acting = u;
    u.defending = false;
    if (u.buffs.atk > 0) u.buffs.atk--;
    if (u.buffs.def > 0) u.buffs.def--;
    // 中毒
    if (u.status.poison) {
      const dmg = Math.max(1, Math.floor(u.mhp * 0.08));
      this.damage(u, dmg, '#c080ff');
      yield 24;
      if (u.hp <= 0) {
        yield* this.afterDeaths();
        this.acting = null;
        return;
      }
    }
    const hero = u.side === 'hero';
    if (act.kind === 'attack') {
      const ts = this.retarget(act, 'enemy');
      if (ts.length) {
        yield* this.preAnim(u, 'attack');
        for (const t of ts) {
          this.addFx(hero ? 'slash' : 'hit', t);
          yield 8;
          this.physHit(u, t, 100, null);
        }
        yield 26;
        yield* this.postAnim(u);
      }
    } else if (act.kind === 'skill') {
      const sk = DB.skills[act.skill];
      const cost = act.oath ? 0 : sk.mp || 0;
      if (u.status.silence && isMagic(sk)) {
        this.say(u.name + ' 被沉默了，无法施法！');
        yield 40;
      } else if (u.mp < cost) {
        this.say(u.name + ' 的 MP 不足！');
        yield 40;
      } else {
        u.mp -= cost;
        if (act.oath) u.oath = 0;
        this.say((act.oath ? '誓约·' : '') + sk.name);
        // 元素共鸣
        let resoMul = 1;
        if (u.special === 'resonance' && sk.type === 'mag' && ['fire', 'ice', 'thunder'].indexOf(sk.element) >= 0) {
          if (u.reso.el === sk.element) u.reso.n = Math.min(3, u.reso.n + 1);
          else u.reso = { el: sk.element, n: 0 };
          resoMul = 1 + 0.2 * u.reso.n;
          if (u.reso.n > 0) this.pop(u, '共鸣×' + u.reso.n, '#ffd0ff');
        }
        act.resoMul = resoMul;
        const ts = this.retarget(act, sk.target);
        const phys = sk.type === 'phys';
        yield* this.preAnim(u, phys ? 'attack' : 'cast');
        const anim = sk.anim || (phys ? 'slash' : sk.type === 'heal' ? 'heal' : sk.element || 'hit');
        for (const t of ts) this.addFx(anim, t);
        yield 18;
        for (const t of ts) this.applySkill(u, t, sk, ts.length, act.resoMul || 1);
        yield 30;
        yield* this.postAnim(u);
      }
    } else if (act.kind === 'item') {
      const it = DB.items[act.item];
      if (ST.count(act.item) <= 0) {
        this.say('物品不足！');
        yield 40;
      } else {
        ST.addItem(act.item, -1);
        this.say(it.name);
        const tt = it.effect && it.effect.revive ? 'ally_dead' : it.target || 'ally';
        const ts = this.retarget(act, tt);
        yield* this.preAnim(u, 'cast');
        const ef = it.effect || {};
        for (const t of ts) this.addFx(ef.damage ? ef.damage.element || 'fire' : 'heal', t);
        yield 18;
        for (const t of ts) this.applyItem(u, t, it);
        yield 30;
        yield* this.postAnim(u);
      }
    } else if (act.kind === 'defend') {
      u.defending = true;
      this.say(u.name + ' 摆出防御姿态');
      u.pose = 'idle';
      yield 30;
    } else if (act.kind === 'escape') {
      this.escapeTries++;
      const chance = 0.55 + this.escapeTries * 0.15;
      this.say('逃跑……');
      yield 20;
      if (Math.random() < chance) {
        this.escaped = true;
        AU.se('escape');
      } else {
        this.say('没能逃掉！');
        yield 40;
      }
    }
    u.atb = 0;
    u.waiting = false;
    yield* this.afterDeaths();
    this.acting = null;
  }
  *preAnim(u, pose) {
    if (u.side === 'hero') {
      for (let i = 0; i < 6; i++) {
        u.ox -= 3;
        yield 1;
      }
      u.pose = pose;
      u.poseT = 0;
      if (pose === 'cast') {
        this.addFx('charge', u);
        yield 18;
      } else yield 4;
    } else {
      for (let i = 0; i < 4; i++) {
        u.flash = 3;
        yield 4;
        u.flash = 0;
        yield 3;
      }
    }
  }
  *postAnim(u) {
    if (u.side === 'hero') {
      u.pose = u.hp > 0 ? 'idle' : 'ko';
      while (u.ox < 0) {
        u.ox = Math.min(0, u.ox + 3);
        yield 1;
      }
    }
  }
  *afterDeaths() {
    let any = false;
    for (const e of this.enemies) {
      if (e.hp <= 0 && !e.dying) {
        e.dying = 1;
        any = true;
      }
    }
    if (any) {
      AU.se('die');
      for (let f = 0; f < 24; f++) {
        this.enemies.forEach((e) => {
          if (e.dying && e.alpha > 0) e.alpha = Math.max(0, e.alpha - 1 / 24);
        });
        yield 1;
      }
    }
    for (const h of this.heroes) {
      if (h.hp <= 0) {
        h.pose = 'ko';
        h.atb = 0;
        h.status = {};
        h.buffs = { atk: 0, def: 0 };
      }
    }
  }
  say(text) {
    this.msg = { text, t: 60 };
  }
  // ---------- 计算 ----------
  elemMul(t, el) {
    if (!el) return 1;
    if (t.weak.indexOf(el) >= 0) return 1.5;
    if (t.resist.indexOf(el) >= 0) return 0.5;
    return 1;
  }
  physHit(u, t, power, el, sk) {
    if (Math.random() < 0.05 && !(sk && sk.sure)) {
      this.pop(t, 'Miss', '#ffffff');
      AU.se('miss');
      return;
    }
    const atk = u.atk * (u.buffs.atk > 0 ? u.buffs.atkMul || 1.5 : 1);
    const def = t.def * (t.buffs.def > 0 ? t.buffs.defMul || 1.5 : 1);
    let d = (atk * 2 - def) * (power / 100) * rand(0.85, 1);
    const crit = Math.random() < 0.05;
    if (crit) {
      d *= 1.5;
      AU.se('crit');
    }
    if (t.defending) d *= 0.5;
    d *= this.elemMul(t, el);
    this.damage(t, Math.max(1, Math.round(d)), crit ? '#ffe040' : null);
    if (t.status.sleep && t.hp > 0) {
      delete t.status.sleep;
      this.pop(t, '醒来', '#ffffff', 14);
    }
    if (u.special === 'oath') u.oath = Math.min(100, (u.oath || 0) + 6);
    if (sk && sk.status) this.tryStatus(t, sk.status, sk.chance);
  }
  magHit(u, t, power, el, sk, n, mul) {
    power *= mul || 1;
    const mdf = t.mdf * (t.buffs.def > 0 ? 1 + ((t.buffs.defMul || 1.5) - 1) / 2 : 1);
    let d = (u.mag * 2 - mdf) * (power / 100) * rand(0.9, 1);
    if (t.defending) d *= 0.5;
    d *= this.elemMul(t, el);
    this.damage(t, Math.max(1, Math.round(d)));
    if (sk && sk.status) this.tryStatus(t, sk.status, sk.chance);
  }
  tryStatus(t, st, chance) {
    if (t.hp <= 0 || !st) return;
    if (t.immune && t.immune.indexOf(st) >= 0) return;
    if (t.status[st]) return;
    if (Math.random() < (chance == null ? 1 : chance)) {
      t.status[st] = true;
      if (st === 'sleep') t.sleepT = 420 + Math.floor(Math.random() * 120);
      if (st === 'stone') {
        t.atb = 0;
        if (t.side === 'hero') this.ready = this.ready.filter((r) => r !== t);
      }
      this.pop(t, ST_NAME[st] || st, '#c080ff', 14);
    }
  }
  cure(t, list) {
    let any = false;
    for (const k of list) {
      if (t.status[k]) {
        delete t.status[k];
        any = true;
      }
    }
    return any;
  }
  heal(t, n) {
    n = Math.max(1, Math.round(n));
    t.hp = Math.min(t.mhp, t.hp + n);
    this.pop(t, String(n), '#60ff80');
  }
  applySkill(u, t, sk, n, mul) {
    const p = sk.power || 100;
    switch (sk.type) {
      case 'phys':
        return this.physHit(u, t, p, sk.element, sk);
      case 'mag':
        return this.magHit(u, t, p, sk.element, sk, n, mul);
      case 'heal':
        if (t.hp <= 0) return;
        return this.heal(t, u.mag * (p / 100) * rand(0.9, 1));
      case 'revive':
        if (t.hp > 0) return;
        t.hp = Math.max(1, Math.round(p <= 100 ? (t.mhp * p) / 100 : u.mag * (p / 100)));
        t.pose = 'idle';
        t.atb = 0;
        this.pop(t, '复活', '#60ff80');
        return;
      case 'cure':
        if (t.hp <= 0) return;
        this.cure(t, sk.cures || ['poison', 'silence', 'sleep']);
        this.pop(t, '解除', '#a0e0ff');
        if (sk.power) this.heal(t, u.mag * (p / 100));
        return;
      case 'buff_atk':
        if (t.hp <= 0) return;
        t.buffs.atk = 4;
        t.buffs.atkMul = 1 + (sk.power || 50) / 100;
        this.pop(t, '攻击↑', '#ffb060');
        AU.se('buff');
        return;
      case 'buff_def':
        if (t.hp <= 0) return;
        t.buffs.def = 4;
        t.buffs.defMul = 1 + (sk.power || 50) / 100;
        this.pop(t, '防御↑', '#80c0ff');
        AU.se('buff');
        return;
      default:
        return this.physHit(u, t, p, sk.element, sk);
    }
  }
  applyItem(u, t, it) {
    const e = it.effect || {};
    if (e.damage) {
      let d = e.damage.power * rand(0.9, 1) * this.elemMul(t, e.damage.element);
      this.damage(t, Math.max(1, Math.round(d)));
      return;
    }
    if (e.revive) {
      if (t.hp > 0) return;
      t.hp = Math.max(1, Math.round(t.mhp * e.revive));
      t.pose = 'idle';
      t.atb = 0;
      this.pop(t, '复活', '#60ff80');
      return;
    }
    if (t.hp <= 0) return;
    if (e.hp) this.heal(t, e.hp);
    if (e.hpPct) this.heal(t, t.mhp * e.hpPct);
    if (e.mp) {
      t.mp = Math.min(t.mmp, t.mp + e.mp);
      this.pop(t, 'MP+' + e.mp, '#80c0ff', e.hp ? 14 : 0);
    }
    if (e.cure) {
      this.cure(t, e.cure === true ? Object.keys(ST_NAME) : e.cure);
      if (!e.hp && !e.mp) this.pop(t, '解除', '#a0e0ff');
    }
  }
  damage(t, n, color) {
    t.hp = Math.max(0, t.hp - n);
    if (t.special === 'oath' && t.hp > 0) t.oath = Math.min(100, (t.oath || 0) + Math.ceil((n / t.mhp) * 90));
    this.pop(t, String(n), color || '#ffffff');
    t.flash = 10;
    if (t.side === 'hero' && t.hp > 0) {
      t.pose = 'hurt';
      t.poseT = 16;
    }
    if (t.hp <= 0 && t.side === 'hero') t.pose = 'ko';
    this.game.shake = Math.max(this.game.shake, t.side === 'hero' ? 4 : 2);
  }
  pop(t, text, color, dy) {
    const c = this.center(t);
    this.pops.push({ x: c.x, y: c.y - 6 - (dy || 0), text, color, t: 0 });
  }
  addFx(type, t) {
    if (FX_SE[type] && this.lastSeT !== this.t) {
      this.lastSeT = this.t;
      AU.se(FX_SE[type]);
    }
    const c = this.center(t);
    const f = { type, x: c.x, y: c.y, t: 0, life: 30, parts: [] };
    for (let i = 0; i < 14; i++) f.parts.push({ a: Math.random() * Math.PI * 2, r: Math.random(), s: 0.5 + Math.random() });
    this.fx.push(f);
  }
  // ---------- 结算 ----------
  *victory() {
    this.phase = 'victory';
    this.ready = [];
    AU.playBgm('victory', { fade: 0, restart: true });
    yield 20;
    this.heroes.forEach((h) => {
      if (h.hp > 0) {
        h.pose = 'cast';
        h.poseT = 0;
      }
    });
    let exp = 0, gold = 0;
    const drops = [];
    for (const e of this.enemies) {
      exp += e.src.exp || 0;
      gold += e.src.gold || 0;
      for (const d of e.src.drops || []) if (Math.random() < d[1]) drops.push(d[0]);
    }
    const boost = ST.s.expBoost > 0;
    if (boost) {
      exp *= 2;
      ST.s.expBoost--;
    }
    this.writeBack();
    ST.s.gold += gold;
    ST.s.battles = (ST.s.battles || 0) + 1;
    drops.forEach((id) => ST.addItem(id, 1));
    const game = this.game;
    yield* UI.notice(game, '胜利！\n获得 ' + exp + ' 经验值' + (boost ? '（×2）' : '') + '　' + gold + ' 金币', { y: 60 });
    if (drops.length) {
      const names = {};
      drops.forEach((id) => (names[id] = (names[id] || 0) + 1));
      yield* UI.notice(game, '得到了 ' + Object.keys(names).map((id) => DB.items[id].name + (names[id] > 1 ? '×' + names[id] : '')).join('、') + '！', { y: 60 });
    }
    for (const h of this.heroes) {
      const ups = ST.gainExp(h.ref, exp);
      for (const up of ups) {
        AU.se('levelup');
        let s = DB.heroes[h.id].name + ' 升到了 Lv ' + up.lv + '！';
        if (up.skills.length) s += '\n学会了 ' + up.skills.map((k) => DB.skills[k].name).join('、') + '！';
        yield* UI.notice(game, s, { y: 60 });
      }
    }
    this.finish('win');
  }
  // 返回 true 表示看广告复活、继续战斗
  *defeat() {
    this.phase = 'defeat';
    this.ready = [];
    AU.stopBgm(90);
    yield 40;
    yield* UI.notice(this.game, '全军覆没……', { y: 60 });
    const ADS = require('../systems/ads.js');
    if (ADS.enabled() && !this.revived) {
      const c = yield* UI.choice(this.game, '要看一段广告，让大家重新站起来吗？\n（全员以一半 HP 复活，每场战斗限一次）', ['看广告复活', '放弃']);
      if (c === 0 && (yield* this.adRevive())) return true;
    }
    this.writeBack();
    this.finish('lose');
    return false;
  }
  *adRevive() {
    const game = this.game;
    const ADS = require('../systems/ads.js');
    const CU = require('../ui/curtain.js');
    const star = CU.pickHero();
    yield* CU.scene(game, star, 'sorry');
    const ok = yield ADS.show(game);
    if (!ok) {
      yield* UI.notice(game, '广告未看完，无法复活。');
      return false;
    }
    yield* CU.scene(game, star, 'thanks');
    this.revived = true;
    for (const h of this.heroes) {
      h.hp = Math.max(1, Math.floor(h.mhp * 0.5));
      h.status = {};
      h.buffs = { atk: 0, def: 0 };
      h.pose = 'idle';
      h.poseT = 0;
      h.atb = 0;
      h.waiting = false;
      h.defending = false;
      this.pop(h, '复活', '#60ff80');
    }
    this.queue = [];
    this.ready = [];
    game.flash = { color: '#fff6c0', a: 0.9 };
    AU.se('holy');
    AU.playBgm(this.bgm && AU.has(this.bgm) ? this.bgm : this.boss ? 'boss' : 'battle', { fade: 0, restart: true });
    this.phase = 'main';
    return true;
  }
  *escape() {
    this.phase = 'escape';
    for (let f = 0; f < 30; f++) {
      this.heroes.forEach((h) => {
        if (h.hp > 0) h.ox += 3;
      });
      yield 1;
    }
    this.writeBack();
    this.finish('escape');
  }
  writeBack() {
    for (const h of this.heroes) {
      h.ref.hp = h.hp;
      h.ref.mp = h.mp;
      const keep = {};
      if (h.hp > 0 && h.status.poison) keep.poison = true;
      if (h.hp > 0 && h.status.stone) keep.stone = true;
      h.ref.status = keep;
      h.ref.oath = h.oath || 0;
    }
  }
  finish(r) {
    this.result = r;
    this.done = true;
    this.phase = 'end';
  }
  // ---------- 绘制 ----------
  drawBg(ctx) {
    const W = this.game.W, H = this.game.H;
    const bg = this.bg;
    const conf = {
      field: { sky: ['#4a7be0', '#a8d0f8'], ground: 'grass', g2: 'grass2', horizon: 70 },
      cave: { sky: ['#0c0810', '#2a2030'], ground: 'cave_floor', g2: 'cave_floor', horizon: 64, wall: 'cave_wall' },
      boss: { sky: ['#08020c', '#301038'], ground: 'dark_floor', g2: 'dark_floor', horizon: 64, wall: 'pillar' },
      desert: { sky: ['#e08a50', '#f8d8a0'], ground: 'dune', g2: 'sand', horizon: 70, hill: '#c08850' },
      sea: { sky: ['#3a78d0', '#b8e0f8'], ground: 'water', g2: 'water2', horizon: 70, hill: '#5a7aa8' },
      snow: { sky: ['#8aa0c8', '#e8f0fa'], ground: 'snow', g2: 'ice', horizon: 70, hill: '#b8c8e0' },
      marsh: { sky: ['#5a6a70', '#a8b8a8'], ground: 'swamp', g2: 'grass2', horizon: 70, hill: '#4a6050' },
      ruins: { sky: ['#1a1008', '#4a3420'], ground: 'ruins_floor', g2: 'ruins_floor', horizon: 64, wall: 'mural' },
      library: { sky: ['#100a18', '#2a2038'], ground: 'floor_wood', g2: 'floor_wood', horizon: 64, wall: 'bookshelf' },
      monastery: { sky: ['#0a1020', '#283850'], ground: 'ice', g2: 'floor_stone', horizon: 64, wall: 'stone_wall' },
      tower: { sky: ['#0c0618', '#2a1840'], ground: 'tower_floor', g2: 'star_floor', horizon: 64, wall: 'tower_wall' },
      abyss: { sky: ['#000000', '#200808'], ground: 'ash', g2: 'ash', horizon: 64, wall: 'cave_wall', tint: 'rgba(160,30,20,' },
    }[bg] || { sky: ['#4a7be0', '#a8d0f8'], ground: 'grass', g2: 'grass2', horizon: 70 };
    const g = ctx.createLinearGradient(0, 0, 0, conf.horizon);
    g.addColorStop(0, conf.sky[0]);
    g.addColorStop(1, conf.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, conf.horizon);
    if (conf.wall) {
      for (let x = 0; x < W; x += 16) for (let y = 0; y < conf.horizon; y += 16) ctx.drawImage(G.tile(conf.wall), x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, W, conf.horizon);
    } else {
      // 远山
      ctx.fillStyle = conf.hill || '#5c8a6a';
      for (let x = 0; x < W; x += 2) {
        const h = 14 + Math.sin(x / 37) * 8 + Math.sin(x / 13) * 3;
        ctx.fillRect(x, conf.horizon - h, 2, h);
      }
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.8;
      [[40, 18, 30], [W * 0.5, 12, 40], [W * 0.8, 26, 26]].forEach(([x, y, w]) => {
        ctx.fillRect(Math.round(x), y, w, 5);
        ctx.fillRect(Math.round(x) + 6, y - 3, w - 12, 3);
      });
      ctx.globalAlpha = 1;
    }
    for (let y = conf.horizon; y < H; y += 16)
      for (let x = 0; x < W; x += 16) ctx.drawImage(G.tile((x / 16 + y / 16) % 3 ? conf.ground : conf.g2), x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, conf.horizon, W, 3);
    if (conf.tint) {
      ctx.fillStyle = conf.tint + (0.12 + Math.sin(this.t / 40) * 0.06) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (bg === 'boss') {
      const a = 0.15 + Math.sin(this.t / 30) * 0.08;
      ctx.fillStyle = 'rgba(120,40,160,' + a + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }
  drawWorld(ctx) {
    this.drawBg(ctx);
    // 敌人
    for (const e of this.enemies) {
      if (e.alpha <= 0) continue;
      const x = Math.round(e.x + e.ox), y = Math.round(e.y + e.oy);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 4, y + e.h - 2, e.w - 8, 3);
      ctx.globalAlpha = e.alpha;
      const fl = e.flash > 0 && Math.floor(e.flash / 2) % 2 === 0;
      ctx.drawImage(e.dying ? G.enemy(e.sprite, '#b04080') : fl ? G.enemy(e.sprite, '#ffffff') : e.status.stone ? G.enemy(e.sprite, '#8c8c8c') : G.enemy(e.sprite), x, y);
      if (!e.dying) this.drawStatusFx(ctx, e, x, y);
      if (e.dying) {
        ctx.globalAlpha = e.alpha * e.alpha;
        ctx.drawImage(G.enemy(e.sprite), x, y);
      }
      ctx.globalAlpha = 1;
    }
    // 英雄
    for (const h of this.heroes) {
      let pose = h.pose;
      if (h.hp > 0 && pose === 'idle' && h.hp < h.mhp * 0.25) pose = 'hurt';
      if (h.hp <= 0) pose = 'ko';
      const x = Math.round(h.x + h.ox), y = Math.round(h.y + h.oy);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 4, y + h.h - 2, h.w - 8, 3);
      const fl = h.flash > 0 && Math.floor(h.flash / 2) % 2 === 0;
      const bob = this.activeHero === h && Math.floor(this.t / 15) % 2 ? -1 : 0;
      if (h.status.stone || h.status.sleep) pose = h.status.stone ? 'idle' : 'hurt';
      ctx.drawImage(G.battler(h.battler, pose, fl ? '#ffffff' : h.status.stone ? '#8c8c8c' : null), x, y + bob);
      if (h.hp > 0) this.drawStatusFx(ctx, h, x, y);
      if (h.defending) {
        ctx.strokeStyle = 'rgba(160,200,255,0.7)';
        ctx.strokeRect(x - 2.5, y - 1.5, h.w + 4, h.h + 3);
      }
    }
    this.drawFx(ctx);
  }
  drawStatusFx(ctx, u, x, y) {
    const t = this.t;
    if (u.status.poison) {
      ctx.fillStyle = '#b060ff';
      ctx.fillRect(x + 4 + ((t >> 3) % 12), y - 2 - ((t >> 2) % 4), 2, 2);
    }
    if (u.status.sleep) {
      ctx.fillStyle = '#e0e0ff';
      const k = (t % 60) / 60;
      const zx = x + u.w - 4 + k * 6, zy = y - k * 10;
      ctx.fillRect(Math.round(zx), Math.round(zy), 4, 1);
      ctx.fillRect(Math.round(zx) + 2, Math.round(zy) + 1, 1, 1);
      ctx.fillRect(Math.round(zx) + 1, Math.round(zy) + 2, 1, 1);
      ctx.fillRect(Math.round(zx), Math.round(zy) + 3, 4, 1);
    }
    if (u.status.silence) {
      ctx.fillStyle = '#80d0ff';
      for (let i = 0; i < 3; i++) if (Math.floor(t / 15) % 4 > i) ctx.fillRect(x + u.w / 2 - 4 + i * 3, y - 4, 2, 2);
    }
  }
  drawFx(ctx) {
    for (const f of this.fx) {
      const k = f.t / f.life;
      const x = f.x, y = f.y;
      ctx.globalAlpha = 1 - k * 0.6;
      switch (f.type) {
        case 'slash': {
          ctx.fillStyle = '#ffffff';
          for (let i = -1; i <= 1; i++) {
            const len = Math.min(1, k * 3) * 22;
            for (let j = 0; j < len; j++) ctx.fillRect(Math.round(x - 11 + j + i * 5), Math.round(y - 11 + j), 2, 1);
          }
          break;
        }
        case 'hit': {
          ctx.fillStyle = k < 0.3 ? '#ffffff' : '#ffd040';
          const r = 4 + k * 10;
          f.parts.slice(0, 8).forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a) * r), Math.round(y + Math.sin(p.a) * r), 2, 2));
          break;
        }
        case 'fire': {
          f.parts.forEach((p, i) => {
            ctx.fillStyle = i % 3 === 0 ? '#fff080' : i % 3 === 1 ? '#ff8020' : '#e02010';
            const px = x + Math.cos(p.a) * p.r * 12, py = y + 8 - k * 30 * p.s + Math.sin(p.a) * 4;
            ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
          });
          break;
        }
        case 'ice': {
          f.parts.forEach((p, i) => {
            ctx.fillStyle = i % 2 ? '#e0ffff' : '#60c0ff';
            const px = x + (p.r - 0.5) * 28, py = y - 30 + k * 34 * p.s;
            ctx.fillRect(Math.round(px), Math.round(py), 2, 5);
          });
          break;
        }
        case 'thunder': {
          if (Math.floor(f.t / 3) % 2 === 0) {
            ctx.fillStyle = '#fff060';
            let px = x;
            for (let py = y - 60; py < y + 8; py += 4) {
              px += (Math.random() - 0.5) * 8;
              ctx.fillRect(Math.round(px), py, 3, 4);
            }
          }
          break;
        }
        case 'holy': {
          ctx.strokeStyle = '#fffbd0';
          ctx.beginPath();
          ctx.arc(x, y, 4 + k * 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          f.parts.forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a + k * 3) * 16 * p.r), Math.round(y + Math.sin(p.a + k * 3) * 16 * p.r), 2, 2));
          break;
        }
        case 'heal': {
          f.parts.forEach((p, i) => {
            ctx.fillStyle = i % 2 ? '#a0ffb0' : '#ffffff';
            ctx.fillRect(Math.round(x + (p.r - 0.5) * 22), Math.round(y + 10 - k * 28 * p.s), 2, 2);
          });
          break;
        }
        case 'dark': {
          ctx.fillStyle = '#a040e0';
          const r = 22 * (1 - k);
          f.parts.forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a + k * 6) * r), Math.round(y + Math.sin(p.a + k * 6) * r), 3, 3));
          break;
        }
        case 'charge': {
          ctx.fillStyle = '#ffffff';
          const r = 16 * (1 - k);
          f.parts.slice(0, 8).forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a) * r), Math.round(y + Math.sin(p.a) * r), 2, 2));
          break;
        }
        default: {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  drawUI(ctx) {
    const W = this.game.W, H = this.game.H;
    const lx = Math.max(Math.round(W * 0.38), 168);
    const nx = 86; // 左侧留给指令窗口
    // 敌人名单
    G.win(ctx, 0, PANEL_Y, lx, H - PANEL_Y);
    const names = {};
    const order = [];
    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      if (!names[e.name]) {
        names[e.name] = 0;
        order.push(e.name);
      }
      names[e.name]++;
    });
    order.slice(0, 4).forEach((n, i) => G.text(ctx, n + (names[n] > 1 ? ' ×' + names[n] : ''), nx, PANEL_Y + 8 + i * 17, { size: 11 }));
    if (this.boss) {
      const b = this.enemies.find((e) => e.src.boss && e.hp > 0);
      if (b) G.bar(ctx, nx, H - 10, lx - nx - 10, 3, b.hp / b.mhp, '#e04060');
    }
    // 队伍状态
    G.win(ctx, lx, PANEL_Y, W - lx, H - PANEL_Y);
    const colHP = lx + 64;
    G.text(ctx, 'HP', colHP + 20, PANEL_Y + 4, { size: 8, color: '#a0a8d8' });
    this.heroes.forEach((h, i) => {
      const y = PANEL_Y + (this.heroes.length >= 4 ? 11 : 14) + i * (this.heroes.length >= 4 ? 18 : 22);
      const act = this.activeHero === h;
      const nameCol = h.hp <= 0 ? '#ff6060' : act ? '#ffe680' : '#ffffff';
      G.text(ctx, h.name, lx + 10, y, { size: 11, color: nameCol });
      let tx = lx + 10 + G.measure(ctx, h.name, 11) + 2;
      for (const k in h.status) {
        const tg = ST_TAG[k];
        if (!tg) continue;
        G.text(ctx, tg[0], tx, y + 2, { size: 8, color: tg[1] });
        tx += 9;
      }
      if (h.special === 'oath' && h.hp > 0) {
        const full = h.oath >= 100;
        G.bar(ctx, lx + 10, y + 13, 40, 2, h.oath / 100, full ? (Math.floor(this.t / 6) % 2 ? '#fff' : '#ff9040') : '#d06030');
      }
      const hpCol = h.hp <= 0 ? '#ff6060' : h.hp < h.mhp * 0.25 ? '#ffd040' : '#ffffff';
      G.text(ctx, h.hp + '/' + h.mhp, colHP + 46, y, { size: 11, color: hpCol, align: 'right' });
      G.text(ctx, 'MP ' + h.mp, colHP + 54, y, { size: 10, color: '#a0d0ff' });
      const bx = W - 64, bw = 54;
      const full = h.atb >= 100 && h.hp > 0;
      G.bar(ctx, bx, y + 4, bw, 5, h.hp > 0 ? h.atb / 100 : 0, full ? (Math.floor(this.t / 6) % 2 ? '#ffffff' : '#ffe040') : '#e0c040');
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.strokeRect(bx - 0.5, y + 3.5, bw + 1, 6);
    });
    // 自动战斗按钮
    if (this.phase === 'main' || this.phase === 'intro') {
      const r = this.autoRect();
      const on = !!ST.s.autoBattle;
      G.win(ctx, r.x, r.y, r.w, r.h, on ? { c1: '#2f9a4a', c2: '#0e4a1e', border: Math.floor(this.t / 20) % 2 ? '#ffffff' : '#a0ffa0' } : {});
      G.text(ctx, on ? '自动中' : '自动', r.x + r.w / 2, r.y + 3, { size: 11, align: 'center', color: on ? '#ffffff' : '#d0d4f0' });
    }
    // 行动名称
    if (this.msg) {
      const w = G.measure(ctx, this.msg.text, 12) + 30;
      G.win(ctx, (W - w) / 2, 4, w, 22);
      G.text(ctx, this.msg.text, W / 2, 9, { size: 12, align: 'center' });
    }
    // 伤害数字
    for (const p of this.pops) {
      const k = p.t;
      const bounce = k < 12 ? -Math.sin((k / 12) * Math.PI) * 10 : k < 18 ? -Math.sin(((k - 12) / 6) * Math.PI) * 3 : 0;
      ctx.globalAlpha = k > 45 ? (60 - k) / 15 : 1;
      G.text(ctx, p.text, p.x, p.y + bounce, { size: 12, bold: true, align: 'center', color: p.color });
      ctx.globalAlpha = 1;
    }
  }
}

module.exports = Battle;

};
__mods["js/scenes/map.js"]=function(module,exports,require){
// 地图场景：图块、事件、主角移动、遇敌
const G = require('../core/gfx.js');
const TILES = require('../core/tiles.js');
const MAPS = require('../data/maps.js');
const SCRIPTS = require('../data/scripts.js');
const DB = require('../data/db.js');
const ST = require('../systems/state.js');
const AU = require('../systems/audio.js');

const DX = { up: 0, down: 0, left: -1, right: 1 };
const DY = { up: -1, down: 1, left: 0, right: 0 };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DIRS = ['up', 'down', 'left', 'right'];
// 队长代表色（控制按键高亮用）；DB.heroes[id].color 可覆盖
const HERO_COLOR = { silas: '#4f8cf5', mira: '#f2cf5b', bran: '#e8743c', eileen: '#a874ec' };
function leadColor() {
  const id = ST.s.party[0];
  const d = DB.heroes[id] || {};
  return d.color || HERO_COLOR[id] || '#ffe680';
}
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
const BLOCKING = { npc: 1, chest: 1, save: 1, boulder: 1, switch: 1, block: 1, stele: 1 };

class Mover {
  constructor(x, y, dir) {
    this.x = x;
    this.y = y;
    this.px = x * 16;
    this.py = y * 16;
    this.dir = dir || 'down';
    this.moving = false;
    this.speed = 1;
    this.anim = 0;
  }
  step(dir, speed) {
    this.dir = dir;
    this.x += DX[dir];
    this.y += DY[dir];
    this.moving = true;
    this.speed = speed || 1;
  }
  tick() {
    if (!this.moving) return false;
    const tx = this.x * 16, ty = this.y * 16;
    const sp = this.speed;
    if (this.px < tx) this.px = Math.min(tx, this.px + sp);
    if (this.px > tx) this.px = Math.max(tx, this.px - sp);
    if (this.py < ty) this.py = Math.min(ty, this.py + sp);
    if (this.py > ty) this.py = Math.max(ty, this.py - sp);
    this.anim += sp;
    if (this.px === tx && this.py === ty) {
      this.moving = false;
      return true;
    }
    return false;
  }
  frame() {
    return this.moving ? Math.floor(this.anim / 8) % 2 : 0;
  }
}

class MapScene {
  constructor(game) {
    this.game = game;
    this.kind = 'map';
    this.t = 0;
  }
  load(id, x, y, dir) {
    const def = MAPS[id];
    if (!def) throw new Error('地图不存在: ' + id);
    this.id = id;
    this.def = def;
    this.grid = def.tiles.map((r) => r.split(''));
    this.h = this.grid.length;
    this.w = 0;
    this.grid.forEach((r) => (this.w = Math.max(this.w, r.length)));
    const mods = ST.s.tileMods[id] || {};
    for (const k in mods) {
      const [mx, my] = k.split(',').map(Number);
      if (this.grid[my]) this.grid[my][mx] = mods[k];
    }
    this.computeUnder();
    this.events = (def.events || []).map((ev) => {
      const e = { def: ev, id: ev.id, type: ev.type };
      let bx = ev.x, by = ev.y;
      if (ev.type === 'boulder' && ev.fixedIf && ST.flag(ev.fixedIf)) {
        const sv = (ST.s.boulders || {})[id + ':' + ev.id];
        if (sv) {
          bx = sv[0];
          by = sv[1];
        }
      }
      e.m = new Mover(bx, by, ev.dir || 'down');
      e.home = { x: ev.x, y: ev.y };
      e.wait = 60 + Math.floor(Math.random() * 120);
      return e;
    });
    this.player = new Mover(x, y, dir || 'down');
    this.encSteps = 0;
    this.place = this.placeName(id);
    this.signs = this.computeSigns();
    // 地点横幅：进入新地点时显示约 3 秒（同一区域内进出室内时只显示一次小横幅）
    this.bannerBig = !!(this.place.region && this.place.region !== this.lastRegion);
    this.lastRegion = this.place.region;
    this.banner = def.name ? 200 : 0;
    this.bgm = def.bgm || (/^cave/.test(id) ? 'cave' : /field/.test(id) ? 'field' : 'village');
    if (ST.s.vehicle === 'ship' && !(ST.s.ship && ST.s.ship.map === id)) ST.s.vehicle = null;
    if (ST.s.vehicle === 'ship') ST.s.ship = { map: id, x, y };
    AU.playBgm(this.curBgm());
    this.checkPlates(true);
    const s = ST.s;
    s.map = id;
    s.x = x;
    s.y = y;
    s.dir = this.player.dir;
  }
  // 门头招牌：根据门后房间的功能自动判断（旅店 / 教堂 / 武器防具 / 道具）
  roomKinds(mapId) {
    const T = MAPS[mapId];
    if (!T) return [];
    const kinds = {};
    if (/教堂|圣堂|church/i.test((T.name || '') + mapId)) kinds.church = 1;
    const seen = {};
    const scan = (sid, depth) => {
      const sc = SCRIPTS[sid];
      if (!sc || seen[sid] || depth > 3) return;
      seen[sid] = 1;
      for (const c of sc) {
        if (c[0] === 'inn') kinds.inn = 1;
        else if (c[0] === 'shop') {
          const list = DB.shops[c[1]] || [];
          const gear = list.some((it) => DB.items[it] && ['weapon', 'armor'].indexOf(DB.items[it].type) >= 0);
          kinds[gear ? 'arms' : 'items'] = 1;
        } else if (c[0] === 'goto' || c[0] === 'if' || c[0] === 'ifnot') scan(c[c.length - 1], depth + 1);
        else if (c[0] === 'ifitem') scan(c[3], depth + 1);
        else if (c[0] === 'choice') (c[2] || []).forEach((o) => o[1] && scan(o[1], depth + 1));
      }
    };
    for (const ev of T.events || []) if (ev.script) scan(ev.script, 0);
    return ['inn', 'church', 'arms', 'items'].filter((k) => kinds[k]);
  }
  computeSigns() {
    const out = [];
    if (this.isInterior(this.def)) return out;
    const used = {};
    for (const ev of this.def.events || []) {
      if (ev.type !== 'warp' || !MAPS[ev.to] || !this.isInterior(MAPS[ev.to])) continue;
      const kinds = this.roomKinds(ev.to);
      if (!kinds.length) continue;
      // 门：warp 在门格上，或门在 warp 正上方
      let dx = ev.x, dy = ev.y;
      if (this.grid[dy] && this.grid[dy][dx] !== 'd' && this.grid[dy - 1] && this.grid[dy - 1][dx] === 'd') dy -= 1;
      const wallAt = (x, y) => {
        const t = this.tileAt(x, y);
        return t && t.solid && !t.over && t.key !== 'door' && !used[x + ',' + y];
      };
      const spots = kinds.length === 1 ? [[dx, dy - 1], [dx - 1, dy], [dx + 1, dy]] : [[dx - 1, dy - 1], [dx + 1, dy - 1], [dx - 1, dy], [dx + 1, dy]];
      let ki = 0;
      for (const [x, y] of spots) {
        if (ki >= kinds.length) break;
        if (!wallAt(x, y)) continue;
        used[x + ',' + y] = 1;
        out.push({ x, y, key: 'sign_' + kinds[ki++] });
      }
    }
    return out;
  }
  // 室内小地图归属到所在城镇：晨风村 · 守灯人的家
  isInterior(def) {
    if (!def || def.world || def.region === false) return false;
    if (def.region) return true;
    const h = def.tiles.length, w = def.tiles[0].length;
    return w <= 22 && h <= 14 && !def.encounter && !(def.encounterZones && def.encounterZones.length);
  }
  placeName(id) {
    const def = MAPS[id];
    const name = def.name || '';
    if (def.world) return { region: name || '艾瑟兰', sub: '', full: name || '艾瑟兰' };
    let region = null;
    if (typeof def.region === 'string') region = def.region;
    else if (this.isInterior(def)) {
      for (const ev of def.events || []) {
        const T = MAPS[ev.to];
        const town = T && !T.world && !this.isInterior(T) && !T.encounter && !(T.encounterZones && T.encounterZones.length) && !T.dark;
        if (ev.type === 'warp' && town) {
          region = MAPS[ev.to].name;
          break;
        }
      }
    }
    if (region && region !== name) return { region, sub: name, full: region + ' · ' + name };
    return { region: name, sub: '', full: name };
  }
  curBgm() {
    return ST.s.vehicle === 'ship' && AU.has('sail') ? 'sail' : this.bgm;
  }
  shipPos() {
    const s = ST.s;
    if (!s.ship || s.ship.map !== this.id || !ST.flag('has_ship') || s.vehicle === 'ship') return null;
    return s.ship;
  }
  // 压力板：有巨石（或 player:true 时主角）压着就置 flag
  checkPlates(silent) {
    for (const e of this.events) {
      if (e.type !== 'plate' || !this.active(e) || !e.def.flag) continue;
      const pressed =
        this.events.some((b) => b.type === 'boulder' && this.active(b) && !b.m.moving && b.m.x === e.m.x && b.m.y === e.m.y) ||
        (e.def.player && this.player && this.player.x === e.m.x && this.player.y === e.m.y && !this.player.moving);
      const f = e.def.flag;
      if (pressed && !ST.flag(f)) {
        ST.setFlag(f);
        if (!silent) AU.se('ok');
        const k = '_plate_' + this.id + '_' + e.id;
        if (e.def.script && !ST.flag(k)) {
          ST.setFlag(k);
          this.game.runScript(e.def.script);
        }
      } else if (!pressed && ST.flag(f) && !e.def.latch) ST.setFlag(f, false);
    }
  }
  // 物件型图块（透明底）下面垫的地面
  computeUnder() {
    this.under = {};
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const t = TILES[this.grid[y][x]];
        if (t && t.over) this.under[x + ',' + y] = this.groundNear(x, y);
      }
  }
  groundNear(x, y) {
    for (let r = 1; r <= 3; r++) {
      const cnt = {};
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const t = this.tileAt(x + dx, y + dy);
          if (!t || t.over || t.solid || t.anim) continue;
          if (['door', 'bridge', 'stairs_down', 'stairs_up', 'village', 'cave_entrance', 'city', 'castle', 'tower', 'dock', 'carpet'].indexOf(t.key) >= 0) continue;
          cnt[t.key] = (cnt[t.key] || 0) + (Math.abs(dx) + Math.abs(dy) === 1 ? 3 : 1);
        }
      let best = null, bn = 0;
      for (const k in cnt) if (cnt[k] > bn) { bn = cnt[k]; best = k; }
      if (best) return best;
    }
    return 'grass';
  }
  // ---------- 查询 ----------
  active(e) {
    const d = e.def;
    if (d.showIf && !ST.flag(d.showIf)) return false;
    if (d.hideIf && ST.flag(d.hideIf)) return false;
    if (ST.flag('_hide_' + this.id + '_' + e.id)) return false;
    return true;
  }
  ev(id) {
    return this.events.find((e) => e.id === id);
  }
  tileAt(x, y) {
    if (y < 0 || y >= this.h || x < 0 || x >= this.w) return null;
    return TILES[this.grid[y][x]] || TILES[' '];
  }
  solid(x, y) {
    const t = this.tileAt(x, y);
    return !t || !!t.solid;
  }
  eventsAt(x, y) {
    return this.events.filter((e) => this.active(e) && e.m.x === x && e.m.y === y);
  }
  blocked(x, y, self) {
    if (this.solid(x, y)) return true;
    for (const e of this.events) {
      if (e === self || !BLOCKING[e.type] || !this.active(e)) continue;
      if (e.m.x === x && e.m.y === y) return true;
    }
    if (self && self !== this.player && this.player.x === x && this.player.y === y) return true;
    const sp = this.shipPos();
    if (sp && sp.x === x && sp.y === y) return true;
    return false;
  }
  setTile(x, y, ch) {
    if (!this.grid[y]) return;
    this.grid[y][x] = ch;
    const t = TILES[ch];
    if (t && t.over) this.under[x + ',' + y] = this.under[x + ',' + y] || this.groundNear(x, y);
    const mods = (ST.s.tileMods[this.id] = ST.s.tileMods[this.id] || {});
    mods[x + ',' + y] = ch;
  }
  // ---------- 更新 ----------
  update(inp, free) {
    const game = this.game;
    this.t++;
    if (this.banner > 0 && game.fade < 0.05 && !game.trans) this.banner--;
    inp.showPad = free;
    // NPC
    for (const e of this.events) {
      if (e.type !== 'npc' || !this.active(e)) continue;
      e.m.tick();
      if (e.def.move === 'wander' && free && !e.m.moving && !e.scripted) {
        if (--e.wait <= 0) {
          e.wait = 60 + Math.floor(Math.random() * 150);
          const d = DIRS[Math.floor(Math.random() * 4)];
          const nx = e.m.x + DX[d], ny = e.m.y + DY[d];
          e.m.dir = d;
          if (Math.abs(nx - e.home.x) <= 2 && Math.abs(ny - e.home.y) <= 2 && !this.blocked(nx, ny, e)) e.m.step(d, 0.5);
        }
      }
    }
    for (const e of this.events) {
      if (e.type === 'boulder' && e.m.moving && e.m.tick()) {
        ST.s.boulders = ST.s.boulders || {};
        ST.s.boulders[this.id + ':' + e.id] = [e.m.x, e.m.y];
        this.checkPlates();
      }
    }
    const p = this.player;
    if (p.moving) {
      if (p.tick()) {
        ST.s.x = p.x;
        ST.s.y = p.y;
        ST.s.dir = p.dir;
        if (!this.scriptMove) this.onArrive();
        this.checkPlates();
        if (game.busy || game.ui.length) return; // 刚触发了剧情/传送/战斗，本帧不再接受移动
      }
    }
    if (!free || p.moving) return;
    if (inp.pressed.menu) {
      inp.consume();
      return game.openMenu();
    }
    if (inp.pressed.ad && require('../systems/ads.js').enabled()) {
      inp.consume();
      return game.runTask(require('../ui/adpanel.js').adSupply(game));
    }
    if (inp.pressed.a) {
      inp.consume();
      return this.interact();
    }
    const d = inp.dir();
    if (d) {
      p.dir = d;
      ST.s.dir = d;
      const nx = p.x + DX[d], ny = p.y + DY[d];
      if (ST.s.vehicle === 'ship') return this.sail(d, nx, ny);
      const bo = this.events.find((e) => e.type === 'boulder' && this.active(e) && e.m.x === nx && e.m.y === ny);
      if (bo) {
        if (bo.m.moving) return;
        const bx = nx + DX[d], by = ny + DY[d];
        const bt = this.tileAt(bx, by);
        const hasWarp = this.eventsAt(bx, by).some((e) => e.type === 'warp' || e.type === 'trigger');
        if (bt && !bt.anim && !hasWarp && !this.blocked(bx, by, bo)) {
          bo.m.step(d, 1);
          AU.se('cancel');
          p.step(d, 1);
          if (!ST.flag('_tip_boulder')) {
            ST.setFlag('_tip_boulder');
            game.runTask(game.noticeGen('【机关】巨石可以朝前方推动。\n把它们推到压力板上试试看。', { auto: 200 }));
          }
        }
        return;
      }
      if (!this.blocked(nx, ny, p)) p.step(d, inp.held.b ? 2 : 1);
    }
  }
  sail(d, nx, ny) {
    const p = this.player;
    const t = this.tileAt(nx, ny);
    if (!t) return;
    if (t.key === 'water') {
      p.step(d, 2);
      return;
    }
    // 靠岸下船
    if (!t.solid && !this.blocked(nx, ny, p)) {
      ST.s.ship = { map: this.id, x: p.x, y: p.y };
      ST.s.vehicle = null;
      p.step(d, 1);
      AU.playBgm(this.bgm);
    }
  }
  interact() {
    const p = this.player;
    let fx = p.x + DX[p.dir], fy = p.y + DY[p.dir];
    let list = this.eventsAt(fx, fy).filter((e) => e.type !== 'warp' && e.type !== 'trigger');
    // 隔着柜台说话
    if (!list.length) {
      const t = this.tileAt(fx, fy);
      if (t && t.counter) {
        fx += DX[p.dir];
        fy += DY[p.dir];
        list = this.eventsAt(fx, fy).filter((e) => e.type === 'npc');
      }
    }
    const e = list[0];
    const game = this.game;
    const sp = this.shipPos();
    if (!e && sp && sp.x === p.x + DX[p.dir] && sp.y === p.y + DY[p.dir]) {
      ST.s.vehicle = 'ship';
      ST.s.ship = { map: this.id, x: sp.x, y: sp.y };
      p.step(p.dir, 1);
      AU.se('ok');
      AU.playBgm(this.curBgm());
      if (!ST.flag('_tip_ship')) {
        ST.setFlag('_tip_ship');
        game.runTask(game.noticeGen('【船】在水面上自由航行。\n朝陆地方向前进就能靠岸下船。', { auto: 200 }));
      }
      return;
    }
    if (!e) return;
    if (e.type === 'npc') {
      if (!e.m.moving) e.m.dir = OPP[p.dir];
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'sign') {
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'chest') {
      game.runTask(game.openChest(this, e));
    } else if (e.type === 'save') {
      game.runTask(game.savePoint());
    } else if (e.type === 'switch') {
      const f = e.def.flag;
      if (f) ST.setFlag(f, !ST.flag(f));
      AU.se('cursor');
      game.shake = 4;
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'block') {
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'stele') {
      game.runTask(game.readStele(e));
    }
  }
  onArrive() {
    const p = this.player;
    const game = this.game;
    const evs = this.eventsAt(p.x, p.y);
    for (const e of evs) {
      if (e.type === 'warp') {
        const d = e.def;
        game.runTask(game.warpTo(d.to, d.tx, d.ty, d.dir || p.dir));
        return;
      }
      if (e.type === 'trigger') {
        const key = '_trig_' + this.id + '_' + e.id;
        if (e.def.once && ST.flag(key)) continue;
        if (e.def.once) ST.setFlag(key);
        game.runScript(e.def.script);
        return;
      }
    }
    // 遇敌
    let enc = ST.s.vehicle === 'ship' ? this.def.seaEncounter : this.def.encounter;
    // 分区遇敌：encounterZones: [{ rect:[x1,y1,x2,y2], steps, groups }]，命中区域优先
    if (ST.s.vehicle !== 'ship' && this.def.encounterZones) {
      const z = this.def.encounterZones.find((z) => p.x >= z.rect[0] && p.y >= z.rect[1] && p.x <= z.rect[2] && p.y <= z.rect[3]);
      if (z) enc = z;
    }
    if (enc && enc.groups && enc.groups.length) {
      if (ST.s.repel > 0) {
        ST.s.repel--;
        if (ST.s.repel === 0) game.runTask(game.noticeGen('驱魔香的效果消失了。', { auto: 90 }));
        return;
      }
      // 安全区：Boss 厅地面、存档点 3 格内、map.safe 矩形
      if (this.grid[p.y][p.x] === 'D' && ST.s.vehicle !== 'ship') return;
      for (const e of this.events) {
        if (e.type === 'save' && this.active(e) && Math.abs(e.m.x - p.x) + Math.abs(e.m.y - p.y) <= 3) return;
      }
      for (const r of this.def.safe || []) {
        if (p.x >= r[0] && p.y >= r[1] && p.x <= r[2] && p.y <= r[3]) return;
      }
      this.encSteps++;
      if (this.encSteps > 5 && Math.random() < 1 / (enc.steps || 24)) {
        this.encSteps = 0;
        const g = enc.groups[Math.floor(Math.random() * enc.groups.length)];
        game.runTask(game.encounter(g));
      }
    }
  }
  // ---------- 绘制 ----------
  camera() {
    const W = this.game.W, H = this.game.H;
    const p = this.player;
    const mw = this.w * 16, mh = this.h * 16;
    let cx = p.px + 8 - W / 2, cy = p.py + 8 - H / 2;
    cx = mw <= W ? (mw - W) / 2 : Math.max(0, Math.min(mw - W, cx));
    cy = mh <= H ? (mh - H) / 2 : Math.max(0, Math.min(mh - H, cy));
    return { x: Math.round(cx), y: Math.round(cy) };
  }
  drawWorld(ctx) {
    const W = this.game.W, H = this.game.H;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const cam = this.camera();
    const x0 = Math.max(0, Math.floor(cam.x / 16)), y0 = Math.max(0, Math.floor(cam.y / 16));
    const x1 = Math.min(this.w - 1, Math.floor((cam.x + W) / 16)), y1 = Math.min(this.h - 1, Math.floor((cam.y + H) / 16));
    const af = Math.floor(this.t / 32) % 2;
    for (let y = y0; y <= y1; y++) {
      const row = this.grid[y];
      for (let x = x0; x <= x1; x++) {
        const t = TILES[row[x]] || TILES[' '];
        const key = t.anim ? t.anim[af] : t.key;
        if (t.over) ctx.drawImage(G.tile(this.under[x + ',' + y] || 'grass'), x * 16 - cam.x, y * 16 - cam.y);
        ctx.drawImage(G.tile(key), x * 16 - cam.x, y * 16 - cam.y);
      }
    }
    // 门头招牌
    for (const sg of this.signs || []) {
      if (!G.hasObj(sg.key)) continue;
      const sx = sg.x * 16 - cam.x, sy = sg.y * 16 - cam.y;
      if (sx < -16 || sy < -16 || sx > W || sy > H) continue;
      ctx.drawImage(G.obj(sg.key), sx, sy);
    }
    // 压力板（地面层）
    for (const e of this.events) {
      if (e.type !== 'plate' || !this.active(e)) continue;
      ctx.drawImage(G.obj(e.def.flag && ST.flag(e.def.flag) ? 'plate_on' : 'plate'), e.m.x * 16 - cam.x, e.m.y * 16 - cam.y);
    }
    // 精灵按 y 排序
    const list = [];
    const OBJ = { chest: 1, save: 1, npc: 1, boulder: 1, switch: 1, block: 1, stele: 1 };
    for (const e of this.events) {
      if (!this.active(e)) continue;
      if (OBJ[e.type]) list.push(e);
    }
    const sp = this.shipPos();
    if (sp) list.push({ type: 'ship', m: { px: sp.x * 16, py: sp.y * 16 } });
    list.push({ type: 'player', m: this.player });
    list.sort((a, b) => a.m.py - b.m.py);
    for (const e of list) {
      const sx = Math.round(e.m.px - cam.x), sy = Math.round(e.m.py - cam.y);
      if (sx < -16 || sy < -16 || sx > W || sy > H) continue;
      if (e.type === 'ship' || (e.type === 'player' && ST.s.vehicle === 'ship')) {
        const bob = Math.round(Math.sin(this.t / 12));
        ctx.drawImage(G.obj('ship'), sx, sy + bob);
      } else if (e.type === 'boulder') {
        ctx.drawImage(G.obj(e.def.sprite || 'boulder'), sx, sy);
      } else if (e.type === 'switch') {
        ctx.drawImage(G.obj(e.def.flag && ST.flag(e.def.flag) ? 'switch_on' : 'switch_off'), sx, sy);
      } else if (e.type === 'block') {
        ctx.drawImage(G.obj(e.def.sprite || 'gate'), sx, sy);
      } else if (e.type === 'stele') {
        ctx.drawImage(G.obj('stele'), sx, sy);
        if (Math.floor(this.t / 20) % 3 === 0) {
          ctx.fillStyle = 'rgba(160,200,255,0.8)';
          ctx.fillRect(sx + 4 + ((this.t >> 2) % 8), sy + 2, 1, 1);
        }
      } else if (e.type === 'player') {
        const lead = ST.s.party[0] || 'silas';
        ctx.drawImage(G.char(DB.heroes[lead].sprite || lead, e.m.dir, e.m.frame()), sx, sy - 2);
      } else if (e.type === 'npc') {
        ctx.drawImage(G.char(e.def.sprite, e.m.dir, e.m.frame()), sx, sy - 2);
      } else if (e.type === 'chest') {
        const open = ST.flag('chest_' + e.id);
        ctx.drawImage(G.obj(open ? 'chest_open' : 'chest_closed'), sx, sy);
      } else if (e.type === 'save') {
        const bob = Math.round(Math.sin(this.t / 15) * 1.5);
        ctx.globalAlpha = 0.85 + Math.sin(this.t / 10) * 0.15;
        ctx.drawImage(G.obj('save_point'), sx, sy + bob);
        ctx.globalAlpha = 1;
      }
    }
    if (this.def.dark) {
      const p = this.player;
      const px = p.px + 8 - cam.x, py = p.py + 8 - cam.y;
      const g = ctx.createRadialGradient(px, py, 24, px, py, 170);
      g.addColorStop(0, 'rgba(0,0,12,0)');
      g.addColorStop(1, 'rgba(0,0,12,0.62)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }
  drawUI(ctx) {
    const game = this.game, W = game.W;
    const pl = this.place || { full: this.def.name || '' };
    if (this.banner > 0 && pl.full) {
      const a = Math.min(1, this.banner / 30, (200 - this.banner) / 15);
      ctx.globalAlpha = a;
      if (this.bannerBig) {
        // 新区域：大横幅（区域名 + 子地点）
        const w = Math.max(G.measure(ctx, pl.region, 16), G.measure(ctx, pl.sub || '', 11)) + 60;
        const h = pl.sub ? 40 : 30;
        G.win(ctx, (W - w) / 2, 14, w, h);
        G.text(ctx, pl.region, W / 2, 19, { size: 16, align: 'center', bold: true, color: '#ffe680' });
        if (pl.sub) G.text(ctx, pl.sub, W / 2, 38, { size: 11, align: 'center', color: '#d8dcf4' });
        ctx.fillStyle = '#ffe680';
        ctx.fillRect(W / 2 - 30, 37 + (pl.sub ? 0 : -2), 60, 0.6);
      } else {
        const w = G.measure(ctx, pl.full, 12) + 36;
        G.win(ctx, (W - w) / 2, 14, w, 22);
        G.text(ctx, pl.full, W / 2, 18.5, { size: 12, align: 'center', color: '#ffe680' });
      }
      ctx.globalAlpha = 1;
    }
    const inp = game.input;
    if (!inp.showPad) return;
    // 常驻地点标签（左上角）
    let ly = 4;
    if (pl.full && this.banner <= 0) {
      const w = G.measure(ctx, pl.full, 9) + 14;
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = 'rgba(8,10,40,0.7)';
      G.roundRect(ctx, 4, 4, w, 13, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
      G.text(ctx, pl.full, 11, 6, { size: 9, color: '#f0e8c8' });
      ly = 20;
    }
    if (ST.s.repel > 0) G.text(ctx, '驱魔 ' + ST.s.repel, 8, ly, { size: 9, color: '#c0ffc0' });
    if (ST.s.expBoost > 0) G.text(ctx, '经验×2 剩' + ST.s.expBoost + '场', 8, ly + 12, { size: 9, color: '#ffe080' });
    // 浮动摇杆：按下处为中心
    const pt = inp.padTouch();
    const dir = inp.padDir();
    const base = pt ? pt.origin : inp.pad;
    const R = inp.pad.r;
    const LC = leadColor();
    ctx.globalAlpha = pt ? 0.45 : 0.18;
    ctx.fillStyle = pt ? rgba(LC, 0.35) : '#000';
    ctx.beginPath();
    ctx.arc(base.x, base.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = pt ? 0.9 : 0.35;
    ctx.strokeStyle = pt ? LC : '#fff';
    ctx.lineWidth = pt ? 1.5 : 1;
    ctx.stroke();
    ctx.lineWidth = 1;
    const arrows = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    for (const k in arrows) {
      const [ax, ay] = arrows[k];
      const cx = base.x + ax * R * 0.68, cy = base.y + ay * R * 0.68;
      ctx.globalAlpha = dir === k ? 1 : pt ? 0.55 : 0.3;
      ctx.fillStyle = dir === k ? LC : '#fff';
      ctx.beginPath();
      ctx.moveTo(cx + ax * 5, cy + ay * 5);
      ctx.lineTo(cx - ay * 5 - ax * 2, cy + ax * 5 - ay * 2);
      ctx.lineTo(cx + ay * 5 - ax * 2, cy - ax * 5 - ay * 2);
      ctx.closePath();
      ctx.fill();
    }
    if (pt) {
      let dx = pt.p.x - base.x, dy = pt.p.y - base.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len > R * 0.6) {
        dx = (dx / len) * R * 0.6;
        dy = (dy / len) * R * 0.6;
      }
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = dir ? LC : '#d8dcff';
      ctx.beginPath();
      ctx.arc(base.x + dx, base.y + dy, R * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.5;
      G.text(ctx, '按住左侧任意处滑动', base.x, base.y + R + 3, { size: 8, align: 'center' });
    }
    ctx.globalAlpha = 1;
    const btn = (b, label, held) => {
      ctx.globalAlpha = held ? 0.8 : 0.4;
      ctx.fillStyle = held ? LC : '#000';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = held ? '#fff' : rgba(LC, 0.9);
      ctx.lineWidth = held ? 1.5 : 1;
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.9;
      G.text(ctx, label, b.x, b.y - 6, { size: 11, align: 'center' });
    };
    btn(inp.btnA, '调查', inp.held.a);
    btn(inp.btnB, '跑', inp.held.b);
    // 广告补给礼盒
    if (require('../systems/ads.js').enabled()) require('../ui/adpanel.js').drawGiftButton(ctx, inp.btnAd, this.t, inp.held.ad, require('../systems/ads.js').remaining());
    // 菜单按钮
    const mb = inp.btnMenu;
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = inp.held.menu ? LC : '#000';
    ctx.beginPath();
    ctx.arc(mb.x, mb.y, mb.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff';
    for (let i = -1; i <= 1; i++) ctx.fillRect(mb.x - 7, mb.y + i * 5 - 1, 14, 2);
    ctx.globalAlpha = 1;
  }
}

MapScene.DX = DX;
MapScene.DY = DY;
module.exports = MapScene;

};
__mods["js/scenes/title.js"]=function(module,exports,require){
// 标题画面：清晨日出，四人站在山丘上望向朝阳；Demo 结束 / 片尾也复用这个背景
const G = require('../core/gfx.js');

const HEROES = ['bran', 'eileen', 'mira', 'silas'];
const DAWN = 660; // 夜晚 -> 黎明 的总帧数（约 11 秒）
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a, b, k) {
  const A = hex(a), B = hex(b);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',') + ')';
}
function ease(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
} // 从右到左（面朝左，望向太阳）

class TitleScene {
  constructor(game, mode) {
    this.game = game;
    this.kind = 'title';
    this.mode = mode || 'title';
    this.t = this.mode === 'title' ? 0 : DAWN;
    const W = game.W;
    this.stars = [];
    for (let i = 0; i < 70; i++) this.stars.push({ x: Math.random() * W, y: Math.random() * 80, p: Math.random() * 6.28, s: Math.random() < 0.12 ? 2 : 1 });
    this.clouds = [];
    for (let i = 0; i < 6; i++) this.clouds.push({ x: Math.random() * W, y: 70 + Math.random() * 60, w: 30 + Math.random() * 60, v: 0.03 + Math.random() * 0.05 });
    this.birds = [];
    for (let i = 0; i < 4; i++) this.birds.push({ x: -40 - i * 18 - Math.random() * 20, y: 72 + Math.random() * 26, v: 0.25 + Math.random() * 0.1, p: Math.random() * 6 });
    this.lights = [];
    for (let i = 0; i < 9; i++) this.lights.push({ x: Math.random(), p: Math.random() * 6 });
  }
  // 天亮进度 0(夜) ~ 1(黎明，太阳露出一半)；前 25% 是纯夜晚
  dawn() {
    return ease((this.t - DAWN * 0.25) / (DAWN * 0.75));
  }
  skipIntro() {
    if (this.t < DAWN) this.t = DAWN;
  }
  update(inp) {
    this.t++;
    inp.showPad = false;
    const W = this.game.W;
    for (const c of this.clouds) {
      c.x += c.v;
      if (c.x > W + 40) c.x = -c.w - 20;
    }
    for (const b of this.birds) {
      b.x += b.v;
      if (b.x > W + 30) b.x = -60 - Math.random() * 120;
    }
  }
  // 地形高度函数
  farY(x) {
    return 150 + Math.sin(x / 47) * 7 + Math.sin(x / 19 + 2) * 3;
  }
  midY(x) {
    return 172 + Math.sin(x / 61 + 1) * 9 + Math.sin(x / 23) * 3;
  }
  nearY(x) {
    const W = this.game.W;
    const k = (x - W * 0.45) / (W * 0.2);
    const rise = k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
    return 228 - rise * 44 + Math.sin(x / 13) * 1.2;
  }
  drawWorld(ctx) {
    const W = this.game.W, H = this.game.H, t = this.t;
    const k = this.dawn();
    const sunX = Math.round(W * 0.36);
    // 太阳从地平线下升起，最终停在"露出一半"（圆心落在远山轮廓线上）
    const horizon = this.farY(sunX);
    const sunY = Math.round(horizon + 30 - ease(k) * 30);
    // ---- 天空：深夜蓝 -> 黎明紫粉橙 ----
    const sky = ctx.createLinearGradient(0, 0, 0, 175);
    sky.addColorStop(0, mix('#03030f', '#11142e', k));
    sky.addColorStop(0.32, mix('#080a22', '#33295c', k));
    sky.addColorStop(0.58, mix('#101433', '#93507a', k));
    sky.addColorStop(0.8, mix('#181a40', '#ee9468', k));
    sky.addColorStop(1, mix('#222246', '#ffd39a', k));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // 渐隐的星星
    for (const s of this.stars) {
      // 夜里星星满天，天亮后上方残星、下方隐去
      const fade = (1 - k) * 1 + k * Math.max(0, 1 - s.y / 80);
      ctx.globalAlpha = Math.max(0, fade * (0.5 + Math.sin(t / 30 + s.p) * 0.4));
      ctx.fillStyle = '#fff8e0';
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s);
    }
    ctx.globalAlpha = 1;
    // 太阳光晕
    // 流星（夜里偶尔划过）
    if (k < 0.6) {
      const mk = (t % 200) / 30;
      if (mk < 1) {
        ctx.globalAlpha = 1 - k;
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 14; i++) ctx.fillRect(Math.round(W * 0.8 - mk * 140 - i * 2), Math.round(16 + mk * 40 + i), 1, 1);
        ctx.globalAlpha = 1;
      }
    }
    ctx.globalAlpha = k;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 60 + k * 90);
    glow.addColorStop(0, 'rgba(255,240,190,0.95)');
    glow.addColorStop(0.15, 'rgba(255,200,130,0.55)');
    glow.addColorStop(0.5, 'rgba(255,140,110,0.18)');
    glow.addColorStop(1, 'rgba(255,120,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    // 光柱（缓慢转动）
    ctx.fillStyle = '#fff0c8';
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI + (i + 0.5) * (Math.PI / 7) + Math.sin(t / 400 + i) * 0.03;
      ctx.globalAlpha = (0.05 + 0.025 * Math.sin(t / 90 + i * 1.7)) * ease((k - 0.5) * 2);
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(a - 0.05) * 260, sunY + Math.sin(a - 0.05) * 260);
      ctx.lineTo(sunX + Math.cos(a + 0.05) * 260, sunY + Math.sin(a + 0.05) * 260);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 朝阳本体
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 11, 0, Math.PI * 2);
    ctx.fill();
    // 云（下沿被朝阳染亮）
    for (const c of this.clouds) {
      const x = Math.round(c.x), y = Math.round(c.y);
      const near = Math.max(0, 1 - Math.abs(x + c.w / 2 - sunX) / 220);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = mix('#14122a', '#5a3d70', k);
      ctx.fillRect(x, y, Math.round(c.w), 3);
      ctx.fillRect(x + 6, y - 2, Math.round(c.w * 0.6), 2);
      ctx.globalAlpha = (0.35 + near * 0.5) * k;
      ctx.fillStyle = '#ffb48a';
      ctx.fillRect(x + 2, y + 3, Math.round(c.w - 4), 1);
    }
    ctx.globalAlpha = 1;
    // 远山 + 晨风村剪影
    for (let x = 0; x < W; x++) {
      const y = Math.round(this.farY(x));
      ctx.fillStyle = mix('#120e26', '#5b3f6c', k);
      ctx.fillRect(x, y, 1, H - y);
      ctx.fillStyle = mix('#241c40', Math.abs(x - sunX) < 120 ? '#f2b080' : '#b07a86', k);
      ctx.fillRect(x, y, 1, 1);
    }
    const vx0 = Math.round(W * 0.08);
    const houses = [[0, 9, 7], [11, 12, 9], [26, 8, 6], [37, 10, 8], [51, 7, 6]];
    houses.forEach(([dx, w, h], i) => {
      const x = vx0 + dx;
      const base = Math.round(this.farY(x + w / 2)) + 1;
      ctx.fillStyle = mix('#0c0818', '#3e2a52', k);
      ctx.fillRect(x, base - h, w, h);
      for (let r = 0; r < 4; r++) ctx.fillRect(x - 1 + r, base - h - r - 1, w + 2 - r * 2, 1);
      const L = this.lights[i];
      ctx.fillStyle = Math.sin(t / 40 + L.p) > -0.6 ? '#ffd870' : '#a07040';
      ctx.fillRect(x + Math.floor(w / 2) - 1, base - h + 2, 2, 2);
    });
    // 村中星灯（远处一点暖光）
    const lampX = vx0 + 32, lampY = Math.round(this.farY(lampX)) - 12;
    const lg = ctx.createRadialGradient(lampX, lampY, 1, lampX, lampY, 14);
    lg.addColorStop(0, 'rgba(255,230,160,0.9)');
    lg.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(lampX - 14, lampY - 14, 28, 28);
    ctx.fillStyle = '#3e2a52';
    ctx.fillRect(lampX, lampY + 2, 1, 10);
    ctx.fillStyle = '#fff0b0';
    ctx.fillRect(lampX - 1, lampY, 3, 2);
    // 晨雾
    for (let i = 0; i < 3; i++) {
      const y = 158 + i * 7;
      const off = Math.sin(t / 200 + i) * 20;
      ctx.globalAlpha = (0.1 - i * 0.02) * k;
      ctx.fillStyle = '#ffd8c8';
      ctx.fillRect(Math.round(off - 20), y, W + 40, 5);
    }
    ctx.globalAlpha = 1;
    // 中景丘陵
    for (let x = 0; x < W; x++) {
      const y = Math.round(this.midY(x));
      ctx.fillStyle = mix('#0a0716', '#2c1d3e', k);
      ctx.fillRect(x, y, 1, H - y);
      ctx.fillStyle = mix('#1a1430', '#b06c70', k);
      ctx.fillRect(x, y, 1, 1);
    }
    // 飞鸟（天亮后才出现）
    ctx.fillStyle = '#2a1a36';
    for (const b of k > 0.5 ? this.birds : []) {
      const x = Math.round(b.x), y = Math.round(b.y + Math.sin(b.x / 30 + b.p) * 3);
      const up = Math.floor((t + b.p * 10) / 10) % 2;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillRect(x - 1, y - up, 1, 1);
      ctx.fillRect(x + 1, y - up, 1, 1);
      ctx.fillRect(x - 2, y - 1 + up, 1, 1);
      ctx.fillRect(x + 2, y - 1 + up, 1, 1);
    }
    // 近景山丘（主角们站的地方），朝向太阳的边缘有暖色光
    for (let x = 0; x < W; x++) {
      const y = Math.round(this.nearY(x));
      ctx.fillStyle = '#160e22';
      ctx.fillRect(x, y, 1, H - y);
      ctx.fillStyle = '#ffb27a';
      ctx.globalAlpha = 0.9 * k;
      ctx.fillRect(x, y, 1, 1);
      ctx.globalAlpha = 0.35 * k;
      ctx.fillRect(x, y + 1, 1, 1);
      ctx.globalAlpha = 1;
      // 草叶
      if ((x * 7) % 5 === 0) {
        ctx.fillStyle = '#160e22';
        ctx.fillRect(x, y - 1 - ((x * 13) % 3 === 0 ? 1 : 0), 1, 2);
      }
    }
    // 山丘上的星灯（亮着）
    const tlx = Math.round(W * 0.6);
    const tly = Math.round(this.nearY(tlx + 12));
    const lampGlow = ctx.createRadialGradient(tlx + 12, tly - 40, 2, tlx + 12, tly - 40, 46);
    lampGlow.addColorStop(0, 'rgba(255,232,170,' + (0.55 + Math.sin(t / 25) * 0.08) + ')');
    lampGlow.addColorStop(1, 'rgba(255,232,170,0)');
    ctx.fillStyle = lampGlow;
    ctx.fillRect(tlx - 40, tly - 90, 104, 100);
    if (G.hasObj('title_lamp')) {
      const img = G.obj('title_lamp');
      ctx.drawImage(img, tlx, tly - img.height + 1);
    }
    // 四名主角：逆光剪影 + 暖色轮廓光（面朝左，望向朝阳）
    HEROES.forEach((id, i) => {
      const base = G.battler(id, 'idle');
      const S = 48 / (base.height || 24); // 统一显示高度 48
      const bw = base.width * S, bh = base.height * S;
      const x = Math.round(W * 0.93 - i * 30 - bw / 2);
      const gy = Math.round(this.nearY(x + bw / 2));
      const y = gy - bh + 3 + (i % 2);
      const bob = Math.round(Math.sin(t / 50 + i) * 0.6);
      // 轮廓光随天亮出现
      ctx.globalAlpha = k;
      ctx.drawImage(G.battler(id, 'idle', '#ffc58e'), x - 2, y + bob, bw, bh);
      ctx.drawImage(G.battler(id, 'idle', '#ffe2b8'), x - 1, y - 1 + bob, bw, bh);
      ctx.globalAlpha = 1;
      ctx.drawImage(G.battler(id, 'idle', '#1c1128'), x, y + bob, bw, bh);
      // 微弱的衣物色彩，让人物不至于全黑
      ctx.globalAlpha = 0.28 * k;
      ctx.drawImage(base, x, y + bob, bw, bh);
      ctx.globalAlpha = 1;
    });
    // 暗角：四周昏暗，朝阳附近明亮
    const vg = ctx.createRadialGradient(sunX, sunY - 20, 50, sunX, sunY - 20, W * 0.78);
    vg.addColorStop(0, 'rgba(10,4,24,0)');
    vg.addColorStop(0.55, 'rgba(10,4,24,' + (0.25 + (1 - k) * 0.25) + ')');
    vg.addColorStop(1, 'rgba(8,3,20,' + (0.72 + (1 - k) * 0.2) + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    // 片尾时整体更亮一点（天亮了）
    if (this.mode !== 'title') {
      ctx.fillStyle = 'rgba(255,220,180,' + Math.min(0.18, t / 2000) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }
  drawUI(ctx) {
    const W = this.game.W, H = this.game.H;
    if (this.mode === 'credits') return;
    if (this.mode === 'end') {
      G.text(ctx, '星灯再次点亮了。', W / 2, 40, { size: 14, align: 'center', color: '#ffe680' });
      G.text(ctx, '—— 未完待续 ——', W / 2, 66, { size: 18, align: 'center', bold: true });
      if (Math.floor(this.t / 30) % 2) G.text(ctx, '点击屏幕返回标题', W / 2, H - 16, { size: 10, align: 'center', color: '#e0d0e8' });
      return;
    }
    const a = Math.max(0, Math.min(1, (this.t - DAWN * 0.3) / 120));
    if (a <= 0) return;
    ctx.globalAlpha = a;
    const y = 24 + Math.sin(this.t / 50) * 1.5;
    // 标题：暖金色，带深色描边
    ctx.font = G.font(32, true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(60,20,50,0.85)';
    ctx.strokeText('晨灯物语', W / 2, y);
    const tg = ctx.createLinearGradient(0, y, 0, y + 32);
    tg.addColorStop(0, '#fffbe6');
    tg.addColorStop(0.55, '#ffd27a');
    tg.addColorStop(1, '#f09a5a');
    ctx.fillStyle = tg;
    ctx.fillText('晨灯物语', W / 2, y);
    ctx.lineWidth = 1;
    G.text(ctx, 'MORNING  LANTERN  TALE', W / 2, y + 40, { size: 9, align: 'center', color: '#ffe0c8' });
    ctx.globalAlpha = 1;
    G.text(ctx, 'v0.9', W - 6, H - 12, { size: 8, align: 'right', color: '#a08aa8' });
  }
}

module.exports = TitleScene;

};
__mods["js/systems/ads.js"]=function(module,exports,require){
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

};
__mods["js/systems/audio.js"]=function(module,exports,require){
// 音频：BGM（循环、淡入淡出）+ 音效。优先 WebAudio，不支持时 BGM 回退到 InnerAudioContext + 临时 WAV 文件。
const SY = require('./synth.js');
let MUSIC = {};
try {
  MUSIC = require('../data/music.js');
} catch (e) {
  console.warn('music.js 未就绪');
}

const SR = 22050;
const SETTINGS_KEY = 'starlantern_settings';

const SFX = {
  cursor: { wave: 'square', duty: 0.25, f0: 1200, f1: 1200, dur: 0.035, vol: 0.08 },
  ok: { wave: 'square', duty: 0.25, f0: 880, f1: 1760, dur: 0.07, vol: 0.1 },
  cancel: { wave: 'square', duty: 0.25, f0: 700, f1: 350, dur: 0.07, vol: 0.1 },
  bad: { wave: 'square', duty: 0.5, f0: 140, f1: 110, dur: 0.14, vol: 0.12 },
  text0: { wave: 'square', duty: 0.5, f0: 560, f1: 540, dur: 0.022, vol: 0.045 },
  text1: { wave: 'square', duty: 0.5, f0: 760, f1: 740, dur: 0.022, vol: 0.04 },
  text2: { wave: 'square', duty: 0.5, f0: 400, f1: 380, dur: 0.026, vol: 0.05 },
  text3: { wave: 'triangle', f0: 300, f1: 280, dur: 0.03, vol: 0.09 },
  hit: { wave: 'noise', f0: 1, f1: 1, dur: 0.12, decay: 28, vol: 0.32 },
  crit: { wave: 'noise', f0: 1, f1: 1, dur: 0.22, decay: 14, vol: 0.4 },
  slash: { wave: 'noise', f0: 1, f1: 1, dur: 0.1, decay: 35, vol: 0.25 },
  miss: { wave: 'sine', f0: 900, f1: 350, dur: 0.12, vol: 0.12 },
  magic: { wave: 'triangle', f0: 300, f1: 1500, dur: 0.32, curve: 0.6, vol: 0.18 },
  fire: { wave: 'noise', f0: 1, f1: 1, dur: 0.45, decay: 6, vol: 0.25 },
  ice: { wave: 'square', duty: 0.125, f0: 2400, f1: 1800, dur: 0.3, vol: 0.06 },
  thunder: { wave: 'noise', f0: 1, f1: 1, dur: 0.55, decay: 4.5, vol: 0.38 },
  dark: { wave: 'saw', f0: 220, f1: 70, dur: 0.45, vol: 0.12 },
  holy: { track: { bpm: 480, channels: [{ inst: 'bell', notes: 'E6:1 G#6:1 B6:1 E7:4' }] } },
  heal: { track: { bpm: 420, channels: [{ inst: 'bell', notes: 'C6:1 E6:1 G6:1 C7:4' }] } },
  buff: { track: { bpm: 360, channels: [{ inst: 'lead2', notes: 'G5:1 C6:1 G6:3' }] } },
  die: { wave: 'square', duty: 0.5, f0: 500, f1: 50, dur: 0.35, vol: 0.12 },
  escape: { wave: 'square', duty: 0.25, f0: 300, f1: 1400, dur: 0.28, vol: 0.1 },
  encounter: { track: { bpm: 600, channels: [{ inst: 'lead2', notes: 'C5:1 E5:1 G5:1 C6:1 E5:1 G5:1 C6:1 E6:1 G5:1 C6:1 E6:1 G6:3' }] } },
  chest: { track: { bpm: 360, channels: [{ inst: 'bell', notes: 'G5:1 C6:1 E6:4' }] } },
  save: { track: { bpm: 200, channels: [{ inst: 'bell', notes: 'E6:2 G6:2 C7:6' }] } },
  levelup: { track: { bpm: 300, channels: [{ inst: 'lead', notes: 'C5:2 E5:2 G5:2 C6:2 R:1 G5:1 C6:6' }, { inst: 'pad', notes: 'C4+E4:8 E4+G4:8' }] } },
  // ---- 开箱 ----
  drumroll: { track: { bpm: 520, channels: [{ inst: 'drums', notes: 'S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1', vol: 0.7 }, { inst: 'sbass', notes: 'C2:4 C#2:4 D2:4 D#2:4 E2:4 F2:4', vol: 0.8 }] } },
  burst: { track: { bpm: 480, channels: [{ inst: 'drums', notes: 'K+C:6 K:2', vol: 1.2 }, { inst: 'lead2', notes: 'C4:1 G4:1 C5:1 G5:1 C6:4' }] } },
  chestland: { track: { bpm: 600, channels: [{ inst: 'drums', notes: 'K+T:3' }] } },
  jingle_common: { track: { bpm: 380, channels: [{ inst: 'bell', notes: 'C6:2 E6:2 G6:6' }, { inst: 'pad', notes: 'C4+E4+G4:10' }] } },
  jingle_rare: { track: { bpm: 380, channels: [{ inst: 'lead', notes: 'G5:1 B5:1 D6:1 G6:2 F#6:1 G6:1 B6:6' }, { inst: 'bell', notes: 'G6:2 D6:2 G6:2 B6:7' }, { inst: 'pad', notes: 'G4+B4+D5:13' }] } },
  jingle_epic: { track: { bpm: 360, channels: [{ inst: 'lead', notes: 'C6:1 E6:1 G6:1 C7:2 G6:1 C7:1 E7:1 D7:1 C7:7' }, { inst: 'bell', notes: 'C7:2 G6:2 E7:2 C7:2 G7:8' }, { inst: 'strings', notes: 'C5+E5+G5:8 F5+A5+C6:4 E5+G5+C6:4' }, { inst: 'drums', notes: 'K+C:4 S:1 S:1 S:1 S:1 K+C:6' }] } },
  // ---- 搞笑过场 ----
  boing: { wave: 'square', duty: 0.5, f0: 160, f1: 620, dur: 0.28, curve: 0.5, vol: 0.12 },
  bonk: { track: { bpm: 600, channels: [{ inst: 'drums', notes: 'K+T:3', vol: 1.3 }, { inst: 'bell', notes: 'E5:1 C5:3' }] } },
  whoosh: { wave: 'noise', f0: 1, f1: 1, dur: 0.35, decay: 7, vol: 0.22 },
  skid: { wave: 'noise', f0: 1, f1: 1, dur: 0.3, decay: 9, vol: 0.18 },
  pop: { wave: 'sine', f0: 500, f1: 1200, dur: 0.08, vol: 0.15 },
  dash: { wave: 'square', duty: 0.25, f0: 300, f1: 900, dur: 0.18, vol: 0.08 },
  coin: { wave: 'square', duty: 0.25, f0: 1800, f1: 2600, dur: 0.06, vol: 0.06 },
  item: { track: { bpm: 420, channels: [{ inst: 'pluck', notes: 'E6:1 C6:1 G6:3' }] } },
};

const A = {
  ctx: null,
  mode: 'none',
  cache: {},
  cur: null,
  curName: null,
  settings: { bgm: true, se: true, textSpeed: 1 },
  fadeList: [],
  lastText: 0,
};

function loadSettings() {
  try {
    const raw = wx.getStorageSync(SETTINGS_KEY);
    if (raw) Object.assign(A.settings, typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch (e) {}
}

A.saveSettings = function () {
  try {
    wx.setStorageSync(SETTINGS_KEY, JSON.stringify(A.settings));
  } catch (e) {}
};

A.init = function () {
  loadSettings();
  try {
    if (wx.createWebAudioContext) {
      A.ctx = wx.createWebAudioContext();
      A.mode = 'web';
    } else if (wx.createInnerAudioContext && wx.getFileSystemManager) {
      A.mode = 'inner';
    }
  } catch (e) {
    console.warn('audio init failed', e);
    A.mode = 'none';
  }
  // 首次触摸时恢复音频（iOS / 浏览器自动播放限制）
  const resume = () => {
    if (A.ctx && A.ctx.resume && A.ctx.state !== 'running') A.ctx.resume();
  };
  try {
    wx.onTouchStart(resume);
    if (wx.onKeyDown) wx.onKeyDown(resume);
    if (wx.onShow) wx.onShow(() => {
      resume();
      if (A.mode === 'inner' && A.cur && A.cur.inner) A.cur.inner.play();
    });
  } catch (e) {}
};

const MAX_MUSIC_CACHE = 6;
let lru = [];
function touch(key) {
  lru = lru.filter((k) => k !== key);
  lru.push(key);
  while (lru.length > MAX_MUSIC_CACHE) {
    const old = lru.shift();
    if (A.cur && 'm:' + A.cur.name === old) {
      lru.unshift(old);
      break;
    }
    delete A.cache[old];
  }
}
function pcmOf(name, isSfx) {
  const key = (isSfx ? 's:' : 'm:') + name;
  if (!isSfx) touch(key);
  if (A.cache[key]) return A.cache[key];
  const def = isSfx ? SFX[name] : MUSIC[name];
  if (!def) return null;
  const pcm = isSfx ? SY.renderSfx(def, SR) : SY.render(def, SR);
  A.cache[key] = { pcm, buffer: null, file: null };
  return A.cache[key];
}

function bufferOf(entry) {
  if (entry.buffer) return entry.buffer;
  const d = entry.pcm.data;
  const b = A.ctx.createBuffer(1, d.length, SR);
  if (b.copyToChannel) b.copyToChannel(d, 0);
  else b.getChannelData(0).set(d);
  entry.buffer = b;
  entry.pcm = { sr: entry.pcm.sr, loopEnd: entry.pcm.loopEnd, data: null }; // 释放 PCM，只保留 AudioBuffer
  return b;
}

function fileOf(name, entry) {
  if (entry.file) return entry.file;
  const fs = wx.getFileSystemManager();
  const p = wx.env.USER_DATA_PATH + '/bgm_' + name + '.wav';
  fs.writeFileSync(p, SY.toWav(entry.pcm));
  entry.file = p;
  entry.pcm = { sr: entry.pcm.sr, data: null };
  return p;
}

// 后台预渲染（标题画面空闲时调用）
A.warm = function (names) {
  const list = (names || Object.keys(MUSIC)).slice();
  const next = () => {
    const n = list.shift();
    if (!n) return;
    try {
      const e = pcmOf(n, false);
      if (e && A.mode === 'web') bufferOf(e);
    } catch (err) {
      console.warn('warm', n, err);
    }
    setTimeout(next, 40);
  };
  setTimeout(next, 200);
};

function stopCur(fadeFrames) {
  const c = A.cur;
  if (!c) return;
  A.cur = null;
  if (c.inner) {
    try {
      c.inner.stop();
      c.inner.destroy();
    } catch (e) {}
    return;
  }
  if (!fadeFrames) {
    try {
      c.src.stop();
    } catch (e) {}
    return;
  }
  A.fadeList.push({ c, t: fadeFrames, n: fadeFrames, from: c.gain.gain.value });
}

A.playBgm = function (name, opts) {
  opts = opts || {};
  if (name === A.curName && A.cur && !opts.restart) return;
  stopCur(opts.fade == null ? 20 : opts.fade);
  A.curName = name;
  if (!name || !A.settings.bgm || A.mode === 'none' || !MUSIC[name]) return;
  try {
    const e = pcmOf(name, false);
    if (!e) return;
    const loop = MUSIC[name].loop !== false;
    if (A.mode === 'web') {
      const src = A.ctx.createBufferSource();
      src.buffer = bufferOf(e);
      src.loop = loop;
      const gain = A.ctx.createGain();
      gain.gain.value = 0.9;
      src.connect(gain);
      gain.connect(A.ctx.destination);
      src.start(0);
      A.cur = { src, gain, name };
    } else if (A.mode === 'inner') {
      const ia = wx.createInnerAudioContext();
      ia.src = fileOf(name, e);
      ia.loop = loop;
      ia.volume = 0.9;
      ia.play();
      A.cur = { inner: ia, name };
    }
  } catch (err) {
    console.warn('bgm', name, err);
  }
};

A.stopBgm = function (fade) {
  stopCur(fade == null ? 30 : fade);
  A.curName = null;
};

// 角色拟人声：phrase = 'sorry' | 'thanks' | 'yay'
const VOICE_PITCH = { silas: 1.0, mira: 1.35, bran: 0.62, eileen: 1.18 };
const PHRASES = {
  // "对不起~"：嘟-布-奇～（先降后摇摆上扬，带点委屈）
  sorry: (b) => [
    { f0: b * 1.3, f1: b * 1.1, d: 0.13, v: 'o' },
    { f0: b * 1.05, f1: b * 0.9, d: 0.12, v: 'u' },
    { f0: b * 1.2, f1: b * 0.85, d: 0.18, v: 'i' },
    { f0: b * 0.9, f1: b * 1.25, d: 0.32, v: 'i' },
  ],
  // "谢谢您！"：嘻-嘻-嗯～（欢快上扬）
  thanks: (b) => [
    { f0: b * 1.1, f1: b * 1.25, d: 0.1, v: 'e' },
    { f0: b * 1.25, f1: b * 1.4, d: 0.1, v: 'e' },
    { f0: b * 1.3, f1: b * 1.9, d: 0.34, v: 'i' },
  ],
  yay: (b) => [
    { f0: b * 1.2, f1: b * 1.6, d: 0.12, v: 'a' },
    { f0: b * 1.6, f1: b * 2.1, d: 0.26, v: 'a' },
  ],
};
// 真人语音文件：audio/voice/<角色>_<短语>.wav（由 Gemini 生成），没有文件时退回合成声
const voiceFiles = {};
function playVoiceFile(heroId, phrase) {
  if (!wx.createInnerAudioContext) return false;
  const key = heroId + '_' + phrase;
  if (voiceFiles[key] === false) return false;
  try {
    let ia = voiceFiles[key];
    if (!ia) {
      ia = wx.createInnerAudioContext();
      ia.src = 'audio/voice/' + key + '.wav';
      ia.volume = 1;
      if (ia.onError) ia.onError(() => (voiceFiles[key] = false));
      voiceFiles[key] = ia;
    }
    if (ia.stop) ia.stop();
    ia.play();
    return true;
  } catch (e) {
    voiceFiles[key] = false;
    return false;
  }
}
// 日语模糊音的音节与语调（b 为角色基础音高）
const MUMBLE = {
  // ご・め・ん・な・さ・い～：低起、升高、结尾拖长撒娇地先降后扬
  sorry: (b) => [
    { c: 'g', v: 'o', f0: b * 0.95, f1: b * 1.0, d: 0.07 },
    { c: 'm', v: 'e', f0: b * 1.3, f1: b * 1.32, d: 0.07 },
    { c: 'n', v: 'a', f0: b * 1.32, f1: b * 1.3, d: 0.06 },
    { c: 's', v: 'a', f0: b * 1.3, f1: b * 1.2, d: 0.07 },
    { c: '', v: 'i', f0: b * 1.15, f1: b * 0.95, d: 0.12 },
    { c: '', v: 'i', f0: b * 0.95, f1: b * 1.3, d: 0.2 },
  ],
  // あ・り・が・と・う！：a 低起，后面升高，结尾弹跳上扬
  thanks: (b) => [
    { c: '', v: 'a', f0: b * 1.0, f1: b * 1.05, d: 0.07 },
    { c: 'r', v: 'i', f0: b * 1.35, f1: b * 1.38, d: 0.06 },
    { c: 'g', v: 'a', f0: b * 1.38, f1: b * 1.36, d: 0.07 },
    { c: 't', v: 'o', f0: b * 1.36, f1: b * 1.3, d: 0.08 },
    { c: '', v: 'u', f0: b * 1.3, f1: b * 1.75, d: 0.16 },
  ],
};
A.voiceMode = 'mumble'; // 'mumble' = 合成日语模糊音；'file' = audio/voice 下的语音文件
A.voice = function (heroId, phrase) {
  if (!A.settings.se) return;
  if (A.voiceMode === 'mumble' && MUMBLE[phrase] && A.mode === 'web') {
    const key = 'm:' + heroId + ':' + phrase;
    try {
      if (!A.cache[key]) {
        const base = 300 * (VOICE_PITCH[heroId] || 1);
        A.cache[key] = { pcm: SY.renderMumble(MUMBLE[phrase](base), SR, { vib: 8 + (VOICE_PITCH[heroId] || 1) * 3 }), buffer: null };
      }
      const src = A.ctx.createBufferSource();
      src.buffer = bufferOf(A.cache[key]);
      src.connect(A.ctx.destination);
      src.start(0);
      return;
    } catch (e) {}
  }
  if (!A.settings.se) return;
  if (A.voiceMode === 'file' && PHRASES[phrase] && phrase !== 'yay' && playVoiceFile(heroId, phrase)) return;
  if (A.mode !== 'web') return;
  const key = 'v:' + heroId + ':' + phrase;
  try {
    if (!A.cache[key]) {
      const base = 330 * (VOICE_PITCH[heroId] || 1);
      const pcm = SY.renderVoice(PHRASES[phrase](base), SR, { vib: 9 + (VOICE_PITCH[heroId] || 1) * 3 });
      A.cache[key] = { pcm, buffer: null };
    }
    const src = A.ctx.createBufferSource();
    src.buffer = bufferOf(A.cache[key]);
    src.connect(A.ctx.destination);
    src.start(0);
  } catch (e) {}
};
// 背景音乐变速（开箱时越来越快）
A.setRate = function (r) {
  try {
    if (A.cur && A.cur.src && A.cur.src.playbackRate) A.cur.src.playbackRate.value = r;
  } catch (e) {}
};
A.se = function (name) {
  if (!A.settings.se || A.mode !== 'web' || !SFX[name]) return;
  try {
    const e = pcmOf(name, true);
    const src = A.ctx.createBufferSource();
    src.buffer = bufferOf(e);
    src.connect(A.ctx.destination);
    src.start(0);
  } catch (err) {}
};

// 对话打字声：按说话人决定音色，限频
A.textBlip = function (voice) {
  const now = Date.now();
  if (now - A.lastText < 45) return;
  A.lastText = now;
  A.se('text' + (voice || 0));
};

A.update = function () {
  for (const f of A.fadeList) {
    f.t--;
    try {
      f.c.gain.gain.value = Math.max(0, (f.from * f.t) / f.n);
      if (f.t <= 0) f.c.src.stop();
    } catch (e) {}
  }
  A.fadeList = A.fadeList.filter((f) => f.t > 0);
};

A.applySettings = function () {
  A.saveSettings();
  if (!A.settings.bgm) {
    const n = A.curName;
    stopCur(0);
    A.curName = n;
  } else if (A.curName && !A.cur) {
    const n = A.curName;
    A.curName = null;
    A.playBgm(n);
  }
};

A.has = (name) => !!MUSIC[name];
A.SFX = SFX;
module.exports = A;

};
__mods["js/systems/script.js"]=function(module,exports,require){
// 剧情脚本解释器（指令见 docs/DATA_SPEC.md）
const SCRIPTS = require('../data/scripts.js');
const DB = require('../data/db.js');
const ST = require('./state.js');
const UI = require('../ui/ui.js');
const MENU = require('../ui/menu.js');
const AU = require('./audio.js');

const ABORT = { abort: true };

function* moveAlong(game, id, path) {
  const ms = game.mapScene;
  const obj = id === 'player' ? ms.player : ms.ev(id) && ms.ev(id).m;
  if (!obj) return;
  const ev = id === 'player' ? null : ms.ev(id);
  if (ev) ev.scripted = true;
  ms.scriptMove = id === 'player';
  const map = { U: 'up', D: 'down', L: 'left', R: 'right' };
  for (const ch of String(path).toUpperCase()) {
    const d = map[ch];
    if (!d) continue;
    obj.step(d, 1);
    while (obj.moving) yield 1;
  }
  if (id === 'player') {
    ST.s.x = obj.x;
    ST.s.y = obj.y;
    ST.s.dir = obj.dir;
  }
  ms.scriptMove = false;
  if (ev) ev.scripted = false;
}

function* run(game, id, depth) {
  depth = depth || 0;
  if (depth > 40) {
    console.warn('脚本嵌套过深', id);
    return;
  }
  const cmds = SCRIPTS[id];
  if (!cmds) {
    console.warn('脚本不存在', id);
    return;
  }
  for (let pc = 0; pc < cmds.length; pc++) {
    const c = cmds[pc];
    const op = c[0];
    switch (op) {
      case 'say':
        yield* UI.say(game, c[1], c[2]);
        break;
      case 'if':
        if (ST.flag(c[1])) return yield* run(game, c[2], depth + 1);
        break;
      case 'ifnot':
        if (!ST.flag(c[1])) return yield* run(game, c[2], depth + 1);
        break;
      case 'ifitem':
        // ['ifitem', itemId, 数量, scriptId]：持有数量 >= 数量 时跳转
        if (ST.count(c[1]) >= (c[2] || 1)) return yield* run(game, c[3], depth + 1);
        break;
      case 'ifgold':
        if (ST.s.gold >= c[1]) return yield* run(game, c[2], depth + 1);
        break;
      case 'goto':
        return yield* run(game, c[1], depth + 1);
      case 'choice': {
        const opts = c[2] || [];
        const i = yield* UI.choice(game, c[1], opts.map((o) => o[0]));
        const tgt = opts[i] && opts[i][1];
        if (tgt) return yield* run(game, tgt, depth + 1);
        return;
      }
      case 'set':
        ST.setFlag(c[1], true);
        break;
      case 'unset':
        ST.setFlag(c[1], false);
        break;
      case 'item': {
        const it = DB.items[c[1]];
        const n = c[2] == null ? 1 : c[2];
        if (!it) break;
        ST.addItem(c[1], n);
        if (n > 0) AU.se('item');
        if (!c[3]) yield* UI.notice(game, (n >= 0 ? '获得了 ' : '失去了 ') + it.name + (Math.abs(n) > 1 ? ' ×' + Math.abs(n) : '') + (n >= 0 ? '！' : '。'));
        break;
      }
      case 'gold':
        ST.s.gold = Math.max(0, ST.s.gold + c[1]);
        if (!c[2]) yield* UI.notice(game, (c[1] >= 0 ? '获得了 ' : '支付了 ') + Math.abs(c[1]) + ' 金币。');
        break;
      case 'join':
        ST.join(c[1]);
        AU.se('levelup');
        yield* UI.notice(game, DB.heroes[c[1]].name + ' 加入了队伍！');
        break;
      case 'leave':
        ST.leave(c[1]);
        break;
      case 'heal':
        ST.healAll();
        break;
      case 'inn': {
        const price = c[1] || 0;
        const ok = yield* UI.confirm(game, '住宿一晚 ' + price + ' 金币，要休息吗？');
        if (!ok) break;
        if (ST.s.gold < price) {
          yield* UI.notice(game, '金币不够……');
          break;
        }
        ST.s.gold -= price;
        yield* game.fadeOut(30);
        ST.healAll();
        AU.stopBgm(0);
        AU.se('save');
        yield 70;
        AU.playBgm(game.mapScene.bgm, { restart: true, fade: 0 });
        yield* game.fadeIn(30);
        yield* UI.notice(game, '好好休息了一晚，HP/MP 全部恢复了！', { auto: 120 });
        break;
      }
      case 'shop':
        yield* MENU.shop(game, c[1]);
        break;
      case 'battle': {
        const r = yield* game.battleGen(c[1], { noEscape: true });
        if (r === 'lose') {
          if (c[2]) {
            ST.healAll();
            return yield* run(game, c[2], depth + 1);
          }
          yield* game.gameOver();
          return ABORT;
        }
        break;
      }
      case 'warp':
        yield* game.warpTo(c[1], c[2], c[3], c[4]);
        break;
      case 'face': {
        const ms = game.mapScene;
        if (c[1] === 'player') ms.player.dir = c[2];
        else if (ms.ev(c[1])) ms.ev(c[1]).m.dir = c[2];
        break;
      }
      case 'move':
        yield* moveAlong(game, c[1], c[2]);
        break;
      case 'show':
        ST.setFlag('_hide_' + game.mapScene.id + '_' + c[1], false);
        break;
      case 'hide':
        ST.setFlag('_hide_' + game.mapScene.id + '_' + c[1], true);
        break;
      case 'wait':
        yield c[1] || 30;
        break;
      case 'shake':
        game.shake = c[1] || 20;
        yield c[1] || 20;
        break;
      case 'flash':
        game.flash = { color: c[1] || '#ffffff', a: 1 };
        yield 10;
        break;
      case 'fadeout':
        yield* game.fadeOut(c[1] || 30);
        break;
      case 'fadein':
        yield* game.fadeIn(c[1] || 30);
        break;
      case 'tile':
        game.mapScene.setTile(c[1], c[2], c[3]);
        break;
      case 'bgm':
        if (c[1]) AU.playBgm(c[1]);
        else AU.stopBgm(c[2] || 30);
        break;
      case 'se':
        AU.se(c[1]);
        break;
      case 'chapter':
        ST.s.chapter = c[1];
        yield* game.chapterCard(c[1], c[2]);
        break;
      case 'forge':
        yield* MENU.forge(game);
        break;
      case 'learn': {
        const h = ST.hero(c[1]);
        if (h && DB.skills[c[2]] && ST.learn(h, c[2])) {
          AU.se('levelup');
          yield* UI.notice(game, DB.heroes[c[1]].name + ' 学会了「' + DB.skills[c[2]].name + '」！');
        }
        break;
      }
      case 'ship':
        ST.s.ship = { map: c[1], x: c[2], y: c[3] };
        ST.setFlag('has_ship', true);
        break;
      case 'status': {
        const h = ST.hero(c[1]);
        if (h) {
          const so = ST.normSt(h);
          if (c[2]) so[c[2]] = true;
          else h.status = {};
        }
        break;
      }
      case 'tip':
        yield* game.tip(c[1]);
        break;
      case 'end_game':
        yield* game.endGame();
        return ABORT;
      case 'notice':
        yield* UI.notice(game, c[1]);
        break;
      case 'end_demo':
        yield* game.endDemo();
        return ABORT;
      default:
        console.warn('未知指令', op, c);
    }
  }
}

module.exports = { run };

};
__mods["js/systems/state.js"]=function(module,exports,require){
// 游戏存档状态 + 角色属性计算 + 本地存档
const DB = require('../data/db.js');

const SAVE_KEY = 'starlantern_save_';
const SLOTS = [0, 1, 2, 3]; // 0 = 自动存档

const S = { cur: null };

function expNext(lv) {
  return 15 * lv * lv + 10 * lv;
}

function makeHero(id, lv) {
  const d = DB.heroes[id];
  const h = { id, lv: lv || d.lv || 1, exp: 0, equip: Object.assign({ weapon: null, armor: null, acc: null }, d.equip || {}), status: {}, extra: [], oath: 0 };
  const st = stats(h);
  h.hp = st.mhp;
  h.mp = st.mmp;
  return h;
}

function stats(h) {
  const d = DB.heroes[h.id];
  const L = h.lv - 1;
  const b = d.base, g = d.growth || {};
  const f = (k) => Math.floor((b[k] || 0) + (g[k] || 0) * L);
  const s = { mhp: f('hp'), mmp: f('mp'), atk: f('atk'), def: f('def'), mag: f('mag'), mdf: f('mdf'), spd: f('spd') };
  for (const slot of ['weapon', 'armor', 'acc']) {
    const it = h.equip[slot] && DB.items[h.equip[slot]];
    if (!it) continue;
    s.atk += it.atk || 0;
    s.def += it.def || 0;
    s.mag += it.mag || 0;
    s.mdf += it.mdf || 0;
    s.spd += it.spd || 0;
    s.mhp += it.hp || 0;
    s.mmp += it.mp || 0;
  }
  return s;
}

function skillsOf(h) {
  const d = DB.heroes[h.id];
  const base = Object.keys(d.skills || {})
    .map(Number)
    .filter((lv) => lv <= h.lv)
    .sort((a, b) => a - b)
    .map((lv) => d.skills[lv]);
  const all = base.concat(h.extra || []);
  return all.filter((id, i) => DB.skills[id] && all.indexOf(id) === i);
}

// 状态：对象形式 {poison:true, ...}；兼容旧存档的字符串
function normSt(h) {
  if (!h.status || typeof h.status === 'string') h.status = h.status ? { [h.status]: true } : {};
  return h.status;
}
function immuneOf(h) {
  const out = [];
  for (const slot of ['weapon', 'armor', 'acc']) {
    const it = h.equip && h.equip[slot] && DB.items[h.equip[slot]];
    if (it && it.immune) out.push(...it.immune);
  }
  return out;
}
// 当前等级可用的最强誓约技
function oathSkill(h) {
  const d = DB.heroes[h.id];
  if (!d.oath) return null;
  let best = null;
  Object.keys(d.oath)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((lv) => {
      if (lv <= h.lv && DB.skills[d.oath[lv]]) best = d.oath[lv];
    });
  return best;
}

function newGame() {
  const st = DB.start;
  const s = {
    party: st.party.slice(),
    heroes: {},
    gold: st.gold || 0,
    items: Object.assign({}, st.items || {}),
    flags: {},
    map: st.map,
    x: st.x,
    y: st.y,
    dir: st.dir || 'down',
    tileMods: {},
    frames: 0,
    expBoost: 0,
    repel: 0,
    ad: { day: '', n: 0 },
    battles: 0,
    chapter: 1,
    vehicle: null,
    ship: null,
  };
  for (const id in DB.heroes) s.heroes[id] = makeHero(id);
  S.cur = s;
  return s;
}

const api = {
  get s() {
    return S.cur;
  },
  newGame,
  expNext,
  stats,
  skillsOf,
  normSt,
  immuneOf,
  oathSkill,
  inParty(id) {
    return S.cur.party.indexOf(id) >= 0;
  },
  learn(h, skillId) {
    h.extra = h.extra || [];
    if (skillsOf(h).indexOf(skillId) >= 0) return false;
    h.extra.push(skillId);
    return true;
  },
  hero(id) {
    return S.cur.heroes[id];
  },
  partyHeroes() {
    return S.cur.party.map((id) => S.cur.heroes[id]);
  },
  flag(f) {
    return !!S.cur.flags[f];
  },
  setFlag(f, v) {
    if (v === false) delete S.cur.flags[f];
    else S.cur.flags[f] = true;
  },
  count(id) {
    return S.cur.items[id] || 0;
  },
  addItem(id, n) {
    const c = (S.cur.items[id] || 0) + n;
    if (c <= 0) delete S.cur.items[id];
    else S.cur.items[id] = Math.min(99, c);
  },
  join(id) {
    const s = S.cur;
    if (s.party.indexOf(id) >= 0) return;
    const h = s.heroes[id];
    const st = stats(h);
    h.hp = st.mhp;
    h.mp = st.mmp;
    s.party.push(id);
  },
  leave(id) {
    const s = S.cur;
    s.party = s.party.filter((p) => p !== id);
  },
  healAll() {
    for (const id in S.cur.heroes) {
      const h = S.cur.heroes[id];
      const st = stats(h);
      h.hp = st.mhp;
      h.mp = st.mmp;
      h.status = {};
    }
  },
  clampHero(h) {
    const st = stats(h);
    h.hp = Math.min(h.hp, st.mhp);
    h.mp = Math.min(h.mp, st.mmp);
  },
  // 返回 [{lv, skills:[id]}...]
  gainExp(h, n) {
    const out = [];
    if (h.hp <= 0) return out;
    h.exp += n;
    while (h.exp >= expNext(h.lv) && h.lv < 99) {
      h.exp -= expNext(h.lv);
      const before = stats(h);
      const oldSkills = skillsOf(h);
      h.lv++;
      const after = stats(h);
      h.hp += after.mhp - before.mhp;
      h.mp += after.mmp - before.mmp;
      const ns = skillsOf(h).filter((k) => oldSkills.indexOf(k) < 0);
      out.push({ lv: h.lv, skills: ns });
    }
    return out;
  },
  // ---------- 存档 ----------
  save(slot) {
    const s = S.cur;
    const lead = s.heroes[s.party[0]];
    const data = {
      v: 1,
      savedAt: Date.now(),
      summary: {
        lv: lead ? lead.lv : 1,
        name: lead ? DB.heroes[lead.id].name : '',
        map: s.map,
        chapter: s.chapter || 1,
        frames: s.frames,
        party: s.party.slice(),
      },
      state: s,
    };
    try {
      wx.setStorageSync(SAVE_KEY + slot, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('save failed', e);
      return false;
    }
  },
  peek(slot) {
    try {
      const raw = wx.getStorageSync(SAVE_KEY + slot);
      if (!raw) return null;
      const d = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return d && d.state ? d : null;
    } catch (e) {
      return null;
    }
  },
  load(slot) {
    const d = api.peek(slot);
    if (!d) return false;
    const s = d.state;
    // 兼容：新增角色补全
    for (const id in DB.heroes) if (!s.heroes[id]) s.heroes[id] = makeHero(id);
    s.tileMods = s.tileMods || {};
    s.ad = s.ad || { day: '', n: 0 };
    s.chapter = s.chapter || 1;
    for (const id in s.heroes) {
      const h = s.heroes[id];
      normSt(h);
      h.equip.acc = h.equip.acc || null;
      h.extra = h.extra || [];
      h.oath = h.oath || 0;
    }
    S.cur = s;
    return true;
  },
  latestSlot() {
    let best = -1, t = 0;
    for (const i of SLOTS) {
      const d = api.peek(i);
      if (d && d.savedAt > t) {
        t = d.savedAt;
        best = i;
      }
    }
    return best;
  },
  SLOTS,
};

module.exports = api;

};
__mods["js/systems/synth.js"]=function(module,exports,require){
// 芯片音乐合成器：把曲谱渲染成单声道 PCM（Float32Array）。纯计算，不依赖任何 API。
// 曲谱格式见 docs/MUSIC_SPEC.md

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteFreq(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  let n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + n;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// "C5:2 E5:2 | R:4 C4+E4+G4:8 K+H:2" -> [{t, len, notes:[...]}]
function parse(str) {
  const out = [];
  let t = 0;
  const toks = String(str).replace(/\|/g, ' ').trim().split(/\s+/);
  for (const tok of toks) {
    if (!tok) continue;
    const [head, lenS] = tok.split(':');
    const len = Number(lenS || 1);
    if (!(len > 0)) throw new Error('bad token: ' + tok);
    if (head !== 'R' && head !== '-') out.push({ t, len, notes: head.split('+') });
    t += len;
  }
  return { events: out, steps: t };
}

// 乐器定义
const INST = {
  lead: { wave: 'square', duty: 0.5, a: 0.006, d: 0.12, s: 0.7, r: 0.05, vib: 5, vibDepth: 0.006, vibDelay: 0.18, vol: 0.18 },
  lead2: { wave: 'square', duty: 0.25, a: 0.004, d: 0.1, s: 0.6, r: 0.04, vib: 5.5, vibDepth: 0.005, vibDelay: 0.2, vol: 0.16 },
  pluck: { wave: 'square', duty: 0.125, a: 0.002, d: 0.18, s: 0.0, r: 0.02, vol: 0.14 },
  arp: { wave: 'square', duty: 0.25, a: 0.002, d: 0.08, s: 0.35, r: 0.02, vol: 0.09 },
  bell: { wave: 'bell', a: 0.002, d: 0.6, s: 0.0, r: 0.1, vol: 0.2 },
  flute: { wave: 'sine', a: 0.03, d: 0.1, s: 0.85, r: 0.08, vib: 4.5, vibDepth: 0.008, vibDelay: 0.25, vol: 0.24 },
  pad: { wave: 'triangle', a: 0.08, d: 0.2, s: 0.75, r: 0.15, vol: 0.12 },
  strings: { wave: 'saw', a: 0.06, d: 0.2, s: 0.7, r: 0.12, vol: 0.07, lp: 0.25 },
  bass: { wave: 'triangle', a: 0.004, d: 0.1, s: 0.8, r: 0.03, vol: 0.3 },
  sbass: { wave: 'square', duty: 0.5, a: 0.003, d: 0.12, s: 0.45, r: 0.02, vol: 0.1, lp: 0.2 },
  drums: { wave: 'drums', vol: 0.32 },
};

function osc(wave, ph, duty) {
  const p = ph - Math.floor(ph);
  switch (wave) {
    case 'square':
      return p < duty ? 1 : -1;
    case 'triangle':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    case 'saw':
      return 2 * p - 1;
    case 'sine':
      return Math.sin(p * 6.283185307);
    case 'bell':
      return Math.sin(p * 6.283185307) * 0.7 + Math.sin(p * 6.283185307 * 2.76) * 0.3;
    default:
      return 0;
  }
}

let noiseSeed = 22222;
function noise() {
  noiseSeed = (noiseSeed * 1103515245 + 12345) & 0x7fffffff;
  return (noiseSeed / 0x3fffffff) - 1;
}

function drumHit(buf, start, kind, sr, vol) {
  const n = buf.length;
  if (kind === 'K') {
    const len = Math.floor(sr * 0.16);
    let ph = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      const f = 45 + 110 * Math.exp(-t * 30);
      ph += f / sr;
      buf[start + i] += Math.sin(ph * 6.283185307) * Math.exp(-t * 18) * vol * 1.4;
    }
  } else if (kind === 'S') {
    const len = Math.floor(sr * 0.14);
    let ph = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      ph += 190 / sr;
      buf[start + i] += (noise() * 0.75 + Math.sin(ph * 6.283185307) * 0.4) * Math.exp(-t * 22) * vol * 0.8;
    }
  } else if (kind === 'H' || kind === 'O') {
    const len = Math.floor(sr * (kind === 'O' ? 0.18 : 0.04));
    let prev = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      const x = noise();
      const hp = x - prev;
      prev = x;
      buf[start + i] += hp * Math.exp(-t * (kind === 'O' ? 14 : 70)) * vol * 0.35;
    }
  } else if (kind === 'T') {
    const len = Math.floor(sr * 0.2);
    let ph = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      ph += (90 + 80 * Math.exp(-t * 20)) / sr;
      buf[start + i] += Math.sin(ph * 6.283185307) * Math.exp(-t * 12) * vol;
    }
  } else if (kind === 'C') {
    const len = Math.floor(sr * 0.6);
    let prev = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      const x = noise();
      buf[start + i] += (x - prev * 0.5) * Math.exp(-t * 5) * vol * 0.3;
      prev = x;
    }
  }
}

function renderNote(buf, start, durS, freq, ins, sr, vol) {
  const rel = ins.r || 0.03;
  const total = Math.floor((durS + rel) * sr);
  const n = buf.length;
  let ph = 0;
  let lp = 0;
  const a = ins.a || 0.005, d = ins.d || 0.1, s = ins.s == null ? 0.7 : ins.s;
  const duty = ins.duty || 0.5;
  for (let i = 0; i < total; i++) {
    const idx = start + i;
    if (idx >= n) break;
    const t = i / sr;
    let env;
    if (t < a) env = t / a;
    else if (t < a + d) env = 1 - (1 - s) * ((t - a) / d);
    else env = s;
    if (s === 0 && t >= a + d) env = 0;
    if (t > durS) env *= Math.max(0, 1 - (t - durS) / rel);
    if (env <= 0 && t > a) {
      if (t > durS) break;
      continue;
    }
    let f = freq;
    if (ins.vib && t > (ins.vibDelay || 0)) f *= 1 + Math.sin(t * 6.283185307 * ins.vib) * ins.vibDepth;
    ph += f / sr;
    let v = osc(ins.wave, ph, duty);
    if (ins.lp) {
      lp += (v - lp) * ins.lp;
      v = lp;
    }
    buf[idx] += v * env * vol;
  }
}

// 渲染整首曲子
function render(track, sr) {
  sr = sr || 22050;
  const stepS = 60 / track.bpm / 4;
  const parsed = track.channels.map((c) => parse(c.notes));
  let steps = 0;
  parsed.forEach((p) => (steps = Math.max(steps, p.steps)));
  const len = Math.ceil(steps * stepS * sr);
  const tail = track.loop ? 0 : Math.ceil(sr * 1.0);
  const buf = new Float32Array(len + tail);
  track.channels.forEach((c, ci) => {
    const ins = Object.assign({}, INST[c.inst] || INST.lead, c.opts || {});
    const vol = (ins.vol || 0.15) * (c.vol == null ? 1 : c.vol);
    const gate = c.gate == null ? 0.92 : c.gate;
    for (const ev of parsed[ci].events) {
      const start = Math.floor(ev.t * stepS * sr);
      for (const nm of ev.notes) {
        if (ins.wave === 'drums') drumHit(buf, start, nm, sr, vol);
        else {
          const f = noteFreq(nm);
          if (f) renderNote(buf, start, ev.len * stepS * gate, f, ins, sr, vol / Math.sqrt(ev.notes.length));
        }
      }
    }
  });
  // 循环曲：把超出结尾的尾音叠回开头
  if (track.loop) {
    // （音符尾音已截断在 len 内，这里做 5ms 首尾交叉淡化防爆音）
    const fx = Math.floor(sr * 0.005);
    for (let i = 0; i < fx; i++) buf[len - 1 - i] *= i / fx;
  }
  // 软削波
  const m = track.master == null ? 1 : track.master;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i] * m;
    buf[i] = x > 1 ? 1 : x < -1 ? -1 : x - (x * x * x) / 3 * 0.3;
  }
  return { data: buf, sr, loopEnd: len / sr };
}

// 音效：频率扫描
function renderSfx(def, sr) {
  sr = sr || 22050;
  if (def.track) return render(def.track, sr);
  const len = Math.floor(def.dur * sr);
  const buf = new Float32Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr, k = t / def.dur;
    const f = def.f0 * Math.pow(def.f1 / def.f0, def.curve ? Math.pow(k, def.curve) : k);
    ph += f / sr;
    const v = def.wave === 'noise' ? noise() : osc(def.wave || 'square', ph, def.duty || 0.5);
    const env = Math.min(1, t / 0.003) * (def.decay ? Math.exp(-t * def.decay) : 1 - k);
    buf[i] = v * env * (def.vol || 0.3);
  }
  return { data: buf, sr, loopEnd: len / sr };
}

// PCM -> WAV ArrayBuffer（16bit），用于不支持 WebAudio 时的回退
function toWav(pcm) {
  const d = pcm.data, sr = pcm.sr;
  const ab = new ArrayBuffer(44 + d.length * 2);
  const v = new DataView(ab);
  const ws = (o, s) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  ws(0, 'RIFF');
  v.setUint32(4, 36 + d.length * 2, true);
  ws(8, 'WAVE');
  ws(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ws(36, 'data');
  v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return ab;
}

module.exports = { render, renderSfx, parse, noteFreq, toWav, INST };

// ---------------- 拟人电子声（俏皮的"小人语"） ----------------
// syl: [{ f0, f1, d, v }]  f0→f1 为音节内滑音（Hz），d 为时长（秒），v 为元音 'a'|'o'|'i'|'u'|'e'
const VOWEL = { a: [800, 1200], o: [500, 900], u: [350, 800], i: [300, 2300], e: [450, 1900] };
function renderVoice(syl, sr, opts) {
  sr = sr || 22050;
  opts = opts || {};
  const gapS = 0.035;
  let total = 0;
  syl.forEach((s) => (total += s.d + gapS));
  const n = Math.ceil((total + 0.1) * sr);
  const buf = new Float32Array(n);
  let pos = 0, ph = 0, f1p = 0, f2p = 0;
  for (const s of syl) {
    const len = Math.floor(s.d * sr);
    const fm = VOWEL[s.v] || VOWEL.a;
    for (let i = 0; i < len; i++) {
      const t = i / sr, k = i / len;
      // 滑音 + 快速颤音（俏皮感）
      let f = s.f0 * Math.pow(s.f1 / s.f0, k);
      f *= 1 + Math.sin(t * 2 * Math.PI * (opts.vib || 9)) * (opts.vibDepth || 0.035);
      ph += f / sr;
      const p = ph - Math.floor(ph);
      // 声门脉冲：窄脉冲 + 锯齿混合
      const src = (p < 0.18 ? 1 : -0.22) * 0.6 + (2 * p - 1) * 0.4;
      // 两个"共振峰"：用随基频相位同步的正弦近似
      f1p += fm[0] / sr;
      f2p += fm[1] / sr;
      const form = Math.sin(f1p * 6.283) * 0.55 + Math.sin(f2p * 6.283) * 0.25;
      const env = Math.min(1, t / 0.012) * Math.min(1, (s.d - t) / 0.04);
      buf[pos + i] = (src * 0.55 + src * form * 0.9) * env * (opts.vol || 0.5);
    }
    pos += len + Math.floor(gapS * sr);
  }
  return { data: buf, sr, loopEnd: n / sr };
}
module.exports.renderVoice = renderVoice;

// ---------------- 拟人日语"模糊音"（带辅音的音节合成） ----------------
// syl: [{ c, v, f0, f1, d }]  c 辅音：'' | 'g' | 'k' | 't' | 'm' | 'n' | 's' | 'r'；v 元音；f0→f1 滑音；d 元音时长
function renderMumble(syl, sr, opts) {
  sr = sr || 22050;
  opts = opts || {};
  let total = 0.12;
  syl.forEach((s) => (total += s.d + 0.08));
  const buf = new Float32Array(Math.ceil(total * sr));
  let pos = 0, ph = 0, nz = 0, lp = 0;
  const vib = opts.vib || 8, vibDepth = opts.vibDepth || 0.03, vol = opts.vol || 0.85;
  const noise = () => ((nz = (nz * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;
  const voiced = (len, f0, f1, fm, ampK) => {
    for (let i = 0; i < len && pos + i < buf.length; i++) {
      const t = i / sr, k = i / len;
      let f = f0 * Math.pow(f1 / f0, k);
      f *= 1 + Math.sin((pos + i) / sr * 2 * Math.PI * vib) * vibDepth;
      ph += f / sr;
      const p = ph - Math.floor(ph);
      const src = (p < 0.2 ? 1 : -0.25) * 0.6 + (2 * p - 1) * 0.4;
      const form = Math.sin(ph * 2 * Math.PI * (fm[0] / f)) * 0.5 + Math.sin(ph * 2 * Math.PI * (fm[1] / f)) * 0.22;
      const env = Math.min(1, t / 0.012) * Math.min(1, (len / sr - t) / 0.03);
      buf[pos + i] += (src * 0.5 + src * form) * env * vol * ampK(k);
    }
    pos += len;
  };
  for (const s of syl) {
    const fm = VOWEL[s.v] || VOWEL.a;
    const c = s.c || '';
    if (c === 's') {
      const len = Math.floor(0.07 * sr);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const x = noise();
        buf[pos + i] += (x - prev) * 0.35 * vol * Math.sin((i / len) * Math.PI);
        prev = x;
      }
      pos += len;
    } else if (c === 'g' || c === 'k' || c === 't') {
      const len = Math.floor((c === 'g' ? 0.02 : 0.025) * sr);
      for (let i = 0; i < len; i++) buf[pos + i] += noise() * 0.3 * vol * (1 - i / len);
      pos += len;
    } else if (c === 'm' || c === 'n') {
      voiced(Math.floor(0.05 * sr), s.f0 * 0.95, s.f0, c === 'm' ? [250, 1100] : [280, 1500], () => 0.6);
    } else if (c === 'r') {
      voiced(Math.floor(0.025 * sr), s.f0, s.f0, [350, 1300], () => 0.5);
    }
    voiced(Math.floor(s.d * sr), s.f0, s.f1, fm, () => 1);
    pos += Math.floor(0.015 * sr);
  }
  // 模糊：低通
  const blur = opts.blur == null ? 0.45 : opts.blur;
  if (blur > 0) {
    const k = 1 - blur * 0.75;
    for (let i = 0; i < buf.length; i++) {
      lp += (buf[i] - lp) * k;
      buf[i] = lp;
    }
  }
  return { data: buf, sr, loopEnd: buf.length / sr };
}
module.exports.renderMumble = renderMumble;

};
__mods["js/ui/adpanel.js"]=function(module,exports,require){
// 广告补给：右上角礼盒按钮 + 奖池公示面板 + 开箱特效
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const ST = require('../systems/state.js');
const ADS = require('../systems/ads.js');
const AU = require('../systems/audio.js');
const UI = require('./ui.js');

const RC = { common: '#d8dcf4', rare: '#6cc8ff', epic: '#ffcc4d' };
const RN = { common: '普通', rare: '稀有', epic: '珍贵' };

// 礼盒图标（地图右上角）
function drawGiftButton(ctx, b, t, held, left) {
  const x = b.x, y = b.y;
  const active = left > 0;
  // 呼吸光晕
  if (active) {
    const r = b.r + 4 + Math.sin(t / 15) * 2;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r + 4);
    g.addColorStop(0, 'rgba(255,220,120,0.55)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r - 6, y - r - 6, r * 2 + 12, r * 2 + 12);
  }
  ctx.globalAlpha = held ? 0.85 : 0.55;
  ctx.fillStyle = held ? '#a05020' : '#000';
  ctx.beginPath();
  ctx.arc(x, y, b.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = active ? '#ffd76a' : '#888';
  ctx.lineWidth = 1;
  ctx.stroke();
  // 礼盒（轻微跳动）
  const hop = active ? Math.max(0, Math.sin(t / 9)) * (Math.floor(t / 90) % 2 ? 0 : 2) : 0;
  const bx = Math.round(x - 6), by = Math.round(y - 4 - hop);
  ctx.fillStyle = active ? '#e0483c' : '#777';
  ctx.fillRect(bx, by + 3, 12, 8);
  ctx.fillStyle = active ? '#ff6a5a' : '#999';
  ctx.fillRect(bx - 1, by, 14, 4);
  ctx.fillStyle = active ? '#ffd23c' : '#bbb';
  ctx.fillRect(bx + 5, by, 2, 11);
  ctx.fillRect(bx + 2, by - 2, 3, 2);
  ctx.fillRect(bx + 7, by - 2, 3, 2);
  // 环绕的小星光
  if (active) {
    for (let i = 0; i < 3; i++) {
      const a = t / 25 + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(a) * (b.r + 1), sy = y + Math.sin(a) * (b.r + 1);
      ctx.fillStyle = i === 0 ? '#fff6c0' : '#ffd76a';
      ctx.fillRect(Math.round(sx), Math.round(sy) - 1, 1, 3);
      ctx.fillRect(Math.round(sx) - 1, Math.round(sy), 3, 1);
    }
  }
  // 剩余次数角标
  ctx.fillStyle = active ? '#e23a3a' : '#555';
  ctx.beginPath();
  ctx.arc(x + b.r - 2, y - b.r + 3, 5.5, 0, Math.PI * 2);
  ctx.fill();
  G.text(ctx, String(left), x + b.r - 2, y - b.r - 2, { size: 8, align: 'center', bold: true, shadow: false });
}

// 奖池公示面板，返回 true = 选择观看
function* poolPanel(game) {
  const W = game.W, H = game.H;
  const info = ADS.poolInfo();
  const left = ADS.remaining();
  const cd = ADS.cooldownLeft();
  const pity = ADS.pityLeft();
  const pw = Math.min(W - 24, 380), ph = H - 24;
  const px = Math.round((W - pw) / 2), py = 12;
  const btnW = 110, btnH = 22;
  const watch = { x: px + pw / 2 - btnW - 6, y: py + ph - 30, w: btnW, h: btnH };
  const close = { x: px + pw / 2 + 6, y: py + ph - 30, w: btnW, h: btnH };
  const can = left > 0 && cd <= 0;
  const box = {
    done: false, result: false, t: 0, sel: can ? 0 : 1,
    update(inp) {
      this.t++;
      if (inp.rep.left || inp.rep.right) {
        this.sel = 1 - this.sel;
        AU.se('cursor');
      }
      if (inp.pressed.b || inp.pressed.menu) return this.end(false);
      if (inp.pressed.a) return this.end(this.sel === 0);
      if (inp.tap) {
        if (UI.inRect(inp.tap, watch.x, watch.y, watch.w, watch.h)) return this.end(true);
        if (UI.inRect(inp.tap, close.x, close.y, close.w, close.h) || !UI.inRect(inp.tap, px, py, pw, ph)) return this.end(false);
      }
    },
    end(ok) {
      if (ok && !can) {
        AU.se('bad');
        return;
      }
      AU.se(ok ? 'ok' : 'cancel');
      this.done = true;
      this.result = ok;
    },
    draw(ctx) {
      ctx.fillStyle = 'rgba(0,0,10,0.6)';
      ctx.fillRect(0, 0, W, H);
      G.win(ctx, px, py, pw, ph, { alpha: 1, c1: '#3a2a6a', c2: '#141032', border: '#ffd76a' });
      // 标题
      G.text(ctx, '晨灯补给箱', W / 2, py + 6, { size: 14, bold: true, align: 'center', color: '#ffe680' });
      G.text(ctx, '观看一段广告，开出 1~3 个补给箱，每箱获得以下一件', W / 2, py + 25, { size: 10, align: 'center', color: '#d8d0f0' });
      // 奖池（两列）
      const colW = (pw - 24) / 2, rowH = 14;
      const maxRows = Math.floor((ph - 120) / rowH);
      info.slice(0, maxRows * 2).forEach((it, i) => {
        const cx = px + 12 + (i % 2) * colW, cy = py + 44 + Math.floor(i / 2) * rowH;
        const c = RC[it.rarity];
        if (it.rarity !== 'common') {
          ctx.globalAlpha = 0.18 + (it.rarity === 'epic' ? Math.sin(this.t / 12) * 0.08 : 0);
          ctx.fillStyle = c;
          ctx.fillRect(cx - 2, cy - 1, colW - 6, rowH - 1);
          ctx.globalAlpha = 1;
        }
        G.text(ctx, '◆', cx, cy + 1, { size: 8, color: c });
        G.text(ctx, it.name + ' ' + it.qty, cx + 10, cy, { size: 10, color: c });
        G.text(ctx, (it.p * 100).toFixed(it.p < 0.1 ? 1 : 0) + '%', cx + colW - 10, cy, { size: 9, align: 'right', color: '#a8a0c8' });
      });
      // 规则说明
      const ry = py + ph - 56;
      let rule = '今日剩余 ' + left + '/' + ADS.CONFIG.dailyLimit + ' 次';
      const dt = ADS.decayAt(ADS.nextIndex());
      if (dt.mult != null && dt.mult < 1) rule += '　·　今日第 ' + ADS.nextIndex() + ' 次：奖励 ×' + dt.mult;
      if (pity) rule += '　·　' + (pity <= 1 ? '本次必出稀有以上！' : '最多再 ' + pity + ' 次必出稀有以上');
      G.text(ctx, rule, W / 2, ry, { size: 10, align: 'center', color: pity && pity <= 1 ? '#6cc8ff' : '#e0d8f8' });
      const bo = ADS.boxOdds();
      const bs = bo.length > 1 ? '每次 ' + bo.map((x) => x.n + '箱' + Math.round(x.p * 100) + '%').join(' / ') + '　' : '';
      G.text(ctx, bs + '奖励随章节进度变化　概率已公示', W / 2, ry + 13, { size: 9, align: 'center', color: '#8a82aa' });
      // 健康提醒
      const warnY = py + ph - 82;
      const blink = ADS.nextIndex() > 10 ? 1 : 0.85;
      ctx.globalAlpha = blink;
      G.text(ctx, '广告不益身心，不要看太多哦～　超过 10 次广告，你将只能收到金币', W / 2, warnY, { size: 9, align: 'center', color: ADS.nextIndex() > 10 ? '#ffd76a' : '#c8b8e8' });
      ctx.globalAlpha = 1;
      // 按钮
      const drawBtn = (b, label, on, primary) => {
        G.win(ctx, b.x, b.y, b.w, b.h, primary && on ? { c1: '#e8a020', c2: '#a05010', border: this.sel === 0 ? '#fff' : '#ffd76a', alpha: 1 } : { alpha: 1, border: (primary ? this.sel === 0 : this.sel === 1) ? '#fff' : '#9090c0' });
        G.text(ctx, label, b.x + b.w / 2, b.y + 5, { size: 11, align: 'center', bold: primary, color: on ? '#fff' : '#888' });
      };
      const wl = left <= 0 ? '今日已领完' : cd > 0 ? cd + ' 秒后可看' : '▶ 观看广告领取';
      drawBtn(watch, wl, can, true);
      drawBtn(close, '关闭', true, false);
    },
  };
  return yield* UI.run(game, box);
}

function* adSupply(game) {
  while (true) {
    const go = yield* poolPanel(game);
    if (!go) return;
    // 过场：随机一位队员上台道歉、落幕
    const CU = require('./curtain.js');
    const hero = CU.pickHero();
    yield* CU.scene(game, hero, 'sorry');
    AU.stopBgm(0);
    const ok = yield ADS.show(game);
    if (ok) yield* CU.scene(game, hero, 'thanks');
    else {
      const ms = game.mapScene;
      AU.playBgm(ms && ms.curBgm ? ms.curBgm() : 'village', { restart: true });
    }
    if (!ok) {
      yield* UI.notice(game, '广告未看完，没有获得奖励。');
      continue;
    }
    ADS.markWatched();
    const rs = ADS.rollBoxes();
    rs.forEach((r) => ADS.grant(r));
    const FX = require('./chestfx.js');
    // 本次（刚计数的这一次）若为只给金币的档，用金币袋演出
    if (ADS.decayAt(ADS.nextIndex() - 1).goldOnly && rs.every((r) => r.type === 'gold')) yield* FX.coinBag(game, rs.reduce((n, r) => n + r.gold, 0));
    else yield* FX.reveal(game, rs);
    if (ADS.nextIndex() === 11) yield* UI.notice(game, '广告不益身心，不要看太多哦～\n今天已经看了 10 次，之后的广告将只能收到金币。');
    if (ADS.remaining() <= 0) return;
  }
}

module.exports = { adSupply, drawGiftButton, RC };

};
__mods["js/ui/chestfx.js"]=function(module,exports,require){
// 开箱演出：1~3 个宝箱落下 -> 逐个蓄力抖动 -> 炸开（闪白、震屏、冲击波、金币和彩色碎光）
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const ADS = require('../systems/ads.js');
const AU = require('../systems/audio.js');
const UI = require('./ui.js');

const RC = { common: '#d8dcf4', rare: '#6cc8ff', epic: '#ffcc4d' };
const RN = { common: '普通', rare: '稀有', epic: '珍贵' };
// 宝箱配色：普通（木+银）、稀有（蓝+冰银）、珍贵（金+红宝石，彩虹闪光）
const CHEST = {
  common: { body: '#9a5a2e', dark: '#5e3418', band: '#c8ccd8', lock: '#ffd23c', glow: [216, 220, 244] },
  rare: { body: '#2f62d8', dark: '#173a8a', band: '#d6ecff', lock: '#ffffff', glow: [108, 200, 255] },
  epic: { body: '#e8a820', dark: '#9a6010', band: '#fff4b0', lock: '#ff3a5a', glow: [255, 204, 77] },
};
const CHARGE = [50, 75, 100]; // 蓄力时长（帧），越稀有越久，吊足胃口

function hsl(h, s, l, a) {
  return 'hsla(' + (((h % 360) + 360) % 360) + ',' + s + '%,' + l + '%,' + (a == null ? 1 : a) + ')';
}
function rgba(c, a) {
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

// 像素宝箱：cx 中心，by 底边，S 像素倍数，lid 开盖偏移（负数向上）
function drawChest(ctx, cx, by, S, k, lid, t) {
  const C = CHEST[k];
  const x = Math.round(cx - 7 * S), y = Math.round(by - 10 * S);
  // 描边闪光：珍贵为彩虹，稀有为蓝白交替
  if (k !== 'common') {
    ctx.fillStyle = k === 'epic' ? hsl(t * 12, 100, 65) : Math.floor(t / 6) % 2 ? '#bfe6ff' : '#4fa8ff';
    ctx.fillRect(x - S, y + lid - S, 16 * S, 6 * S);
    ctx.fillRect(x - S, y + 4 * S, 16 * S, 7 * S);
  }
  ctx.fillStyle = C.dark;
  ctx.fillRect(x, y + 4 * S, 14 * S, 6 * S);
  ctx.fillStyle = C.body;
  ctx.fillRect(x + S, y + 4 * S, 12 * S, 5 * S);
  ctx.fillStyle = C.band;
  ctx.fillRect(x + 2 * S, y + 4 * S, S, 6 * S);
  ctx.fillRect(x + 11 * S, y + 4 * S, S, 6 * S);
  const ly = y + lid;
  ctx.fillStyle = C.dark;
  ctx.fillRect(x, ly, 14 * S, 4 * S);
  ctx.fillStyle = C.body;
  ctx.fillRect(x + S, ly + S, 12 * S, 2 * S);
  ctx.fillStyle = C.band;
  ctx.fillRect(x + 2 * S, ly, S, 4 * S);
  ctx.fillRect(x + 11 * S, ly, S, 4 * S);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + S, ly + S, 12 * S, Math.max(1, S / 2));
  ctx.fillStyle = C.lock;
  ctx.fillRect(x + 6 * S, ly + 2 * S, 2 * S, 3 * S);
}

const PRE = {
  white: { body: '#e6eaf6', dark: '#9aa0b8', band: '#ffffff', lock: '#ffd23c', glow: [255, 255, 255] },
  lv2: { body: '#3a6af0', dark: '#1a3490', band: '#cfe6ff', lock: '#ffffff', glow: [110, 170, 255] },
  lv3: { body: '#8a36d8', dark: '#4a1680', band: '#ffd76a', lock: '#ff3a5a', glow: [210, 120, 255] },
};
Object.assign(CHEST, PRE);
const GROW = 70, ESC = 75, SCATTER = 36;

function* reveal(game, rewards) {
  const W = game.W, H = game.H;
  const n = rewards.length;
  const best = rewards.reduce((m, r) => Math.max(m, ADS.RANK[r.rarity]), 0);
  AU.playBgm('lottery', { fade: 0, restart: true });
  AU.setRate(1);
  const groundY = Math.round(H * 0.58);
  const cx = W / 2;
  const S = n === 1 ? 4 : 3;
  const gap = Math.min(150, (W - 60) / n);
  const parts = [];
  const rings = [];
  let flash = 0, quake = 0;
  // 主宝箱（隐藏数量阶段）
  const main = { phase: 'grow', t: 0, level: 1, key: 'white', scale: 0.5, shake: 0 };
  let boxes = null; // 炸开后才生成
  let cur = 0, allDone = false;
  const burstFx = (x, y, rk, colorArr, rainbow, scale) => {
    const sc = scale == null ? 1 : scale;
    rings.push({ x, y, r: 4, life: 40, rk, delay: 0, sp: 0.5 + sc * 0.5 });
    if (sc >= 0.99 && rk >= 1) rings.push({ x, y, r: 0, life: 50, rk, delay: 8, sp: 1 });
    if (sc >= 0.99 && rk >= 2) rings.push({ x, y, r: 0, life: 60, rk, delay: 16, sp: 1 });
    const cnt = Math.round([40, 70, 120][rk] * (0.25 + sc * 0.75));
    for (let i = 0; i < cnt; i++) {
      const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * (3 + rk * 2)) * (0.5 + sc * 0.5);
      const coin = Math.random() < 0.4;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, g: 0.08, life: 50 + Math.random() * 40, coin, c: coin ? '#ffd23c' : rainbow ? hsl(Math.random() * 360, 100, 65) : rgba(colorArr, 1), s: Math.random() < 0.3 ? 3 : 2 });
    }
  };

  const fx = {
    done: false, t: 0, skip: false,
    update(inp) {
      this.t++;
      const tap = inp.pressed.a || inp.pressed.b || inp.tap;
      if (allDone) {
        if (tap && this.t > 20) this.done = true;
        return;
      }
      if (tap) this.skip = true;
      const sp = this.skip ? 3 : 1;
      if (!boxes) {
        main.t += sp;
        if (main.phase === 'grow') {
          // 白箱渐渐变大，伴随心跳般的轻震
          main.scale = 0.5 + Math.min(1, main.t / GROW) * (S - 0.5);
          if (main.t % 20 === 0) AU.se('chestland');
          if (main.t >= GROW) {
            if (n >= 2) this.escalate(2);
            else this.spawn();
          }
        } else if (main.phase === 'esc') {
          const p = Math.min(1, main.t / ESC);
          main.shake = p * (main.level === 2 ? 3 : 5);
          main.scale = main.base + p * 1.2;
          if (main.t % 4 === 0) parts.push({ x: cx + (Math.random() - 0.5) * 70, y: groundY - Math.random() * 60, vx: 0, vy: -1, life: 30, c: rgba(CHEST[main.key].glow, 1), s: 1 });
          if (main.t >= ESC) {
            if (main.level < n) this.escalate(main.level + 1);
            else this.explode();
          }
        } else if (main.phase === 'boom') {
          if (main.t >= 12) this.spawn();
        }
        return;
      }
      // 宝箱飞散落位
      let moving = false;
      for (const b of boxes) {
        if (b.fly < SCATTER) {
          b.fly += sp;
          moving = true;
          const k = Math.min(1, b.fly / SCATTER);
          b.x = b.sx + (b.tx - b.sx) * k;
          b.y = b.sy + (groundY - b.sy) * k - Math.sin(k * Math.PI) * 60;
          if (b.fly >= SCATTER) {
            AU.se('chestland');
            quake = Math.max(quake, 3);
          }
        }
      }
      if (moving) return;
      const b = boxes[cur];
      if (!b) return;
      b.t += sp;
      const rk = ADS.RANK[b.k];
      const len = CHARGE[rk];
      if (b.state === 'wait') {
        b.state = 'charge';
        b.t = 0;
        AU.se('drumroll');
      } else if (b.state === 'charge') {
        b.shake = Math.min(5, (b.t / len) * 5);
        if (b.t % 4 === 0) parts.push({ x: b.x + (Math.random() - 0.5) * 50, y: groundY - Math.random() * 40, vx: 0, vy: -0.8, life: 30, c: b.k === 'epic' ? hsl(Math.random() * 360, 100, 70) : rgba(CHEST[b.k].glow, 1), s: 1 });
        if (b.t >= len) {
          b.state = 'burst';
          b.t = 0;
          // 多件道具：数量从 1 开始逐个跳，每跳一次炸一次，越来越猛
          b.steps = b.r.type === 'item' && b.r.qty > 1 ? b.r.qty : 1;
          b.cnt = 1;
          b.stepT = 0;
          b.pop = 0;
          this.boom(b, 1 / b.steps);
        }
      } else if (b.state === 'burst') {
        b.pop += sp;
        if (b.cnt < b.steps) {
          b.stepT += sp;
          if (b.stepT >= (this.skip ? 7 : 18)) {
            b.stepT = 0;
            b.cnt++;
            b.pop = 0;
            this.boom(b, b.cnt / b.steps);
          }
        } else {
          b.endT = (b.endT || 0) + sp;
          if (b.endT < 30 && b.endT % 3 === 0) AU.se('coin');
        }
        if (b.cnt >= b.steps && (b.endT || 0) > 50) {
          b.state = 'shown';
          cur++;
          if (cur >= boxes.length) {
            allDone = true;
            this.t = 0;
          }
        }
      }
    },
    // 一次炸开：level 0~1，最后一下（level=1）最猛并奏响胜利乐句
    boom(b, level) {
      const rk = ADS.RANK[b.k];
      const last = level >= 0.999;
      flash = [0.5, 0.75, 1][rk] * (0.35 + 0.65 * level);
      quake = [6, 10, 16][rk] * (0.3 + 0.7 * level) + (last && b.steps > 1 ? 4 : 0);
      AU.se(last ? 'burst' : 'pop');
      if (!last) AU.se('coin');
      if (last) AU.se(['jingle_common', 'jingle_rare', 'jingle_epic'][rk]);
      burstFx(b.x, groundY - 20, rk, CHEST[b.k].glow, rk === 2, level);
    },
    escalate(lv) {
      main.phase = 'esc';
      main.t = 0;
      main.level = lv;
      main.key = lv === 2 ? 'lv2' : 'lv3';
      main.base = main.scale;
      // 升级瞬间：闪光 + 震动 + 音乐加速
      flash = 0.6;
      quake = 6 + lv * 2;
      AU.setRate(1 + (lv - 1) * 0.18);
      AU.se('burst');
      AU.se('drumroll');
      rings.push({ x: cx, y: groundY - 24, r: 4, life: 30, rk: lv - 1, delay: 0 });
    },
    explode() {
      main.phase = 'boom';
      main.t = 0;
      flash = 1;
      quake = 18;
      AU.se('burst');
      AU.se('jingle_rare');
      burstFx(cx, groundY - 30, 2, CHEST[main.key].glow, true);
    },
    spawn() {
      boxes = rewards.map((r, i) => {
        const tx = cx + (i - (n - 1) / 2) * gap;
        return { r, k: r.rarity, sx: cx, sy: groundY - (n > 1 ? 40 : 0), tx, x: cx, y: groundY, fly: n > 1 ? 0 : SCATTER, state: 'wait', t: 0, shake: 0 };
      });
      if (n === 1) {
        // 单箱：白箱直接“显出本色”
        flash = 0.4;
        if (boxes[0].k !== 'common') AU.se('holy');
      }
      AU.setRate(1 + (n - 1) * 0.18);
    },
    draw(ctx) {
      const t = this.t;
      ctx.save();
      if (quake > 0) {
        ctx.translate(Math.round((Math.random() - 0.5) * quake), Math.round((Math.random() - 0.5) * quake));
        quake *= 0.88;
        if (quake < 0.5) quake = 0;
      }
      ctx.fillStyle = 'rgba(6,2,18,0.85)';
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // 背景光芒：主箱阶段随等级变色；开箱阶段按最高稀有度
      const key = boxes ? ['common', 'rare', 'epic'][best] : main.key;
      const bc = CHEST[key].glow;
      const rainbow = boxes ? best === 2 : main.level >= 3;
      ctx.save();
      ctx.translate(cx, groundY - 20);
      ctx.rotate(t / (boxes ? 200 : 120 / (main.level || 1)));
      for (let i = 0; i < 16; i++) {
        ctx.rotate(Math.PI / 8);
        ctx.fillStyle = rainbow ? hsl(t * 3 + i * 22, 90, 60, 0.08) : rgba(bc, 0.06 + (boxes ? 0 : main.level * 0.015));
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14, -300);
        ctx.lineTo(14, -300);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      if (!boxes) {
        if (main.phase !== 'boom') {
          // 主箱光晕（呼吸，越到后面越快）
          const pulse = 0.35 + Math.sin(t * (0.12 + main.level * 0.08)) * 0.2 + (main.phase === 'esc' ? main.t / ESC * 0.4 : 0);
          const R = 30 + main.scale * 14;
          const gg = ctx.createRadialGradient(cx, groundY - 20, 2, cx, groundY - 20, R);
          gg.addColorStop(0, main.level >= 3 ? hsl(t * 10, 100, 75, pulse) : rgba(CHEST[main.key].glow, pulse));
          gg.addColorStop(1, rgba(CHEST[main.key].glow, 0));
          ctx.fillStyle = gg;
          ctx.fillRect(cx - R, groundY - 20 - R, R * 2, R * 2);
          const sh = main.phase === 'esc' ? Math.round(Math.sin(main.t * 1.9) * main.shake) : 0;
          const s = Math.max(1, Math.round(main.scale * 2) / 2);
          drawChest(ctx, cx + sh, groundY, s, main.key, 0, t);
        }
      } else {
        for (const b of boxes) {
          const k = b.k, gl = CHEST[k].glow;
          if (b.state === 'charge') {
            const p = Math.min(1, b.t / CHARGE[ADS.RANK[k]]);
            const pulse = Math.max(0, 0.3 + p * 0.6 + Math.sin(b.t * (0.3 + p)) * 0.2);
            const gg = ctx.createRadialGradient(b.x, b.y - 18, 2, b.x, b.y - 18, 40 + p * 30);
            gg.addColorStop(0, k === 'epic' ? hsl(t * 10, 100, 70, pulse) : rgba(gl, pulse));
            gg.addColorStop(1, rgba(gl, 0));
            ctx.fillStyle = gg;
            ctx.fillRect(b.x - 80, b.y - 100, 160, 140);
          }
          const open = b.state === 'burst' || b.state === 'shown';
          if (open) {
            const cg = ctx.createLinearGradient(0, b.y - 170, 0, b.y);
            cg.addColorStop(0, rgba(gl, 0));
            cg.addColorStop(1, k === 'epic' ? hsl(t * 6, 100, 70, 0.55) : rgba(gl, 0.45));
            ctx.fillStyle = cg;
            ctx.fillRect(b.x - 16, b.y - 170, 32, 170);
          }
          const sh = b.state === 'charge' ? Math.round(Math.sin(b.t * 1.7) * b.shake) : 0;
          const hop = b.state === 'charge' && b.t % 20 < 4 ? -2 : 0;
          const bt = b.state === 'shown' ? 99 : b.t;
          const lid = open ? -Math.min(10 * S, bt * 3) : 0;
          drawChest(ctx, b.x + sh, b.y + hop, S, k, lid, t + b.t * 2);
          if (open) {
            const sc = bt < 8 ? 0.4 + bt * 0.12 : bt < 14 ? 1.36 - (bt - 8) * 0.06 : 1;
            ctx.save();
            ctx.translate(b.x, b.y + 8);
            ctx.scale(sc, sc);
            G.text(ctx, '【' + RN[k] + '】', 0, 0, { size: 10, bold: true, align: 'center', color: RC[k] });
            const steps = b.steps || 1, cnt = b.state === 'shown' ? steps : b.cnt || 1;
            const label = b.r.type === 'item' && steps > 1 ? DB.items[b.r.id].name + ' ×' + cnt : b.r.name;
            // 每跳一个数字蹦一下，数量越大蹦得越大
            const lv = cnt / steps, pp = b.state === 'shown' ? 99 : b.pop || 0;
            const bump = steps > 1 ? 1 + (0.25 + 0.55 * lv) * Math.max(0, 1 - pp / 10) : 1;
            ctx.save();
            ctx.translate(0, 19);
            ctx.scale(bump, bump);
            G.text(ctx, label, 0, -6, { size: n === 1 ? 15 : 12, bold: true, align: 'center', color: k === 'epic' ? hsl(t * 6, 100, 75) : k === 'common' ? '#fff' : RC[k] });
            ctx.restore();
            const it = n === 1 && b.r.type === 'item' && DB.items[b.r.id];
            if (it && it.desc) G.text(ctx, it.desc, 0, 34, { size: 9, align: 'center', color: '#c8c4e0' });
            ctx.restore();
          }
        }
      }
      for (const r of rings) {
        if (r.delay > 0) {
          r.delay--;
          continue;
        }
        r.r += (6 + r.rk * 2) * (r.sp || 1);
        r.life--;
        ctx.strokeStyle = r.rk === 2 ? hsl(t * 8, 100, 70, Math.max(0, r.life / 40)) : 'rgba(255,255,255,' + Math.max(0, r.life / 40) + ')';
        ctx.lineWidth = 2 + r.rk;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      for (let i = rings.length - 1; i >= 0; i--) if (rings[i].life <= 0) rings.splice(i, 1);
      for (const p of parts) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.g || 0;
        p.life--;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 20));
        ctx.fillStyle = p.c;
        if (p.coin) {
          const w = Math.abs(Math.sin((p.life + p.x) / 4)) * 3 + 1;
          ctx.fillRect(Math.round(p.x - w / 2), Math.round(p.y), Math.round(w), 3);
        } else ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      }
      ctx.globalAlpha = 1;
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      ctx.restore();
      if (flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,' + flash + ')';
        ctx.fillRect(0, 0, W, H);
        flash *= 0.82;
        if (flash < 0.02) flash = 0;
      }
      // 数量只在炸开后才揭晓
      if (boxes) G.text(ctx, n > 1 ? '获得 ' + n + ' 个补给箱！' : '补给箱开启！', W / 2, 14, { size: 13, bold: true, align: 'center', color: n === 3 ? hsl(t * 6, 100, 75) : '#ffe680' });
      else if (main.phase === 'esc') G.text(ctx, main.level === 2 ? '还有……！' : '还有更多！！', W / 2, 14, { size: 13 + main.level, bold: true, align: 'center', color: main.level === 3 ? hsl(t * 8, 100, 75) : '#8ab8ff' });
      if (allDone) {
        if (Math.floor(t / 25) % 2 === 0) G.text(ctx, '点击收下', W / 2, H - 18, { size: 10, align: 'center', color: '#c0c0e0' });
      } else if (!this.skip) G.text(ctx, '点击加速', W - 8, H - 14, { size: 8, align: 'right', color: '#6a6a8a' });
    },
  };
  yield* UI.run(game, fx);
  AU.setRate(1);
  const ms = game.mapScene;
  AU.playBgm(ms && ms.curBgm ? ms.curBgm() : 'village', { fade: 20, restart: true });
}

module.exports = { reveal, RC, RN };

// ================= 金币袋演出（第 11 次起只给金币时使用） =================
function* coinBag(game, total) {
  const W = game.W, H = game.H;
  AU.playBgm('lottery', { fade: 0, restart: true });
  AU.setRate(1.1);
  const cx = W / 2, gy = Math.round(H * 0.62);
  const coins = [];
  let y = -40, vy = 0, landed = false, flash = 0, quake = 0, shown = 0, burstT = -1;
  const fx = {
    done: false, t: 0,
    update(inp) {
      this.t++;
      const tap = inp.pressed.a || inp.pressed.b || inp.tap;
      if (!landed) {
        vy += 0.7;
        y += vy;
        if (y >= gy) {
          y = gy;
          if (vy > 3) {
            vy = -vy * 0.35;
            AU.se('chestland');
            quake = 4;
          } else {
            landed = true;
            this.t = 0;
            AU.se('drumroll');
          }
        }
        return;
      }
      if (burstT < 0 && (this.t > 55 || tap)) {
        burstT = 0;
        flash = 0.7;
        quake = 10;
        AU.se('burst');
        AU.se('jingle_common');
        for (let i = 0; i < 90; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 3 + Math.random() * 5;
          coins.push({ x: cx, y: gy - 20, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 70 + Math.random() * 40, spin: Math.random() * 6 });
        }
        return;
      }
      if (burstT >= 0) {
        burstT++;
        // 数字滚动
        if (shown < total) {
          shown = Math.min(total, shown + Math.max(1, Math.ceil(total / 40)));
          if (burstT % 3 === 0) AU.se('coin');
        }
        if (burstT > 50 && tap) this.done = true;
      }
    },
    draw(ctx) {
      const t = this.t;
      ctx.save();
      if (quake > 0) {
        ctx.translate(Math.round((Math.random() - 0.5) * quake), Math.round((Math.random() - 0.5) * quake));
        quake *= 0.85;
        if (quake < 0.5) quake = 0;
      }
      ctx.fillStyle = 'rgba(6,2,18,0.82)';
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // 金色放射光
      ctx.save();
      ctx.translate(cx, gy - 20);
      ctx.rotate(t / 150);
      for (let i = 0; i < 14; i++) {
        ctx.rotate(Math.PI / 7);
        ctx.fillStyle = 'rgba(255,210,80,0.07)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-12, -260);
        ctx.lineTo(12, -260);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // 钱袋
      if (burstT < 0) {
        const charge = landed ? Math.min(1, t / 55) : 0;
        const wob = landed ? Math.sin(t * (0.4 + charge)) * (1 + charge * 3) : 0;
        const puff = 1 + charge * 0.25 + (landed ? Math.abs(Math.sin(t / 6)) * 0.04 : 0);
        ctx.save();
        ctx.translate(Math.round(cx + wob), Math.round(y));
        ctx.scale(puff, puff * (1 - Math.abs(wob) * 0.01));
        // 袋身
        ctx.fillStyle = '#7a4a1e';
        ctx.beginPath();
        ctx.arc(0, -16, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#b8742e';
        ctx.beginPath();
        ctx.arc(-2, -18, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(-11, -26, 4, 6);
        // 袋口和绳
        ctx.fillStyle = '#7a4a1e';
        ctx.fillRect(-7, -38, 14, 6);
        ctx.fillStyle = '#e8b84a';
        ctx.fillRect(-9, -34, 18, 2);
        // 金币标记
        ctx.fillStyle = '#ffd23c';
        ctx.beginPath();
        ctx.arc(-2, -16, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9a6010';
        ctx.fillRect(-3, -20, 2, 8);
        ctx.restore();
        // 蓄力光晕
        if (landed) {
          const gg = ctx.createRadialGradient(cx, gy - 18, 2, cx, gy - 18, 30 + charge * 30);
          gg.addColorStop(0, 'rgba(255,220,100,' + (0.25 + charge * 0.4) + ')');
          gg.addColorStop(1, 'rgba(255,220,100,0)');
          ctx.fillStyle = gg;
          ctx.fillRect(cx - 70, gy - 90, 140, 140);
        }
      }
      // 金币喷泉
      for (const c of coins) {
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.15;
        if (c.y > H - 8) {
          c.y = H - 8;
          c.vy *= -0.4;
          c.vx *= 0.7;
        }
        c.life--;
        ctx.globalAlpha = Math.max(0, Math.min(1, c.life / 20));
        const w = Math.abs(Math.sin((t + c.spin * 10) / 4)) * 4 + 1;
        ctx.fillStyle = '#ffd23c';
        ctx.fillRect(Math.round(c.x - w / 2), Math.round(c.y), Math.round(w), 4);
        ctx.fillStyle = '#fff4b0';
        ctx.fillRect(Math.round(c.x - w / 2), Math.round(c.y), 1, 1);
      }
      ctx.globalAlpha = 1;
      for (let i = coins.length - 1; i >= 0; i--) if (coins[i].life <= 0) coins.splice(i, 1);
      ctx.restore();
      if (flash > 0) {
        ctx.fillStyle = 'rgba(255,240,200,' + flash + ')';
        ctx.fillRect(0, 0, W, H);
        flash *= 0.82;
        if (flash < 0.02) flash = 0;
      }
      // 金额
      if (burstT >= 0) {
        const sc = burstT < 8 ? 0.5 + burstT * 0.1 : 1 + Math.max(0, (shown >= total ? 0 : 0.05));
        ctx.save();
        ctx.translate(cx, gy - 70);
        ctx.scale(sc, sc);
        ctx.font = G.font(22, true);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#5a3000';
        ctx.strokeText('+' + shown + ' G', 0, 0);
        ctx.fillStyle = '#ffe680';
        ctx.fillText('+' + shown + ' G', 0, 0);
        ctx.lineWidth = 1;
        ctx.restore();
        if (burstT > 50 && Math.floor(t / 25) % 2 === 0) G.text(ctx, '点击收下', W / 2, H - 18, { size: 10, align: 'center', color: '#c0c0e0' });
      }
      G.text(ctx, '金币补给', W / 2, 14, { size: 13, bold: true, align: 'center', color: '#ffe680' });
    },
  };
  yield* UI.run(game, fx);
  AU.setRate(1);
  const ms = game.mapScene;
  AU.playBgm(ms && ms.curBgm ? ms.curBgm() : 'village', { fade: 20, restart: true });
}
module.exports.coinBag = coinBag;

};
__mods["js/ui/curtain.js"]=function(module,exports,require){
// 广告前后的 Q 版小剧场：两只吉祥物（灯灯企鹅、晨羽鸟），一只拉绳收放帷幕，
// 另一只随机表演（扛旗狂奔 / 滚地毯 / 乘气球飘过）；道歉时跪地磕头，道谢时飞吻
const G = require('../core/gfx.js');
const AU = require('../systems/audio.js');
const UI = require('./ui.js');

const CAST = ['penguin', 'dawnbird'];
// 吉祥物像素图还没到时，用主角小人顶替
const FALLBACK = { penguin: 'silas', dawnbird: 'mira' };
// 主角姿势 -> 吉祥物姿势
const POSE_MAP = { attack: 'run', cast: 'cheer', hurt: 'pull', idle: 'idle', ko: 'bow' };
const GAGS = ['flag', 'carpet', 'balloon'];

// ---------- 帷幕 ----------
// drop：下沿位置（0=完全收起，H=完全落下）
function drawCurtain(ctx, W, H, drop, t, wobble) {
  if (drop > 0) {
    const folds = 14, fw = W / folds;
    for (let i = 0; i < folds; i++) {
      const x = i * fw;
      const g = ctx.createLinearGradient(x, 0, x + fw, 0);
      g.addColorStop(0, '#5a0c18');
      g.addColorStop(0.35, '#b8213a');
      g.addColorStop(0.55, '#d63a50');
      g.addColorStop(1, '#5a0c18');
      ctx.fillStyle = g;
      const sway = Math.sin(t / 6 + i) * (wobble || 0) + Math.sin(t / 20 + i) * 1.2;
      const y = drop + Math.sin(((i + 0.5) / folds) * Math.PI) * 6 + sway;
      ctx.fillRect(Math.floor(x), 0, Math.ceil(fw) + 1, y);
      ctx.fillStyle = '#e8b84a';
      ctx.fillRect(Math.floor(x), y - 3, Math.ceil(fw) + 1, 3);
      ctx.fillStyle = '#ffd76a';
      for (let k = 2; k < fw; k += 4) ctx.fillRect(Math.floor(x + k), y, 1, 4);
    }
  }
  // 顶部帷幔（始终可见）
  ctx.fillStyle = '#7a1424';
  for (let i = 0; i < 7; i++) {
    const cx = (i + 0.5) * (W / 7), rx = W / 14 + 2;
    ctx.save();
    ctx.translate(cx, 0);
    ctx.scale(1, 16 / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e8b84a';
  ctx.fillRect(0, 0, W, 3);
}

// ---------- Q 版小人 ----------
// 以脚底中心 (x, y) 为锚点；sx/sy 挤压拉伸；flip 面朝右；rot 旋转
function chibi(ctx, id, pose, x, y, size, o) {
  o = o || {};
  let img, flip = !!o.flip, rot = o.rot || 0;
  if (G.hasMascot(id)) {
    // 吉祥物面朝右：与主角（面朝左）相反；晨羽鸟比企鹅高
    const mp = o.mpose || POSE_MAP[pose] || 'idle';
    img = G.mascot(id, mp, o.frame || 0, !flip);
    size = size * (img.height / 32) * 0.95;
    if (o.mpose === 'bow' || o.mpose === 'kiss') rot = 0;
  } else img = G.battler(FALLBACK[id] || id, pose || 'idle');
  const s = size / (img.height || 32);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (rot) ctx.rotate(rot);
  ctx.scale(s * (o.sx || 1), s * (o.sy || 1));
  if (!G.hasMascot(id) && flip) ctx.scale(-1, 1);
  ctx.drawImage(img, -img.width / 2, -img.height);
  ctx.restore();
}
function sweat(ctx, x, y, t) {
  for (let i = 0; i < 2; i++) {
    const k = ((t + i * 9) % 18) / 18;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = '#9fe0ff';
    const dx = x + (i ? 10 : -8) + (i ? 1 : -1) * k * 10, dy = y - 6 + k * 14 - Math.sin(k * Math.PI) * 10;
    ctx.fillRect(Math.round(dx), Math.round(dy), 3, 4);
    ctx.fillRect(Math.round(dx) + 1, Math.round(dy) - 1, 1, 1);
  }
  ctx.globalAlpha = 1;
}
function heart(ctx, x, y, c) {
  ctx.fillStyle = c || '#ff6b8a';
  ctx.fillRect(x - 3, y - 2, 2, 2);
  ctx.fillRect(x + 1, y - 2, 2, 2);
  ctx.fillRect(x - 4, y, 8, 2);
  ctx.fillRect(x - 3, y + 2, 6, 1);
  ctx.fillRect(x - 2, y + 3, 4, 1);
  ctx.fillRect(x - 1, y + 4, 2, 1);
}
// 可缩放的大桃心（带高光和描边）
function bigHeart(ctx, x, y, scale, alpha, rot) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha == null ? 1 : alpha));
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-10, -1, -8, -9, 0, -4);
  ctx.bezierCurveTo(8, -9, 10, -1, 0, 6);
  ctx.closePath();
  ctx.fillStyle = '#ff4f7a';
  ctx.fill();
  ctx.lineWidth = 1 / scale;
  ctx.strokeStyle = '#8a1030';
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(-5, -5, 2, 2);
  ctx.restore();
}
function dust(ctx, x, y, t) {
  ctx.fillStyle = 'rgba(230,220,200,0.7)';
  for (let i = 0; i < 4; i++) {
    const k = ((t + i * 5) % 16) / 16;
    ctx.globalAlpha = 0.7 * (1 - k);
    ctx.beginPath();
    ctx.arc(x - k * 18 - i * 3, y - k * 6, 2 + k * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// 大字（带描边）
function bigText(ctx, s, x, y, size, color, stroke) {
  ctx.font = G.font(size, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = stroke || '#3a1020';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color || '#fff';
  ctx.fillText(s, x, y);
  ctx.lineWidth = 1;
}

// ---------- 三种表演（p：进度 0~1） ----------
function gagFlag(ctx, W, H, id, p, t, text) {
  const x = -60 + p * (W + 160);
  const gy = H - 22;
  const run = Math.sin(t * 0.9);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(x - 40 - ((t * 7 + i * 23) % 60)), gy - 14 - i * 9, 18 + (i % 2) * 10, 1);
  dust(ctx, x - 10, gy, t);
  // 旗杆 + 向后飘的旗面
  const poleX = x + 8, top = gy - 118;
  ctx.fillStyle = '#7a4a20';
  ctx.fillRect(Math.round(poleX), top, 3, 104);
  ctx.fillStyle = '#ffd23c';
  ctx.fillRect(Math.round(poleX) - 1, top - 4, 5, 5);
  const fw = 120, fh = 40;
  ctx.save();
  ctx.translate(poleX, top + 2);
  for (let i = 0; i < fw; i += 4) {
    const wave = Math.sin(t * 0.5 - i / 14) * (2 + i / 30);
    ctx.fillStyle = i % 8 ? '#fff6dc' : '#ffefc8';
    ctx.fillRect(-i - 4, wave, 4, fh);
    ctx.fillStyle = '#e04040';
    ctx.fillRect(-i - 4, wave, 4, 3);
    ctx.fillRect(-i - 4, wave + fh - 3, 4, 3);
  }
  ctx.restore();
  chibi(ctx, id, 'attack', x, gy - Math.abs(run) * 4, 60, { flip: true, sx: 1 + run * 0.06, sy: 1 - run * 0.06, rot: 0.12, mpose: 'run', frame: Math.floor(t / 5) });
}
function gagCarpet(ctx, W, H, id, p, t, text) {
  const gy = H - 22;
  const x = -20 + p * (W + 30);
  const left = -20, len = Math.max(0, x - left);
  ctx.fillStyle = '#a0182c';
  ctx.fillRect(left, gy - 12, len, 14);
  ctx.fillStyle = '#f0c040';
  ctx.fillRect(left, gy - 12, len, 2);
  ctx.fillRect(left, gy, len, 2);
  const r = 8 + (1 - p) * 7;
  ctx.save();
  ctx.translate(x, gy - r);
  ctx.rotate(t * 0.3);
  ctx.fillStyle = '#a0182c';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f0c040';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.6, 0, Math.PI * 1.6);
  ctx.stroke();
  ctx.restore();
  // 角色弯腰推地毯卷
  const push = Math.sin(t * 0.6);
  chibi(ctx, id, 'attack', x - r - 16, gy + 2, 52, { flip: true, rot: 0.2 + push * 0.06, sy: 0.95, mpose: 'run', frame: Math.floor(t / 7) });
  sweat(ctx, x - r - 16, gy - 50, t);
}
function gagBalloon(ctx, W, H, id, p, t, text) {
  const x = -50 + p * (W + 100);
  const y = H * 0.66 + Math.sin(t / 18) * 10 - Math.sin(p * Math.PI) * 24;
  const cols = ['#ff5a6a', '#ffd23c', '#5ad0ff', '#a874ec', '#6ef08a'];
  for (let i = 0; i < 5; i++) {
    const bx = x - 22 + i * 11 + Math.sin(t / 10 + i) * 2, by = y - 122 - (i % 2) * 12;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(bx, by + 9);
    ctx.lineTo(x, y - 60);
    ctx.stroke();
    ctx.fillStyle = cols[i];
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(bx - 4, by - 4, 2, 3);
  }
  chibi(ctx, id, 'cast', x, y, 56, { rot: Math.sin(t / 7) * 0.15, mpose: 'hang', flip: true });
}

// ---------- 拉绳的人 ----------
function puller(ctx, id, x, y, k, t, side, strain, lifted) {
  ctx.strokeStyle = '#e8c070';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - side * 6, 0);
  ctx.lineTo(x - side * 6, y - 40 + k * 12);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = '#e8b84a';
  ctx.fillRect(x - side * 6 - 2, y - 42 + k * 12, 5, 5);
  chibi(ctx, id, k > 0.5 ? 'hurt' : 'cast', x, y, 50, { flip: side < 0, sx: 1 + k * 0.12, sy: 1 - k * 0.12, rot: side * (0.15 + k * 0.2), mpose: lifted ? 'hang' : 'pull' });
  if (strain) sweat(ctx, x, y - 48, t);
}

// mode: 'sorry'（表演后三人拉下帷幕，帷幕砸到头） | 'thanks'（帷幕前表演、全员蹦跳，三人拉绳升幕被拽上天）
function* scene(game, heroId, mode) {
  const W = game.W, H = game.H;
  const text = mode === 'sorry' ? '对不起~' : '谢谢您！';
  const star = CAST.indexOf(heroId) >= 0 ? heroId : CAST[Math.floor(Math.random() * CAST.length)];
  const pullers = CAST.filter((c) => c !== star);
  const gag = GAGS[Math.floor(Math.random() * GAGS.length)];
  const T_GAG = 24, T_GAG_END = 124;
  const T_PULL = mode === 'sorry' ? 128 : 168, T_END = mode === 'sorry' ? 225 : 225;
  let voiced = false, confetti = [];
  const box = {
    done: false, t: 0,
    update(inp) {
      this.t++;
      const t = this.t;
      if (t === T_GAG) AU.se(gag === 'balloon' ? 'boing' : gag === 'carpet' ? 'skid' : 'dash');
      if (!voiced && t > T_GAG + 45) {
        voiced = true;
        AU.voice(star, mode);
      }
      if (t === T_PULL) AU.se('whoosh');
      if (mode === 'sorry' && t === T_PULL + 32) AU.se('bonk');
      if (mode === 'thanks' && t === T_PULL + 12) AU.se('boing');
      if (t > 50 && (inp.pressed.a || inp.tap)) this.t = Math.max(this.t, T_END - 12);
      if (this.t >= T_END) this.done = true;
    },
    draw(ctx) {
      const t = this.t;
      ctx.fillStyle = mode === 'sorry' ? 'rgba(10,4,16,' + Math.min(0.88, t / 20) + ')' : '#12081a';
      ctx.fillRect(0, 0, W, H);
      const spot = ctx.createRadialGradient(W / 2, H - 40, 10, W / 2, H - 40, W * 0.55);
      spot.addColorStop(0, 'rgba(255,240,200,0.22)');
      spot.addColorStop(1, 'rgba(255,240,200,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#5a3418';
      ctx.fillRect(0, H - 22, W, 22);
      ctx.fillStyle = '#7a4a24';
      for (let x = 0; x < W; x += 24) ctx.fillRect(x, H - 22, 22, 2);
      let drop;
      if (mode === 'sorry') drop = t < T_PULL ? 0 : Math.min(H + 10, ((t - T_PULL) / 32) * (H + 10));
      else drop = t < T_PULL ? H + 10 : Math.max(0, (H + 10) * (1 - (t - T_PULL) / 30));
      const gp = Math.max(0, Math.min(1, (t - T_GAG) / (T_GAG_END - T_GAG)));
      const drawGag = () => {
        if (t < T_GAG || t > T_GAG_END + 5) return;
        if (gag === 'flag') gagFlag(ctx, W, H, star, gp, t, text);
        else if (gag === 'carpet') gagCarpet(ctx, W, H, star, gp, t, text);
        else gagBalloon(ctx, W, H, star, gp, t, text);
      };
      if (mode === 'sorry') {
        drawGag();
        drawCurtain(ctx, W, H, drop, t, t > T_PULL ? 3 : 0);
      } else {
        drawCurtain(ctx, W, H, drop, t, t > T_PULL ? 4 : 0);
        drawGag();
      }
      // 拉绳三人（左 1，右 2）
      const pulling = t > T_PULL - 24 && t < T_PULL + 36;
      const k = pulling ? (Math.sin((t - T_PULL) * 0.5) + 1) / 2 : 0.2 + Math.sin(t / 12) * 0.1;
      const pos = pullers.length === 1 ? [[W - 64, 1]] : [[30, -1], [W - 30, 1], [W - 66, 1]];
      pullers.forEach((id, i) => {
        const [x, side] = pos[i];
        let y = H - 22;
        const lifted = mode === 'thanks' && t > T_PULL + 10;
        if (lifted) y -= Math.min(H + 60, (t - T_PULL - 10) * 6); // 抓着绳子被帷幕拽上天
        if (y < -60) return;
        puller(ctx, id, x, y, lifted ? 0.9 : k, t + i * 7, side, pulling || lifted, lifted);
        if (lifted && !G.hasMascot(id)) {
          ctx.fillStyle = '#3a2030';
          ctx.fillRect(Math.round(x - 6 + Math.sin(t) * 3), Math.round(y - 2), 3, 7);
          ctx.fillRect(Math.round(x + 4 - Math.sin(t) * 3), Math.round(y - 2), 3, 7);
        }
      });
      // sorry：帷幕砸下后，主角从幕前跪下连连磕头，头顶冒星星、冷汗直流
      if (mode === 'sorry' && t > T_PULL + 32) {
        const tt = t - T_PULL - 32;
        const k2 = Math.min(1, tt / 8);
        const squash = Math.max(0, 0.35 - tt / 20);
        // 跪姿：身体前倾贴地，磕头时上下起伏
        const bow = tt < 10 ? (tt / 10) * 0.55 : 0.55 + Math.abs(Math.sin((tt - 10) / 4)) * 0.35;
        const cx = W / 2, gy = H - 22;
        // 跪姿：整体压低（腿收在身下），以膝盖为支点向前（左）磕头
        const mbow = G.hasMascot(star);
        chibi(ctx, star, 'idle', cx, gy + (mbow ? Math.abs(Math.sin(tt / 4)) * -4 : 8) + (1 - k2) * 50, 66, { sy: (1 - squash) * (mbow ? 1 : 0.74), sx: 1.05 + squash * 0.5, rot: -bow, mpose: 'bow' });
        // 磕头时地面冒出小尘土和“咚”的冲击线
        if (tt > 10 && Math.abs(Math.sin((tt - 10) / 4)) < 0.15) {
          ctx.fillStyle = '#fff';
          for (let i = -2; i <= 2; i++) ctx.fillRect(Math.round(cx - 34 + i * 6), gy - 8 - Math.abs(i) * 2, 1, 4);
        }
        for (let i = 0; i < 3; i++) {
          const a = t / 6 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#ffe680';
          const sx = cx - 24 + Math.cos(a) * 16, sy = gy - 46 + Math.sin(a) * 5;
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 3, 2, 7);
          ctx.fillRect(Math.round(sx) - 3, Math.round(sy) - 1, 7, 2);
        }
        sweat(ctx, cx - 10, gy - 40, t);
      }
      // thanks：表演结束后主角飞吻，一颗大桃心飞向镜头，再冒出一串小爱心
      if (mode === 'thanks' && t > T_GAG_END - 10 && t < T_PULL + 14) {
        const kt = t - T_GAG_END + 10;
        const k3 = Math.min(1, kt / 10);
        const cx = W / 2, gy = H - 22;
        // 先手贴嘴（idle 微缩），再向前一送（cast 举手）
        const throwing = kt > 22;
        const hop = throwing ? Math.abs(Math.sin(kt / 6)) * 6 : 0;
        chibi(ctx, star, throwing ? 'cast' : 'idle', cx, gy - hop, 66 * k3, { sx: 1 + (1 - k3) * 0.3, rot: throwing ? -0.08 : 0.05, mpose: throwing ? 'cheer' : 'kiss', flip: true });
        if (!throwing && kt > 8) bigHeart(ctx, cx - 14, gy - 44, 0.5, 1);
        if (throwing) {
          // 大桃心：从手边飞向画面中央，越飞越大，轻轻摇摆
          const f = Math.min(1, (kt - 22) / 28);
          const hx = cx - 20 + (0 - 20) * f, hy = gy - 50 - f * (H * 0.35);
          const sc = 0.7 + f * 2.6 + Math.sin(kt / 3) * 0.12;
          const hold = kt - 22 > 40 ? Math.max(0, 1 - (kt - 62) / 20) : 1;
          bigHeart(ctx, hx, hy, sc, hold, Math.sin(kt / 5) * 0.15);
          // 小爱心四散
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + kt / 20, r = 10 + (kt - 22) * 1.4;
            const fx = hx + Math.cos(a) * r, fy = hy + Math.sin(a) * r * 0.7;
            ctx.globalAlpha = Math.max(0, 1 - (kt - 22) / 45);
            heart(ctx, Math.round(fx), Math.round(fy), i % 2 ? '#ff9ab0' : '#ff6b8a');
          }
          ctx.globalAlpha = 1;
        }
      }
      if (mode === 'thanks' && t > T_GAG_END - 10 && t % 2 === 0) confetti.push({ x: Math.random() * W, y: -6, vy: 1 + Math.random() * 1.5, vx: Math.random() - 0.5, c: ['#ff5a6a', '#ffd23c', '#5ad0ff', '#a874ec', '#6ef08a'][Math.floor(Math.random() * 5)] });
      for (const c of confetti) {
        c.y += c.vy;
        c.x += c.vx + Math.sin(c.y / 10) * 0.5;
        ctx.fillStyle = c.c;
        ctx.fillRect(Math.round(c.x), Math.round(c.y), 3, 2);
      }
      confetti = confetti.filter((c) => c.y < H + 5);
      if (mode === 'sorry' && t > T_END - 20) {
        ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, (t - T_END + 20) / 18) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      if (t > 50 && t < T_END - 15) G.text(ctx, '点击跳过', W - 6, H - 12, { size: 8, align: 'right', color: '#aa8890' });
    },
  };
  yield* UI.run(game, box);
}

function pickHero() {
  return CAST[Math.floor(Math.random() * CAST.length)];
}

module.exports = { scene, pickHero, drawCurtain, GAGS };

};
__mods["js/ui/menu.js"]=function(module,exports,require){
// 地图菜单、商店、旅店、存档界面
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const MAPS = require('../data/maps.js');
const ST = require('../systems/state.js');
const ADS = require('../systems/ads.js');
const UI = require('./ui.js');
const AU = require('../systems/audio.js');

function fmtTime(frames) {
  const m = Math.floor(frames / 3600);
  return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2);
}

const ROW_H = 44;
const NR = () => Math.max(3, Math.min(4, ST.s.party.length)); // 队伍面板行数

// 队伍面板（主菜单左侧）
function drawParty(ctx, game, x, y, w, highlight) {
  G.win(ctx, x, y, w, ROW_H * NR() + 12);
  ST.partyHeroes().forEach((h, i) => {
    const st = ST.stats(h);
    const d = DB.heroes[h.id];
    const ry = y + 6 + i * ROW_H;
    if (highlight === i) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 4, ry, w - 8, ROW_H - 2);
    }
    const face = G.face(d.portrait || h.id);
    if (face) G.drawSmooth(ctx, face, x + 22, ry + 2, 38, 38);
    else ctx.drawImage(G.battler(d.battler || h.id, h.hp > 0 ? 'idle' : 'ko'), x + 26, ry + 8, 24, 24);
    const tx = x + 68;
    G.text(ctx, d.name, tx, ry + 3, { size: 12, color: h.hp > 0 ? '#fff' : '#ff6060' });
    G.text(ctx, d.cls || '', tx, ry + 19, { size: 10, color: '#b0b8e0' });
    G.text(ctx, 'Lv ' + h.lv, tx + 62, ry + 3, { size: 11, color: '#ffe680' });
    const sto = ST.normSt(h);
    const tags = [['poison', '毒', '#c080ff'], ['silence', '默', '#80d0ff'], ['stone', '石', '#b0b0b0']].filter((x) => sto[x[0]]);
    tags.forEach((x, k) => G.text(ctx, x[1], tx + 62 + k * 11, ry + 19, { size: 10, color: x[2] }));
    const bx = tx + 104, bw = Math.max(60, w - (bx - x) - 12);
    G.text(ctx, 'HP', bx, ry + 2, { size: 9, color: '#a0a8d8' });
    G.text(ctx, h.hp + '/' + st.mhp, bx + bw, ry + 1, { size: 11, align: 'right' });
    G.bar(ctx, bx, ry + 15, bw, 3, h.hp / st.mhp, '#60e070');
    G.text(ctx, 'MP', bx, ry + 21, { size: 9, color: '#a0a8d8' });
    G.text(ctx, h.mp + '/' + st.mmp, bx + bw, ry + 20, { size: 11, align: 'right' });
    G.bar(ctx, bx, ry + 34, bw, 3, st.mmp ? h.mp / st.mmp : 0, '#60a0ff');
  });
}

function partyBounds(game) {
  return { x: 6, y: 6, w: game.W - 118 };
}

// 选择队员
function* pickMember(game, o) {
  o = o || {};
  const b = partyBounds(game);
  const list = new UI.List(game, {
    items: ST.partyHeroes().map((h) => ({ text: '' })),
    x: b.x + 2, y: b.y, w: 24, rowH: ROW_H, maxRows: 4, pad: 6, noWindow: true, noOutsideCancel: false,
    outsideHit: (p) => {
      if (UI.inRect(p, b.x, b.y, b.w, ROW_H * NR() + 12)) {
        const i = Math.floor((p.y - b.y - 6) / ROW_H);
        if (i >= 0 && i < ST.s.party.length) {
          list.cursor = i;
          list.finish(i);
          return true;
        }
      }
      return false;
    },
  });
  const hint = o.hint ? new UI.Box(game, { drawFn: (ctx) => {
    G.win(ctx, b.x, game.H - 28, b.w, 22);
    G.text(ctx, o.hint, b.x + 10, game.H - 23, { size: 11, color: '#ffe680' });
  } }) : null;
  if (hint) game.ui.push(hint);
  const r = yield* UI.run(game, list);
  if (hint) game.ui.splice(game.ui.indexOf(hint), 1);
  return r;
}

function* mainMenu(game) {
  const W = game.W, H = game.H;
  const b = partyBounds(game);
  const bg = new UI.Box(game, {
    drawFn: (ctx) => {
      ctx.fillStyle = 'rgba(0,0,20,0.55)';
      ctx.fillRect(0, 0, W, H);
      drawParty(ctx, game, b.x, b.y, b.w);
      const iy = H - 52;
      G.win(ctx, W - 106, iy, 100, 46);
      G.text(ctx, '金币', W - 98, iy + 7, { size: 10, color: '#a0a8d8' });
      G.text(ctx, ST.s.gold + ' G', W - 14, iy + 6, { size: 11, align: 'right', color: '#ffe680' });
      G.text(ctx, '时间', W - 98, iy + 25, { size: 10, color: '#a0a8d8' });
      G.text(ctx, fmtTime(ST.s.frames), W - 14, iy + 24, { size: 11, align: 'right' });
      const mn = (MAPS[ST.s.map] || {}).name || '';
      G.win(ctx, b.x, ROW_H * NR() + 22, b.w, 22);
      G.text(ctx, '所在地：' + mn, b.x + 10, ROW_H * NR() + 27, { size: 11 });
    },
  });
  game.ui.push(bg);
  let cur = 0;
  while (true) {
    const left = ADS.remaining();
    const items = [
      { id: 'item', text: '物品' }, { id: 'skill', text: '技能' }, { id: 'equip', text: '装备' }, { id: 'status', text: '状态' },
      { id: 'order', text: '队列' }, { id: 'quest', text: '任务' }, { id: 'save', text: '存档' },
    ];
    if (ADS.enabled()) items.push({ id: 'ad', text: '补给', right: left + '/' + ADS.CONFIG.dailyLimit, color: '#a0ffa0' });
    items.push({ id: 'settings', text: '设置' });
    const list = new UI.List(game, { items, x: W - 106, y: game.top, w: 100, rowH: 16, size: 12, maxRows: 9, cursor: cur });
    const c = yield* UI.run(game, list);
    if (c < 0) break;
    cur = c;
    const id = items[c].id;
    if (id === 'item') yield* itemMenu(game);
    else if (id === 'skill') yield* skillMenu(game);
    else if (id === 'equip') yield* equipMenu(game);
    else if (id === 'status') yield* statusMenu(game);
    else if (id === 'order') yield* orderMenu(game);
    else if (id === 'quest') yield* questMenu(game);
    else if (id === 'save') yield* saveMenu(game, true);
    else if (id === 'ad') yield* adSupply(game);
    else if (id === 'settings' && (yield* settingsMenu(game)) === 'title') {
      game.ui.splice(game.ui.indexOf(bg), 1);
      game.toTitle();
      return;
    }
  }
  const i = game.ui.indexOf(bg);
  if (i >= 0) game.ui.splice(i, 1);
}

// ---------- 队列（选择队长） ----------
function* orderMenu(game) {
  if (ST.s.party.length < 2) {
    yield* UI.notice(game, '队伍里只有一个人。', { auto: 60 });
    return;
  }
  const m = yield* pickMember(game, { hint: '选择队长（地图上行走的角色）' });
  if (m <= 0) return;
  const id = ST.s.party.splice(m, 1)[0];
  ST.s.party.unshift(id);
  yield* UI.notice(game, DB.heroes[id].name + ' 成为了队长。', { auto: 80 });
}

// ---------- 任务 ----------
function* questMenu(game) {
  const W = game.W, H = game.H;
  const qs = Object.keys(DB.quests || {}).filter((id) => {
    const q = DB.quests[id];
    return (q.start && ST.flag(q.start)) || (q.done && ST.flag(q.done));
  });
  const items = qs.map((id) => {
    const q = DB.quests[id];
    const done = q.done && ST.flag(q.done);
    return { text: q.name, right: done ? '已完成' : '进行中', rightColor: done ? '#80ff80' : '#ffe680', id };
  });
  const list = new UI.List(game, {
    items, x: 6, y: game.top, w: W - 12, rowH: 16, maxRows: 7, title: '任务', tapTwice: true, empty: '（还没有接到任务）',
    onDraw: (ctx, i) => {
      const q = items[i] && DB.quests[items[i].id];
      G.win(ctx, 6, H - 58, W - 12, 52);
      if (!q) return;
      const lines = G.wrap(ctx, (q.giver ? '委托人：' + q.giver + '　' : '') + (q.desc || '') + (q.reward ? '　报酬：' + q.reward : ''), W - 32, 11);
      lines.slice(0, 3).forEach((l, k) => G.text(ctx, l, 14, H - 52 + k * 14, { size: 11 }));
    },
  });
  while (true) {
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    list.done = false;
  }
}

// ---------- 锻造 ----------
function* forge(game) {
  const W = game.W, H = game.H;
  if (!ST.inParty('bran')) {
    yield* UI.notice(game, '需要布兰在队伍里才能锻造。');
    return;
  }
  let cur = 0;
  while (true) {
    const chOf = (id) => {
      const r = DB.recipes[id];
      if (r.chapter) return r.chapter;
      const m = /^c(\d)_/.exec(id);
      return m ? Number(m[1]) : 1;
    };
    const ids = Object.keys(DB.recipes || {}).filter((id) => DB.items[DB.recipes[id].result] && chOf(id) <= (ST.s.chapter || 1));
    const can = (r) => ST.s.gold >= (r.gold || 0) && Object.keys(r.materials || {}).every((m) => ST.count(m) >= r.materials[m]);
    const items = ids.map((id) => {
      const r = DB.recipes[id];
      return { text: DB.items[r.result].name, right: (r.gold || 0) + 'G', disabled: !can(r), id };
    });
    const list = new UI.List(game, {
      items, x: 6, y: game.top, w: W - 12, rowH: 15, maxRows: 7, cursor: cur, tapTwice: true, title: '布兰的锻造　持有 ' + ST.s.gold + 'G', empty: '（还没有可用的配方）',
      onDraw: (ctx, i) => {
        G.win(ctx, 6, H - 58, W - 12, 52);
        const r = items[i] && DB.recipes[items[i].id];
        if (!r) return;
        const it = DB.items[r.result];
        G.text(ctx, it.desc || '', 14, H - 52, { size: 11 });
        let x = 14;
        for (const m in r.materials || {}) {
          const have = ST.count(m), need = r.materials[m];
          const s = (DB.items[m] ? DB.items[m].name : m) + ' ' + have + '/' + need;
          G.text(ctx, s, x, H - 34, { size: 11, color: have >= need ? '#a0ffa0' : '#ff9090' });
          x += G.measure(ctx, s, 11) + 14;
        }
      },
    });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    const r = DB.recipes[items[c].id];
    if (!(yield* UI.confirm(game, '花费 ' + (r.gold || 0) + ' 金币和素材，锻造「' + DB.items[r.result].name + '」？'))) continue;
    ST.s.gold -= r.gold || 0;
    for (const m in r.materials || {}) ST.addItem(m, -r.materials[m]);
    ST.addItem(r.result, 1);
    AU.se('hit');
    game.shake = 8;
    yield 12;
    AU.se('hit');
    yield 12;
    AU.se('levelup');
    yield* UI.notice(game, '叮——当！' + '\n' + '锻造出了「' + DB.items[r.result].name + '」！');
  }
}

// ---------- 设置 ----------
function* settingsMenu(game) {
  const W = game.W;
  const st = AU.settings;
  let cur = 0;
  while (true) {
    const items = [
      { text: '背景音乐', right: st.bgm ? '开' : '关' },
      { text: '音效', right: st.se ? '开' : '关' },
      { text: '文字速度', right: ['慢', '中', '快'][st.textSpeed == null ? 1 : st.textSpeed] },
      { text: '战斗自动攻击', right: ST.s.autoBattle ? '开' : '关' },
      { text: '回到标题画面', color: '#ffb0b0' },
    ];
    const list = new UI.List(game, { items, x: (W - 220) / 2, y: 50, w: 220, rowH: 20, size: 12, cursor: cur, title: '设置' });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    if (c === 0) st.bgm = !st.bgm;
    else if (c === 1) st.se = !st.se;
    else if (c === 2) st.textSpeed = ((st.textSpeed == null ? 1 : st.textSpeed) + 1) % 3;
    else if (c === 3) ST.s.autoBattle = !ST.s.autoBattle;
    else if (c === 4) {
      if (yield* UI.confirm(game, '回到标题画面吗？（未存档的进度会丢失）')) return 'title';
      continue;
    }
    AU.applySettings();
  }
}

// ---------- 物品 ----------
function fieldUsable(it) {
  if (it && it.type === 'tome') return true;
  if (!it || it.type !== 'use' || it.field === false) return false;
  const e = it.effect || {};
  return !!(e.hp || e.mp || e.hpPct || e.revive || e.cure || e.expBoost || e.repel);
}
function applyHeal(h, e) {
  const st = ST.stats(h);
  const stObj = ST.normSt(h);
  const before = { hp: h.hp, mp: h.mp, status: JSON.stringify(stObj) };
  if (e.revive) {
    if (h.hp > 0) return false;
    h.hp = Math.max(1, Math.round(st.mhp * e.revive));
  } else if (h.hp <= 0) return false;
  if (e.hp) h.hp = Math.min(st.mhp, h.hp + e.hp);
  if (e.hpPct) h.hp = Math.min(st.mhp, h.hp + Math.round(st.mhp * e.hpPct));
  if (e.mp) h.mp = Math.min(st.mmp, h.mp + e.mp);
  if (e.cure) (e.cure === true ? Object.keys(stObj) : e.cure).forEach((k) => delete stObj[k]);
  return before.hp !== h.hp || before.mp !== h.mp || before.status !== JSON.stringify(stObj);
}

function* itemMenu(game) {
  const W = game.W, H = game.H;
  let cur = 0;
  while (true) {
    const ids = Object.keys(ST.s.items).filter((id) => DB.items[id]);
    ids.sort((a, b) => order(a) - order(b));
    const items = ids.map((id) => ({ text: DB.items[id].name, right: '×' + ST.count(id), disabled: !fieldUsable(DB.items[id]), id }));
    let desc = '';
    const list = new UI.List(game, {
      items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 16, maxRows: game.top > 10 ? 8 : 9, cursor: cur, title: '物品', tapTwice: true, empty: '（空）',
      onDraw: (ctx, i) => {
        const it = items[i] && DB.items[items[i].id];
        G.win(ctx, 6, H - 30, W - 12, 24);
        G.text(ctx, it ? it.desc || '' : '', 14, H - 24, { size: 11 });
      },
    });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    const id = items[c].id;
    const it = DB.items[id];
    const e = it.effect || {};
    if (it.type === 'tome') {
      const hid = it.hero || 'eileen';
      if (!ST.inParty(hid)) {
        yield* UI.notice(game, '书上的符文晦涩难懂……\n也许懂魔法的人能读懂。');
        continue;
      }
      const h = ST.hero(hid);
      if (!ST.learn(h, it.skill)) {
        yield* UI.notice(game, DB.heroes[hid].name + ' 已经掌握了这个法术。');
        continue;
      }
      ST.addItem(id, -1);
      AU.se('levelup');
      yield* UI.notice(game, DB.heroes[hid].name + ' 读完了 ' + it.name + '，\n学会了「' + DB.skills[it.skill].name + '」！');
      continue;
    }
    if (e.expBoost) {
      ST.s.expBoost = (ST.s.expBoost || 0) + e.expBoost;
      ST.addItem(id, -1);
      yield* UI.notice(game, '接下来 ' + ST.s.expBoost + ' 场战斗经验值×2！', { auto: 120 });
      continue;
    }
    if (e.repel) {
      ST.s.repel = (ST.s.repel || 0) + e.repel;
      ST.addItem(id, -1);
      yield* UI.notice(game, '点燃了驱魔香。魔物暂时不会靠近。', { auto: 120 });
      continue;
    }
    if (it.target === 'allies') {
      let any = false;
      ST.partyHeroes().forEach((h) => (any = applyHeal(h, e) || any));
      if (any) ST.addItem(id, -1);
      else yield* UI.notice(game, '没有效果。', { auto: 60 });
      continue;
    }
    // 单体：连续使用
    while (ST.count(id) > 0) {
      const m = yield* pickMember(game, { hint: '对谁使用 ' + it.name + '？（剩 ' + ST.count(id) + '）' });
      if (m < 0) break;
      const h = ST.partyHeroes()[m];
      if (applyHeal(h, e)) ST.addItem(id, -1);
      else yield* UI.notice(game, '没有效果。', { auto: 50 });
    }
  }
}
function order(id) {
  const t = DB.items[id].type;
  return ({ use: 0, tome: 1, material: 2, weapon: 3, armor: 4, accessory: 5, key: 6 }[t] || 0) * 1000 + Object.keys(DB.items).indexOf(id);
}

// ---------- 技能 ----------
function* skillMenu(game) {
  const W = game.W, H = game.H;
  const m = yield* pickMember(game, { hint: '谁的技能？' });
  if (m < 0) return;
  const h = ST.partyHeroes()[m];
  let cur = 0;
  while (true) {
    const ids = ST.skillsOf(h);
    const items = ids.map((id) => {
      const sk = DB.skills[id];
      const usable = sk.field && ['heal', 'revive', 'cure'].indexOf(sk.type) >= 0 && h.hp > 0 && h.mp >= (sk.mp || 0);
      return { text: sk.name, right: sk.mp || 0, disabled: !usable, id };
    });
    const list = new UI.List(game, {
      items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 16, maxRows: game.top > 10 ? 7 : 8, cursor: cur, tapTwice: true,
      title: DB.heroes[h.id].name + '  MP ' + h.mp + '/' + ST.stats(h).mmp, empty: '（还没有学会技能）',
      onDraw: (ctx, i) => {
        const sk = items[i] && DB.skills[items[i].id];
        G.win(ctx, 6, H - 30, W - 12, 24);
        G.text(ctx, sk ? sk.desc || '' : '', 14, H - 24, { size: 11 });
      },
    });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    const sk = DB.skills[items[c].id];
    const targets = [];
    if (sk.target === 'allies') targets.push(...ST.partyHeroes());
    else {
      const t = yield* pickMember(game, { hint: '对谁使用 ' + sk.name + '？' });
      if (t < 0) continue;
      targets.push(ST.partyHeroes()[t]);
    }
    let any = false;
    for (const t of targets) {
      const st = ST.stats(t);
      const p = sk.power || 100;
      if (sk.type === 'heal' && t.hp > 0 && t.hp < st.mhp) {
        t.hp = Math.min(st.mhp, t.hp + Math.round(ST.stats(h).mag * (p / 100) * (0.9 + Math.random() * 0.1)));
        any = true;
      } else if (sk.type === 'revive' && t.hp <= 0) {
        t.hp = Math.max(1, Math.round(p <= 100 ? (st.mhp * p) / 100 : ST.stats(h).mag * (p / 100)));
        any = true;
      } else if (sk.type === 'cure' && t.hp > 0) {
        const so = ST.normSt(t);
        for (const k of sk.cures || ['poison', 'silence', 'sleep']) {
          if (so[k]) {
            delete so[k];
            any = true;
          }
        }
      }
    }
    if (any) h.mp -= sk.mp || 0;
    else yield* UI.notice(game, '没有效果。', { auto: 50 });
  }
}

// ---------- 装备 ----------
function* equipMenu(game) {
  const W = game.W;
  const m = yield* pickMember(game, { hint: '更换谁的装备？' });
  if (m < 0) return;
  const h = ST.partyHeroes()[m];
  const d = DB.heroes[h.id];
  let slotCur = 0;
  while (true) {
    const slots = ['weapon', 'armor', 'acc'];
    const nm = (id) => (id && DB.items[id] ? DB.items[id].name : '—');
    const st = ST.stats(h);
    const info = new UI.Box(game, {
      drawFn: (ctx) => {
        G.win(ctx, W / 2 + 4, game.top, W / 2 - 10, 120);
        G.text(ctx, d.name + '  Lv' + h.lv, W / 2 + 14, game.top + 6, { size: 12, color: '#ffe680' });
        const rows = [['攻击', st.atk], ['防御', st.def], ['魔力', st.mag], ['魔防', st.mdf], ['速度', st.spd]];
        rows.forEach((r, i) => {
          G.text(ctx, r[0], W / 2 + 14, game.top + 26 + i * 17, { size: 11, color: '#a0a8d8' });
          G.text(ctx, String(r[1]), W / 2 + 80, game.top + 26 + i * 17, { size: 11, align: 'right' });
        });
      },
    });
    game.ui.push(info);
    const list = new UI.List(game, {
      items: [{ text: '武器', right: nm(h.equip.weapon) }, { text: '防具', right: nm(h.equip.armor) }, { text: '饰品', right: nm(h.equip.acc) }],
      x: 6, y: 6, w: W / 2 - 6, rowH: 18, size: 12, cursor: slotCur, title: '装备',
    });
    const c = yield* UI.run(game, list);
    game.ui.splice(game.ui.indexOf(info), 1);
    if (c < 0) return;
    slotCur = c;
    const slot = slots[c];
    const ids = Object.keys(ST.s.items).filter((id) => {
      const it = DB.items[id];
      const ty = slot === 'acc' ? 'accessory' : slot;
      return it && it.type === ty && (!it.equip || it.equip.indexOf(h.id) >= 0);
    });
    const mainKey = { weapon: 'atk', armor: 'def', acc: null }[slot];
    const opts = [{ text: '（卸下）', id: null }].concat(ids.map((id) => {
      const o = { text: DB.items[id].name, right: '×' + ST.count(id), id };
      if (mainKey) {
        const r = gearDiff(h, slot, id).find((x) => x.k === mainKey);
        if (r.d) {
          o.right = (r.d > 0 ? '▲' : '▼') + Math.abs(r.d);
          o.rightColor = r.d > 0 ? '#5cf07a' : '#ff6b6b';
        }
      }
      return o;
    }));
    const preview = (id) => {
      const fake = { id: h.id, lv: h.lv, equip: Object.assign({}, h.equip) };
      fake.equip[slot] = id;
      return ST.stats(fake);
    };
    const pl = new UI.List(game, {
      items: opts, x: 6, y: 6, w: W / 2 - 6, rowH: 16, maxRows: 8, title: { weapon: '选择武器', armor: '选择防具', acc: '选择饰品' }[slot], tapTwice: true,
      onDraw: (ctx, i) => {
        const nid = opts[i] ? opts[i].id : null;
        const rows = gearDiff(h, slot, nid);
        G.win(ctx, W / 2 + 4, game.top, W / 2 - 10, 132);
        G.text(ctx, d.name + ' 装备后', W / 2 + 14, game.top + 6, { size: 12, color: '#ffe680' });
        rows.forEach((r, k) => {
          const yy = game.top + 24 + k * 14;
          G.text(ctx, r.n, W / 2 + 14, yy, { size: 10, color: '#a0a8d8' });
          G.text(ctx, String(r.a), W / 2 + 74, yy, { size: 10, align: 'right' });
          G.text(ctx, '→', W / 2 + 80, yy, { size: 10, color: '#a0a8d8' });
          G.text(ctx, String(r.b), W / 2 + 118, yy, { size: 10, align: 'right', color: r.d > 0 ? '#5cf07a' : r.d < 0 ? '#ff6b6b' : '#fff' });
          if (r.d) {
            arrow(ctx, W / 2 + 124, yy + 3, r.d > 0);
            G.text(ctx, String(Math.abs(r.d)), W / 2 + 133, yy, { size: 10, color: r.d > 0 ? '#5cf07a' : '#ff6b6b' });
          }
        });
        const it = nid && DB.items[nid];
        if (it) G.text(ctx, gearStatLine(it) || it.desc || '', W / 2 + 14, game.top + 24 + 7 * 14 + 2, { size: 9, color: '#c0c4e0' });
      },
    });
    const pc = yield* UI.run(game, pl);
    if (pc < 0) continue;
    const nid = opts[pc].id;
    const old = h.equip[slot];
    if (old) ST.addItem(old, 1);
    if (nid) ST.addItem(nid, -1);
    h.equip[slot] = nid;
    ST.clampHero(h);
  }
}


// ---------- 装备属性对比（商店 / 装备界面共用） ----------
const STAT_KEYS = [['atk', '攻击'], ['def', '防御'], ['mag', '魔力'], ['mdf', '魔防'], ['spd', '速度'], ['mhp', 'HP'], ['mmp', 'MP']];
const SLOT_OF = { weapon: 'weapon', armor: 'armor', accessory: 'acc' };
function isGear(it) {
  return it && !!SLOT_OF[it.type];
}
function canEquip(h, it) {
  return isGear(it) && (!it.equip || it.equip.indexOf(h.id) >= 0);
}
// 某角色把 slot 换成 newId 后的属性差
function gearDiff(h, slot, newId) {
  const fake = { id: h.id, lv: h.lv, equip: Object.assign({}, h.equip) };
  fake.equip[slot] = newId;
  const a = ST.stats(h), b = ST.stats(fake);
  return STAT_KEYS.map(([k, n]) => ({ k, n, a: a[k], b: b[k], d: b[k] - a[k] }));
}
// 小三角箭头：上升绿色、下降红色
function arrow(ctx, x, y, up) {
  ctx.fillStyle = up ? '#5cf07a' : '#ff6b6b';
  ctx.beginPath();
  if (up) {
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x + 3.5, y);
    ctx.lineTo(x + 7, y + 6);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3.5, y + 6);
    ctx.lineTo(x + 7, y);
  }
  ctx.closePath();
  ctx.fill();
}
// 一段属性变化文字：攻击 45→57 ▲12，返回绘制宽度
function drawDelta(ctx, x, y, r, full) {
  let cx = x;
  G.text(ctx, r.n, cx, y, { size: 10, color: '#a0a8d8' });
  cx += G.measure(ctx, r.n, 10) + 3;
  if (full) {
    const s = r.a + '→' + r.b;
    G.text(ctx, s, cx, y, { size: 10 });
    cx += G.measure(ctx, s, 10) + 2;
  }
  if (r.d !== 0) {
    arrow(ctx, cx, y + 3, r.d > 0);
    cx += 8;
    const s = String(Math.abs(r.d));
    G.text(ctx, s, cx, y, { size: 10, color: r.d > 0 ? '#5cf07a' : '#ff6b6b' });
    cx += G.measure(ctx, s, 10);
  }
  return cx - x;
}
// 道具自身的属性一行
function gearStatLine(it) {
  const m = { atk: 'atk', def: 'def', mag: 'mag', mdf: 'mdf', spd: 'spd', hp: 'mhp', mp: 'mmp' };
  const out = [];
  for (const k in m) if (it[k]) out.push(STAT_KEYS.find((x) => x[0] === m[k])[1] + (it[k] > 0 ? '+' : '') + it[k]);
  if (it.immune && it.immune.length) out.push('免疫:' + it.immune.map((x) => ({ poison: '毒', silence: '沉默', sleep: '睡眠', stone: '石化' }[x] || x)).join('/'));
  return out.join('  ');
}
// 全队对比面板
function drawGearCompare(ctx, x, y, w, h, itemId) {
  const it = DB.items[itemId];
  G.win(ctx, x, y, w, h);
  if (!it) return;
  G.text(ctx, it.name, x + 8, y + 5, { size: 12, color: '#ffe680' });
  const line = gearStatLine(it);
  if (line) G.text(ctx, line, x + w - 8, y + 6, { size: 10, align: 'right', color: '#d8dcf4' });
  let ry = y + 22;
  const heroes = ST.partyHeroes();
  const rowH = Math.min(34, Math.floor((h - 26) / Math.max(1, heroes.length)));
  heroes.forEach((hero) => {
    const d = DB.heroes[hero.id];
    const ok = canEquip(hero, it);
    const face = G.face(d.portrait || hero.id);
    ctx.globalAlpha = ok ? 1 : 0.4;
    if (face) G.drawSmooth(ctx, face, x + 6, ry + 1, rowH - 6, rowH - 6);
    else ctx.drawImage(G.char(d.sprite || hero.id, 'down', 0), x + 6, ry + 4, 16, 16);
    const tx = x + 6 + rowH - 2;
    G.text(ctx, d.name, tx, ry + 1, { size: 11, color: ok ? '#fff' : '#9098b8' });
    const slot = SLOT_OF[it.type];
    if (!ok) G.text(ctx, '无法装备', tx, ry + 15, { size: 10, color: '#9098b8' });
    else if (hero.equip[slot] === itemId) G.text(ctx, '已装备', tx, ry + 15, { size: 10, color: '#ffe680' });
    else {
      const cur = hero.equip[slot] && DB.items[hero.equip[slot]];
      G.text(ctx, '现：' + (cur ? cur.name : '—'), tx + 46, ry + 1, { size: 9, color: '#9098b8' });
      const diffs = gearDiff(hero, slot, itemId).filter((r) => r.d !== 0);
      if (!diffs.length) G.text(ctx, '无变化', tx, ry + 15, { size: 10, color: '#c0c4e0' });
      let cx = tx;
      for (const r of diffs) {
        if (cx > x + w - 40) break;
        cx += drawDelta(ctx, cx, ry + 15, r, diffs.length <= 2) + 8;
      }
    }
    ctx.globalAlpha = 1;
    ry += rowH;
  });
}

// ---------- 状态 ----------
function* statusMenu(game) {
  const W = game.W, H = game.H;
  let m = yield* pickMember(game, { hint: '查看谁的状态？' });
  if (m < 0) return;
  const h = ST.partyHeroes()[m];
  const d = DB.heroes[h.id];
  const st = ST.stats(h);
  const box = {
    done: false,
    update(inp) {
      if (inp.pressed.a || inp.pressed.b || inp.tap) this.done = true;
    },
    draw(ctx) {
      const dy = game.top - 6;
      ctx.save();
      ctx.translate(0, dy);
      G.win(ctx, 6, 6, W - 12, H - 12 - dy, { alpha: 1 });
      this.drawBody(ctx);
      ctx.restore();
    },
    drawBody(ctx) {
      const stand = G.standing(h.id);
      const face = G.face(d.portrait || h.id);
      if (stand) {
        // 全身立绘：靠右显示，高度贴合窗口
        const sh = H - 16 - (game.top - 6), sw = (stand.width / stand.height) * sh;
        ctx.globalAlpha = 0.95;
        G.drawSmooth(ctx, stand, W - sw - 4, 8, sw, sh);
        ctx.globalAlpha = 1;
      }
      if (face) G.drawSmooth(ctx, face, 16, 16, 64, 64);
      else ctx.drawImage(G.battler(d.battler || h.id, 'idle'), 24, 24, 48, 48);
      G.text(ctx, d.name, 92, 18, { size: 14, color: '#ffe680' });
      G.text(ctx, d.cls + '   Lv ' + h.lv, 92, 38, { size: 12 });
      G.text(ctx, '下一级还需 ' + (ST.expNext(h.lv) - h.exp) + ' 经验', 92, 56, { size: 11, color: '#b0b8e0' });
      const rows = [['HP', h.hp + '/' + st.mhp], ['MP', h.mp + '/' + st.mmp], ['攻击', st.atk], ['防御', st.def], ['魔力', st.mag], ['魔防', st.mdf], ['速度', st.spd]];
      rows.forEach((r, i) => {
        G.text(ctx, r[0], 22, 90 + i * 17, { size: 11, color: '#a0a8d8' });
        G.text(ctx, String(r[1]), 130, 90 + i * 17, { size: 11, align: 'right' });
      });
      const nm = (id) => (id && DB.items[id] ? DB.items[id].name : '—');
      G.text(ctx, '武器  ' + nm(h.equip.weapon), 160, 90, { size: 11 });
      G.text(ctx, '防具  ' + nm(h.equip.armor), 160, 107, { size: 11 });
      G.text(ctx, '饰品  ' + nm(h.equip.acc), 160, 124, { size: 11 });
      G.text(ctx, '技能', 160, 144, { size: 11, color: '#a0a8d8' });
      ST.skillsOf(h).slice(0, 12).forEach((id, i) => {
        const sk = DB.skills[id];
        G.text(ctx, sk.name + (sk.mp ? ' ' + sk.mp : ''), 160 + (i % 3) * 84, 160 + Math.floor(i / 3) * 15, { size: 10 });
      });
      if (d.bio && !stand) {
        const lines = G.wrap(ctx, d.bio, W - 120 - 200, 10);
        lines.slice(0, 4).forEach((l, i) => G.text(ctx, l, 280, 18 + i * 14, { size: 10, color: '#c0c4e0' }));
      }
    },
  };
  yield* UI.run(game, box);
}

// ---------- 存档 / 读档 ----------
function slotLabel(i) {
  const d = ST.peek(i);
  const name = i === 0 ? '自动' : '存档 ' + i;
  if (!d) return { text: name, right: '— 空 —' };
  const sm = d.summary || {};
  const mn = (MAPS[sm.map] || {}).name || '';
  return { text: name + '  ' + (sm.chapter > 1 ? '第' + sm.chapter + '章 ' : '') + mn, right: 'Lv' + sm.lv + '  ' + fmtTime(sm.frames || 0) };
}
function* saveMenu(game, isSave) {
  const W = game.W;
  const slots = isSave ? [1, 2, 3] : [0, 1, 2, 3];
  const items = slots.map((i) => {
    const l = slotLabel(i);
    if (!isSave && l.right === '— 空 —') l.disabled = true;
    return l;
  });
  const list = new UI.List(game, { items, x: (W - 300) / 2, y: 40, w: 300, rowH: 22, size: 12, title: isSave ? '保存到哪个位置？' : '读取哪个存档？' });
  const c = yield* UI.run(game, list);
  if (c < 0) return -1;
  const slot = slots[c];
  if (isSave) {
    if (ST.peek(slot) && !(yield* UI.confirm(game, '覆盖这个存档吗？'))) return -1;
    const ok = ST.save(slot);
    yield* UI.notice(game, ok ? '已保存。' : '存档失败！', { auto: 80 });
  }
  return slot;
}

// ---------- 广告补给 ----------
function* adSupply(game) {
  yield* require('./adpanel.js').adSupply(game);
}

// ---------- 商店 ----------
function* shop(game, shopId) {
  const W = game.W, H = game.H;
  const stock = (DB.shops[shopId] || []).filter((id) => DB.items[id]);
  const goldBox = new UI.Box(game, {
    drawFn: (ctx) => {
      G.win(ctx, Math.min(W - 110, game.capL - 108), 6, 104, 22);
      G.text(ctx, ST.s.gold + ' G', Math.min(W - 110, game.capL - 108) + 94, 11, { size: 12, align: 'right', color: '#ffe680' });
    },
  });
  game.ui.push(goldBox);
  let mode = 0;
  while (true) {
    mode = yield* UI.run(game, new UI.List(game, { items: [{ text: '购买' }, { text: '出售' }, { text: '离开' }], x: 6, y: 6, w: 80, rowH: 17, size: 12, cursor: mode }));
    if (mode < 0 || mode === 2) break;
    let cur = 0;
    while (true) {
      const buying = mode === 0;
      const ids = buying ? stock : Object.keys(ST.s.items).filter((id) => DB.items[id] && DB.items[id].type !== 'key' && DB.items[id].price);
      const price = (id) => (buying ? DB.items[id].price : Math.floor(DB.items[id].price / 2));
      const items = ids.map((id) => ({ text: DB.items[id].name, right: price(id) + 'G', disabled: buying && price(id) > ST.s.gold, id }));
      const LW = Math.round(W * 0.42);
      const list = new UI.List(game, {
        items, x: 6, y: 32, w: LW, cols: 1, rowH: 15, maxRows: 12, cursor: cur, tapTwice: true, title: buying ? '购买' : '出售', empty: '（没有可出售的物品）',
        onDraw: (ctx, i) => {
          const id = items[i] && items[i].id;
          const px = LW + 10, pw = W - px - 6, py = 32, ph = H - py - 6;
          if (!id) return G.win(ctx, px, py, pw, ph);
          const it = DB.items[id];
          if (isGear(it)) {
            drawGearCompare(ctx, px, py, pw, ph - 20, id);
            G.win(ctx, px, py + ph - 20, pw, 20);
            G.text(ctx, '持有 ' + ST.count(id) + '　' + (it.desc || ''), px + 8, py + ph - 16, { size: 10, color: '#c0c4e0' });
          } else {
            G.win(ctx, px, py, pw, ph);
            G.text(ctx, it.name, px + 8, py + 6, { size: 12, color: '#ffe680' });
            G.wrap(ctx, it.desc || '', pw - 16, 11).slice(0, 5).forEach((l, k) => G.text(ctx, l, px + 8, py + 26 + k * 15, { size: 11 }));
            G.text(ctx, '持有 ' + ST.count(id), px + 8, py + ph - 18, { size: 10, color: '#b0b8e0' });
          }
        },
      });
      // 装备类在列表右侧标出"有人能提升"
      items.forEach((o) => {
        const it = DB.items[o.id];
        if (buying && isGear(it)) {
          const better = ST.partyHeroes().some((h) => canEquip(h, it) && gearDiff(h, SLOT_OF[it.type], o.id).some((r) => r.d > 0) && !gearDiff(h, SLOT_OF[it.type], o.id).some((r) => r.d < 0));
          if (better) o.mark = 'up';
        }
      });
      const c = yield* UI.run(game, list);
      if (c < 0) break;
      cur = c;
      const id = items[c].id;
      const it = DB.items[id];
      const max = buying ? Math.min(99 - ST.count(id), Math.floor(ST.s.gold / price(id))) : ST.count(id);
      if (max <= 0) continue;
      const q = yield* UI.run(game, new UI.Quantity(game, { label: it.name, max, price: price(id) }));
      if (!q) continue;
      if (buying) {
        ST.s.gold -= price(id) * q;
        ST.addItem(id, q);
      } else {
        ST.s.gold += price(id) * q;
        ST.addItem(id, -q);
      }
      if (buying && isGear(it)) {
        // 询问是否立即装备
        const who = ST.partyHeroes().filter((h) => canEquip(h, it));
        if (who.length && (yield* UI.confirm(game, '现在就装备吗？'))) {
          let h = who[0];
          if (who.length > 1) {
            const k = yield* UI.choice(game, '给谁装备？', who.map((x) => {
              const ds = gearDiff(x, SLOT_OF[it.type], id).filter((r) => r.d);
              return DB.heroes[x.id].name + (ds.length ? '  ' + ds.slice(0, 2).map((r) => r.n + (r.d > 0 ? '▲' : '▼') + Math.abs(r.d)).join(' ') : '');
            }));
            h = who[k] || who[0];
          }
          const sl = SLOT_OF[it.type];
          const old = h.equip[sl];
          if (old) ST.addItem(old, 1);
          ST.addItem(id, -1);
          h.equip[sl] = id;
          ST.clampHero(h);
        }
      }
    }
  }
  game.ui.splice(game.ui.indexOf(goldBox), 1);
}

module.exports = { mainMenu, saveMenu, shop, fmtTime, adSupply, forge };

};
__mods["js/ui/ui.js"]=function(module,exports,require){
// 通用 UI 控件 + generator 辅助
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const AU = require('../systems/audio.js');

function inRect(p, x, y, w, h) {
  return p && p.x >= x && p.x < x + w && p.y >= y && p.y < y + h;
}

// ---------------- 列表 ----------------
class List {
  constructor(game, o) {
    this.game = game;
    Object.assign(
      this,
      { x: 0, y: 0, w: 100, cols: 1, rowH: 15, maxRows: 8, cursor: 0, cancel: true, pad: 6, title: null, size: 11, tapTwice: false, noWindow: false, items: [] },
      o
    );
    this.top = 0;
    this.done = false;
    this.result = -1;
    this.bad = 0;
    this.t = 0;
    if (this.cursor >= this.items.length) this.cursor = 0;
    this._fix();
  }
  get rows() {
    return Math.ceil(this.items.length / this.cols);
  }
  get visRows() {
    return Math.max(1, Math.min(this.rows, this.maxRows));
  }
  get titleH() {
    return this.title ? 15 : 0;
  }
  get h() {
    return this.titleH + this.visRows * this.rowH + this.pad * 2;
  }
  rect(i) {
    const row = Math.floor(i / this.cols) - this.top;
    const col = i % this.cols;
    const cw = (this.w - this.pad * 2) / this.cols;
    return { x: this.x + this.pad + col * cw, y: this.y + this.pad + this.titleH + row * this.rowH, w: cw, h: this.rowH };
  }
  _fix() {
    const r = Math.floor(this.cursor / this.cols);
    if (r < this.top) this.top = r;
    if (r >= this.top + this.maxRows) this.top = r - this.maxRows + 1;
  }
  finish(r) {
    this.done = true;
    this.result = r;
    if (r === -1) AU.se('cancel');
    else if (r >= 0 && !this.silent) AU.se('ok');
  }
  move(d) {
    const n = this.items.length;
    if (!n) return;
    const cols = this.cols;
    let c = this.cursor + d;
    if (Math.abs(d) === 1 && cols > 1) {
      // 左右：在同一行内循环
      const rowStart = this.cursor - (this.cursor % cols);
      const rowEnd = Math.min(n, rowStart + cols);
      if (c < rowStart) c = rowEnd - 1;
      if (c >= rowEnd) c = rowStart;
    } else {
      const col = this.cursor % cols;
      if (c < 0) {
        c = (this.rows - 1) * cols + col;
        if (c >= n) c -= cols;
      }
      if (c >= n) c = col;
    }
    c = Math.max(0, Math.min(n - 1, c));
    if (c !== this.cursor) {
      this.cursor = c;
      this._fix();
      AU.se('cursor');
      if (this.onMove) this.onMove(c);
    }
  }
  update(inp) {
    this.t++;
    if (this.bad > 0) this.bad--;
    if (this.abortIf && this.abortIf()) return this.finish(-2);
    const n = this.items.length;
    if (inp.rep.up) this.move(-this.cols);
    if (inp.rep.down) this.move(this.cols);
    if (this.cols > 1 && inp.rep.left) this.move(-1);
    if (this.cols > 1 && inp.rep.right) this.move(1);
    if (inp.pressed.a) return n ? this.confirm(this.cursor) : this.cancel && this.finish(-1);
    if ((inp.pressed.b || inp.pressed.menu) && this.cancel) return this.finish(-1);
    const p = inp.tap;
    if (!p) return;
    // 滚动箭头
    if (this.top > 0 && inRect(p, this.x + this.w - 22, this.y, 22, this.titleH + this.pad + 12)) {
      this.top--;
      return;
    }
    if (this.top + this.maxRows < this.rows && inRect(p, this.x + this.w - 22, this.y + this.h - 16, 22, 16)) {
      this.top++;
      return;
    }
    for (let i = this.top * this.cols; i < Math.min(n, (this.top + this.maxRows) * this.cols); i++) {
      const r = this.rect(i);
      if (inRect(p, r.x, r.y, r.w, r.h)) {
        if (this.tapTwice && i !== this.cursor) {
          this.cursor = i;
          AU.se('cursor');
          if (this.onMove) this.onMove(i);
          return;
        }
        this.cursor = i;
        return this.confirm(i);
      }
    }
    if (!inRect(p, this.x, this.y, this.w, this.h) && this.cancel && !this.noOutsideCancel) {
      if (this.outsideHit && this.outsideHit(p)) return;
      this.finish(-1);
    }
  }
  confirm(i) {
    const it = this.items[i];
    if (!it || it.disabled) {
      this.bad = 12;
      AU.se('bad');
      return;
    }
    this.finish(i);
  }
  draw(ctx) {
    if (!this.noWindow) G.win(ctx, this.x, this.y, this.w, this.h);
    if (this.title) G.text(ctx, this.title, this.x + this.pad + 2, this.y + this.pad - 1, { color: '#ffe680', size: this.size });
    const n = this.items.length;
    if (!n && this.empty) G.text(ctx, this.empty, this.x + this.pad + 12, this.y + this.pad + this.titleH + 2, { color: '#9aa0c0', size: this.size });
    for (let i = this.top * this.cols; i < Math.min(n, (this.top + this.maxRows) * this.cols); i++) {
      const it = this.items[i];
      const r = this.rect(i);
      const ty = r.y + (this.rowH - this.size) / 2 - 0.5;
      const col = it.disabled ? '#7c82a8' : it.color || '#ffffff';
      if (it.icon) it.icon(ctx, r.x + 12, r.y);
      G.text(ctx, it.text, r.x + 12 + (it.iconW || 0), ty, { color: col, size: this.size });
      if (it.mark) {
        // 绿色上箭头：有队员能提升
        const mx = r.x + 12 + (it.iconW || 0) + G.measure(ctx, it.text, this.size) + 4, my = r.y + this.rowH / 2 - 3;
        ctx.fillStyle = it.mark === 'up' ? '#5cf07a' : '#ff6b6b';
        ctx.beginPath();
        ctx.moveTo(mx, my + 6);
        ctx.lineTo(mx + 3.5, my);
        ctx.lineTo(mx + 7, my + 6);
        ctx.closePath();
        ctx.fill();
      }
      if (it.right != null) G.text(ctx, String(it.right), r.x + r.w - 2, ty, { color: it.disabled ? '#7c82a8' : it.rightColor || '#d0d4f0', size: this.size, align: 'right' });
      if (i === this.cursor && !this.hideCursor) {
        const bob = Math.floor(this.t / 12) % 2;
        G.drawHand(ctx, r.x - 3 - bob + (this.bad ? (this.bad % 4) - 2 : 0), r.y + this.rowH / 2 - 4);
      }
    }
    if (this.top > 0) G.text(ctx, '▲', this.x + this.w - 12, this.y + 2, { size: 8, color: '#ffe680' });
    if (this.top + this.maxRows < this.rows) G.text(ctx, '▼', this.x + this.w - 12, this.y + this.h - 10, { size: 8, color: '#ffe680' });
    if (this.onDraw) this.onDraw(ctx, this.cursor);
  }
}

// ---------------- 对话框 ----------------
class Dialog {
  constructor(game, speakerId, text) {
    this.game = game;
    const sp = (DB.speakers && DB.speakers[speakerId]) || { name: speakerId === 'sys' ? '' : speakerId || '' };
    this.name = sp.name || '';
    this.voice = sp.voice != null ? sp.voice : speakerId === 'sys' ? 3 : (String(speakerId).split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 3);
    this.portraitId = sp.portrait || null;
    const W = game.W, H = game.H;
    this.x = 6;
    this.h = 62;
    this.y = H - this.h - 4;
    this.w = W - 12;
    this.text = text;
    this.layout(!!G.face(this.portraitId));
    this.page = 0;
    this.chars = 0;
    this.done = false;
    this.result = 0;
    this.t = 0;
  }
  layout(hasP) {
    this.hasP = hasP;
    this.textX = this.x + 10 + (hasP ? 54 : 0);
    const lines = G.wrap(this.game.ctx, this.text, this.x + this.w - this.textX - 10, 12);
    this.pages = [];
    for (let i = 0; i < lines.length; i += 3) this.pages.push(lines.slice(i, i + 3));
    if (this.page >= this.pages.length) this.page = this.pages.length - 1;
  }
  pageLen() {
    return this.pages[this.page].join('').length;
  }
  update(inp) {
    this.t++;
    const before = Math.floor(this.chars);
    this.chars += [0.45, 0.8, 1.6][AU.settings.textSpeed == null ? 1 : AU.settings.textSpeed] || 0.8;
    const now = Math.floor(this.chars);
    if (now !== before && now <= this.pageLen() && now % 2 === 0) {
      const ch = this.pages[this.page].join('').charAt(now - 1);
      if (ch && !/[\s，。、！？…—「」,.!?]/.test(ch)) AU.textBlip(this.voice);
    }
    if (inp.pressed.a || inp.pressed.b || inp.tap) {
      if (this.chars < this.pageLen()) this.chars = 999;
      else if (this.passive) return;
      else if (this.page < this.pages.length - 1) {
        this.page++;
        this.chars = 0;
      } else this.done = true;
    }
  }
  draw(ctx) {
    G.win(ctx, this.x, this.y, this.w, this.h);
    const face = G.face(this.portraitId);
    if (!!face !== this.hasP) this.layout(!!face); // 头像加载完成后重新排版
    if (face) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(this.x + 7, this.y + 7, 48, 48);
      G.drawSmooth(ctx, face, this.x + 7, this.y + 7, 48, 48);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.strokeRect(this.x + 7.5, this.y + 7.5, 47, 47);
    }
    if (this.name) {
      const nw = G.measure(ctx, this.name, 11) + 16;
      G.win(ctx, this.x + 4, this.y - 15, nw, 17);
      G.text(ctx, this.name, this.x + 12, this.y - 12, { color: '#ffe680', size: 11 });
    }
    let left = Math.floor(this.chars);
    const lines = this.pages[this.page];
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i].slice(0, Math.max(0, left));
      left -= lines[i].length;
      G.text(ctx, s, this.textX, this.y + 9 + i * 16, { size: 12 });
    }
    if (this.chars >= this.pageLen() && Math.floor(this.t / 16) % 2 === 0) {
      G.text(ctx, '▼', this.x + this.w - 16, this.y + this.h - 14, { size: 8, color: '#ffe680' });
    }
  }
}

// ---------------- 静态提示框（不处理输入） ----------------
class Box {
  constructor(game, o) {
    this.game = game;
    Object.assign(this, o);
    this.done = false;
    this.passive = true;
  }
  update() {}
  draw(ctx) {
    if (this.drawFn) return this.drawFn(ctx);
    G.win(ctx, this.x, this.y, this.w, this.h);
    (this.lines || []).forEach((l, i) => G.text(ctx, l, this.x + 10, this.y + 8 + i * 16, { size: 12 }));
  }
}

// ---------------- 提示消息（点按关闭 / 自动关闭） ----------------
class Notice {
  constructor(game, text, o) {
    o = o || {};
    this.game = game;
    this.lines = G.wrap(game.ctx, text, Math.min(game.W - 60, 320), 12);
    let w = 0;
    this.lines.forEach((l) => (w = Math.max(w, G.measure(game.ctx, l, 12))));
    this.w = Math.max(80, w + 28);
    this.h = this.lines.length * 16 + 14;
    this.x = Math.round((game.W - this.w) / 2);
    this.y = o.y != null ? o.y : Math.round(game.H * 0.36 - this.h / 2);
    this.auto = o.auto || 0;
    this.t = 0;
    this.done = false;
  }
  update(inp) {
    this.t++;
    if (this.auto && this.t >= this.auto) this.done = true;
    if (this.t > 6 && (inp.pressed.a || inp.pressed.b || inp.tap)) this.done = true;
  }
  draw(ctx) {
    G.win(ctx, this.x, this.y, this.w, this.h);
    this.lines.forEach((l, i) => G.text(ctx, l, this.game.W / 2, this.y + 7 + i * 16, { size: 12, align: 'center' }));
  }
}

// ---------------- 数量选择 ----------------
class Quantity {
  constructor(game, o) {
    this.game = game;
    Object.assign(this, { min: 1, max: 99, val: 1, price: 0, label: '' }, o);
    this.w = 170;
    this.h = 62;
    this.x = Math.round((game.W - this.w) / 2);
    this.y = 70;
    this.done = false;
    this.result = 0;
  }
  update(inp) {
    if (inp.rep.left || inp.rep.down) this.val = Math.max(this.min, this.val - 1);
    if (inp.rep.right || inp.rep.up) this.val = Math.min(this.max, this.val + 1);
    if (inp.pressed.a) return this._end(this.val);
    if (inp.pressed.b) return this._end(0);
    const p = inp.tap;
    if (p) {
      const y = this.y + 22;
      if (inRect(p, this.x + 6, y - 4, 30, 22)) this.val = Math.max(this.min, this.val - 1);
      else if (inRect(p, this.x + 40, y - 4, 30, 22)) this.val = Math.max(this.min, this.val - 10);
      else if (inRect(p, this.x + this.w - 36, y - 4, 30, 22)) this.val = Math.min(this.max, this.val + 1);
      else if (inRect(p, this.x + this.w - 70, y - 4, 30, 22)) this.val = Math.min(this.max, this.val + 10);
      else if (inRect(p, this.x, this.y + 42, this.w / 2, 20)) this._end(this.val);
      else if (inRect(p, this.x + this.w / 2, this.y + 42, this.w / 2, 20)) this._end(0);
      else if (!inRect(p, this.x, this.y, this.w, this.h)) this._end(0);
    }
  }
  _end(v) {
    this.done = true;
    this.result = v;
  }
  draw(ctx) {
    G.win(ctx, this.x, this.y, this.w, this.h);
    G.text(ctx, this.label, this.x + 10, this.y + 6, { size: 11, color: '#ffe680' });
    const y = this.y + 22;
    G.text(ctx, '－', this.x + 12, y, { size: 12 });
    G.text(ctx, '-10', this.x + 42, y + 1, { size: 10, color: '#c0c4e0' });
    G.text(ctx, '×' + this.val, this.x + this.w / 2, y, { size: 12, align: 'center' });
    G.text(ctx, '+10', this.x + this.w - 66, y + 1, { size: 10, color: '#c0c4e0' });
    G.text(ctx, '＋', this.x + this.w - 26, y, { size: 12 });
    if (this.price) G.text(ctx, '合计 ' + this.price * this.val + ' G', this.x + this.w - 10, this.y + 6, { size: 11, align: 'right' });
    G.text(ctx, '确定', this.x + this.w / 4, this.y + 44, { size: 11, align: 'center', color: '#a0ffa0' });
    G.text(ctx, '取消', this.x + (this.w * 3) / 4, this.y + 44, { size: 11, align: 'center', color: '#ffb0b0' });
  }
}

// ---------------- generator 辅助 ----------------
function* run(game, w) {
  game.ui.push(w);
  const r = yield w;
  const i = game.ui.indexOf(w);
  if (i >= 0) game.ui.splice(i, 1);
  return r;
}
function* say(game, speaker, text) {
  yield* run(game, new Dialog(game, speaker, text));
}
function* notice(game, text, o) {
  yield* run(game, new Notice(game, text, o));
}
// 带提示的选项
function* choice(game, prompt, labels, o) {
  o = o || {};
  let box = null;
  if (prompt) {
    box = new Dialog(game, o.speaker || 'sys', prompt);
    box.chars = 999;
    box.passive = true;
    game.ui.push(box);
  }
  let w = 0;
  labels.forEach((l) => (w = Math.max(w, G.measure(game.ctx, l, 12))));
  w = Math.max(72, w + 34);
  const list = new List(game, {
    items: labels.map((t) => ({ text: t })),
    w,
    rowH: 17,
    size: 12,
    cancel: !!o.cancel,
    noOutsideCancel: true,
    x: game.W - w - 10,
    y: 0,
  });
  list.y = (box ? box.y - 4 : game.H * 0.6) - list.h;
  const r = yield* run(game, list);
  if (box) {
    const i = game.ui.indexOf(box);
    if (i >= 0) game.ui.splice(i, 1);
  }
  return r;
}
function* confirm(game, prompt) {
  const r = yield* choice(game, prompt, ['是', '否']);
  return r === 0;
}

module.exports = { List, Dialog, Box, Notice, Quantity, run, say, notice, choice, confirm, inRect };

};
__mods["game.js"]=function(module,exports,require){
require('./js/main.js');

};
window.__require=__req("index.js");
})();
