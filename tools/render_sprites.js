// 将 js/data/sprites.js 中的全部 sprite 按 4 倍放大渲染成预览 PNG，输出到 out/
// 与引擎一样把 sprites_ch.js（美术 A 追加）/ sprites_en.js（美术 B 追加）合并进来（文件不存在时跳过），
// 并单独输出 ch_*.png / en_*.png 方便各自检查。
// 只依赖 Node 内置模块（zlib/fs/path），自行编码 PNG。
// 用法: node tools/render_sprites.js [scale]
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'out');
const BASE = require(path.join(ROOT, 'js', 'data', 'sprites.js'));
function optional(name) {
  const f = path.join(ROOT, 'js', 'data', name);
  if (!fs.existsSync(f)) return null;
  return require(f);
}
const CH = optional('sprites_ch.js');
const EN = optional('sprites_en.js');
// 合并方式与 js/core/gfx.js 的 mergeSpr 相同（后者覆盖前者）
const S = {};
for (const cat of ['tiles', 'objects', 'chars', 'battlers', 'enemies'])
  S[cat] = Object.assign({}, BASE[cat] || {}, (CH && CH[cat]) || {}, (EN && EN[cat]) || {});
const SCALE = parseInt(process.argv[2], 10) || 4;

// ---------- PNG 编码 ----------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(img) {
  const { w, h, data } = img; // data: Uint8Array RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- 画布 ----------
function canvas(w, h, bg) {
  const data = new Uint8Array(w * h * 4);
  const img = { w, h, data };
  fillRect(img, 0, 0, w, h, bg || [40, 40, 52]);
  return img;
}
function fillRect(img, x, y, w, h, c) {
  for (let j = y; j < y + h; j++) {
    if (j < 0 || j >= img.h) continue;
    for (let i = x; i < x + w; i++) {
      if (i < 0 || i >= img.w) continue;
      const o = (j * img.w + i) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
  }
}
function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function spriteSize(sp) { return { w: sp.px[0].length, h: sp.px.length }; }
// 棋盘格背景显示透明区
function checker(img, x, y, w, h) {
  const cs = 2 * SCALE;
  for (let j = 0; j < h; j += cs)
    for (let i = 0; i < w; i += cs) {
      const odd = ((i / cs) + (j / cs)) & 1;
      fillRect(img, x + i, y + j, Math.min(cs, w - i), Math.min(cs, h - j), odd ? [92, 92, 108] : [72, 72, 86]);
    }
}
function draw(img, sp, x, y, opt) {
  opt = opt || {};
  const { w, h } = spriteSize(sp);
  if (opt.checker !== false) checker(img, x, y, w * SCALE, h * SCALE);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const sx = opt.mirror ? w - 1 - i : i;
      const ch = sp.px[j][sx];
      if (ch === '.') continue;
      const col = sp.pal[ch];
      if (!col) { fillRect(img, x + i * SCALE, y + j * SCALE, SCALE, SCALE, [255, 0, 255]); continue; }
      fillRect(img, x + i * SCALE, y + j * SCALE, SCALE, SCALE, hex(col));
    }
}
// 1 倍像素绘制（用于场景拼图）
function drawRaw(img, sp, x, y, sc) {
  const { w, h } = spriteSize(sp);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const ch = sp.px[j][i];
      if (ch === '.' || !sp.pal[ch]) continue;
      fillRect(img, x + i * sc, y + j * sc, sc, sc, hex(sp.pal[ch]));
    }
}

