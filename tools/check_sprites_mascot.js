// 校验 js/data/sprites_mascot.js（吉祥物 penguin / dawnbird），并输出对照预览 out/mascots_preview.png
// 用法: node tools/check_sprites_mascot.js [--no-png]   （有错误时退出码为 1）
// 规则：GDD 4.1 Sprite 格式；key 齐全；penguin 32x32、dawnbird 48x48；行长一致；字符都在调色板中；
//       每个 sprite ≤16 色；除 hang 外脚底贴画布底边（最后一行有像素）。
// 预览：每个吉祥物一行，左侧是设定图 art_src/mascot/mascots.jpg 的缩小裁切，右侧所有姿势放大 5 倍。
// 只依赖 Node 内置模块；PNG 编码同 tools/render_sprites.js，另附一个极简 baseline JPEG 解码器。
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'out');
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

const POSES = ['idle', 'run', 'pull', 'bow', 'kiss', 'cheer', 'hang'];
const SIZE = { penguin: 32, dawnbird: 48 };

let M = null;
try { M = require(path.join(ROOT, 'js', 'data', 'sprites_mascot.js')); } catch (e) { err('无法加载 sprites_mascot.js: ' + e.message); }
const mascots = (M && M.mascots) || {};
if (M && !M.mascots) err('缺少 mascots 分组');

