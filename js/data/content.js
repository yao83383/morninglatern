// 把各章内容模块合并进 DB / MAPS / SCRIPTS（启动时最先 require）
const DB = require('./db.js');
const MAPS = require('./maps.js');
const SCRIPTS = require('./scripts.js');

const KEYS = ['heroes', 'skills', 'items', 'enemies', 'groups', 'shops', 'speakers', 'quests', 'recipes'];
DB.quests = DB.quests || {};
DB.recipes = DB.recipes || {};

const mods = [];
function load(name, fn) {
  try {
    mods.push({ name, m: fn() });
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (!/not found|Cannot find|找不到|module/i.test(msg)) console.error('[content] ' + name + ' 加载失败', e);
  }
}
// 小游戏需要静态 require 路径，逐个列出
load('ch2', () => require('./chapters/ch2.js'));
load('ch3', () => require('./chapters/ch3.js'));
load('ch4', () => require('./chapters/ch4.js'));
load('ch5', () => require('./chapters/ch5.js'));

const dups = [];
function merge(dst, src, label) {
  if (!src) return;
  for (const k in src) {
    if (k in dst) dups.push(label + '.' + k);
    dst[k] = src[k];
  }
}
for (const { name, m } of mods) {
  for (const k of KEYS) {
    if (m[k]) {
      DB[k] = DB[k] || {};
      merge(DB[k], m[k], name + '.' + k);
    }
  }
  merge(MAPS, m.maps, name + '.maps');
  merge(SCRIPTS, m.scripts, name + '.scripts');
  if (m.credits) DB.credits = m.credits;
  if (m.adRewards) DB.adRewards = (DB.adRewards || []).concat(m.adRewards);
}
if (dups.length) console.warn('[content] 重复的 key:', dups.join(', '));

module.exports = { loaded: mods.map((x) => x.name), dups };