// ---------- 网格排布 ----------
function sheet(name, items, cols, pad) {
  if (!items.length) return;
  pad = pad || 4 * SCALE;
  const rows = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  let W = 0, H = pad;
  const rowH = rows.map(r => Math.max(...r.map(it => it.h)));
  rows.forEach((r, k) => {
    const rw = r.reduce((a, it) => a + it.w + pad, pad);
    W = Math.max(W, rw);
    H += rowH[k] + pad;
  });
  const img = canvas(W, H);
  let y = pad;
  rows.forEach((r, k) => {
    let x = pad;
    r.forEach(it => { it.paint(img, x, y + (rowH[k] - it.h)); x += it.w + pad; });
    y += rowH[k] + pad;
  });
  const file = path.join(OUT, name);
  fs.writeFileSync(file, encodePNG(img));
  console.log('wrote', file, W + 'x' + H);
}
function item(sp, mirror) {
  const { w, h } = spriteSize(sp);
  return { w: w * SCALE, h: h * SCALE, paint: (img, x, y) => draw(img, sp, x, y, { mirror }) };
}
function group(sprites, gap, mirrors) {
  gap = gap === undefined ? SCALE * 2 : gap;
  const its = sprites.map((sp, i) => item(sp, mirrors && mirrors[i]));
  const w = its.reduce((a, it) => a + it.w, 0) + gap * (its.length - 1);
  const h = Math.max(...its.map(it => it.h));
  return {
    w, h,
    paint: (img, x, y) => { its.forEach(it => { it.paint(img, x, y + h - it.h); x += it.w + gap; }); },
  };
}

if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

// ---------- PNG 解码（读取立绘做对比用；支持 8 位 RGB/RGBA/调色板/灰度） ----------
function decodePNG(file) {
  const b = fs.readFileSync(file);
  let p = 8, w, h, depth, ct, plte = null, trns = null;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), d = b.slice(p + 8, p + 8 + len);
    p += 12 + len;
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; ct = d[9]; }
    else if (type === 'PLTE') plte = d;
    else if (type === 'tRNS') trns = d;
    else if (type === 'IDAT') idat.push(d);
    else if (type === 'IEND') break;
  }
  if (depth !== 8) throw new Error(file + ': 只支持 8 位 PNG');
  const bpp = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct];
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * bpp);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.slice(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = Buffer.alloc(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += up;
      else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) {
        const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? up : c);
      }
      cur[i] = v & 255;
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let r, g, bb, a = 255;
    if (ct === 6) { r = out[i * 4]; g = out[i * 4 + 1]; bb = out[i * 4 + 2]; a = out[i * 4 + 3]; }
    else if (ct === 2) { r = out[i * 3]; g = out[i * 3 + 1]; bb = out[i * 3 + 2]; }
    else if (ct === 3) { const k = out[i]; r = plte[k * 3]; g = plte[k * 3 + 1]; bb = plte[k * 3 + 2]; if (trns && k < trns.length) a = trns[k]; }
    else if (ct === 0) { r = g = bb = out[i]; }
    else { r = g = bb = out[i * 2]; a = out[i * 2 + 1]; }
    data[i * 4] = r; data[i * 4 + 1] = g; data[i * 4 + 2] = bb; data[i * 4 + 3] = a;
  }
  return { w, h, data };
}
// 立绘：裁到不透明包围盒，再按均值缩放到高 th（与背景按 alpha 混合）
function standingItem(file, th) {
  const im = decodePNG(file);
  let x0 = im.w, y0 = im.h, x1 = 0, y1 = 0;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++)
    if (im.data[(y * im.w + x) * 4 + 3] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const sw = x1 - x0 + 1, sh = y1 - y0 + 1, k = sh / th, tw = Math.ceil(sw / k);
  return {
    w: tw, h: th,
    paint: (img, X, Y) => {
      const bg = [72, 72, 86];
      for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
        const sx0 = Math.floor(x0 + i * k), sx1 = Math.max(sx0 + 1, Math.floor(x0 + (i + 1) * k));
        const sy0 = Math.floor(y0 + j * k), sy1 = Math.max(sy0 + 1, Math.floor(y0 + (j + 1) * k));
        const s = [0, 0, 0]; let n = 0;
        for (let y = sy0; y < sy1 && y < im.h; y++) for (let x = sx0; x < sx1 && x < im.w; x++) {
          const o = (y * im.w + x) * 4, a = im.data[o + 3] / 255;
          for (let c = 0; c < 3; c++) s[c] += im.data[o + c] * a + bg[c] * (1 - a);
          n++;
        }
        if (n) fillRect(img, X + i, Y + j, 1, 1, s.map(v => Math.round(v / n)));
      }
    },
  };
}
// 主角对比图：node tools/render_sprites.js 4 compare → out/hero_compare.png
// 每行：缩小的立绘 | 5 个战斗姿势 | 行走图 6 帧
if (process.argv[3] === 'compare') {
  const rows = [];
  ['silas', 'mira', 'bran', 'eileen'].forEach(id => {
    const art = standingItem(path.join(ROOT, 'art_src', 'standing', id + '.png'), 40 * SCALE);
    const bat = group(['idle', 'attack', 'cast', 'hurt', 'ko'].map(p => S.battlers[id][p]), SCALE * 3);
    const c = S.chars[id];
    const ch = group([c.down[0], c.down[1], c.up[0], c.up[1], c.left[0], c.left[1]], SCALE * 2);
    const parts = [art, bat, ch], gap = SCALE * 6;
    rows.push({
      w: parts.reduce((a, it) => a + it.w, 0) + gap * 2, h: Math.max(...parts.map(it => it.h)),
      paint: (img, x, y) => {
        const h = Math.max(...parts.map(it => it.h));
        parts.forEach(it => { it.paint(img, x, y + h - it.h); x += it.w + gap; });
      },
    });
  });
  sheet('hero_compare.png', rows, 1);
  process.exit(0);
}