function checkSprite(name, sp, size, grounded) {
  if (!sp || typeof sp !== 'object' || !sp.pal || !Array.isArray(sp.px) || !sp.px.length) return err(`${name}: 结构非法（需要 {pal, px}）`);
  for (const c of Object.keys(sp.pal)) {
    if (c.length !== 1 || c === '.' || c === ' ') err(`${name}: 调色板 key 非法 '${c}'`);
    if (!/^#[0-9a-fA-F]{6}$/.test(sp.pal[c])) err(`${name}: 颜色格式非法 ${c}=${sp.pal[c]}`);
  }
  const w = sp.px[0].length, h = sp.px.length, used = new Set();
  if (w !== size || h !== size) err(`${name}: 尺寸 ${w}x${h}，应为 ${size}x${size}`);
  sp.px.forEach((row, y) => {
    if (typeof row !== 'string') return err(`${name}: 第 ${y} 行不是字符串`);
    if (row.length !== w) err(`${name}: 第 ${y} 行长度 ${row.length} != ${w}`);
    for (const ch of row) {
      if (ch === '.') continue;
      if (!(ch in sp.pal)) { err(`${name}: 行 ${y} 字符 '${ch}' 不在调色板中`); break; }
      used.add(ch);
    }
  });
  const cols = new Set([...used].map(c => String(sp.pal[c]).toLowerCase()));
  if (cols.size > 16) err(`${name}: 使用了 ${cols.size} 种颜色（上限 16）`);
  if (sp.px.every(r => /^\.*$/.test(r))) err(`${name}: 全透明`);
  if (grounded && !/[^.]/.test(sp.px[h - 1])) err(`${name}: 脚底没有贴画布底边`);
  if (!/[^.]/.test(sp.px[0]) && !/[^.]/.test(sp.px[1]) && !/[^.]/.test(sp.px[2]) && h === size && name.endsWith('.idle'))
    warn(`${name}: 顶部留空较多`);
}

for (const who of Object.keys(SIZE)) {
  const m = mascots[who];
  if (!m) { err(`缺少吉祥物 '${who}'`); continue; }
  for (const k of Object.keys(m)) if (!POSES.includes(k)) warn(`${who}: 多余姿势 '${k}'`);
  for (const p of POSES) {
    if (!(p in m)) { err(`${who}: 缺少姿势 '${p}'`); continue; }
    if (p === 'run') {
      if (!Array.isArray(m.run) || m.run.length !== 2) { err(`${who}.run: 应为 2 帧数组`); continue; }
      m.run.forEach((sp, i) => checkSprite(`${who}.run[${i}]`, sp, SIZE[who], true));
    } else checkSprite(`${who}.${p}`, m[p], SIZE[who], p !== 'hang');
  }
}
for (const k of Object.keys(mascots)) if (!SIZE[k]) warn(`多余吉祥物 '${k}'`);

warns.forEach(w => console.log('WARN', w));
errors.forEach(e => console.log('ERROR', e));
console.log(`sprites_mascot: ${errors.length} 错误, ${warns.length} 警告`);

// ---------------------------------------------------------------------------
// 预览
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(img) {
  const { w, h, data } = img;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- 极简 baseline JPEG 解码（Huffman、任意采样因子、restart interval） ----------
function decodeJPEG(buf) {
  const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21,
    28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
  const qt = [], hts = {}, comps = [];
  let W = 0, H = 0, restart = 0, p = 2;
  const buildHT = (counts, syms) => { // 返回 map: key=len<<16|code
    const m = new Map(); let code = 0, k = 0;
    for (let l = 1; l <= 16; l++) { for (let i = 0; i < counts[l - 1]; i++) m.set((l << 16) | code++, syms[k++]); code <<= 1; }
    return m;
  };
  while (p < buf.length) {
    if (buf[p] !== 0xff) { p++; continue; }
    const mk = buf[p + 1]; p += 2;
    if (mk === 0xd8 || (mk >= 0xd0 && mk <= 0xd7) || mk === 0x01 || mk === 0xff) { if (mk === 0xff) p--; continue; }
    if (mk === 0xd9) break;
    const len = buf.readUInt16BE(p), seg = buf.slice(p + 2, p + len);
    if (mk === 0xdb) {
      let q = 0;
      while (q < seg.length) {
        const pq = seg[q] >> 4, id = seg[q] & 15; q++;
        const t = new Int32Array(64);
        for (let i = 0; i < 64; i++) { t[ZZ[i]] = pq ? seg.readUInt16BE(q + i * 2) : seg[q + i]; }
        q += pq ? 128 : 64; qt[id] = t;
      }
    } else if (mk === 0xc4) {
      let q = 0;
      while (q < seg.length) {
        const tc = seg[q] >> 4, id = seg[q] & 15, counts = seg.slice(q + 1, q + 17);
        let n = 0; for (let i = 0; i < 16; i++) n += counts[i];
        hts[tc + '_' + id] = buildHT(counts, seg.slice(q + 17, q + 17 + n));
        q += 17 + n;
      }
    } else if (mk === 0xc0 || mk === 0xc1) {
      H = seg.readUInt16BE(1); W = seg.readUInt16BE(3);
      for (let i = 0; i < seg[5]; i++) comps.push({ id: seg[6 + i * 3], h: seg[7 + i * 3] >> 4, v: seg[7 + i * 3] & 15, tq: seg[8 + i * 3] });
    } else if (mk === 0xc2) throw new Error('progressive JPEG 不支持');
    else if (mk === 0xdd) restart = seg.readUInt16BE(0);
    else if (mk === 0xda) {
      for (let i = 0; i < seg[0]; i++) {
        const c = comps.find(cc => cc.id === seg[1 + i * 2]);
        c.dc = hts['0_' + (seg[2 + i * 2] >> 4)]; c.ac = hts['1_' + (seg[2 + i * 2] & 15)];
      }
      p += len;
      // ---- 熵解码 ----
      const hmax = Math.max(...comps.map(c => c.h)), vmax = Math.max(...comps.map(c => c.v));
      const mcuW = 8 * hmax, mcuH = 8 * vmax, mx = Math.ceil(W / mcuW), my = Math.ceil(H / mcuH);
      comps.forEach(c => { c.bw = mx * c.h * 8; c.bh = my * c.v * 8; c.pix = new Uint8Array(c.bw * c.bh); c.pred = 0; });
      let bit = 0, cur = 0;
      const rb = () => {
        if (bit === 0) {
          cur = buf[p++];
          if (cur === 0xff) { const nx = buf[p]; if (nx === 0) p++; else if (nx >= 0xd0 && nx <= 0xd7) { cur = 0; } }
          bit = 8;
        }
        bit--; return (cur >> bit) & 1;
      };
      const dec = (ht) => { let code = 0; for (let l = 1; l <= 16; l++) { code = (code << 1) | rb(); const v = ht.get((l << 16) | code); if (v !== undefined) return v; } return 0; };
      const recv = (s) => { let v = 0; for (let i = 0; i < s; i++) v = (v << 1) | rb(); return v < (1 << (s - 1)) ? v - (1 << s) + 1 : v; };
      const blk = new Float64Array(64), tmp = new Float64Array(64);
      const C = []; for (let u = 0; u < 8; u++) { C[u] = []; for (let x = 0; x < 8; x++) C[u][x] = (u === 0 ? Math.SQRT1_2 : 1) * Math.cos((2 * x + 1) * u * Math.PI / 16) / 2; }
      const decodeBlock = (c, bx, by) => {
        blk.fill(0);
        const t = dec(c.dc); c.pred += t ? recv(t) : 0;
        const q = qt[c.tq]; blk[0] = c.pred * q[0];
        for (let k = 1; k < 64;) {
          const rs = dec(c.ac), r = rs >> 4, s = rs & 15;
          if (s === 0) { if (r === 15) { k += 16; continue; } break; }
          k += r; blk[ZZ[k]] = recv(s) * q[ZZ[k]]; k++;
        }
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let u = 0; u < 8; u++) s += C[u][x] * blk[y * 8 + u]; tmp[y * 8 + x] = s; }
        for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
          let s = 0; for (let v = 0; v < 8; v++) s += C[v][y] * tmp[v * 8 + x];
          const val = Math.round(s + 128);
          c.pix[(by * 8 + y) * c.bw + bx * 8 + x] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      };
      let n = 0;
      for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) {
        if (restart && n && n % restart === 0) {
          bit = 0; while (p < buf.length && !(buf[p] === 0xff && buf[p + 1] >= 0xd0 && buf[p + 1] <= 0xd7)) p++;
          p += 2; comps.forEach(c => { c.pred = 0; });
        }
        comps.forEach(c => { for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) decodeBlock(c, i * c.h + h, j * c.v + v); });
        n++;
      }
      // ---- YCbCr → RGB ----
      const out = new Uint8Array(W * H * 3);
      const sample = (c, x, y) => c.pix[Math.floor(y * c.v / vmax) * c.bw + Math.floor(x * c.h / hmax)];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 3;
        if (comps.length === 1) { out[o] = out[o + 1] = out[o + 2] = sample(comps[0], x, y); continue; }
        const Y = sample(comps[0], x, y), cb = sample(comps[1], x, y) - 128, cr = sample(comps[2], x, y) - 128;
        const cl = (v) => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
        out[o] = cl(Y + 1.402 * cr); out[o + 1] = cl(Y - 0.344136 * cb - 0.714136 * cr); out[o + 2] = cl(Y + 1.772 * cb);
      }
      return { w: W, h: H, data: out };
    }
    p += len;
  }
  throw new Error('JPEG 解码失败');
}

