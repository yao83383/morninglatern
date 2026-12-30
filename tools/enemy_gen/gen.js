// 一次性辅助：用几何图元 + 自动明暗/描边生成像素草稿，输出纯字符串（再手工叠加细节）
'use strict';
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + (s || 0) * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function inside(p, x, y) {
  if (p.maxY !== undefined && y + 0.5 > p.maxY) return false;
  const px = x + 0.5, py = y + 0.5;
  if (p.t === 'ell') { const dx = (px - p.cx) / p.rx, dy = (py - p.cy) / p.ry; return dx * dx + dy * dy <= 1; }
  if (p.t === 'rect') {
    if (px < p.x0 || px > p.x1 + 1 || py < p.y0 || py > p.y1 + 1) return false;
    const r = p.r || 0; if (!r) return true;
    const cx = Math.min(Math.max(px, p.x0 + r), p.x1 + 1 - r), cy = Math.min(Math.max(py, p.y0 + r), p.y1 + 1 - r);
    return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
  }
  if (p.t === 'poly') {
    let c = false; const v = p.pts;
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
      if ((v[i][1] > py) !== (v[j][1] > py) && px < (v[j][0] - v[i][0]) * (py - v[i][1]) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
    }
    return c;
  }
  if (p.t === 'line') { // 粗线段
    const [x0, y0, x1, y1] = p.p, w = p.w || 1;
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
    let t = ((px - x0) * dx + (py - y0) * dy) / L; t = Math.max(0, Math.min(1, t));
    return (px - x0 - t * dx) ** 2 + (py - y0 - t * dy) ** 2 <= w * w / 4;
  }
}
// shapes: [{...prim, m:{b,l,d,s?,sp?}, sep?}]
function gen(W, H, shapes, opt) {
  opt = opt || {};
  const id = [];
  for (let y = 0; y < H; y++) { id.push([]); for (let x = 0; x < W; x++) { let v = -1; shapes.forEach((s, i) => { if (inside(s, x, y)) v = i; }); id[y].push(v); } }
  const g = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? -1 : id[y][x];
  const out = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const i = g(x, y);
      if (i < 0) {
        const n = [g(x - 1, y), g(x + 1, y), g(x, y - 1), g(x, y + 1)].some(v => v >= 0);
        row += n ? (opt.outline || 'k') : '.';
        continue;
      }
      const s = shapes[i], m = s.m;
      const same = (xx, yy) => { const j = g(xx, yy); return j === i || (j >= 0 && shapes[j].m === m && !shapes[j].sep && !s.sep); };
      let c = m.b;
      if (!same(x + 1, y + 1) || !same(x + 1, y + 2) || !same(x, y + 2)) c = m.d;
      else if (!same(x - 1, y - 1) || !same(x - 1, y)) c = m.l;
      // 前景图元压在后面图元上：后面的像素加暗线
      const front = [g(x - 1, y), g(x + 1, y), g(x, y - 1), g(x, y + 1)].some(j => j > i && shapes[j].m !== m && shapes[j].sep !== false);
      if (front && m.e) c = m.e;
      if (m.sp && c === m.b && hash(x, y, opt.seed) < (m.spr || 0.12)) c = m.sp;
      row += c;
    }
    out.push(row);
  }
  return out;
}
function over(base, layer, dx, dy) {
  dx = dx || 0; dy = dy || 0;
  const out = base.map(r => r.split(''));
  layer.forEach((r, y) => { [...r].forEach((ch, x) => { if (ch !== '.' && ch !== ' ' && out[y + dy] && x + dx < out[0].length) out[y + dy][x + dx] = ch; }); });
  return out.map(r => r.join(''));
}
module.exports = { gen, over, hash };

if (require.main === module) {
  const which = process.argv[2];
  const defs = require('./gen_defs.js');
  const names = which ? [which] : Object.keys(defs);
  let txt = '';
  names.forEach(n => {
    const px = defs[n]();
    txt += `var PX_${n.toUpperCase()} = [\n` + px.map(r => `  '${r}',`).join('\n') + '\n];\n';
  });
  require('fs').writeFileSync(__dirname + '/enemies_px.txt', txt);
  console.log(txt);
}
