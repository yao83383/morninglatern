// 用法: node tools/enemy_gen/render_en.js            -> out/enemies_ch.png（按章节排布，3 倍）
//       node tools/enemy_gen/render_en.js key [scale] -> out/en_zoom.png（单个放大）
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..');
const F = path.join(ROOT, 'js', 'data', 'sprites_en.js');
delete require.cache[require.resolve(F)];
const EN = require(F).enemies;

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function png(img) {
  const { w, h, d } = img; const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(d.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const canvas = (w, h, c) => { const img = { w, h, d: new Uint8Array(w * h * 3) }; rect(img, 0, 0, w, h, c); return img; };
function rect(img, x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { if (i < 0 || j < 0 || i >= img.w || j >= img.h) continue; const o = (j * img.w + i) * 3; img.d[o] = c[0]; img.d[o + 1] = c[1]; img.d[o + 2] = c[2]; } }
const hex = (s) => { const n = parseInt(s.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
function draw(img, sp, x, y, S, bg) {
  const w = sp.px[0].length, h = sp.px.length;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ch = sp.px[j][i];
    let c;
    if (ch === '.') c = bg ? bg : (((i >> 1) + (j >> 1)) & 1 ? [72, 72, 86] : [92, 92, 108]);
    else c = sp.pal[ch] ? hex(sp.pal[ch]) : [255, 0, 255];
    rect(img, x + i * S, y + j * S, S, S, c);
  }
}
const ROWS = [
  ['e_bogfrog', 'e_fogmoth', 'e_reedsnake', 'e_bookworm', 'e_inkpuppet', 'e_inkghost', 'e_flypage', 'boss_tome'],
  ['e_sandfin', 'e_scorpion', 'e_mirage', 'e_sandsoldier', 'e_greyrobe', 'e_seaeel', 'e_reefcrab', 'boss_mirage'],
  ['e_icestag', 'e_frostquill', 'e_snowcap', 'e_greyeye', 'e_frozenmonk', 'boss_greycrown'],
  ['e_lampknight', 'e_candelabra', 'boss_vesta', 'boss_fallen'],
  ['e_abyssworm', 'e_ashhand', 'e_voidspawn', 'e_stardrake', 'e_maw_hand', 'boss_maw', 'e_maw_hand_r'],
];
const OUT = path.join(ROOT, 'out');
const key = process.argv[2];
if (key && key !== 'all') {
  const keys = key.split(',');
  const S = parseInt(process.argv[3], 10) || 8;
  const sps = keys.map(k => EN[k]).filter(Boolean);
  const W = sps.reduce((a, s) => a + s.px[0].length * S + 16, 16), H = Math.max(...sps.map(s => s.px.length)) * S * 1 + 32;
  const img = canvas(W, H, [40, 40, 52]); let x = 16;
  sps.forEach(sp => { draw(img, sp, x, 16, S, [52, 56, 70]); x += sp.px[0].length * S + 16; });
  fs.writeFileSync(path.join(OUT, 'en_zoom.png'), png(img)); console.log('wrote out/en_zoom.png');
} else {
  const S = 3, pad = 12;
  let W = 0, H = pad; const rh = [];
  ROWS.forEach(r => { const sp = r.map(k => EN[k]).filter(Boolean); W = Math.max(W, sp.reduce((a, s) => a + s.px[0].length * S + pad, pad)); const h = Math.max(...sp.map(s => s.px.length)) * S; rh.push(h); H += h + pad; });
  const img = canvas(W, H, [40, 40, 52]); let y = pad;
  ROWS.forEach((r, k) => { let x = pad; r.forEach(n => { const sp = EN[n]; if (!sp) return; draw(img, sp, x, y + rh[k] - sp.px.length * S, S); x += sp.px[0].length * S + pad; }); y += rh[k] + pad; });
  fs.writeFileSync(path.join(OUT, 'enemies_ch.png'), png(img)); console.log('wrote out/enemies_ch.png', W + 'x' + H);
}
module.exports = { ROWS };