// tiles + objects
const tileItems = Object.keys(S.tiles).map(k => item(S.tiles[k]));
Object.keys(S.objects).forEach(k => tileItems.push(item(S.objects[k])));
sheet('tiles.png', tileItems, 8);

// chars：每个角色一行 down0 down1 up0 up1 left0 left1 right0 right1
const charItems = Object.keys(S.chars).map(k => {
  const c = S.chars[k];
  return group([c.down[0], c.down[1], c.up[0], c.up[1], c.left[0], c.left[1], c.left[0], c.left[1]],
    SCALE * 2, [0, 0, 0, 0, 0, 0, 1, 1]);
});
sheet('chars.png', charItems, 2);

// battlers
const poses = ['idle', 'attack', 'cast', 'hurt', 'ko'];
const batItems = Object.keys(S.battlers).map(k => group(poses.map(p => S.battlers[k][p]), SCALE * 4));
sheet('battlers.png', batItems, 1);

// enemies
const enemyItems = Object.keys(S.enemies).map(k => item(S.enemies[k]));
sheet('enemies.png', enemyItems, 5);

// 追加文件的单独预览
function extraSheets(prefix, X) {
  if (!X) return;
  const t = [];
  Object.keys(X.tiles || {}).forEach(k => t.push(item(X.tiles[k])));
  Object.keys(X.objects || {}).forEach(k => t.push(item(X.objects[k])));
  sheet(prefix + '_tiles.png', t, 8);
  sheet(prefix + '_chars.png', Object.keys(X.chars || {}).map(k => {
    const c = X.chars[k];
    return group([c.down[0], c.down[1], c.up[0], c.up[1], c.left[0], c.left[1], c.left[0], c.left[1]],
      SCALE * 2, [0, 0, 0, 0, 0, 0, 1, 1]);
  }), 2);
  sheet(prefix + '_battlers.png', Object.keys(X.battlers || {}).map(k => group(poses.map(p => X.battlers[k][p]), SCALE * 4)), 1);
  sheet(prefix + '_enemies.png', Object.keys(X.enemies || {}).map(k => item(X.enemies[k])), 5);
}
extraSheets('ch', CH);
extraSheets('en', EN);

