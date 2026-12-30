// 用法: node tools/enemy_gen/build_enemies.js  —— 会覆盖 sprites.js 中 @@EN_BEGIN~@@EN_END 段。
// 把 gen_defs 生成的像素串 + 调色板写入 sprites.js 的 ENEMIES 段（可反复运行）
const fs = require('fs');
delete require.cache[require.resolve('./gen_defs.js')];
const defs = require('./gen_defs.js');
const PAL = {
  e_jelly: { k: '#123a48', c: '#38c8d8', l: '#8ef0f0', d: '#1a8494', w: '#ffffff', e: '#10202a' },
  e_wolf: { k: '#1c1c28', g: '#8a8ea0', l: '#c0c4d4', d: '#585c72', n: '#3a3c50', y: '#ffd040', w: '#ffffff' },
  e_bat: { k: '#1a1020', b: '#6a4a7a', l: '#9a78aa', d: '#432c52', m: '#4e2e5e', n: '#2e1a3a', r: '#ff4040', w: '#ffffff' },
  e_shroom: { k: '#24122a', p: '#a03ab8', P: '#d070e0', q: '#601a78', y: '#d8f060', s: '#f0dcb0', S: '#fff4d8', t: '#c0a070' },
  e_imp: { k: '#200c14', r: '#d04040', l: '#f27a5a', d: '#8a2028', m: '#5a2a6a', n: '#3a1648', h: '#4a3a3a', y: '#ffe040', e: '#200c14', w: '#ffffff' },
  e_bones: { k: '#1a1418', b: '#e6dcc0', l: '#fffaea', d: '#a89c80', r: '#8a5a2a', R: '#b07a3a', q: '#5a3a1a', s: '#b8c0cc', w: '#fffaea', S: '#6e7686', i: '#6e7686', I: '#b8c0cc', j: '#3a2a1a', e: '#ff3030', y: '#b07a3a' },
  e_wisp: { k: '#141440', p: '#5a6ae0', P: '#9aa8ff', q: '#3a3aa0', c: '#c8f0ff', w: '#ffffff' },
  e_beetle: { k: '#18121a', r: '#8a7a6a', l: '#b8a890', d: '#5a4a40', s: '#6e5e52', h: '#3e3448', H: '#6e6284', L: '#9a8eb0', y: '#ffb030' },
  boss_golem: { k: '#140f14', b: '#8a7e72', l: '#b6aa98', d: '#5a5048', s: '#6e6458', B: '#5e564e', D: '#3c3632', g: '#5e8e3a', v: '#2a0838', V: '#9a48e0', W: '#f0c8ff' },
};
const MAP = { e_jelly: 'jelly', e_wolf: 'wolf', e_bat: 'bat', e_shroom: 'shroom', e_imp: 'imp', e_bones: 'bones', e_wisp: 'wisp', e_beetle: 'beetle', boss_golem: 'golem' };
let t = '// @@EN_BEGIN\n// ---------------------------------------------------------------------------\n// ENEMIES（面朝右）\n// ---------------------------------------------------------------------------\nvar enemies = {\n';
for (const k in MAP) {
  const px = defs[MAP[k]]();
  t += `  ${k}: S(${JSON.stringify(PAL[k]).replace(/"/g, "'").replace(/,/g, ', ').replace(/:/g, ': ')}, [\n` + px.map(r => `    '${r}',`).join('\n') + '\n  ]),\n';
}
t += '};\n// @@EN_END';
const f = __dirname + '/../../js/data/sprites.js';
let s = fs.readFileSync(f, 'utf8');
if (s.includes('//@@ENEMIES@@')) s = s.replace('//@@ENEMIES@@', t);
else s = s.replace(/\/\/ @@EN_BEGIN[\s\S]*?\/\/ @@EN_END/, () => t);
fs.writeFileSync(f, s);
