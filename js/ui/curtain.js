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
