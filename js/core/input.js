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
