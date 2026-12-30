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
