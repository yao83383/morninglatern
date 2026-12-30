#!/usr/bin/env node
// 内容数据校验：node tools/check_data.js
// 依据 docs/GDD.md 4.1 / 4.2 与 docs/DATA_SPEC.md。错误 → 退出码 1；警告只打印。
'use strict';
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const db = require(path.join(ROOT, 'js/data/db.js'));
const maps = require(path.join(ROOT, 'js/data/maps.js'));
const scripts = require(path.join(ROOT, 'js/data/scripts.js'));
// v2：合并各章内容模块
const CONTENT = require(path.join(ROOT, 'js/data/content.js'));

const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

// ---------------- GDD 4.1 sprite keys ----------------
const SPR = {
  tiles: ['grass', 'grass2', 'flowers', 'tree', 'water', 'water2', 'sand', 'path', 'mountain', 'bridge',
    'wall_house', 'roof', 'door', 'window', 'floor_wood', 'floor_stone', 'fence', 'well', 'sign', 'counter', 'bed', 'barrel', 'crate',
    'lamp_dark', 'lamp_lit', 'cave_wall', 'cave_floor', 'stairs_down', 'stairs_up', 'rock', 'ore', 'village', 'cave_entrance',
    'dark_floor', 'pillar', 'void'],
  objects: ['chest_closed', 'chest_open', 'save_point'],
  chars: ['silas', 'mira', 'bran', 'elder', 'keeper', 'villager_m', 'villager_f', 'child', 'merchant', 'innkeeper', 'nun', 'greycrown', 'apprentice'],
  battlers: ['silas', 'mira', 'bran'],
  enemies: ['e_jelly', 'e_wolf', 'e_bat', 'e_shroom', 'e_imp', 'e_bones', 'e_wisp', 'e_beetle', 'boss_golem'],
};
// 若美术的 sprites.js 已存在，顺带核对其 key 是否覆盖规范（只警告，不改动该文件）
const spritesPath = path.join(ROOT, 'js/data/sprites.js');
if (fs.existsSync(spritesPath)) {
  try {
    const sprites = require(spritesPath);
    for (const cat of Object.keys(SPR)) {
      const miss = SPR[cat].filter((k) => !sprites[cat] || !sprites[cat][k]);
      if (miss.length) warn(`sprites.js（美术进行中）${cat} 尚缺 ${miss.length}/${SPR[cat].length}：${miss.join(',')}`);
    }
  } catch (e) { warn('sprites.js 无法加载：' + e.message); }
}

// ---------------- GDD 4.2 legend ----------------
const LEGEND = {
  '.': ['grass', 0], ',': ['grass2', 0], '"': ['flowers', 0], 'T': ['tree', 1], '~': ['water', 1], ':': ['sand', 0],
  '=': ['path', 0], '^': ['mountain', 1], 'b': ['bridge', 0], 'w': ['wall_house', 1], 'r': ['roof', 1], 'd': ['door', 0],
  'n': ['window', 1], '_': ['floor_wood', 0], 's': ['floor_stone', 0], 'f': ['fence', 1], 'o': ['well', 1], 'i': ['sign', 1],
  'c': ['counter', 1], 'B': ['bed', 1], 'x': ['barrel', 1], 'X': ['crate', 1], 'L': ['lamp_dark', 1], 'l': ['lamp_lit', 1],
  '#': ['cave_wall', 1], '-': ['cave_floor', 0], '>': ['stairs_down', 0], '<': ['stairs_up', 0], 'R': ['rock', 1], '*': ['ore', 1],
  'V': ['village', 0], 'C': ['cave_entrance', 0], 'D': ['dark_floor', 0], 'P': ['pillar', 1], ' ': ['void', 1],
};
// v2：legend 以引擎 js/core/tiles.js 为准
{
  const TT = require(path.join(ROOT, 'js/core/tiles.js'));
  for (const ch in TT) LEGEND[ch] = [TT[ch].key, TT[ch].solid ? 1 : 0];
}
let REAL = { tiles: {}, objects: {}, chars: {}, battlers: {}, enemies: {} };
try {
  const A = require(path.join(ROOT, 'js/data/sprites.js'));
  let B = {};
  try { B = require(path.join(ROOT, 'js/data/sprites_ch.js')); } catch (e) {}
  let C = {};
  try { C = require(path.join(ROOT, 'js/data/sprites_en.js')); } catch (e) {}
  for (const c in REAL) REAL[c] = Object.assign({}, A[c] || {}, B[c] || {}, C[c] || {});
} catch (e) {}
const missingSpr = new Set();
const needSprite = (cat, key, w) => {
  if (!REAL[cat][key]) missingSpr.add(cat + ':' + key);
};
for (const ch in LEGEND) needSprite('tiles', LEGEND[ch][0]);
if (CONTENT.dups && CONTENT.dups.length) err('各章 key 重复：' + CONTENT.dups.join(', '));
const isBlock = (ch) => !LEGEND[ch] || LEGEND[ch][1] === 1;