// 场景拼图：检查无缝平铺、动画帧、整体配色
try { (function scene() {
  const T = S.tiles;
  const L = {
    '.': 'grass', ',': 'grass2', '"': 'flowers', 'T': 'tree', '~': 'water', '%': 'water2', ':': 'sand', '=': 'path',
    '^': 'mountain', 'b': 'bridge', 'w': 'wall_house', 'r': 'roof', 'd': 'door', 'n': 'window', '_': 'floor_wood',
    's': 'floor_stone', 'f': 'fence', 'o': 'well', 'i': 'sign', 'c': 'counter', 'B': 'bed', 'x': 'barrel', 'X': 'crate',
    'L': 'lamp_dark', 'l': 'lamp_lit', '#': 'cave_wall', '-': 'cave_floor', '>': 'stairs_down', '<': 'stairs_up',
    'R': 'rock', '*': 'ore', 'V': 'village', 'C': 'cave_entrance', 'D': 'dark_floor', 'P': 'pillar', ' ': 'void',
  };
  const map = [
    'TT..,..rrrrr..."..~~~~^^^^',
    'T..,...rrrrr.....~~%~~^^C^',
    '..."...wnwdw..,..~~~~^^^^^',
    '.,.....=====..bbbb===:,V..',
    '..fff..=..o.==....=::,....',
    '.."....=.l..L.....=,......',
    '##########__cc____xX______',
    '#---R--*-#_________B__s>ss',
    '#--->----#ss__ss__ssss<sss',
    '#DDPDD-<-# P  DDDD   ssss ',
  ];
  const sc = 2;
  const img = canvas(map[0].length * 16 * sc, map.length * 16 * sc);
  const opaque = sp => sp && sp.px.every(r => !r.includes('.'));
  const at = (x, y) => (map[y] && map[y][x] !== undefined) ? T[L[map[y][x]]] : null;
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    const t = T[L[ch]];
    if (!t) return;
    if (!opaque(t)) { // 模拟引擎：透明物件下垫相邻格的地面
      const g = [at(x - 1, y), at(x, y - 1), at(x + 1, y), at(x, y + 1)].find(opaque) || T.grass;
      drawRaw(img, g, x * 16 * sc, y * 16 * sc, sc);
    }
    drawRaw(img, t, x * 16 * sc, y * 16 * sc, sc);
  }));
  // 在场景上放置角色、物件
  const put = (f, tx, ty) => { try { drawRaw(img, f(), tx * 16 * sc, ty * 16 * sc, sc); } catch (e) {} };
  put(() => S.chars.silas.down[0], 8, 3);
  put(() => S.chars.mira.down[1], 9, 3);
  put(() => S.chars.elder.left[0], 11, 4);
  put(() => S.objects.chest_closed, 2, 7);
  put(() => S.objects.chest_open, 3, 7);
  put(() => S.objects.save_point, 5, 8);
  put(() => S.chars.bran.up[0], 6, 8);
  const file = path.join(OUT, 'scene.png');
  fs.writeFileSync(file, encodePNG(img));
  console.log('wrote', file);
})(); } catch (e) { console.log('skip:', e.message); }

