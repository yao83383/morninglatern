// 校验 js/data/sprites.js 以及追加文件 sprites_ch.js（美术 A）/ sprites_en.js（美术 B）是否符合 GDD 4.1 规范
// 追加文件不存在时跳过；引擎按 sprites.js → sprites_ch.js → sprites_en.js 的顺序合并（后者覆盖前者）。
// 用法: node tools/check_sprites.js   （有错误时退出码为 1）
'use strict';
const fs = require('fs');
const path = require('path');
const DATA = path.join(__dirname, '..', 'js', 'data');
const FILES = [
  { tag: '', file: 'sprites.js', must: true },
  { tag: 'ch:', file: 'sprites_ch.js' },
  { tag: 'en:', file: 'sprites_en.js' },
];
const CATS = ['tiles', 'objects', 'chars', 'battlers', 'enemies'];

// 必需 key（合并后缺失 = 错误）
const REQ = {
  tiles: ('grass grass2 flowers tree water water2 sand path mountain bridge wall_house roof door window floor_wood floor_stone fence well sign counter bed barrel crate lamp_dark lamp_lit cave_wall cave_floor stairs_down stairs_up rock ore village cave_entrance dark_floor pillar void' +
    ' snow snow_tree ice cactus dune lava lava2 ash stone_wall ruins_floor statue carpet bookshelf altar tower_wall tower_floor swamp city castle tower dock snow_mountain sand_rock').split(' '),
  objects: 'chest_closed chest_open save_point title_lamp boulder plate plate_on switch_off switch_on gate ice_block seal stele ship anvil'.split(' '),
  chars: 'silas mira bran elder keeper villager_m villager_f child merchant innkeeper nun greycrown apprentice eileen'.split(' '),
  battlers: 'silas mira bran eileen'.split(' '),
  enemies: 'e_jelly e_wolf e_bat e_shroom e_imp e_bones e_wisp e_beetle boss_golem'.split(' '),
};
// docs/STORY.md 第 12 节新增 key：两位美术并行绘制中，缺失只报警告
const STORY_NEW = {
  tiles: 'mural star_floor ink_pool'.split(' '),
  objects: 'stone_person black_core campfire'.split(' '),
  chars: ('eileen sailor scholar severin captain lightkeeper desert_m desert_f desert_elder caravan greyrobe' +
    ' snow_m snow_f bellringer monk knight high_keeper lowen young_lowen').split(' '),
  battlers: ['eileen'],
  enemies: ('e_bogfrog e_fogmoth e_reedsnake e_bookworm e_inkpuppet e_inkghost e_flypage' +
    ' e_sandfin e_scorpion e_mirage e_sandsoldier e_greyrobe e_seaeel e_reefcrab' +
    ' e_icestag e_frostquill e_snowcap e_greyeye e_frozenmonk' +
    ' e_lampknight e_candelabra e_abyssworm e_ashhand e_voidspawn e_stardrake e_maw_hand' +
    ' boss_tome boss_mirage boss_greycrown boss_vesta boss_fallen boss_maw').split(' '),
};
// 允许存在、但不是必需的 key（例如为将来的物件动画预留的第 2 帧）
const OPTIONAL = { tiles: [], objects: ['campfire2', 'sign_inn', 'sign_church', 'sign_arms', 'sign_items'], chars: [], battlers: [], enemies: [] };
// 这些 tile 是透明背景的物件，引擎会在下面垫一层相邻地面
const TRANSPARENT_TILES = 'well sign barrel crate lamp_dark lamp_lit rock fence counter bed pillar ore cactus statue altar sand_rock'.split(' ');
// 非 16x16 的 object 尺寸
const OBJECT_SIZE = { title_lamp: { w: 24, h: 48, maxColors: 10 } };
// 四位主角按立绘重画：战斗图 32x32，行走图仍为 16x16，配色允许到 16 色
const HEROES = ['silas', 'mira', 'bran', 'eileen'];
const HERO_BATTLER = { w: 32, h: 32, maxColors: 16 };
const errors = [];
const warns = [];
let count = 0;