const has = (obj, k) => obj && Object.prototype.hasOwnProperty.call(obj, k);
const DIRS = ['up', 'down', 'left', 'right'];

// ---------------- maps ----------------
const EVENT_TYPES = ['npc', 'chest', 'warp', 'save', 'trigger', 'sign', 'boulder', 'plate', 'switch', 'block', 'stele'];
const SOLID_EVENTS = ['npc', 'chest', 'save', 'boulder', 'switch', 'block', 'stele'];
const chestIds = new Map();
const allEventIds = new Set();
const scriptRefs = []; // [scriptId, where]

function tileAt(m, x, y) { return m.tiles[y] && m.tiles[y][x]; }
function inBounds(m, x, y) { return Number.isInteger(x) && Number.isInteger(y) && y >= 0 && y < m.tiles.length && x >= 0 && x < m.tiles[0].length; }

for (const [mid, m] of Object.entries(maps)) {
  const where = `maps.${mid}`;
  if (!m.name) err(`${where}: 缺少 name`);
  if (!Array.isArray(m.tiles) || !m.tiles.length) { err(`${where}: tiles 为空`); continue; }
  const w = m.tiles[0].length;
  m.tiles.forEach((row, y) => {
    if (typeof row !== 'string') { err(`${where}: 第 ${y} 行不是字符串`); return; }
    if (row.length !== w) err(`${where}: 第 ${y} 行长度 ${row.length} ≠ ${w}`);
    for (let x = 0; x < row.length; x++) if (!has(LEGEND, row[x])) err(`${where}: (${x},${y}) 非法字符 '${row[x]}'`);
  });
  if (m.encounter) {
    if (!(m.encounter.steps > 0)) err(`${where}: encounter.steps 无效`);
    for (const g of m.encounter.groups || []) if (!has(db.groups, g)) err(`${where}: encounter 敌群 ${g} 不存在`);
  }
  const ids = new Set();
  const solidPos = new Map(); // "x,y" -> id
  const warpPos = new Set();
  for (const ev of m.events || []) {
    const ew = `${where}.events[${ev.id}]`;
    if (!ev.id) err(`${where}: 有事件缺少 id`);
    if (ids.has(ev.id)) err(`${ew}: id 在本地图内重复`);
    ids.add(ev.id); allEventIds.add(ev.id);
    if (!EVENT_TYPES.includes(ev.type)) { err(`${ew}: 未知 type ${ev.type}`); continue; }
    if (!inBounds(m, ev.x, ev.y)) { err(`${ew}: 坐标 (${ev.x},${ev.y}) 超出地图`); continue; }
    const ch = tileAt(m, ev.x, ev.y);
    if (ev.type === 'sign') {
      if (!isBlock(ch)) err(`${ew}: sign 必须叠在阻挡格上，当前是 '${ch}'`);
    } else if (isBlock(ch)) err(`${ew}: ${ev.type} 位于阻挡格 '${ch}'`);
    const key = ev.x + ',' + ev.y;
    if (SOLID_EVENTS.includes(ev.type)) {
      if (solidPos.has(key)) warn(`${ew}: 与 ${solidPos.get(key)} 同格（若显示条件互斥则无妨）`);
      solidPos.set(key, ev.id);
    }
    if (ev.type === 'warp') warpPos.add(key);
    if (ev.showIf !== undefined && typeof ev.showIf !== 'string') err(`${ew}: showIf 应为字符串`);
    if (ev.hideIf !== undefined && typeof ev.hideIf !== 'string') err(`${ew}: hideIf 应为字符串`);

    switch (ev.type) {
      case 'npc':
        needSprite('chars', ev.sprite, ew);
        if (ev.dir && !DIRS.includes(ev.dir)) err(`${ew}: dir 无效 ${ev.dir}`);
        if (ev.move && !['still', 'wander'].includes(ev.move)) err(`${ew}: move 无效 ${ev.move}`);
        if (ev.script) scriptRefs.push([ev.script, ew]); else warn(`${ew}: npc 没有 script`);
        break;
      case 'chest':
        if (chestIds.has(ev.id)) err(`${ew}: 宝箱 id 与 ${chestIds.get(ev.id)} 重复（必须全局唯一）`);
        chestIds.set(ev.id, where);
        if (ev.item !== undefined) {
          if (!has(db.items, ev.item)) err(`${ew}: 道具 ${ev.item} 不存在`);
          if (ev.qty !== undefined && !(ev.qty > 0)) err(`${ew}: qty 无效`);
        } else if (!(ev.gold > 0)) err(`${ew}: 宝箱既没有 item 也没有 gold`);
        break;
      case 'warp': {
        if (!has(maps, ev.to)) { err(`${ew}: 目标地图 ${ev.to} 不存在`); break; }
        const t = maps[ev.to];
        if (ev.dir && !DIRS.includes(ev.dir)) err(`${ew}: dir 无效 ${ev.dir}`);
        if (!inBounds(t, ev.tx, ev.ty)) { err(`${ew}: 落点 (${ev.tx},${ev.ty}) 超出 ${ev.to}`); break; }
        const tch = tileAt(t, ev.tx, ev.ty);
        if (isBlock(tch)) err(`${ew}: 落点 ${ev.to}(${ev.tx},${ev.ty}) 是阻挡格 '${tch}'`);
        for (const te of t.events || []) {
          if (te.x !== ev.tx || te.y !== ev.ty) continue;
          if (te.type === 'warp') err(`${ew}: 落点与 ${ev.to}.${te.id} 的 warp 重叠`);
          else if (SOLID_EVENTS.includes(te.type)) err(`${ew}: 落点被 ${ev.to}.${te.id}(${te.type}) 占据`);
          else if (te.type === 'trigger') warn(`${ew}: 落点上有 trigger ${te.id}`);
        }
        // 落点应与「回到本图」的 warp 相邻
        const back = (t.events || []).filter((te) => te.type === 'warp' && te.to === mid);
        if (back.length && !back.some((te) => Math.abs(te.x - ev.tx) + Math.abs(te.y - ev.ty) === 1)) {
          warn(`${ew}: 落点 ${ev.to}(${ev.tx},${ev.ty}) 不与返回 ${mid} 的 warp 相邻`);
        }
        break;
      }
      case 'trigger':
      case 'sign':
        if (!ev.script) err(`${ew}: 缺少 script`); else scriptRefs.push([ev.script, ew]);
        break;
      case 'save':
        break;
    }
  }
  m._warpPos = warpPos;
}

