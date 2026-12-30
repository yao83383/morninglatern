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
