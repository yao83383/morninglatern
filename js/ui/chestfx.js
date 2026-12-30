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