// ---------------- reachability (警告) ----------------
function reach(mid, sx, sy) {
  const m = maps[mid];
  // 可推开的巨石、带 hideIf 的闸门/封印（解谜后消失）不算永久阻挡
  const solid = new Set((m.events || []).filter((e) => SOLID_EVENTS.includes(e.type) && !e.showIf && !e.hideIf && e.type !== 'boulder').map((e) => e.x + ',' + e.y));
  const seen = new Set([sx + ',' + sy]);
  const q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (!inBounds(m, nx, ny) || seen.has(k) || isBlock(tileAt(m, nx, ny)) || solid.has(k)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}
const entries = {}; // mid -> [[x,y]]
const addEntry = (mid, x, y) => { (entries[mid] = entries[mid] || []).push([x, y]); };
if (db.start) addEntry(db.start.map, db.start.x, db.start.y);
for (const m of Object.values(maps)) for (const ev of m.events || []) if (ev.type === 'warp' && maps[ev.to]) addEntry(ev.to, ev.tx, ev.ty);
for (const [mid, m] of Object.entries(maps)) {
  if (!entries[mid]) { warn(`maps.${mid}: 没有任何入口`); continue; }
  const r = new Set();
  for (const [x, y] of entries[mid]) if (inBounds(m, x, y)) for (const k of reach(mid, x, y)) r.add(k);
  for (const ev of m.events || []) {
    if (ev.type === 'sign' || SOLID_EVENTS.includes(ev.type)) {
      // 可以直接站到旁边，或隔着柜台 c 对话
      const adj = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => r.has((ev.x + dx) + ',' + (ev.y + dy)) ||
        (tileAt(m, ev.x + dx, ev.y + dy) === 'c' && r.has((ev.x + 2 * dx) + ',' + (ev.y + 2 * dy))));
      if (!adj) warn(`maps.${mid}.${ev.id}: 无法走到旁边调查`);
    } else if (!r.has(ev.x + ',' + ev.y)) warn(`maps.${mid}.${ev.id}: 无法到达`);
  }
}

