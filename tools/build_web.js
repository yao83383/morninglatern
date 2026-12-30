// 把 CommonJS 源码打包成 web/bundle.js，供浏览器预览（不依赖 npm 包）
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.js')) files.push(p);
  }
})(path.join(root, 'js'));
files.push(path.join(root, 'game.js'));
let out = '(function(){\nvar __mods={},__cache={};\n';
out += 'function __res(from,to){var a=from.split("/");a.pop();to.split("/").forEach(function(s){if(s===".."){a.pop()}else if(s!=="."&&s){a.push(s)}});var p=a.join("/");if(!/\.js$/.test(p))p+=".js";return p;}\n';
out += 'function __req(from){return function(to){var id=__res(from,to);if(__cache[id])return __cache[id].exports;var f=__mods[id];if(!f)throw new Error("module not found: "+id+" (from "+from+")");var m={exports:{}};__cache[id]=m;f(m,m.exports,__req(id));return m.exports;}}\n';
for (const f of files) {
  const id = path.relative(root, f).split(path.sep).join('/');
  out += '__mods[' + JSON.stringify(id) + ']=function(module,exports,require){\n' + fs.readFileSync(f, 'utf8') + '\n};\n';
}
out += 'window.__require=__req("index.js");\n})();\n';
fs.writeFileSync(path.join(root, 'web', 'bundle.js'), out);
console.log('web/bundle.js built,', files.length, 'modules');
// 给 index.html 里的脚本加版本号，避免浏览器缓存旧文件
{
  const idx = path.join(root, 'web', 'index.html');
  const v = Date.now();
  let h = fs.readFileSync(idx, 'utf8');
  h = h.replace(/src="(wx-shim|bundle|debug)\.js(\?v=\d+)?"/g, (m, n) => 'src="' + n + '.js?v=' + v + '"');
  fs.writeFileSync(idx, h);
}
