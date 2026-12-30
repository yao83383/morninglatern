// 第 2~5 章新敌人 / Boss 定义汇总：{ key: { pal, draw() } }
// 用法：node tools/enemy_gen/build_enemies_en.js 生成 js/data/sprites_en.js
'use strict';
const parts = ['c2', 'c3', 'c4', 'c5', 'boss'];
const out = {};
for (const p of parts) {
  const f = './gen_defs_en_' + p + '.js';
  let m;
  try { m = require(f); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && e.message.includes('gen_defs_en_' + p + '.js')) continue; throw e; }
  Object.assign(out, m);
}
module.exports = out;
