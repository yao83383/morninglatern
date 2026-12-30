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
