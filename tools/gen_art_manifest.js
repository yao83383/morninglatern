// 扫描 images/portraits 和 images/standing，生成 js/data/art_manifest.js（游戏只加载清单里存在的图片）
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const list = (d) => {
  const p = path.join(root, 'images', d);
  return fs.existsSync(p) ? fs.readdirSync(p).filter((f) => f.endsWith('.png')).map((f) => f.replace(/\.png$/, '')).sort() : [];
};
const m = { portraits: list('portraits'), standing: list('standing') };
fs.writeFileSync(path.join(root, 'js/data/art_manifest.js'),
  '// 自动生成：node tools/gen_art_manifest.js（新增头像/立绘后重新运行）\nmodule.exports = ' + JSON.stringify(m, null, 2) + ';\n');
console.log('portraits:', m.portraits.join(', ') || '(无)');
console.log('standing:', m.standing.join(', ') || '(无)');