// 场景拼图 2：完整版新增 tile / object（ENGINE_V2 第 9 节字符）
try { (function scene2() {
  const T = S.tiles, O = S.objects;
  const L = {
    '.': 'grass', '~': 'water', '%': 'water2', ':': 'sand', '^': 'mountain', '#': 'cave_wall',
    S: 'snow', Y: 'snow_tree', I: 'ice', K: 'cactus', z: 'dune', q: 'lava', g: 'ash', W: 'stone_wall',
    E: 'ruins_floor', H: 'statue', t: 'carpet', k: 'bookshelf', h: 'altar', j: 'tower_wall', J: 'tower_floor',
    v: 'swamp', U: 'city', A: 'castle', Q: 'tower', O: 'dock', m: 'snow_mountain', a: 'sand_rock', V: 'village',
  };
  const map = [
    'mmmSSYSSS~~~~~~OOzz:zzKzaz',
    'mYSSIIISS~%~~~~O:zzKzz:zzz',
    'SSSSIIISY~~~~~~~zz:zzazzKz',
    'SYSSSSSSS~~~~~~~~~zzzz:zzz',
    '..U...A...Q..~~~..vvvv....',
    '..........V..~%~..vvv.vv..',
    'WWWWWWWWWWjjjjjjjjgggqqqgg',
    'WkkkhkkkkWjJJJJJJjggqqqqgg',
    'WEEEtEEEHWjJJJJJJjgqqqggg.',
    'WHEEtEEEEWjJJJJJJjgggggg..',
    'WEEEtEEEEWjjjjjjjjgg###gg.',
  ];
  const sc = 2;
  const img = canvas(map[0].length * 16 * sc, map.length * 16 * sc);
  const opaque = sp => sp && sp.px.every(r => !r.includes('.'));
  const at = (x, y) => (map[y] && map[y][x] !== undefined) ? T[L[map[y][x]]] : null;
  map.forEach((row, y) => [...row].forEach((ch, x) => {
    let t = T[L[ch]];
    if (ch === 'q' && (x + y) % 2) t = T.lava2;
    if (!t) return;
    if (!opaque(t)) {
      const g = [at(x - 1, y), at(x, y - 1), at(x + 1, y), at(x, y + 1)].find(opaque) || T.grass;
      drawRaw(img, g, x * 16 * sc, y * 16 * sc, sc);
    }
    drawRaw(img, t, x * 16 * sc, y * 16 * sc, sc);
  }));
  const put = (f, tx, ty) => { try { drawRaw(img, f(), tx * 16 * sc, ty * 16 * sc, sc); } catch (e) {} };
  put(() => O.ship, 12, 2);
  put(() => S.chars.eileen.down[0], 5, 3);
  put(() => S.chars.silas.left[1], 6, 3);
  put(() => O.boulder, 12, 8);
  put(() => O.plate, 13, 8);
  put(() => O.plate_on, 14, 8);
  put(() => O.switch_off, 11, 7);
  put(() => O.switch_on, 16, 7);
  put(() => O.gate, 14, 9);
  put(() => O.seal, 15, 9);
  put(() => O.stele, 2, 8);
  put(() => O.anvil, 7, 9);
  put(() => O.ice_block, 6, 1);
  put(() => S.chars.eileen.left[1], 5, 8);
  put(() => S.chars.mira.up[1], 3, 9);
  const file = path.join(OUT, 'scene2.png');
  fs.writeFileSync(file, encodePNG(img));
  console.log('wrote', file);
})(); } catch (e) { console.log('skip:', e.message); }

// 场景拼图 3：sprites_ch 新增地块 / 物件 / NPC 摆在一起看配色和平铺
try { (function scene3() {
  if (!CH) return;
  const T = S.tiles, O = S.objects, C = S.chars;
  const L = {
    '.': 'grass', ':': 'sand', z: 'dune', W: 'stone_wall', E: 'ruins_floor', M: 'mural', Z: 'star_floor', e: 'ink_pool',
    t: 'carpet', k: 'bookshelf', J: 'tower_floor', j: 'tower_wall', S: 'snow', O: 'dock', '~': 'water', s: 'floor_stone',
  };
  const map = [
    'MMMMMMMMMMjjjjjjjjkkkkkk',
    'MMMMMMMMMMjZZZZZZjkkkkkk',
    'EEEEEEEEEEjZZtZZZjJJJJJJ',
    'EEEEEEEEEEjZZtZZZjJJeeeJ',
    'zz:zzEEEEEjZZtZZZjJeeeeJ',
    'z:zzz:zzzzZZZtZZZZJJeeJJ',
    'SSSSSSSSSSssssssss~~~OOO',
    'SSSSSSSSSSssssssss~~~OOO',
  ];
  const sc = 2;
  const img = canvas(map[0].length * 16 * sc, map.length * 16 * sc);
  map.forEach((row, y) => [...row].forEach((ch, x) => { const t = T[L[ch]]; if (t) drawRaw(img, t, x * 16 * sc, y * 16 * sc, sc); }));
  const put = (sp, tx, ty) => { if (sp) drawRaw(img, sp, tx * 16 * sc, ty * 16 * sc, sc); };
  const ch = (k, d, f) => C[k] && C[k][d] && C[k][d][f];
  put(ch('desert_elder', 'down', 0), 1, 3); put(ch('desert_m', 'down', 1), 3, 3); put(ch('desert_f', 'left', 0), 4, 4);
  put(ch('caravan', 'down', 0), 6, 4); put(ch('greyrobe', 'down', 0), 8, 3); put(O.campfire, 7, 5);
  put(ch('high_keeper', 'down', 0), 13, 2); put(ch('knight', 'down', 0), 12, 4); put(ch('knight', 'up', 1), 14, 4);
  put(O.black_core, 15, 2); put(ch('lowen', 'down', 0), 13, 5);
  put(ch('scholar', 'down', 0), 19, 2); put(ch('severin', 'left', 0), 22, 4);
  put(ch('snow_m', 'down', 0), 1, 6); put(ch('snow_f', 'down', 1), 2, 6); put(ch('bellringer', 'down', 0), 4, 6);
  put(ch('monk', 'down', 0), 5, 7); put(O.stone_person, 7, 6); put(ch('young_lowen', 'down', 0), 9, 7);
  put(ch('sailor', 'down', 0), 11, 7); put(ch('captain', 'down', 0), 13, 6); put(ch('lightkeeper', 'left', 1), 15, 7);
  put(ch('silas', 'up', 0), 16, 6); put(ch('mira', 'left', 0), 17, 7);
  const file = path.join(OUT, 'scene3.png');
  fs.writeFileSync(file, encodePNG(img));
  console.log('wrote', file);
})(); } catch (e) { console.log('skip:', e.message); }

