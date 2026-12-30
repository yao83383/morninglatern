// 用法: node tools/enemy_gen/build_enemies_en.js
// 把 gen_defs_en.js 生成的新章节敌人/Boss 写入 js/data/sprites_en.js（独立文件，不触碰 sprites.js）
'use strict';
const fs = require('fs');
const path = require('path');
delete require.cache[require.resolve('./gen_defs_en.js')];
const defs = require('./gen_defs_en.js');

const q = (o) => '{ ' + Object.keys(o).map(k => `${k}: '${o[k]}'`).join(', ') + ' }';
let t = '// 《晨灯物语》第 2~5 章新敌人与 Boss 像素数据（原创）\n' +
  '// 由 tools/enemy_gen/build_enemies_en.js 生成，请改 gen_defs_en.js 后重新生成。引擎会把本文件合并进 sprites。\n' +
  "'use strict';\n\nfunction S(pal, px) { return { pal: pal, px: px }; }\n\nvar enemies = {\n";
for (const k of Object.keys(defs)) {
  const d = defs[k];
  const px = d.draw();
  const used = new Set(px.join(''));
  const pal = {}; for (const c in d.pal) if (used.has(c)) pal[c] = d.pal[c]; // 去掉没用到的颜色
  t += `  ${k}: S(${q(pal)}, [\n` + px.map(r => `    '${r}',`).join('\n') + '\n  ]),\n';
}
t += '};\n\nmodule.exports = { enemies: enemies };\n';
const f = path.join(__dirname, '..', '..', 'js', 'data', 'sprites_en.js');
fs.writeFileSync(f, t);
console.log('wrote', f, Object.keys(defs).length, 'sprites');
