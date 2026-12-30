// 新章节敌人生成用的小工具（在 gen.js 的几何图元之上）
'use strict';
const { gen, over, hash } = require('./gen.js');
const E = (cx, cy, rx, ry, m, o) => Object.assign({ t: 'ell', cx, cy, rx, ry, m }, o);
const R = (x0, y0, x1, y1, m, r, o) => Object.assign({ t: 'rect', x0, y0, x1, y1, m, r }, o);
const P = (pts, m, o) => Object.assign({ t: 'poly', pts, m }, o);
const L = (p, w, m, o) => Object.assign({ t: 'line', p, w, m }, o);
// 折线（粗细可从 w0 渐变到 w1）
function PL(pts, w0, w1, m, o) {
  const out = []; const n = pts.length - 1;
  for (let i = 0; i < n; i++) out.push(L([pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]], w0 + (w1 - w0) * (i / Math.max(1, n - 1)), m, o));
  return out;
}
// 水平镜像图元（画布宽 W）
function mir(s, W) {
  const c = Object.assign({}, s);
  if (s.t === 'ell') c.cx = W - s.cx;
  if (s.t === 'rect') { c.x0 = W - 1 - s.x1; c.x1 = W - 1 - s.x0; }
  if (s.t === 'poly') c.pts = s.pts.map(([x, y]) => [W - x, y]);
  if (s.t === 'line') { const [a, b, cc, d] = s.p; c.p = [W - a, b, W - cc, d]; }
  return c;
}
// [行, 列, 字符串]：'.' 和 ' ' 跳过，'_' 擦成透明
function put(px, list) {
  const out = px.map(r => r.split(''));
  list.forEach(([y, x, s]) => { [...s].forEach((ch, i) => { if (ch === '.' || ch === ' ') return; const yy = y, xx = x + i; if (!out[yy] || xx < 0 || xx >= out[yy].length) return; out[yy][xx] = ch === '_' ? '.' : ch; }); });
  return out.map(r => r.join(''));
}
// 竖排图层（多行字符串数组）叠加到 (dx,dy)
function lay(px, rows, dx, dy) { return put(px, rows.map((s, i) => [dy + i, dx, s])); }
// 给所有非透明像素补外描边（4 邻域）
function outline(px, ch, skip) {
  const H = px.length, W = px[0].length; skip = skip || '';
  const g = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? '.' : px[y][x];
  return px.map((r, y) => [...r].map((c, x) => {
    if (c !== '.') return c;
    const n = [g(x - 1, y), g(x + 1, y), g(x, y - 1), g(x, y + 1)].some(v => v !== '.' && v !== ch && !skip.includes(v));
    return n ? ch : '.';
  }).join(''));
}
// 把 a 字符替换成 b（可限定区域）
function swap(px, map, x0, y0, x1, y1) {
  x0 = x0 || 0; y0 = y0 || 0; x1 = x1 === undefined ? 1e9 : x1; y1 = y1 === undefined ? 1e9 : y1;
  return px.map((r, y) => [...r].map((c, x) => (x >= x0 && x <= x1 && y >= y0 && y <= y1 && map[c] !== undefined) ? map[c] : c).join(''));
}
// 行抖动（热浪/蜃影）：offs[y] 为该行的水平偏移
function shift(px, offs) {
  return px.map((r, y) => { const o = offs[y] || 0; if (!o) return r; const W = r.length; let s = o > 0 ? '.'.repeat(o) + r.slice(0, W - o) : r.slice(-o) + '.'.repeat(-o); return s; });
}
// 合并两张图（b 覆盖 a 的非透明处）
const stack = (a, b, dx, dy) => over(a, b, dx, dy);
const blank = (w, h) => Array.from({ length: h }, () => '.'.repeat(w));
const flipH = (px) => px.map(r => [...r].reverse().join(''));
module.exports = { gen, over, hash, E, R, P, L, PL, mir, put, lay, outline, swap, shift, stack, blank, flipH };