// 战斗场景模拟
try { (function battle() {
  const sc = 3;
  const img = canvas(200 * sc, 110 * sc, [58, 86, 64]);
  fillRect(img, 0, 0, 200 * sc, 40 * sc, [96, 140, 190]);
  const E = S.enemies, B = S.battlers;
  drawRaw(img, E.boss_golem, 10 * sc, 30 * sc, sc);
  drawRaw(img, E.e_wolf, 80 * sc, 70 * sc, sc);
  drawRaw(img, B.silas.idle, 146 * sc, 6 * sc, sc);
  drawRaw(img, B.mira.cast, 164 * sc, 28 * sc, sc);
  drawRaw(img, B.bran.attack, 142 * sc, 54 * sc, sc);
  if (B.eileen) drawRaw(img, B.eileen.cast, 166 * sc, 76 * sc, sc);
  const file = path.join(OUT, 'battle.png');
  fs.writeFileSync(file, encodePNG(img));
  console.log('wrote', file);
})(); } catch (e) { console.log('skip:', e.message); }

// 调试放大：node tools/render_sprites.js 10 chars:silas,mira  → out/zoom.png
// 平铺检查：node tools/render_sprites.js 6 tile3:cave_wall,snow → 每个 tile 3x3 平铺（透明 tile 垫草地）
if (process.argv[3] && process.argv[3].startsWith('tile3:')) {
  const list = process.argv[3].slice(6).split(',');
  const its = list.map(k => {
    const t = S.tiles[k] || S.objects[k];
    return {
      w: 48 * SCALE, h: 48 * SCALE,
      paint: (img, x, y) => {
        for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
          const under = S.tiles[k] && S.tiles[k].px.some(r => r.includes('.')) || !S.tiles[k];
          if (under) drawRaw(img, S.tiles[k === 'sand_rock' || k === 'cactus' ? 'sand' : 'grass'], x + i * 16 * SCALE, y + j * 16 * SCALE, SCALE);
          drawRaw(img, t, x + i * 16 * SCALE, y + j * 16 * SCALE, SCALE);
        }
      },
    };
  });
  sheet('zoom.png', its, 4);
} else if (process.argv[3]) {
  const [sec, keys] = process.argv[3].split(':');
  const list = keys ? keys.split(',') : Object.keys(S[sec]);
  const its = list.map(k => {
    const v = S[sec][k];
    if (sec === 'chars') return group([v.down[0], v.down[1], v.up[0], v.up[1], v.left[0], v.left[1]]);
    if (sec === 'battlers') return group(poses.map(p => v[p]), SCALE * 4);
    return item(v);
  });
  sheet('zoom.png', its, sec === 'chars' || sec === 'battlers' ? 1 : 4);
}