// ---------------- db ----------------
const SK_TARGET = ['enemy', 'enemies', 'ally', 'allies', 'self', 'ally_dead'];
const SK_TYPE = ['phys', 'mag', 'heal', 'revive', 'buff_def', 'buff_atk', 'cure'];
const ELEM = [null, 'fire', 'ice', 'thunder', 'holy', 'dark'];
const ANIM = ['slash', 'fire', 'ice', 'thunder', 'holy', 'heal', 'dark', 'hit'];
const ITEM_TYPE = ['use', 'weapon', 'armor', 'key', 'tome', 'material', 'accessory']; // v2：魔导书 / 素材 / 饰品
const STATUS = ['poison', 'silence', 'sleep', 'stone'];
const STATS = ['hp', 'mp', 'atk', 'def', 'mag', 'mdf', 'spd'];

for (const [sid, s] of Object.entries(db.skills || {})) {
  const w = `skills.${sid}`;
  if (!s.name) err(`${w}: 缺少 name`);
  if (!SK_TARGET.includes(s.target)) err(`${w}: target 无效 ${s.target}`);
  if (!SK_TYPE.includes(s.type)) err(`${w}: type 无效 ${s.type}`);
  if (!ELEM.includes(s.element === undefined ? null : s.element)) err(`${w}: element 无效 ${s.element}`);
  if (!ANIM.includes(s.anim)) err(`${w}: anim 无效 ${s.anim}`);
  if (typeof s.mp !== 'number') err(`${w}: mp 应为数字`);
  if (s.field && !['heal', 'revive', 'cure'].includes(s.type)) err(`${w}: field 只对 heal/revive/cure 有效`);
  if (s.status && !STATUS.includes(s.status)) err(`${w}: 未知状态 ${s.status}`);
  if (s.cures && (!Array.isArray(s.cures) || s.cures.some((c) => !STATUS.includes(c)))) err(`${w}: cures 无效`);
}
if (has(db.skills, 'attack')) warn(`skills.attack 与敌人普通攻击保留字冲突`);

for (const [iid, it] of Object.entries(db.items || {})) {
  const w = `items.${iid}`;
  if (!it.name) err(`${w}: 缺少 name`);
  if (!ITEM_TYPE.includes(it.type)) err(`${w}: type 无效 ${it.type}`);
  if (typeof it.price !== 'number') err(`${w}: price 应为数字`);
  if (it.type === 'use') {
    if (!it.effect) err(`${w}: 消耗品缺少 effect`);
    if (!it.target) err(`${w}: 消耗品缺少 target`);
    const e = it.effect || {};
    if (e.damage && !['enemy', 'enemies'].includes(it.target)) err(`${w}: damage 道具 target 应为 enemy/enemies`);
    if (e.damage && !ELEM.includes(e.damage.element === undefined ? null : e.damage.element)) err(`${w}: damage.element 无效`);
    if (e.revive && it.target !== 'ally_dead') warn(`${w}: 复活道具 target 建议为 ally_dead`);
    if (Array.isArray(e.cure) && e.cure.some((c) => !STATUS.includes(c))) err(`${w}: effect.cure 含未知状态`);
    if (it.status && !STATUS.includes(it.status)) err(`${w}: 未知状态 ${it.status}`);
  }
  if (it.type === 'tome') {
    if (!has(db.skills, it.skill)) err(`${w}: 魔导书技能 ${it.skill} 不存在`);
    if (it.hero && !has(db.heroes, it.hero)) err(`${w}: 魔导书英雄 ${it.hero} 不存在`);
  }
  if (it.type === 'accessory') {
    for (const h of it.equip || []) if (!has(db.heroes, h)) err(`${w}: equip 英雄 ${h} 不存在`);
    for (const st of it.immune || []) if (!STATUS.includes(st)) err(`${w}: immune 状态 ${st} 无效`);
  }
  if (it.type === 'weapon' || it.type === 'armor') {
    if (!Array.isArray(it.equip) || !it.equip.length) err(`${w}: 装备缺少 equip 列表`);
    for (const h of it.equip || []) if (!has(db.heroes, h)) err(`${w}: equip 英雄 ${h} 不存在`);
  }
}