function makePreview() {
  const SC = 5, PAD = 12, REF_H = 48 * SC;
  let ref = null;
  try { ref = decodeJPEG(fs.readFileSync(path.join(ROOT, 'art_src', 'mascot', 'mascots.jpg'))); }
  catch (e) { console.log('参考图解码失败:', e.message); }
  // 设定图裁切区域（原图 1248x832）
  const CROP = { penguin: [70, 220, 420, 330], dawnbird: [585, 40, 640, 520] };
  const rows = Object.keys(SIZE).map(who => {
    const m = mascots[who] || {};
    const list = [];
    POSES.forEach(p => { if (p === 'run') (m.run || []).forEach(s => list.push(s)); else if (m[p]) list.push(m[p]); });
    const c = CROP[who], rs = REF_H / c[3], rw = ref ? Math.round(c[2] * rs) : 0;
    const sw = SIZE[who] * SC;
    return { who, list, c, rs, rw, w: rw + PAD + list.length * (sw + PAD) + SIZE[who] * 9 + 8 + PAD * 2, h: Math.max(REF_H, sw) };
  });
  const W = Math.max(...rows.map(r => r.w)) + PAD * 2;
  const H = rows.reduce((a, r) => a + r.h + PAD, PAD);
  const data = new Uint8Array(W * H * 4);
  const img = { w: W, h: H, data };
  const put = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 4; data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255; };
  const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, c[0], c[1], c[2]); };
  rect(0, 0, W, H, [40, 40, 52]);
  const hex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const drawSp = (sp, x, y, sc, checker) => {
    const w = sp.px[0].length, h = sp.px.length;
    if (checker) for (let j = 0; j < h * sc; j += 2 * sc) for (let i = 0; i < w * sc; i += 2 * sc)
      rect(x + i, y + j, 2 * sc, 2 * sc, ((i + j) / (2 * sc)) & 1 ? [92, 92, 108] : [72, 72, 86]);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const ch = sp.px[j][i]; if (ch === '.') continue;
      rect(x + i * sc, y + j * sc, sc, sc, sp.pal[ch] ? hex(sp.pal[ch]) : [255, 0, 255]);
    }
  };
  let y = PAD;
  rows.forEach(r => {
    let x = PAD;
    if (ref) { // 区域平均缩小
      const rh = REF_H, inv = 1 / r.rs;
      for (let j = 0; j < rh; j++) for (let i = 0; i < r.rw; i++) {
        let R = 0, G = 0, B = 0, n = 0;
        for (let sy = Math.floor(j * inv); sy < Math.floor((j + 1) * inv); sy++) for (let sx = Math.floor(i * inv); sx < Math.floor((i + 1) * inv); sx++) {
          const o = ((r.c[1] + sy) * ref.w + r.c[0] + sx) * 3; R += ref.data[o]; G += ref.data[o + 1]; B += ref.data[o + 2]; n++;
        }
        if (n) put(x + i, y + j, R / n, G / n, B / n);
      }
      x += r.rw + PAD;
    }
    const sw = SIZE[r.who] * SC;
    r.list.forEach(sp => { drawSp(sp, x, y + r.h - sw, SC, true); x += sw + PAD; });
    // 1x / 2x 实际大小（浅色底）
    [1, 2].forEach(sc => {
      const s = SIZE[r.who] * sc;
      rect(x, y + r.h - s, s * 3 + 4, s, [236, 226, 206]);
      if (r.list[0]) drawSp(r.list[0], x, y + r.h - s, sc, false);
      if (r.list[1]) drawSp(r.list[1], x + s + 2, y + r.h - s, sc, false);
      if (r.list[7]) drawSp(r.list[7], x + 2 * s + 4, y + r.h - s, sc, false);
      x += s * 3 + PAD;
    });
    y += r.h + PAD;
  });
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, 'mascots_preview.png');
  fs.writeFileSync(file, encodePNG(img));
  console.log('wrote', file, W + 'x' + H);
}

if (!process.argv.includes('--no-png') && M) makePreview();
process.exitCode = errors.length ? 1 : 0;
