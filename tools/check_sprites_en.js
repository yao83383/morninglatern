// 校验 js/data/sprites_en.js（第 2~5 章新敌人与 Boss）
// 用法: node tools/check_sprites_en.js   （有错误时退出码为 1）
// 规则：GDD 4.1 Sprite 格式；行长一致；字符都在调色板中；docs/STORY.md 12.4/12.5 列出的 key 齐全；
//       小怪 24~40px；Boss 64x64（最终 Boss boss_maw 允许 64~96）；不得与 sprites.js 已有 key 重名。
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

let EN;
try { EN = require(path.join(ROOT, 'js', 'data', 'sprites_en.js')); } catch (e) { err('无法加载 sprites_en.js: ' + e.message); }
const enemies = (EN && EN.enemies) || {};
if (EN) {
  for (const k of Object.keys(EN)) if (k !== 'enemies') warn(`多余分组 '${k}'`);
  if (!EN.enemies) err('缺少 enemies 分组');
}

// 从 STORY 第 12 节提取 key
const story = fs.readFileSync(path.join(ROOT, 'docs', 'STORY.md'), 'utf8');
const sec = (title) => { const i = story.indexOf(title); if (i < 0) { err('STORY 中找不到 ' + title); return ''; } const j = story.indexOf('\n### ', i + 5); return story.slice(i, j < 0 ? undefined : j); };
const reqEnemies = [...new Set((sec('### 12.4').match(/\be_[a-z_]+/g) || []))];
const reqBoss = [...new Set((sec('### 12.5').match(/\bboss_[a-z_]+/g) || []))];
if (reqEnemies.length < 20) err(`STORY 12.4 只解析到 ${reqEnemies.length} 个敌人 key`);
if (reqBoss.length < 6) err(`STORY 12.5 只解析到 ${reqBoss.length} 个 Boss key`);
for (const k of reqEnemies.concat(reqBoss)) if (!(k in enemies)) err(`缺少 key '${k}'`);

// 不得覆盖已有敌人
try {
  const base = require(path.join(ROOT, 'js', 'data', 'sprites.js')).enemies || {};
  for (const k of Object.keys(enemies)) if (k in base) err(`'${k}' 与 sprites.js 已有敌人重名`);
} catch (e) { warn('无法加载 sprites.js 做重名检查: ' + e.message); }

const SIZE = { e_stardrake: [40, 40] };
for (const k of Object.keys(enemies)) {
  const sp = enemies[k];
  if (!reqEnemies.includes(k) && !reqBoss.includes(k)) warn(`额外 key '${k}'（STORY 未列出）`);
  if (!sp || typeof sp !== 'object' || !sp.pal || !Array.isArray(sp.px) || !sp.px.length) { err(`${k}: 结构非法（需要 {pal, px}）`); continue; }
  for (const c of Object.keys(sp.pal)) {
    if (c.length !== 1 || c === '.' || c === ' ') err(`${k}: 调色板 key 非法 '${c}'`);
    if (!/^#[0-9a-fA-F]{6}$/.test(sp.pal[c])) err(`${k}: 颜色格式非法 ${c}=${sp.pal[c]}`);
  }
  const w = sp.px[0].length, h = sp.px.length, used = new Set();
  sp.px.forEach((row, y) => {
    if (typeof row !== 'string') return err(`${k}: 第 ${y} 行不是字符串`);
    if (row.length !== w) err(`${k}: 第 ${y} 行长度 ${row.length} != ${w}`);
    for (const ch of row) { if (ch === '.') continue; if (!(ch in sp.pal)) { err(`${k}: 行 ${y} 字符 '${ch}' 不在调色板中`); break; } used.add(ch); }
  });
  for (const c of Object.keys(sp.pal)) if (!used.has(c)) warn(`${k}: 调色板 '${c}' 未使用`);
  const boss = k.startsWith('boss_');
  if (k === 'boss_maw') { if (w < 64 || h < 64 || w > 96 || h > 96) err(`${k}: 尺寸 ${w}x${h}，应在 64~96`); }
  else if (boss) { if (w !== 64 || h !== 64) err(`${k}: 尺寸 ${w}x${h}，应为 64x64`); }
  else if (SIZE[k]) { if (w !== SIZE[k][0] || h !== SIZE[k][1]) err(`${k}: 尺寸 ${w}x${h}，应为 ${SIZE[k].join('x')}`); }
  else if (w < 24 || w > 40 || h < 24 || h > 40) err(`${k}: 尺寸 ${w}x${h} 超出 24~40`);
  if (sp.px.every(r => /^\.*$/.test(r))) err(`${k}: 全透明`);
  const cols = new Set([...used].map(c => sp.pal[c].toLowerCase()));
  const max = boss ? 20 : 12;
  if (cols.size > max) warn(`${k}: 使用了 ${cols.size} 种颜色（建议 ≤${max}）`);
}

warns.forEach(m => console.log('WARN ', m));
errors.forEach(m => console.log('ERROR', m));
console.log(`STORY 要求 ${reqEnemies.length} 个敌人 + ${reqBoss.length} 个 Boss；sprites_en.js 共 ${Object.keys(enemies).length} 个 sprite，${errors.length} 个错误，${warns.length} 个警告`);
process.exit(errors.length ? 1 : 0);