function checkSprite(name, sp, opt) {
  count++;
  if (!sp || typeof sp !== 'object') return errors.push(`${name}: 不是对象`);
  if (!sp.pal || typeof sp.pal !== 'object') return errors.push(`${name}: 缺少 pal`);
  if (!Array.isArray(sp.px) || !sp.px.length) return errors.push(`${name}: 缺少 px`);
  for (const k of Object.keys(sp.pal)) {
    if (k.length !== 1 || k === '.') errors.push(`${name}: 调色板 key 非法 '${k}'`);
    if (!/^#[0-9a-fA-F]{6}$/.test(sp.pal[k])) errors.push(`${name}: 颜色格式非法 ${k}=${sp.pal[k]}`);
  }
  const w = sp.px[0].length, h = sp.px.length;
  const used = new Set();
  sp.px.forEach((row, y) => {
    if (typeof row !== 'string') return errors.push(`${name}: 第 ${y} 行不是字符串`);
    if (row.length !== w) errors.push(`${name}: 第 ${y} 行长度 ${row.length} != ${w}`);
    for (const ch of row) {
      if (ch === '.') {
        if (opt.opaque) { errors.push(`${name}: tile 含透明像素 (行 ${y})`); break; }
        continue;
      }
      if (!(ch in sp.pal)) { errors.push(`${name}: 行 ${y} 字符 '${ch}' 不在调色板中`); break; }
      used.add(ch);
    }
  });
  if (opt.w && (w !== opt.w || h !== opt.h)) errors.push(`${name}: 尺寸 ${w}x${h}，应为 ${opt.w}x${opt.h}`);
  if (opt.range && (w < opt.range[0] || w > opt.range[1] || h < opt.range[0] || h > opt.range[1]))
    errors.push(`${name}: 尺寸 ${w}x${h} 超出 ${opt.range[0]}~${opt.range[1]}`);
  if (sp.px.every(r => /^\.*$/.test(r))) errors.push(`${name}: 全透明`);
  const cols = new Set([...used].map(c => sp.pal[c].toLowerCase()));
  if (cols.size > (opt.maxColors || 8)) warns.push(`${name}: 使用了 ${cols.size} 种颜色（建议 4~${opt.maxColors || 8}）`);
}

function checkFile(tag, X) {
  for (const k of Object.keys(X.tiles || {})) checkSprite(`${tag}tiles.${k}`, X.tiles[k], { w: 16, h: 16, opaque: !TRANSPARENT_TILES.includes(k) });
  for (const k of Object.keys(X.objects || {})) checkSprite(`${tag}objects.${k}`, X.objects[k], OBJECT_SIZE[k] || { w: 16, h: 16 });
  for (const k of Object.keys(X.chars || {})) {
    const c = X.chars[k];
    for (const d of ['down', 'up', 'left']) {
      if (!c || !Array.isArray(c[d]) || c[d].length !== 2) { errors.push(`${tag}chars.${k}.${d}: 需要 2 帧`); continue; }
      c[d].forEach((sp, i) => checkSprite(`${tag}chars.${k}.${d}[${i}]`, sp, { w: 16, h: 16, maxColors: HEROES.includes(k) ? 16 : 8 }));
    }
  }
  for (const k of Object.keys(X.battlers || {})) {
    for (const p of ['idle', 'attack', 'cast', 'hurt', 'ko']) {
      if (!X.battlers[k] || !X.battlers[k][p]) { errors.push(`${tag}battlers.${k}: 缺少姿势 ${p}`); continue; }
      checkSprite(`${tag}battlers.${k}.${p}`, X.battlers[k][p], HEROES.includes(k) ? HERO_BATTLER : { w: 24, h: 24 });
    }
  }
  for (const k of Object.keys(X.enemies || {})) {
    if (k === 'boss_maw') checkSprite(`${tag}enemies.${k}`, X.enemies[k], { maxColors: 14 }); // 最终 Boss 允许 64~96
    else if (/^boss_/.test(k)) checkSprite(`${tag}enemies.${k}`, X.enemies[k], { w: 64, h: 64, maxColors: 12 });
    else checkSprite(`${tag}enemies.${k}`, X.enemies[k], { range: [16, 40] });
  }
}

// ---------- 读取并逐文件校验 ----------
const loaded = [];
for (const f of FILES) {
  const file = path.join(DATA, f.file);
  if (!fs.existsSync(file)) {
    if (f.must) { errors.push(`找不到 ${f.file}`); continue; }
    console.log(`INFO  ${f.file} 不存在，跳过`);
    continue;
  }
  let X;
  try { X = require(file); } catch (e) { errors.push(`${f.file} 加载失败: ${e.message}`); continue; }
  if (!X || typeof X !== 'object') { errors.push(`${f.file}: module.exports 不是对象`); continue; }
  for (const cat of Object.keys(X)) {
    if (!CATS.includes(cat)) errors.push(`${f.file}: 未知分组 '${cat}'`);
    else if (!X[cat] || typeof X[cat] !== 'object') errors.push(`${f.file}: 分组 ${cat} 不是对象`);
  }
  if (f.must) for (const cat of CATS) if (!X[cat]) errors.push(`${f.file}: 缺少分组 ${cat}`);
  checkFile(f.tag, X);
  loaded.push({ f, X });
}

// ---------- 合并后检查 key ----------
const merged = {};
for (const cat of CATS) {
  merged[cat] = {};
  for (const { f, X } of loaded) {
    for (const k of Object.keys(X[cat] || {})) {
      if (k in merged[cat]) warns.push(`${f.tag}${cat}.${k}: 覆盖了 ${merged[cat][k]} 中的同名 key`);
      merged[cat][k] = f.file;
    }
  }
}
const missingNew = [];
for (const cat of CATS) {
  for (const k of REQ[cat]) if (!(k in merged[cat])) errors.push(`${cat}: 缺少 key '${k}'`);
  for (const k of STORY_NEW[cat]) if (!(k in merged[cat]) && !REQ[cat].includes(k)) missingNew.push(`${cat}.${k}`);
  for (const k of Object.keys(merged[cat]))
    if (!REQ[cat].includes(k) && !STORY_NEW[cat].includes(k) && !OPTIONAL[cat].includes(k)) warns.push(`${cat}: 多余 key '${k}'（${merged[cat][k]}）`);
}
if (missingNew.length) warns.push(`STORY 第 12 节尚未完成 ${missingNew.length} 个: ${missingNew.join(' ')}`);

warns.forEach(w => console.log('WARN ', w));
errors.forEach(e => console.log('ERROR', e));
console.log(`检查了 ${loaded.map(l => l.f.file).join(' + ')} 共 ${count} 个 sprite，${errors.length} 个错误，${warns.length} 个警告`);
process.exit(errors.length ? 1 : 0);