for (const [hid, h] of Object.entries(db.heroes || {})) {
  const w = `heroes.${hid}`;
  needSprite('chars', h.sprite, w);
  needSprite('battlers', h.battler, w);
  if (h.portrait && h.portrait !== hid) warn(`${w}: portrait 建议与 id 相同`);
  for (const st of STATS) {
    if (typeof (h.base || {})[st] !== 'number') err(`${w}: base.${st} 缺失`);
    if (typeof (h.growth || {})[st] !== 'number') err(`${w}: growth.${st} 缺失`);
  }
  for (const [lv, sk] of Object.entries(h.skills || {})) {
    if (!(+lv >= 1)) err(`${w}: 技能等级 ${lv} 无效`);
    if (!has(db.skills, sk)) err(`${w}: 技能 ${sk} 不存在`);
  }
  if (h.special && !['oath', 'resonance'].includes(h.special)) err(`${w}: special 无效 ${h.special}`);
  for (const [lv, sk] of Object.entries(h.oath || {})) {
    if (!(+lv >= 1)) err(`${w}: oath 等级 ${lv} 无效`);
    if (!has(db.skills, sk)) err(`${w}: oath 技能 ${sk} 不存在`);
  }
  for (const slot of ['weapon', 'armor']) {
    const iid = (h.equip || {})[slot];
    if (!iid) continue;
    const it = db.items[iid];
    if (!it) err(`${w}: 初始${slot} ${iid} 不存在`);
    else {
      if (it.type !== slot) err(`${w}: ${iid} 不是 ${slot}`);
      if (!(it.equip || []).includes(hid)) err(`${w}: ${iid} 不允许 ${hid} 装备`);
    }
  }
}

for (const [eid, e] of Object.entries(db.enemies || {})) {
  const w = `enemies.${eid}`;
  needSprite('enemies', e.sprite, w);
  for (const st of STATS) if (typeof e[st] !== 'number') err(`${w}: ${st} 缺失`);
  for (const [iid, p] of e.drops || []) {
    if (!has(db.items, iid)) err(`${w}: 掉落 ${iid} 不存在`);
    if (!(p > 0 && p <= 1)) err(`${w}: 掉落概率 ${p} 无效`);
  }
  for (const el of [...(e.weak || []), ...(e.resist || [])]) if (!ELEM.includes(el) || el === null) err(`${w}: 属性 ${el} 无效`);
  if (!Array.isArray(e.skills) || !e.skills.length) err(`${w}: skills 为空`);
  for (const [sk, wt] of e.skills || []) {
    if (sk !== 'attack' && !has(db.skills, sk)) err(`${w}: 技能 ${sk} 不存在`);
    if (!(wt > 0)) err(`${w}: 技能权重无效`);
  }
}

