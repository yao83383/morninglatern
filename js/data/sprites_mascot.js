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