const BG = ['field', 'cave', 'boss', 'desert', 'sea', 'snow', 'marsh', 'ruins', 'library', 'monastery', 'tower', 'abyss']; // ENGINE_V2 第 11 节
for (const [gid, g] of Object.entries(db.groups || {})) {
  if (!BG.includes(g.bg)) err(`groups.${gid}: bg 无效 ${g.bg}`);
  if (!Array.isArray(g.enemies) || !g.enemies.length) err(`groups.${gid}: enemies 为空`);
  for (const e of g.enemies || []) if (!has(db.enemies, e)) err(`groups.${gid}: 敌人 ${e} 不存在`);
}
for (const [sid, list] of Object.entries(db.shops || {})) {
  for (const iid of list) {
    if (!has(db.items, iid)) err(`shops.${sid}: 道具 ${iid} 不存在`);
    else if (db.items[iid].type === 'key') err(`shops.${sid}: 不能出售关键道具 ${iid}`);
  }
}
for (const [spk, s] of Object.entries(db.speakers || {})) {
  if (typeof s.name !== 'string') err(`speakers.${spk}: 缺少 name`);
  if (s.portrait !== undefined && s.portrait !== spk) err(`speakers.${spk}: portrait 必须等于 speaker id`);
}
// 广告奖池：js/data/ad_rewards.js（详细校验与数值报表见 tools/check_ad_rewards.js）
if (db.adRewards) warn('db.js 中仍有旧的 adRewards 字段，奖池已迁移到 js/data/ad_rewards.js');
{
  let rw = null;
  try { rw = require(path.join(ROOT, 'js/data/ad_rewards.js')); } catch (e) { err('js/data/ad_rewards.js 无法加载：' + e.message); }
  for (const t of (rw && rw.tiers) || []) {
    for (const e of t.pool || []) {
      if (e.type === 'item' && !has(db.items, e.id)) err(`ad_rewards 第 ${t.chapter} 档：道具 ${e.id} 不存在`);
      if (!(e.w > 0)) err(`ad_rewards 第 ${t.chapter} 档：权重无效`);
    }
  }
  for (const must of ['exp_scroll', 'repel_incense']) {
    if (rw && !(rw.tiers || []).some((t) => (t.pool || []).some((e) => e.id === must))) warn(`ad_rewards 中没有 ${must}`);
  }
}

// start
{
  const s = db.start || {};
  if (!has(maps, s.map)) err(`start.map ${s.map} 不存在`);
  else {
    const m = maps[s.map];
    if (!inBounds(m, s.x, s.y)) err(`start 坐标超出地图`);
    else {
      if (isBlock(tileAt(m, s.x, s.y))) err(`start 位于阻挡格`);
      for (const ev of m.events || []) if (ev.x === s.x && ev.y === s.y && ev.type !== 'sign') err(`start 与事件 ${ev.id} 重叠`);
    }
  }
  if (s.dir && !DIRS.includes(s.dir)) err(`start.dir 无效`);
  for (const h of s.party || []) if (!has(db.heroes, h)) err(`start.party 英雄 ${h} 不存在`);
  for (const iid of Object.keys(s.items || {})) if (!has(db.items, iid)) err(`start.items 道具 ${iid} 不存在`);
  if (s.script) scriptRefs.push([s.script, 'start.script']);
}

// ---------------- v2：配方 / 任务 / 机关事件 ----------------
for (const [rid, r] of Object.entries(db.recipes || {})) {
  if (!has(db.items, r.result)) err(`recipes.${rid}: 产物 ${r.result} 不存在`);
  for (const m of Object.keys(r.materials || {})) if (!has(db.items, m)) err(`recipes.${rid}: 素材 ${m} 不存在`);
}
for (const [qid, q] of Object.entries(db.quests || {})) {
  if (!q.name) err(`quests.${qid}: 缺少 name`);
  if (!q.start) err(`quests.${qid}: 缺少 start flag`);
}
for (const [mid, m] of Object.entries(maps)) for (const ev of m.events || []) {
  const ew = `maps.${mid}.events[${ev.id}]`;
  if (ev.type === 'stele' && !has(db.skills, ev.skill)) err(`${ew}: 石碑技能 ${ev.skill} 不存在`);
  if (['plate', 'switch'].includes(ev.type) && !ev.flag) err(`${ew}: ${ev.type} 缺少 flag`);
  if (['plate', 'switch', 'block', 'boulder', 'stele'].includes(ev.type) && ev.script) scriptRefs.push([ev.script, ew]);
}
for (const [mid, m] of Object.entries(maps)) for (const z of m.encounterZones || []) for (const g of z.groups || []) if (!has(db.groups, g)) err(`maps.${mid}: encounterZones 敌群 ${g} 不存在`);

// ---------------- scripts ----------------
const OPS = {
  say: 2, if: 2, ifnot: 2, goto: 1, choice: 2, set: 1, unset: 1, item: 2, gold: 1, join: 1, leave: 1, heal: 0,
  inn: 1, shop: 1, battle: 1, warp: 4, face: 2, move: 2, show: 1, hide: 1, wait: 1, shake: 1, flash: 1,
  fadeout: 0, fadein: 0, tile: 3, notice: 1, end_demo: 0, bgm: 1, se: 1, ifitem: 3, ifgold: 2, chapter: 2, forge: 0, learn: 2, ship: 3, status: 1, tip: 1, end_game: 0,
};
const reqScript = (id, w) => { if (id !== null && !has(scripts, id)) err(`${w}: 脚本 ${id} 不存在`); };
const flagsSet = new Set();
const flagsRead = [];
for (const [sid, cmds] of Object.entries(scripts)) {
  if (!Array.isArray(cmds)) { err(`scripts.${sid}: 不是数组`); continue; }
  cmds.forEach((c, i) => {
    const w = `scripts.${sid}[${i}]`;
    if (!Array.isArray(c) || !has(OPS, c[0])) { err(`${w}: 未知指令 ${JSON.stringify(c && c[0])}`); return; }
    const op = c[0];
    if (c.length - 1 < OPS[op]) err(`${w}: ${op} 参数不足`);
    switch (op) {
      case 'say':
        if (!has(db.speakers, c[1])) err(`${w}: speaker ${c[1]} 不存在`);
        if (typeof c[2] !== 'string' || !c[2]) err(`${w}: 文本为空`);
        else {
          const lines = c[2].split('\n');
          if (lines.length > 2) warn(`${w}: 超过 2 行`);
          for (const ln of lines) if ([...ln].length > 22) warn(`${w}: 单行超过 22 字：${ln}`);
        }
        break;
      case 'if': case 'ifnot': flagsRead.push([c[1], w]); reqScript(c[2], w); break;
      case 'goto': reqScript(c[1], w); break;
      case 'choice':
        if (!Array.isArray(c[2]) || !c[2].length) err(`${w}: choice 选项为空`);
        for (const opt of c[2] || []) reqScript(opt[1], w);
        break;
      case 'set': flagsSet.add(c[1]); break;
      case 'ifitem': reqScript(c[3], w); break;
      case 'ifgold': reqScript(c[2], w); break;
      case 'item':
        if (!has(db.items, c[1])) err(`${w}: 道具 ${c[1]} 不存在`);
        if (!Number.isInteger(c[2]) || c[2] === 0) err(`${w}: 数量无效`);
        break;
      case 'gold': if (!Number.isInteger(c[1])) err(`${w}: 金额无效`); break;
      case 'join': case 'leave': if (!has(db.heroes, c[1])) err(`${w}: 英雄 ${c[1]} 不存在`); break;
      case 'inn': if (!(c[1] >= 0)) err(`${w}: 价格无效`); break;
      case 'shop': if (!has(db.shops, c[1])) err(`${w}: 商店 ${c[1]} 不存在`); break;
      case 'battle':
        if (!has(db.groups, c[1])) err(`${w}: 敌群 ${c[1]} 不存在`);
        if (c[2] !== undefined) reqScript(c[2], w);
        break;
      case 'warp': {
        const m = maps[c[1]];
        if (!m) { err(`${w}: 地图 ${c[1]} 不存在`); break; }
        if (!inBounds(m, c[2], c[3])) err(`${w}: 坐标超出 ${c[1]}`);
        else {
          if (isBlock(tileAt(m, c[2], c[3]))) err(`${w}: 落点是阻挡格`);
          for (const ev of m.events || []) {
            if (ev.x !== c[2] || ev.y !== c[3] || ev.type === 'sign') continue;
            // 带显示条件的事件（如浮冰 hideIf c4_started）常由同一脚本先 set flag 再 warp，只警告
            if ((ev.showIf || ev.hideIf) && ev.type !== 'warp') warn(`${w}: 落点与 ${c[1]}.${ev.id} 同格（需确认此时它已隐藏）`);
            else err(`${w}: 落点与 ${c[1]}.${ev.id} 重叠`);
          }
        }
        if (c[4] && !DIRS.includes(c[4])) err(`${w}: dir 无效`);
        break;
      }
      case 'face':
        if (c[1] !== 'player' && !allEventIds.has(c[1])) err(`${w}: 事件 ${c[1]} 不存在`);
        if (!DIRS.includes(c[2])) err(`${w}: dir 无效`);
        break;
      case 'move':
        if (c[1] !== 'player' && !allEventIds.has(c[1])) err(`${w}: 事件 ${c[1]} 不存在`);
        if (!/^[UDLR]+$/.test(c[2])) err(`${w}: 路径只能含 UDLR`);
        break;
      case 'show': case 'hide':
        if (!allEventIds.has(c[1])) err(`${w}: 事件 ${c[1]} 不存在`);
        break;
      case 'bgm': {
        let M = {}; try { M = require('../js/data/music.js'); } catch (e) {}
        // 曲目由作曲同事陆续补齐，缺失时引擎静音运行，只警告
        if (c[1] && Object.keys(M).length && !M[c[1]]) warn(`${w}: 曲目 ${c[1]} 尚未制作`);
        break;
      }
      case 'se': break;
      case 'tile':
        if (!has(LEGEND, c[3])) err(`${w}: 字符 '${c[3]}' 不在 legend 中`);
        if (!Object.values(maps).some((m) => inBounds(m, c[1], c[2]))) err(`${w}: 坐标不在任何地图内`);
        break;
      case 'wait': case 'shake': if (!(c[1] > 0)) err(`${w}: 帧数无效`); break;
      case 'flash': if (!/^#[0-9a-fA-F]{6}$/.test(c[1])) err(`${w}: 颜色格式应为 #rrggbb`); break;
    }
  });
}
for (const [id, w] of scriptRefs) reqScript(id, w);
// 压力板 / 开关由引擎设置 flag
for (const m of Object.values(maps)) for (const ev of m.events || []) if ((ev.type === 'plate' || ev.type === 'switch') && ev.flag) flagsSet.add(ev.flag);
// 事件条件里读到的 flag
for (const m of Object.values(maps)) for (const ev of m.events || []) {
  if (ev.showIf) flagsRead.push([ev.showIf, `event ${ev.id}.showIf`]);
  if (ev.hideIf) flagsRead.push([ev.hideIf, `event ${ev.id}.hideIf`]);
}
for (const [f, w] of flagsRead) if (!flagsSet.has(f)) warn(`${w}: flag ${f} 从未被 set`);
// 未被引用的脚本
const referenced = new Set(scriptRefs.map((r) => r[0]));
for (const cmds of Object.values(scripts)) for (const c of cmds) {
  if (c[0] === 'if' || c[0] === 'ifnot') referenced.add(c[2]);
  if (c[0] === 'goto') referenced.add(c[1]);
  if (c[0] === 'ifitem') referenced.add(c[3]);
  if (c[0] === 'ifgold') referenced.add(c[2]);
  if (c[0] === 'battle' && c[2]) referenced.add(c[2]);
  if (c[0] === 'choice') for (const o of c[2] || []) if (o[1]) referenced.add(o[1]);
}
for (const sid of Object.keys(scripts)) if (!referenced.has(sid)) warn(`scripts.${sid}: 未被引用`);

// ---------------- report ----------------
const summary = Object.entries(maps).map(([k, m]) => `${k} ${m.tiles[0].length}x${m.tiles.length}`).join(', ');
console.log('maps: ' + summary);
console.log(`heroes ${Object.keys(db.heroes).length}, skills ${Object.keys(db.skills).length}, items ${Object.keys(db.items).length}, enemies ${Object.keys(db.enemies).length}, groups ${Object.keys(db.groups).length}, scripts ${Object.keys(scripts).length}`);
for (const w of warns) console.log('WARN  ' + w);
for (const e of errors) console.log('ERROR ' + e);
if (missingSpr.size) warn(`缺少像素图（美术进行中则忽略）${missingSpr.size} 个：` + [...missingSpr].join(", "));
console.log(`\n${errors.length} error(s), ${warns.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
