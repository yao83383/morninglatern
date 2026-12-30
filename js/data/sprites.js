// 《晨灯物语》像素美术数据（原创）
// Sprite = { pal: { 'a':'#rrggbb', ... }, px: ['....', ...] }，'.' 为透明，每行长度一致。
// 纯数据模块：下面的辅助函数只在加载时做字符串拼接/镜像/叠加，不依赖任何平台 API。
'use strict';

// ---------------------------------------------------------------------------
// 辅助函数
// ---------------------------------------------------------------------------
function S(pal, px) { return { pal: pal, px: px }; }
function merge() { // 合并多个调色板
  var o = {};
  for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) o[k] = arguments[i][k];
  return o;
}
// 叠加：layer 中非 '.' 的像素覆盖 base，(dx,dy) 为偏移
function over(base, layer, dx, dy) {
  dx = dx || 0; dy = dy || 0;
  var out = base.map(function (r) { return r.split(''); });
  for (var y = 0; y < layer.length; y++) {
    var ty = y + dy;
    if (ty < 0 || ty >= out.length) continue;
    for (var x = 0; x < layer[y].length; x++) {
      var tx = x + dx, ch = layer[y][x];
      if (ch === '.' || ch === ' ' || tx < 0 || tx >= out[ty].length) continue;
      out[ty][tx] = ch;
    }
  }
  return out.map(function (r) { return r.join(''); });
}
function blank(w, h) { var r = new Array(w + 1).join('.'); var a = []; for (var i = 0; i < h; i++) a.push(r); return a; }
function fill(w, h, ch) { var r = new Array(w + 1).join(ch); var a = []; for (var i = 0; i < h; i++) a.push(r); return a; }
// 循环平移（保持无缝平铺）
function roll(px, dx, dy) {
  var h = px.length, w = px[0].length, out = [];
  for (var y = 0; y < h; y++) {
    var r = px[((y - dy) % h + h) % h], s = '';
    for (var x = 0; x < w; x++) s += r[((x - dx) % w + w) % w];
    out.push(s);
  }
  return out;
}
function clear(px, chars) { // 把指定字符变透明
  return px.map(function (r) { return r.replace(/./g, function (c) { return chars.indexOf(c) >= 0 ? '.' : c; }); });
}
function mirror(px) { return px.map(function (r) { return r.split('').reverse().join(''); }); }
// 字符替换
function swap(px, map) {
  return px.map(function (r) { return r.replace(/./g, function (c) { return map[c] !== undefined ? map[c] : c; }); });
}

// ---------------------------------------------------------------------------
// TILES 16x16（不透明）
// ---------------------------------------------------------------------------
var P_GRASS = { g: '#5cae3e', d: '#3f8c2e', l: '#8ed457', k: '#2c6a26' };

var GRASS = [
  'gggggggggggggggg',
  'gggggggggggglggg',
  'ggglgggggggldggg',
  'ggldggggggggdggg',
  'gggdgggggggggggg',
  'gggggggglggggggg',
  'gggggggldggggggg',
  'gggggggg dgggggg'.replace(' ', 'g'),
  'gggggggggggggggg',
  'glggggggggggglgg',
  'gdggggggggggldgg',
  'gggggglggggggdgg',
  'gggggldggggggggg',
  'ggggggdggggggggg',
  'gggggggggglggggg',
  'gggggggggggdgggg',
];
var GRASS2 = [
  'gggdgggggggggggg',
  'ggldlgggggdgggdg',
  'gldkdggggldlgldl',
  'ggdggggggdkdggdg',
  'gggggggggggggggg',
  'gggggdggggggggggg'.slice(0, 16),
  'ggggldlggggggdgg',
  'gggldkdgggggldlg',
  'ggggdggggggldkdg',
  'gggggggggggggdgg',
  'gdggggggdggggggg',
  'ldlgggggldlggggg',
  'dkdlggggdkdggdgg',
  'gdggggggggdgldlg',
  'gggggggggggldkdg',
  'ggggggggggggdggg',
];
var P_FLOWER = merge(P_GRASS, { w: '#fff6e0', p: '#f070a0', y: '#ffd040' });
var FLOWERS = over(GRASS, [
  '................',
  '..w.............',
  '.wyw.......p....',
  '..w.......pyp...',
  '...........p....',
  '................',
  '.....p..........',
  '....pyp.....w...',
  '.....p.....wyw..',
  '............w...',
  '................',
  '..w.............',
  '.wyw......p.....',
  '..w......pyp....',
  '..........p.....',
  '................',
]);

var P_TREE = merge(P_GRASS, { o: '#173f1c', t: '#2e7d36', L: '#4fa844', u: '#7cc95a', b: '#7a4a26', B: '#4a2c16' });
var TREE = [
  'gggggooooooggggg',
  'gggootLLLLttoogg',
  'ggotLLuuLLLttogg',
  'gotLLuuLLLLtttog',
  'gotLuuLLLtLLttog',
  'otLLLLLttLuLtttO'.replace('O', 'o'),
  'otLLLttLLLLLttto',
  'ottLLLtLuLLttLto',
  'otttttLLLLttLtto',
  'ottLLtttttttttto',
  'gottLtttottttoog',
  'ggoootttotttoogg',
  'ggdggooBbbooddgg',
  'gggggdoBbbodgggg',
  'ggggddoBbBbodggg',
  'gggddoBBoBBoodgg',
];

var P_WATER = { w: '#3a78d4', W: '#2c5cae', l: '#78b4f0', h: '#d0ecff' };
var WATER = [
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwlhhlwwwwwwwww',
  'wwWwwwwWwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwlhhlww',
  'wwwwwwwwwWwwwwWw',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwlhlwwwwwwww',
  'wwwwWwwwWwwwwwww',
  'wwwwwwwwwwwwwwww',
  'hlwwwwwwwwwwwwlh',
  'wwWwwwwwwwwwwWww',
  'wwwwwwwwwwwwwwww',
];
var WATER2 = roll(WATER, 4, 1);

var P_SAND = { s: '#e8cf8e', S: '#c9a862', l: '#f7e7b5', d: '#a88848' };
var SAND = [
  'ssssssssssssssss',
  'sssSsssssslsssss',
  'ssssssssssssssss',
  'slsssssSssssssSs',
  'ssssssssssssssss',
  'sssssssssssdssss',
  'ssSssssslsssssss',
  'ssssssssssssssls',
  'ssssslssssssssss',
  'ssssssssssSsssss',
  'sdssssssssssssss',
  'sssssssSssssslss',
  'ssslssssssssssss',
  'sssssssssssssSss',
  'ssssssssslssssss',
  'sSssssssssssssss',
];

var P_PATH = { p: '#c79a5e', P: '#a3763f', l: '#e0bb80', d: '#86592c' };
var PATH = [
  'pppppppppppppppp',
  'ppppPpppppppplpp',
  'pplpdpppppppPdpp',
  'pppppppppppppppp',
  'pppppppplppppppp',
  'ppPpppppPdpppppp',
  'pppppppppppppPpp',
  'plppppppppppppPp',
  'pPdppppppplppppp',
  'pppppppppPdppppp',
  'pppppPpppppppppp',
  'pppplpPpppppplpp',
  'pppppPdpppppPdpp',
  'pppppppppppppppp',
  'ppPppppplppppppp',
  'pppppppPdppppPpp',
];

var P_MOUNT = merge(P_GRASS, { o: '#3b2a1e', m: '#9c7a56', M: '#6c5038', l: '#cdac7c', w: '#f4f0e6' });
var MOUNTAIN = [
  'gggggggoogggggggg'.slice(0, 16),
  'ggggggowwogggggg',
  'gggggowwlMoggggg',
  'gggggowlmMoggggg',
  'ggggollmmMMogggg',
  'ggggolmlmMMogggg',
  'gggollmmmMMMoggg',
  'gggolmmlmmMMoggg',
  'ggollmmmlMMMMogg',
  'ggolmlmmmMmMMogg',
  'gollmmmmmlMMMMog',
  'golmmlmmmmMMMMog',
  'ollmmmmlmmMmMMMo',
  'olmmmmmmmmMMMMMo',
  'doooooooooooooood'.slice(0, 16),
  'gddggggggggggddg',
];

var P_BRIDGE = merge(P_WATER, { o: '#3a2412', b: '#b07a44', B: '#7c4e26', l: '#d6a266' });
var BRIDGE = [
  'wwwwwwwwwwwwwwww',
  'oooooooooooooooo',
  'llllllllllllllll',
  'BBBBBBBBBBBBBBBB',
  'blbbobbbbobblbbo',
  'bbbbobblbobbbbbo',
  'bbBbobbbbobbbBbo',
  'bbbbobbbbobbbbbo',
  'blbbobBbbobblbbo',
  'bbbbobbbbobbbbbo',
  'bbbBobbblobbbbBo',
  'bbbbobbbbobbbbbo',
  'oooooooooooooooo',
  'llllllllllllllll',
  'BBBBBBBBBBBBBBBB',
  'WwwwwwwwWwwwwwww',
];

var P_HOUSE = {
  b: '#7a4a26', B: '#4a2c16', c: '#ecdcb4', C: '#c8ae7c',
  s: '#9a9aa8', S: '#5e5e70', w: '#9cd2f0', W: '#4a82b8', y: '#f8e08a',
};
var WALL = [
  'BBBBBBBBBBBBBBBB',
  'bbbbbbbbbbbbbbbb',
  'bBccccccccccccCc',
  'bBccccccccccccCc',
  'bBcccccccCccccCc',
  'bBccccccccccccCc',
  'bBccccccccccccCc',
  'bBccCcccccccccCc',
  'bBccccccccccccCc',
  'bBcccccccccCccCc',
  'bBccccccccccccCc',
  'BBBBBBBBBBBBBBBB',
  'sssssSsssssssSss',
  'SSSSSSSSSSSSSSSS',
  'ssSsssssssSsssss',
  'SSSSSSSSSSSSSSSS',
];
var WINDOW = over(WALL, [
  '................',
  '................',
  '...BBBBBBBBBB...',
  '...BwwwwBwwwB...',
  '...BwhwwBwhwB...'.replace(/h/g, 'w'),
  '...BwwWWBwwWB...',
  '...BBBBBBBBBB...',
  '...BwwwwBwwwB...',
  '...BwwWWBwwWB...',
  '...BBBBBBBBBB...',
  '..bbbbbbbbbbbb..',
  '................',
]);
var DOOR = over(WALL, [
  '................',
  '................',
  '...BBBBBBBBBB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbbbB...',
  '...BbCbBbCbbB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbyyB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbbbB...',
  '...BbCbBbCbbB...',
  '...BbbbBbbbbB...',
  '...BbbbBbbbbB...',
  '..SBbbbBbbbbBS..',
  '..sBBBBBBBBBBs..',
  '..SSSSSSSSSSSS..',
]);

var P_ROOF = { r: '#c24a32', R: '#8a2a1e', l: '#ea7c54', k: '#561812' };
var ROOF = [
  'llrrrrrRllrrrrrR',
  'lrrrrrrRlrrrrrrR',
  'rrrrrrRRrrrrrrRR',
  'kkkkkkkkkkkkkkkk',
  'rrRllrrrrrRllrrr',
  'rrRlrrrrrrRlrrrr',
  'rRRrrrrrrRRrrrrr',
  'kkkkkkkkkkkkkkkk',
  'llrrrrrRllrrrrrR',
  'lrrrrrrRlrrrrrrR',
  'rrrrrrRRrrrrrrRR',
  'kkkkkkkkkkkkkkkk',
  'rrRllrrrrrRllrrr',
  'rrRlrrrrrrRlrrrr',
  'rRRrrrrrrRRrrrrr',
  'kkkkkkkkkkkkkkkk',
];

var P_WOOD = { w: '#b47c44', W: '#7c4e28', l: '#d09a5e', o: '#5a3618' };
var FLOOR_WOOD = [
  'wwwwwwwlwwwwwwww',
  'wlwwwwwwwwwwwlww',
  'wwwwwWwwwwwwwwww',
  'WWWWWWWoWWWWWWWW',
  'wwwwwwwowwwwwwww',
  'wwwlwwwowwwwwlww',
  'wwwwwwwowwWwwwww',
  'WWWWWWWWWWWWWWWo',
  'wwwwwwwwwwwwwwwo',
  'wwlwwwwwwwwwwwwo',
  'wwwwwwwwwlwwwwwo',
  'oWWWWWWWWWWWWWWW',
  'owwwwwwwwwwwwwww',
  'owwwwwwlwwwwWwww',
  'owwWwwwwwwwwwwww',
  'WWWWWWWWWWWoWWWW',
];

var P_STONE = { s: '#a4a4b0', S: '#74748a', l: '#c8c8d2', o: '#4a4a5c' };
var FLOOR_STONE = [
  'lllllllolllllllo',
  'lsssssSolsssssSo',
  'lssssssolssssssO'.replace('O', 'o'),
  'lsssssSolssssSSo',
  'lSssssSolsSssssO'.replace('O', 'o'),
  'lsssSSSolssssSSo',
  'lSSSSSSolSSSSSSo',
  'oooooooooooooooo',
  'lllllllllllollll',
  'sssSsssssssoSsss',
  'ssssssssSssolsss',
  'sssssssssssolssS',
  'sSssssSssssolsss',
  'ssssssssssSolsss',
  'SSSSSSSSSSSoSSSS',
  'oooooooooooooooo',
];

var P_FENCE = merge(P_GRASS, { o: '#3a2412', b: '#c08a50', B: '#7c4e26' });
var FENCE = [
  'gggggggggggggggg',
  'ggggggggggggglgg',
  'goooggggggooogdg',
  'gobBoggggobBoggg',
  'oooooooooooooooo',
  'bbbbbbbbbbbbbbbb',
  'BBBBBBBBBBBBBBBB',
  'oobBoooooobBoooo',
  'gobBoggggobBoggg',
  'oooooooooooooooo',
  'bbbbbbbbbbbbbbbb',
  'BBBBBBBBBBBBBBBB',
  'oobBoooooobBoooo',
  'gobBoglgggbBoggg'.replace('gggbB', 'ggobB'),
  'gdooodgggdooodgg',
  'gggggggggggggggg',
];

var P_WELL = { g: '#5cae3e', d: '#3f8c2e', o: '#2a2a36', s: '#a8a8b8', S: '#6e6e84', y: '#d4d4e2', W: '#183668', w: '#5a8ad0' };
var WELL = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggggooooooooggggg'.slice(0, 16),
  'ggooyyyyyyyyoogg',
  'goysooooooooSSog',
  'gossoWWWWWWoSSog',
  'gossoWWwWWWoSSog',
  'gosyoooooooo ySog'.replace(' ', '').slice(0, 16),
  'goyyyyyyyyyyyyog',
  'gosssSssssSsssog',
  'goSSSSSSSSSSSSog',
  'gossSsssssSsssog',
  'goSSSSSSSSSSSSog',
  'goooooooooooooog',
  'ggddddddddddddgg',
  'gggggggggggggggg',
];

var P_SIGN = merge(P_GRASS, { o: '#3a2412', b: '#c89458', B: '#8a5a2e', t: '#5a3618' });
var SIGN = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'goooooooooooooog',
  'obbbbbbbbbbbbbbo',
  'obttbtttbttbtbBo',
  'obbbbbbbbbbbbbBo',
  'obtbttbttbtttbBo',
  'obbbbbbbbbbbbbBo',
  'oBBBBBBBBBBBBBBo',
  'goooooobBooooood'.slice(0, 15) + 'g',
  'ggggggobBogggggg',
  'ggggggobBogggggg',
  'ggglggobBogggggg',
  'ggldggobBoggglgg',
  'gggddoobBooddggg',
  'gggggddddddggggg',
];

var P_COUNTER = merge(P_WOOD, { t: '#e0b070', T: '#9a6232', k: '#3a2210' });
var COUNTER = [
  'kkkkkkkkkkkkkkkk',
  'tttttttttttttttt',
  'tlttttttttttlttt'.replace(/l/g, 't'),
  'tttttttttttttttt',
  'TTTTTTTTTTTTTTTT',
  'kkkkkkkkkkkkkkkk',
  'wWwwwwwWwwwwwwWw',
  'wWwwwwwWwwlwwwWw',
  'wWwwlwwWwwwwwwWw',
  'wWwwwwwWwwwwwwWw',
  'wWwwwwwWwwwwlwWw',
  'wWwwwwwWwwwwwwWw',
  'wWwwwwwWwwwwwwWw',
  'kkkkkkkkkkkkkkkk',
  'oWWWWWWWWWWWWWWo',
  'oooooooooooooooo',
];

var P_BED = merge(P_WOOD, { k: '#3a2210', f: '#8a5428', p: '#f6f2e6', P: '#c8c0b0', c: '#4870c8', C: '#2c4c94', y: '#f0d060' });
var BED = [
  'wwkkkkkkkkkkkkww',
  'wkffffffffffffkw',
  'wkfkkkkkkkkkkfkw',
  'wkkppppppppppkkw',
  'wkpppppppppppPkw',
  'wkpPPPPPPPPPPPkw',
  'wkccccccccccccCw'.slice(0, 15) + 'w',
  'wkcyccccccccycCk'.slice(0, 15) + 'w',
  'wkccccccccccccCk'.slice(0, 15) + 'w',
  'wkcccccccccccCCk'.slice(0, 15) + 'w',
  'wkccccccccccccCk'.slice(0, 15) + 'w',
  'wkcyccccccccycCk'.slice(0, 15) + 'w',
  'wkCCCCCCCCCCCCCk'.slice(0, 15) + 'w',
  'wkfffffffffffffk'.slice(0, 15) + 'w',
  'wkkkkkkkkkkkkkkk'.slice(0, 15) + 'w',
  'WwkWwwwwwwwwkWww',
];

var P_BARREL = merge(P_WOOD, { k: '#3a2210', b: '#a86c36', B: '#6e4220', h: '#d8a064', m: '#8a8a9a', M: '#50505e' });
var BARREL = [
  'wwwwkkkkkkkkwwww',
  'wwkkbhhbbbbBkkww',
  'wkMMMMMMMMMMMMkw',
  'wkbhhbbbbbbbBBkw',
  'kbhhbbbbbbbbbBBk',
  'kbhbbbbbbbbbbbBk',
  'kmmmmmmmmmmmmmMk',
  'kMMMMMMMMMMMMMMk',
  'kbhbbbbbbbbbbbBk',
  'kbhbbbbbbbbbbbBk',
  'kbhbbbbbbbbbbBBk',
  'wkmmmmmmmmmmmMkw',
  'wkMMMMMMMMMMMMkw',
  'wkkbbbbbbbbbBkkw',
  'WWWkkkkkkkkkkWWW',
  'wwwwWWWWWWWWwwww',
];

var P_CRATE = merge(P_WOOD, { k: '#3a2210', c: '#c89050', C: '#8a5a2c', h: '#e8b878' });
var CRATE = [
  'wkkkkkkkkkkkkkkw',
  'kchhhhhhhhhhhhCk',
  'khkkkkkkkkkkkkCk',
  'khkhcccccccCkkCk',
  'khkchcccccCCkCCk'.slice(0, 16),
  'khkcchcccCCCkCCk',
  'khkccchcCCCCkCCk',
  'khkcccchCCCCkCCk',
  'khkccccChCCCkCCk',
  'khkcccCCChCCkCCk',
  'khkccCCCCChCkCCk',
  'khkcCCCCCCChkCCk',
  'khkkkkkkkkkkkkCk',
  'kCCCCCCCCCCCCCCk',
  'kkkkkkkkkkkkkkkk',
  'WWWWWWWWWWWWWWWW',
];

// 星灯（石灯柱），草地底色
var P_LAMP = {
  g: '#5cae3e', d: '#3f8c2e', l: '#8ed457',
  o: '#22222c', s: '#b8b8c8', S: '#767690', D: '#4c4c62',
  x: '#3a3a52', X: '#1a1a26',
};
var LAMP_DARK = [
  'gggggggooggggggg',
  'ggggggoSsogggggg',
  'ggggoossssoogggg',
  'gggoSSSSSSSSoggg',
  'ggggoxXxxXxogggg',
  'ggggoxXxxXxogggg',
  'ggggoxXxxXxogggg',
  'gggoSSSSSSSSoggg',
  'ggggooosSooogggg',
  'ggggggosSogggggg',
  'ggggggosSogggggg',
  'ggggggosSogggggg',
  'gggggoosSSoogggg',
  'ggggosssSSSSoggg',
  'gggdoSSSSSSSDodg',
  'gggddooooooooddg',
];
// 点亮：灯笼内是星蓝色的核心 + 暖黄光，四周有光点（透明背景）
var P_LAMP_LIT = merge(P_LAMP, { y: '#fff0a0', Y: '#ffc040', b: '#7cc8ff', B: '#ecfaff' });
var LAMP_LIT = over(clear(LAMP_DARK, 'gdl'), [
  '..Y....yy....Y..',
  '................',
  '.y............y.',
  '...Y........Y...',
  'Y....yybbyy....Y',
  '.....ybBBby.....',
  'Y....yybbyy....Y',
  '...Y........Y...',
  '.y............y.',
  '..Y..........Y..',
]);


var P_CAVE = { k: '#18141e', a: '#352c3e', b: '#4c4058', c: '#6c5e7a', d: '#271f2f' };
var CAVE_WALL = [
  'abadkcadkkkdkdbb',
  'bbbbcadkcccadkab',
  'bbbbadkacbbadkdb',
  'bbaadkkdbbbbadkc',
  'aaddkadkcabbadka',
  'ddkkcadkcbbbadkd',
  'kkcccadkcbbbadkk',
  'cccbbadkcbbadkkk',
  'cbbbadkdaaaddkcc',
  'bbbbadkkdddkkccb',
  'bbaadkadkkkaccbb',
  'aaddkccbadkdbbba',
  'ddkkacbbbadkaaad',
  'kkdkdbbbbadkdddk',
  'ccadkcbbaddkkkkc',
  'bbadkcbadkkadacc',
];
var P_CAVEF = { f: '#4a3e38', F: '#3a302c', l: '#62544a', k: '#2a221f' };
var CAVE_FLOOR = [
  'ffffffffffffffff',
  'fflfffffffFfffff',
  'fFkfffffffffffff',
  'ffffffffffffflff',
  'ffffffFfffffFkff',
  'fffffffffffffff f'.replace(' ', '').slice(0, 16),
  'fffffffflfffffff',
  'flffffffFkffffff',
  'Fkffffffffffffff',
  'ffffffffffffffFf',
  'ffffflffffffffff',
  'ffffFkfffffflfff',
  'ffffffffffffFkff',
  'fffffffffFffffff',
  'flffffffffffffff',
  'ffffffffffffffff',
];
var STAIRS_DOWN = [
  'kkkkkkkkkkkkkkkk',
  'kllllllllllllllk',
  'kFFFFFFFFFFFFFFk',
  'kkkkkkkkkkkkkkkk',
  'kflllllllllllffk'.replace('ff', 'Fk').slice(0, 16),
  'kFFFFFFFFFFFFFFk',
  'kkkkkkkkkkkkkkkk',
  'kFffffffffffFFkk'.slice(0, 16),
  'kkFFFFFFFFFFFFkk',
  'kkkkkkkkkkkkkkkk',
  'kkFFFFFFFFFFFFkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
];
var STAIRS_UP = [
  'kkkkkkkkkkkkkkkk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kkkkkkkkkkkkkkkk',
  'kFFFFFFFFFFFFFFk',
  'klllllllllllllfk',
  'kfffffffffffffff'.slice(0, 15) + 'k',
  'kkkkkkkkkkkkkkkk',
  'ffffffffffffffff',
];

var P_ROCK = merge(P_CAVEF, { o: '#1c1820', r: '#7a6e7e', R: '#52485a', h: '#a498a6' });
var ROCK = [
  'ffffffffffffffff',
  'fffffooooooFffff',
  'ffffohhrrrRoffff',
  'fffohhrrrrrRofff',
  'ffohrrrrrrRRRoff',
  'fohhrrrrrrrRRoff',
  'fohrrrrrrrRRRRof',
  'forrrrrrrRRRRRof',
  'ohrrrrrrrRRoRRRo',
  'ohrrrrrRRRoRRRRo',
  'orrrrRRRRRRRRRRo',
  'oRrRRRRRRRRRRRRo',
  'oRRRRRRRRRRRRRRo',
  'koooooooooooooook'.slice(0, 16),
  'fkkkkkkkkkkkkkkf',
  'ffffffffffffffff',
];
var P_ORE = merge(P_ROCK, { y: '#ffe070', s: '#a0e0ff', S: '#3a7ad0', w: '#ffffff' });
var ORE = over(clear(ROCK, 'fFlk'), [
  '................',
  '................',
  '.....w..........',
  '....sSk.....w...',
  '...sSSk....sSk..',
  '....Sk....sSSk..',
  '..........SSk...',
  '.....yw...Sk....',
  '....yyk.........',
  '.....k..........',
  '..........w.....',
  '.........sSk....',
  '..........k.....',
]);

// 大地图村庄图标：草地底色上的两间小屋
var P_VILLAGE = merge(P_GRASS, { o: '#2a1a14', r: '#c84a32', R: '#8a2a1e', c: '#f0e0b8', C: '#b8986a', b: '#6a3e1c', y: '#ffe48a' });
var VILLAGE = [
  'gggggggggggggggg',
  'ggggggggggoogggg',
  'ggggggggggorrogg'.slice(0, 15) + 'g',
  'ggggggggoorrrRog',
  'gggooggorrrrRRRo',
  'ggorrooorRRRRRRo',
  'gorrrrRooccccCCo',
  'orrrrRRRocobyCCo',
  'oRRRRRRRocobcCCo',
  'goccccCCooobooog'.replace('ooobooog', 'oooooogg').slice(0, 16),
  'gocyocCCoggggggg',
  'gocbccCCoggglggg',
  'gooboooooggggdgg',
  'gggggggggggggggg',
  'ggglggggggglgggg',
  'gggdgggggggdgggg',
];

// 洞窟入口：山体上的洞口
var P_CAVEIN = merge(P_MOUNT, { k: '#0c0a10', K: '#241c2a' });
var CAVE_ENTRANCE = over(MOUNTAIN, [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......oo.......',
  '.....ooKKoo.....',
  '....oKKkkKKo....',
  '...oKkkkkkkKo...',
  '...oKkkkkkkKo...',
  '...oKkkkkkkKo...',
  '..ooKkkkkkkKoo..',
  '..oKkkkkkkkkKo..',
  '...dkkkkkkkkd...',
]);

var P_DARK = { a: '#2a2238', b: '#3a3050', c: '#4e4268', k: '#140f1e', p: '#7a4ab0' };
var DARK_FLOOR = [
  'cbbbbbbkcbbbbbbk',
  'baaaaaakbaaaaaak',
  'baaaaaakbaapaaak',
  'baaaaaakbaaaaaak',
  'baapaaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'kkkkkkkkkkkkkkkk',
  'cbbbbbbkcbbbbbbk',
  'baaaaaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'baaaaaakbaaaapak',
  'baaaaaakbaaaaaak',
  'baaapaakbaaaaaak',
  'baaaaaakbaaaaaak',
  'kkkkkkkkkkkkkkkk',
];
var P_PILLAR = merge(P_DARK, { s: '#9a94b0', S: '#625c7a', l: '#c8c2dc', o: '#18141f' });
var PILLAR = [
  'cbooooooooooobbk',
  'boSllllllllsSSok'.slice(0, 15) + 'k',
  'boSSSSSSSSSSSSok',
  'bkooooooooooookk',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'kkolsssssSSSokkk',
  'cbolsssssSSSobbk',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'baolsssssSSSoaak',
  'bkooooooooooookk',
  'boSllllllllsSSok',
  'boSSSSSSSSSSSSok',
  'kooooooooooooooo',
];

var VOID = fill(16, 16, 'k');

// ===========================================================================
// 完整版新增 TILES（ENGINE_V2 第 9 节）
// ===========================================================================
// ---- 雪原 ----
var P_SNOW = { w: '#eef3fa', s: '#cddbee', l: '#ffffff', b: '#a9bedb' };
var SNOW = [
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwlwwww',
  'wwwlwwwwwwwsswww',
  'wwssbwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwlwwwwwww',
  'wwwwwwwsswwwwwww',
  'wlwwwwwwwwwwwssw',
  'wwwwwwwwwwwwwwbw',
  'wwwwwwwwwwwwwwww',
  'wwwwwlwwwwwwwwww',
  'wwwwssbwwwwwlwww',
  'wwwwwwwwwwwsswww',
  'wwwwwwwwwwwwwwww',
  'sswwwwwwwlwwwwww',
  'wwwwwwwwwwwwwwws',
];
var P_SNOWTREE = merge(P_SNOW, { o: '#12301c', t: '#1f5634', u: '#3a8050', n: '#5a3a22', N: '#3a2414' });
var SNOW_TREE = [
  'wwwwwwwoowwwwwww',
  'wwwwwwollowwwwww',
  'wwwwwolllttowwww',
  'wwwwwouuuttowwww',
  'wwwwollllttttoww',
  'wwwwouuuutttowww',
  'wwwollllllttttow',
  'wwwouuuuuutttoww',
  'wwolllllllltttto',
  'wwouuuuuuuttttow',
  'wolllluuuuttttto',
  'woouuuuuttttttoo',
  'wsoooooonNoooows',
  'wwssssssnNsssssw',
  'wwwwwwwsnNswwwww',
  'wwwwwwwwssswwwww',
];
var P_ICE = { i: '#bfe6f4', I: '#9ccfe8', l: '#effbff', d: '#78b2d4' };
var ICE = [
  'iiiiiiiiiiiiiiii',
  'iiliiiiiiiiiiiIi',
  'iiilliiiiiiiiIii',
  'iiiiilliiiiiiiii',
  'iiiiiiiiiiiiiiii',
  'iIiiiiiiiidiiiii',
  'iiIiiiiiiidIiiii',
  'iiiiiiiiidIiiiii',
  'iiiiiiiiiiidiiil',
  'iiiiiiiiiiiidiii',
  'iiiiliiiiiiiiiii',
  'iiiiilliiiiiiiii',
  'iiiiiiilliiiiiii',
  'iiiIiiiiiiiiiiii',
  'iiIiiiiiiiiiilli',
  'iiiiiiiiiiiiiiil',
];
// ---- 沙漠 ----
var P_CACTUS = { o: '#1a3418', c: '#4a9a3a', C: '#2e6a2a', l: '#8ccc64', p: '#f4ecc0', f: '#f06aa0' };
var CACTUS = [
  '................',
  '.......ff.......',
  '......offo......',
  '.....olcpCo.....',
  '.....olccCo.oo..',
  '.oo..olcpCo.olo.',
  'olco.olccCo.lCo.',
  'olpo.olccCo.lCo.',
  'olCo.olcpCoolCo.',
  'olcCoolccCCcCCo.',
  '.olcCClccCCCCo..',
  '..oolcccpCooo...',
  '....olccCCo.....',
  '....olcpcCo.....',
  '....olccCCo.....',
  '.....oooooo.....',
];
var DUNE = [
  'ssssssssssssssss',
  'sssssssssllllsss',
  'llsssslllSSSSlll',
  'SSllllSSSssssSSS',
  'ssSSSSssssssssss',
  'sssdddssssssssss',
  'ssssllllssssssss',
  'slllSSSSlllllsss',
  'lSSSssssSSSSSlll',
  'SssssssssssssSSS',
  'dsssssssssssssdd',
  'lllssssssssssssl',
  'SSSlllllsssslllS',
  'sssSSSSSllllSSSs',
  'ssssssssSSSSssss',
  'sssssssssdddssss',
];
var P_SANDROCK = { o: '#4a2614', r: '#c8845a', R: '#94583a', h: '#eab48a', d: '#6e3a22' };
var SAND_ROCK = [
  '................',
  '................',
  '....ooo.........',
  '...ohhro........',
  '...ohrrRo.......',
  '..ohrrrRo.ooo...',
  '..ohdddRooohro..',
  '..ohrrrRRohrrRo.',
  '.ohrrrrRRohrrRo.',
  '.oddddddddddddo.',
  '.ohrrrrrRRrrRRo.',
  'ohrrrrrRRRRRRRRo',
  'oRRrrRRRRRRRRRdo',
  'oddddddddddddddo',
  '.oooooooooooooo.',
  '................',
];
// ---- 火山 ----
var P_LAVA = { y: '#ffd040', w: '#fff4b0', o: '#ff7a1a', r: '#d43c12', R: '#8e1e0c' };
var LAVA = [
  'rroyoRroyyoooRRR',
  'rrRooroyoooRRRrr',
  'oorrroyooRRrrroo',
  'yyoooyooRRroooyy',
  'royyyoorRroyyyoo',
  'RrroyrRRRroywooR',
  'RRroyoRRrroyoRRR',
  'RRRroyrrooyrrRRR',
  'RRRroyooywyoorrR',
  'RRrroyyyoroyyorr',
  'rrroyooooRRroyoo',
  'oooyooRRRRRroyyy',
  'yyyroRRRRrRroyoy',
  'royoRRRRrrroyooo',
  'RroyoRRrorooyoRR',
  'RroyoRroyoyyooRR',
];
// 第二帧：熔岩缓慢流动（平移 1px）+ 亮纹明暗交替
var LAVA2 = swap(roll(LAVA, 1, 1), { y: 'o', o: 'y', w: 'y' });
var P_ASH = { a: '#5c5458', A: '#4a4248', l: '#7c7276', d: '#342e34', e: '#e0662a' };
var ASH = [
  'aaaaaaaaaaaaaaaa',
  'aaAAaaaaaalaaaaa',
  'aAAAAaaaaaaaaaaa',
  'aaAAaaaadaaaaaaa',
  'aaaaaaaaaaaaaAAa',
  'aaaaalaaaaaaAAAA',
  'aaaaaaaaaaaaaAAa',
  'adaaaaaaaeaaaaaa',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaAAaaaaalaa',
  'aaaaaAAAAaaaaaaa',
  'alaaaaAAaaaaaada',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaalaaaaa',
  'aaadaaaaaaaaaaaa',
  'AaaaaaaeaaaaaaAA',
];
// ---- 城墙/遗迹 ----
var P_SWALL = { s: '#9c98a4', S: '#706c7a', l: '#c4c0ca', o: '#3a3644', m: '#6a8a3e' };
var STONE_WALL = [
  'lllllllolllllllo',
  'lsssssSolsssssSo',
  'lSSSSSSolSSSSSSo',
  'oooooooooooooooo',
  'lllolllllllollll',
  'ssSolsssssSolsss',
  'SSSolSSSoSSolSSS',
  'oooooooooooooooo',
  'lllllllolllllllo',
  'lsssssSolssmmsSo',
  'lSSSSSSolSSSmSSo',
  'oooooooooooooooo',
  'lllolllllllollll',
  'ssSolsssssSolsss',
  'SSSolSSSSSSolSSS',
  'oooooooooooooooo',
];
var P_RUIN = { f: '#b8ae96', F: '#968c76', l: '#d6ccb2', o: '#5e5646', m: '#6a8a3e', M: '#8aae4e' };
var RUINS_FLOOR = [
  'lllllllollllllll',
  'lfffffFolfffffff',
  'lfffffFolffffoff',
  'lffoffFolfffoFff',
  'lfffoFFolffffFff',
  'lfffffFolfffffFf',
  'FFFFFFFoFFFFFFFF',
  'oooooooooooMoooo',
  'lllllllllllollll',
  'fffffffffFFolfff',
  'ffffffffffFolfff',
  'fffoooffffFolfff',
  'ffffffoffFFolfff',
  'ffffffffffFolfff',
  'FFFFFFFFFFFoFFFF',
  'oomMoooooooooooo',
];
// 天使石像（展开双翼）
var P_STATUE = { o: '#26242e', s: '#a8a6b4', S: '#74727e', l: '#d6d4e0', d: '#4e4c58' };
var STATUE = [
  '......oooo......',
  'oo...olssSo...oo',
  'olo..olssSo..oSo',
  'olso..oSSo..osSo',
  'olsso.olSo.osSSo',
  'olssoolssSooSSSo',
  '.olssolssSoSSSo.',
  '..olsolssSoSSo..',
  '...ooolssSooo...',
  '.....olssSSo....',
  '....olsssSSo....',
  '....olssssSSo...',
  '..oooooooooooo..',
  '..ollllllsssSo..',
  '..oSSSSSSSSSdo..',
  '..oooooooooooo..',
];
// ---- 城堡内部 ----
var P_CARPET = { r: '#b0283a', R: '#801c2c', y: '#e8b840', Y: '#a87a20' };
var CARPET = [
  'rrrrrrrRrrrrrrrr',
  'rrrrrrRyRrrrrrrr',
  'rrrrrRyYyRrrrrrr',
  'rrrrrrRyRrrrrrrr',
  'rrrrrrrRrrrrrrrr',
  'rrrrrrrrrrrrrrrr',
  'rrRrrrrrrrrrrRrr',
  'rrrrrrrrrrrrrrrr',
  'RrrrrrrrrrrrrrrR',
  'yRrrrrrrrrrrrrRy',
  'YyRrrrrrrrrrrRyY',
  'yRrrrrrrrrrrrrRy',
  'RrrrrrrrrrrrrrrR',
  'rrrrrrrrrrrrrrrr',
  'rrRrrrrrrrrrrRrr',
  'rrrrrrrrrrrrrrrr',
];
var P_SHELF = { o: '#2a160c', w: '#8a5428', l: '#b07a40', W: '#5a3418', r: '#c03a3a', b: '#3a6ac0', g: '#3a9a4a', y: '#e8c040', p: '#8a4ab0', c: '#e8e0c8' };
var BOOKSHELF = [
  'oooooooooooooooo',
  'olllllllllllllWo',
  'owoooooooooooowo',
  'owrbbgoyrpcbbowo',
  'owrbbgyyrpcbgowo',
  'owrbbgyyrpcbgowo',
  'owllllllllllllWo',
  'owoooooooooooowo',
  'owggpcybbroo.owo'.replace('.', 'W'),
  'owggpcybbrrcyowo',
  'owggpcybbrrcyowo',
  'owllllllllllllWo',
  'owoooooooooooowo',
  'owyyrrbcopgbbowo',
  'owyyrrbcppgbbowo',
  'oooooooooooooooo',
];
var P_ALTAR = { o: '#26242e', s: '#a8a6b4', S: '#74727e', l: '#d6d4e0', w: '#f4f0e6', W: '#c8c0b0', y: '#f0c850', c: '#9ae8ff', C: '#3a8ad0', f: '#ffb030' };
var ALTAR = [
  '.......oo.......',
  '......occo......',
  '..f..ocCcCo..f..',
  '.oyo..ocCo..oyo.',
  '.owo...oo...owo.',
  'oooooooooooooooo',
  'olllllllllllllSo',
  'owwwwwwwwwwwwwWo',
  'oyyyyyyyyyyyyyyo',
  'owwWwwwwwwwwWwWo',
  'ooolssssssssSooo',
  '..olssssssssSo..',
  '..olssssssssSo..',
  '.oollllllsssSoo.',
  '.oSSSSSSSSSSSSo.',
  '.oooooooooooooo.',
];
// ---- 魔塔 ----
var P_TWALL = { o: '#120a1c', a: '#2e1e44', b: '#44306a', c: '#5e4490', g: '#c890ff' };
var TOWER_WALL = [
  'cccccccoccccccco',
  'cbbbbbaocbbbbbao',
  'caaaaaaocaaaaaao',
  'oooooooooooooooo',
  'cccocccccccocccc',
  'bbaocbbgbbaocbbb',
  'aaaocagggaaocaaa',
  'oooooooooooooooo',
  'cccccccoccccccco',
  'cbbbbbaocbbbbbao',
  'caaaaaaocaaaaaao',
  'oooooooooooooooo',
  'cccocccccccocccc',
  'bbaocbbbbbaocbbb',
  'aaaocaaaaaaocaaa',
  'oooooooooooooooo',
];
var P_TFLOOR = { a: '#2a2040', b: '#382a56', c: '#4a3a70', k: '#161024', p: '#9a6ae0' };
var TOWER_FLOOR = [
  'kccccccckccccccc',
  'kcbbbbbbkcbbbbbb',
  'kcbbbbbbkcbbbbbb',
  'kcbbpbbbkcbbbbbb',
  'kcbpapbbkcbbbbbb',
  'kcbbpbbbkcbbbbbb',
  'kcbbbbbakcbbbbba',
  'kkkkkkkkkkkkkkkk',
  'kccccccckccccccc',
  'kcbbbbbbkcbbbbbb',
  'kcbbbbbbkcbbbbbb',
  'kcbbbbbbkcbbpbbb',
  'kcbbbbbbkcbpapbb',
  'kcbbbbbbkcbbpbbb',
  'kabbbbbakabbbbba',
  'kkkkkkkkkkkkkkkk',
];
var P_SWAMP = { m: '#3e4a2a', M: '#2a321c', a: '#5a6e34', A: '#7e9646', w: '#8e9c7a', p: '#4e8a34', P: '#7cb84c' };
var SWAMP = [
  'mmmmmmmmmmmmmmmm',
  'mmaAAammmmmmwwmm',
  'maAAAAammmmmmmmm',
  'mmaAaammmmmmmmmm',
  'mmmmmmmmmMMmmmmm',
  'mmmmmmmmmmmmmmmm',
  'mwwmmmmmmmmppmmm',
  'mmmmmmmmmmpPPpmm',
  'mmmmmmmmmpPPMpmm',
  'mmmmMmmmmmpppmmm',
  'mmmmmmmmmmmmmmmm',
  'mmmmmmmmmmmmmwwm',
  'mmmmmmaammmmmmmm',
  'aammmaAAammmmmma',
  'AammmmaammmmmmaA',
  'mmmmmmmmmmmMmmmm',
];
// ---- 大地图图标（与 village 同风格：草地底、深色描边）----
var P_CITY = merge(P_GRASS, { o: '#2a1a14', s: '#b4b0bc', S: '#76727e', r: '#c84a32', R: '#8a2a1e', b: '#4a6ac8', B: '#2c4490', c: '#f0e0b8', C: '#b8986a', y: '#ffe48a' });
var CITY = [
  'gggggggoogggggggg'.slice(0, 16),
  'ggggggorRoggggggg'.slice(0, 16),
  'gggggorrRRoggggg',
  'ggooooccyCooooog',
  'gobbBocccCobbBBo',
  'obbbBBocyCobbBBo',
  'occyCcocccocyCco',
  'occcCcocccoccCco',
  'osssssssssssssso',
  'osysSosysSosysSo',
  'osssssooosssssso',
  'oSSSSSoooSSSSSSo',
  'oSSSSSoooSSSSSSo',
  'gooooooooooooood'.slice(0, 15) + 'g',
  'gggdgggggggggdgg',
  'gggggggggggggggg',
];
var P_CASTLE = merge(P_GRASS, { o: '#22182a', s: '#c4c0cc', S: '#86828f', b: '#4a6ac8', B: '#2c4490', r: '#e04848', k: '#2a2030', y: '#ffe48a' });
var CASTLE = [
  'gggggggorrgggggg',
  'ggoogggogggggoog',
  'gobBoggoogggobBg',
  'obbBBoobBoobbBBo',
  'gosSoobbBBoosSog',
  'gosSoosssSoosSog',
  'goySoosyySooySog',
  'gosSoosssSoosSog',
  'gosSoooooooosSog',
  'gosSossssssSosSo',
  'goySossookSSoySo',
  'gosSosokkoSSosSo',
  'goSSoSokkoSSoSSo',
  'goooooookkoooooo',
  'gggdggggggggdggg',
  'gggggggggggggggg',
];
var P_TOWERICON = merge(P_GRASS, { o: '#140c1e', a: '#3a2a5a', b: '#5a4488', c: '#7c64b0', r: '#2a1a40', R: '#4a2e70', y: '#d8a0ff' });
var TOWER_ICON = [
  'ggggggggoggggggg',
  'gggggggoRoggg..g'.replace(/\./g, 'g'),
  'ggggggorRRoggggg',
  'gggggorrRRRogggg',
  'ggggorrrRRRRoggg',
  'gggooooooooooggg',
  'ggggocbbbbaoggdg',
  'ggggocbyybaogggg',
  'ggggocbbbbaogggg',
  'ggggocbbbbaogggg',
  'ggggocbbyyaogggg',
  'ggggocbbbbaogggg',
  'gggocbbooobaoggg',
  'gggocbbokobaoggg',
  'ggdooooooooooggg',
  'gggggggggggdgggg',
];
var P_DOCK = { o: '#3a2412', b: '#b07a44', B: '#7c4e26', l: '#d6a266', n: '#2a1a0e' };
var DOCK = [
  'llllllllllllllll',
  'bbbbbnbbbbbbbbbb',
  'bbbbbbbbbbbbbnbb',
  'BBBBBBBBoBBBBBBB',
  'oooooooooooooooo',
  'lllloLllllllllll'.replace('L', 'l'),
  'bbbbobbbbbnbbbbb',
  'bnbbobbbbbbbbbbb',
  'BBBBoBBBBBBBBBBB',
  'oooooooooooooooo',
  'lllllllllllollll',
  'bbbbbbbbbbbobbbb',
  'bbbbbbbnbbbobbnb',
  'BBBBBBBBBBBoBBBB',
  'oooooooooooooooo',
  'oooooooooooooooo',
];
var P_SNOWMT = merge(P_SNOW, { o: '#2a2e40', m: '#8a96aa', M: '#5e6a80', r: '#b8c4d4', W: '#ffffff' });
var SNOW_MOUNTAIN = [
  'wwwwwwwoowwwwwww',
  'wwwwwwoWWowwwwww',
  'wwwwwoWWWsowwwww',
  'wwwwoWWWWssowwww',
  'wwwwoWrWssMowwww',
  'wwwoWrmWsMMMowww',
  'wwwormmrmMMMowww',
  'wwormmmmmMMMMoww',
  'wwormWmmmMMMMoww',
  'worWWmmmmMWMMMow',
  'wormmmmmmWWsMMow',
  'ormmmmmmmMMMMMMo',
  'ormmmmrmmmMMMMMo',
  'ommmmmmmmmMMMMMo',
  'boooooooooooooob',
  'wbbwwwwwwwwwwbbw',
];

var tiles = {
  grass: S(P_GRASS, GRASS),
  grass2: S(P_GRASS, GRASS2),
  flowers: S(P_FLOWER, FLOWERS),
  tree: S(P_TREE, TREE),
  water: S(P_WATER, WATER),
  water2: S(P_WATER, WATER2),
  sand: S(P_SAND, SAND),
  path: S(P_PATH, PATH),
  mountain: S(P_MOUNT, MOUNTAIN),
  bridge: S(P_BRIDGE, BRIDGE),
  wall_house: S(P_HOUSE, WALL),
  roof: S(P_ROOF, ROOF),
  door: S(P_HOUSE, DOOR),
  window: S(P_HOUSE, WINDOW),
  floor_wood: S(P_WOOD, FLOOR_WOOD),
  floor_stone: S(P_STONE, FLOOR_STONE),
  fence: S(P_FENCE, clear(FENCE, 'gdl')),
  well: S(P_WELL, clear(WELL, 'gd')),
  sign: S(P_SIGN, clear(SIGN, 'gdl')),
  counter: S(P_COUNTER, COUNTER),
  bed: S(P_BED, clear(BED, 'wW')),
  barrel: S(P_BARREL, clear(BARREL, 'wW')),
  crate: S(P_CRATE, clear(CRATE, 'wW')),
  lamp_dark: S(P_LAMP, clear(LAMP_DARK, 'gdl')),
  lamp_lit: S(P_LAMP_LIT, LAMP_LIT),
  cave_wall: S(P_CAVE, CAVE_WALL),
  cave_floor: S(P_CAVEF, CAVE_FLOOR),
  stairs_down: S(P_CAVEF, STAIRS_DOWN),
  stairs_up: S(P_CAVEF, STAIRS_UP),
  rock: S(P_ROCK, clear(ROCK, 'fFlk')),
  ore: S(P_ORE, ORE),
  village: S(P_VILLAGE, VILLAGE),
  cave_entrance: S(P_CAVEIN, CAVE_ENTRANCE),
  dark_floor: S(P_DARK, DARK_FLOOR),
  pillar: S(P_PILLAR, clear(PILLAR, 'abckp')),
  void: S({ k: '#000000' }, VOID),
  // 完整版新增
  snow: S(P_SNOW, SNOW),
  snow_tree: S(P_SNOWTREE, SNOW_TREE),
  ice: S(P_ICE, ICE),
  cactus: S(P_CACTUS, CACTUS),
  dune: S(P_SAND, DUNE),
  lava: S(P_LAVA, LAVA),
  lava2: S(P_LAVA, LAVA2),
  ash: S(P_ASH, ASH),
  stone_wall: S(P_SWALL, STONE_WALL),
  ruins_floor: S(P_RUIN, RUINS_FLOOR),
  statue: S(P_STATUE, STATUE),
  carpet: S(P_CARPET, CARPET),
  bookshelf: S(P_SHELF, BOOKSHELF),
  altar: S(P_ALTAR, ALTAR),
  tower_wall: S(P_TWALL, TOWER_WALL),
  tower_floor: S(P_TFLOOR, TOWER_FLOOR),
  swamp: S(P_SWAMP, SWAMP),
  city: S(P_CITY, CITY),
  castle: S(P_CASTLE, CASTLE),
  tower: S(P_TOWERICON, TOWER_ICON),
  dock: S(P_DOCK, DOCK),
  snow_mountain: S(P_SNOWMT, SNOW_MOUNTAIN),
  sand_rock: S(P_SANDROCK, SAND_ROCK),
};

// ---------------------------------------------------------------------------
// OBJECTS 16x16（可透明）
// ---------------------------------------------------------------------------
var P_CHEST = { k: '#2a160c', b: '#a8642c', B: '#6e3c18', h: '#d08a44', y: '#ffd84a', Y: '#c08a18', i: '#1a1010' };
var CHEST_CLOSED = [
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '.khhhhhhhhhhhhk.',
  '.kbbbbbyybbbbbk.',
  '.kYYYYYyyYYYYYk.',
  '.kkkkkyYYykkkkk.',
  '.kbhbbykkybbhbk.',
  '.kbhbbbyybbbbBk.',
  '.kyhbbbbbbbbbyk.',
  '.kYbbbbbbbbbBYk.',
  '.kbBBBBBBBBBBBk.',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
];
var CHEST_OPEN = [
  '................',
  '..kkkkkkkkkkkk..',
  '.kbhhhhhhhhhhbk.',
  '.kbbbbbbbbbbbbk.',
  '.kYYYYYYYYYYYYk.',
  '.kiiiiiiiiiiiik.',
  '.kiiiyiiiiyiiik.',
  '.kkkkkkkkkkkkkk.',
  '.kbhbbbyybbbhbk.',
  '.kbhbbbyybbbbBk.',
  '.kyhbbbbbbbbbyk.',
  '.kYbbbbbbbbbBYk.',
  '.kbBBBBBBBBBBBk.',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
];
// 存档点：悬浮的星石 + 星形魔法阵
var P_SAVE = { k: '#1c2a5a', b: '#4a8cf0', B: '#a8d8ff', w: '#ffffff', y: '#ffe680', c: '#3a5ec0' };
var SAVE_POINT = [
  '.......w........',
  '......kBk.......',
  '.....kBwbk......',
  '....kBwbbck.....',
  '.....kbbck......',
  '..w...kck....w..',
  '.......k........',
  '.......y........',
  '...c..yyy..c....',
  '..cyyyyyyyyyc...',
  '.c..yyBwByy..c..',
  'c....yBbBy....c.',
  '.c..yy...yy..c..',
  '..ccy.....ycc...',
  '....ccccccc.....',
  '................',
];
// 标题画面用的大星灯（24x48）：石柱 + 灯笼，灯笼里燃烧着星核
function center(w, s) { var l = (w - s.length) >> 1; return new Array(l + 1).join('.') + s + new Array(w - l - s.length + 1).join('.'); }
var P_TITLE_LAMP = {
  o: '#1e1c2a', l: '#e0e0ea', s: '#b4b4c6', S: '#78788e', D: '#4c4c62',
  y: '#fff0a0', Y: '#ffb840', b: '#7cc8ff', B: '#f0fbff',
};
var TITLE_LAMP = over([
  '', '', '',
  'oooo',
  'olsSDo',
  'oollssSSoo',
  'oolllsssSSDDoo',
  'oSSSSSSSSSSSSDDo',
  'oooooooooooooooo',
  'oSYyyyyyyyyYDo',
  'oSyyyybbyyyyDo',
  'oSyyybBBbyyyDo',
  'oSybbBBBBbbyDo',
  'oSybbBBBBbbyDo',
  'oSyyybBBbyyyDo',
  'oSyyyybbyyyyDo',
  'oSYyyyyyyyyYDo',
  'oooooooooooooooo',
  'ollllllssssSSSDo',
  'oooooooooooo',
  'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD',
  'oooooooooo', 'ollsssSSDo', 'oooooooooo',
  'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD',
  'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD', 'olssssSD',
  'oooooooooooo',
  'olllsssssSDo',
  'oooooooooooooooo',
  'olllssssssssSSDo',
  'ollsssssssssSSDDDo'.slice(0, 18),
  'oSSSSSSSSSSSSSDDDo'.slice(0, 18),
  'oooooooooooooooooo',
].map(function (r) { return center(24, r); }), [
  '...........BB...........',
  '...........bb...........',
  '.....y.....bb.....y.....',
  '..Y..................Y..',
  '........................',
  '.y....................y.',
  '........................',
  '..Y..................Y..',
  '........................',
  'y......................y',
  '..Y..................Y..',
  '........................',
  'Y......................Y',
  '........................',
  '..Y..................Y..',
  '........................',
  '.y....................y.',
]);
// ---------------------------------------------------------------------------
// 完整版新增 OBJECTS（迷宫机关等，16x16 透明底）
// ---------------------------------------------------------------------------
var P_BOULDER = { o: '#1e1a20', r: '#8e8478', R: '#62584e', h: '#bcb2a2', d: '#443c36' };
var BOULDER = [
  '................',
  '.....oooooo.....',
  '...oohhhrrrroo..',
  '..ohhhrrrrrrRRo.',
  '..ohhrrrrrrrrRo.',
  '.ohhrrrrrrdrrRRo',
  '.ohrrrrrrdrrrRRo',
  '.orrrrrrrrdrRRRo',
  '.orrrrrrrrrRRRRo',
  '.orrrdrrrrRRRRRo',
  '.oRrrrdrrRRRRRdo',
  '..oRRrrRRRRRRdo.',
  '..oRRRRRRRRRddo.',
  '...ooRRRRdddoo..',
  '.....oooooo.....',
  '................',
];
var P_PLATE = { o: '#2a2630', s: '#8a8696', S: '#5e5a6a', l: '#b4b0c0', g: '#3a6a8a', G: '#7ae0ff', w: '#e8fcff' };
var PLATE = [
  '................',
  '................',
  '..oooooooooooo..',
  '..olllllllllSo..',
  '..olsssssssSSo..',
  '..olssssgsssSo..',
  '..olsssgsgssSo..',
  '..olssgsssgsSo..',
  '..olsssgsgssSo..',
  '..olssssgsssSo..',
  '..olsssssssSSo..',
  '..oSSSSSSSSSSo..',
  '..oooooooooooo..',
  '..oSSSSSSSSSSo..',
  '..oooooooooooo..',
  '................',
];
var PLATE_ON = [
  '................',
  '................',
  '................',
  '................',
  '..oooooooooooo..',
  '..oSSSSSSSSSSo..',
  '..oSsssssssslo..',
  '..oSssssGsssso..',
  '..oSsssGwGsslo..',
  '..oSssGwswGsso..',
  '..oSsssGwGsslo..',
  '..oSssssGssslo..',
  '..oSllllllllso..',
  '..oooooooooooo..',
  '................',
  '................',
];
var P_SWITCH = { o: '#1e1a22', m: '#8a8a9a', M: '#585868', l: '#c4c4d0', t: '#7a4a24', r: '#e03c3c', R: '#8a1e1e', g: '#5ae070', G: '#1e8a3a' };
var SWITCH_OFF = [
  '................',
  '..oo............',
  '.orRo...........',
  '.oRRo...........',
  '..oto...........',
  '...oto..........',
  '....oto.........',
  '.....oto........',
  '...ooooooooo....',
  '...olllllllMo...',
  '...olmmoommMo...',
  '...olmmRRmmMo...',
  '...olmmoommMo...',
  '...oMMMMMMMMo...',
  '...oooooooooo...',
  '................',
];
var SWITCH_ON = [
  '................',
  '............oo..',
  '...........ogGo.',
  '...........oGGo.',
  '...........oto..',
  '..........oto...',
  '.........oto....',
  '........oto.....',
  '...ooooooooo....',
  '...olllllllMo...',
  '...olmmoommMo...',
  '...olmmgGmmMo...',
  '...olmmoommMo...',
  '...oMMMMMMMMo...',
  '...oooooooooo...',
  '................',
];
var P_GATE = { o: '#16141c', m: '#6e6e82', M: '#44445a', l: '#a4a4b8' };
var GATE = [
  'oooooooooooooooo',
  'olllllllllllllMo',
  'oMMMMMMMMMMMMMMo',
  'oooooooooooooooo',
  '.olo.olo.olo.olo'.slice(0, 16),
  '.oMo.oMo.oMo.oMo'.slice(0, 16),
  '.oMo.oMo.oMo.oMo',
  'oooooooooooooooo',
  'ollllllllllllllo',
  'oooooooooooooooo',
  '.olo.olo.olo.olo',
  '.oMo.oMo.oMo.oMo',
  '.oMo.oMo.oMo.oMo',
  '.oMo.oMo.oMo.oMo',
  '.oMo.oMo.oMo.oMo',
  '..o...o...o...o.',
];
var P_ICEBLOCK = { o: '#2a5a7a', i: '#a8dcf2', I: '#78bce0', d: '#5a98c4', l: '#e8faff', w: '#ffffff' };
var ICE_BLOCK = [
  '................',
  '.oooooooooooooo.',
  '.owllllllllllio.',
  '.oliiiiiiiiiiIo.',
  '.oliwiiiiiiiiIo.',
  '.oliiwiiiiiiIIo.',
  '.oliiiiiidiiiIo.',
  '.oliiiiiidIiiIo.',
  '.oliiiiidiiiiIo.',
  '.oliiiiiiidiiIo.',
  '.oliiiiiiiiiwIo.',
  '.oliiiiiiiiiiIo.',
  '.oIIIIIIIIIIIIo.',
  '.oddddddddddddo.',
  '.oooooooooooooo.',
  '................',
];
var P_SEAL = { k: '#3a1060', p: '#a050f0', P: '#d8a0ff', w: '#ffffff', c: '#7ae0ff' };
var SEAL = [
  '................',
  '.....kpppk......',
  '...kpPkkkPpk....',
  '..pPk..w..kPp...',
  '..pk..wcw..kp...',
  '.pPk.k.c.k.kPp..',
  '.pk...kwk...kp..',
  '.pk.wccwccw.kp..',
  '.pk...kwk...kp..',
  '.pPk.k.c.k.kPp..',
  '..pk..wcw..kp...',
  '..pPk..w..kPp...',
  '...kpPkkkPpk....',
  '.....kpppk......',
  '................',
  '................',
];
var P_STELE = { o: '#1c2030', s: '#7a8296', S: '#525a70', l: '#a4acbe', c: '#8ae0ff', C: '#4a9ad8', g: '#bdf2ff' };
var STELE = [
  '.....g....g.....',
  '....oooooo......',
  '..oolllllsoo..g.',
  '.olllllllssSo...',
  '.olscssssssSo...',
  'golsCsssscsSo...',
  '.olssCCsssCSo...',
  '.olsssscCsCSo.g.',
  '.olssssCsssSo...',
  '.olsscssssssSo..'.slice(0, 16),
  '.olssCsssssSSo..'.slice(0, 16),
  'golsssCCcsssSo..'.slice(0, 16),
  '.olssssssssSSo..'.slice(0, 16),
  'oooooooooooooooo',
  'olllllssssssSSSo',
  'oooooooooooooooo',
];
var P_SHIP = { o: '#2a1a10', b: '#a86a34', B: '#6e4220', l: '#d09050', w: '#f6f2e6', W: '#c8c0b0', r: '#d03c3c', m: '#5a3a1e' };
var SHIP = [
  '.......r........',
  '.......orr......',
  '.......o........',
  '....oooooooo....',
  '...owwwwwwwWo...',
  '...owrrrrrrWo...',
  '...owwwwwwwWo...',
  '...owrrrrrrWo...',
  '...owwwwwwwWo...',
  '....ooooomooo...',
  '.oo.....m....oo.',
  '.olooooooooooolo',
  '.olllllllllllbo.',
  '..obbbbbbbbbbBo.',
  '...oBBBBBBBBBo..',
  '....ooooooooo...',
];
var P_ANVIL = { o: '#16141a', m: '#6a6a7a', M: '#3e3e4c', l: '#a8a8bc', b: '#a8743e', B: '#6e4622', n: '#d09858' };
var ANVIL = [
  '................',
  '................',
  '................',
  '.ooooooooooooo..',
  'ollllllllllllMo.',
  '.oommmmmmmmmMMo.',
  '...oommmmmMMoo..',
  '.....ommmMMo....',
  '.....ommmMMo....',
  '....ommmmMMMo...',
  '...oMMMMMMMMMo..',
  '...ooooooooooo..',
  '...onnnnnnnnbo..',
  '...obbbbbbbbBo..',
  '...obBbbbbBbBo..',
  '....ooooooooo...',
];

var objects = {
  chest_closed: S(P_CHEST, CHEST_CLOSED),
  chest_open: S(P_CHEST, CHEST_OPEN),
  save_point: S(P_SAVE, SAVE_POINT),
  title_lamp: S(P_TITLE_LAMP, TITLE_LAMP),
  boulder: S(P_BOULDER, BOULDER),
  plate: S(P_PLATE, PLATE),
  plate_on: S(P_PLATE, PLATE_ON),
  switch_off: S(P_SWITCH, SWITCH_OFF),
  switch_on: S(P_SWITCH, SWITCH_ON),
  gate: S(P_GATE, GATE),
  ice_block: S(P_ICEBLOCK, ICE_BLOCK),
  seal: S(P_SEAL, SEAL),
  stele: S(P_STELE, STELE),
  ship: S(P_SHIP, SHIP),
  anvil: S(P_ANVIL, ANVIL),
};

// ---------------------------------------------------------------------------
// CHARS 16x16 行走图（头部模板 + 身体模板 + 配件叠加，每个角色共享一个调色板）
// 字母约定：k 描边 s 肤色 h 发色 g 发色暗部 c 衣服 d 衣服暗部 p 裤子 b 靴/腰带
//           w/v/a/y/e 为各角色附加色
// ---------------------------------------------------------------------------
var HEAD = {
  short: {
    down: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..kghhhhhhhhgk..',
      '..kkhhshhshhkk..',
      '...kssksskssk...',
      '...kssksskssk...',
      '....kssssssk....',
    ],
    up: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..kghhhhhhhhgk..',
      '..kkhhhhhhhhkk..',
      '...khhhhhhhhk...',
      '...kghhhhhhgk...',
      '....kggggggk....',
    ],
    left: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhgk..',
      '..kshhhhhhhhgkk.',
      '..kssksshhhhgk..',
      '..kssksshshhgk..',
      '...kssssshhgk...',
    ],
  },
  long: {
    down: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhsssssshhk..',
      '..khsskssksshk..',
      '..khsskssksshk..',
      '..khgssssssghk..',
      '..khk......khk..',
      '..kk........kk..',
    ],
    up: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '..kghhhhhhhhgk..',
      '..kgghhhhhhggk..',
      '...kkkkkkkkkk...',
    ],
    left: [
      '.....kkkkkk.....',
      '....khhhhhhk....',
      '...khhhhhhhhk...',
      '..khhhhhhhhhhk..',
      '..kshhhhhhhhhk..',
      '..kssksshhhhhk..',
      '..kssksshhhhgk..',
      '...kssssshhhgk..',
      '.......khhhggk..',
      '........kkkkk...',
    ],
  },
  veil: {
    down: [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '..kwvvvvvvvvwk..',
      '..kwhhhhhhhhwk..',
      '..kwsskssksswk..',
      '..kwsskssksswk..',
      '..kwwsssssswwk..',
      '..kwwk....kwwk..',
      '..kkk......kkk..',
    ],
    up: [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '..kwvvvvvvvvwk..',
      '..kwwwwwwwwwwk..',
      '..kwwwwwwwwwwk..',
      '..kwwwwwwwwwwk..',
      '..kgwwwwwwwwgk..',
      '..kggwwwwwwggk..',
      '...kkkkkkkkkk...',
    ],
    left: [
      '.....kkkkkk.....',
      '....kwwwwwwk....',
      '...kwwwwwwwwk...',
      '..kvvvvvvwwwwk..',
      '..khhhhwwwwwgk..',
      '..ksskswwwwwgk..',
      '..ksskswwwwwgk..',
      '...ksssssswwgk..',
      '.......kwwwggk..',
      '........kkkkk...',
    ],
  },
  // 老人：头顶秃、两侧白发（elder）
  bald: {
    down: [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...ksssssswsk...',
      '..khsssssssshk..',
      '..khsssssssshk..',
      '..khsskssksshk..',
      '..khsskssksshk..',
      '...kssssssssk...',
    ],
    up: [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...kssssssssk...',
      '..khsssssssshk..',
      '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..',
      '...khhhhhhhhk...',
      '....kggggggk....',
    ],
    left: [
      '.....kkkkkk.....',
      '....kssssssk....',
      '...ksswssssk....',
      '..kssssssshhk...',
      '..ksssssshhhk...',
      '..kssksshshhk...',
      '..kssksshhhgk...',
      '...kssssshggk...',
    ],
  },
  hat: {
    down: [
      '......kkkk......',
      '.....kaaaak.....',
      '....kaaaaaak....',
      '....kyyyyyyk....',
      '.kkaaaaaaaaaakk.',
      '..kkksksskskkk..',
      '...khsssssshk...',
      '....kggggggk....',
    ],
    up: [
      '......kkkk......',
      '.....kaaaak.....',
      '....kaaaaaak....',
      '....kyyyyyyk....',
      '.kkaaaaaaaaaakk.',
      '..kkkhhhhhhkkk..',
      '...khhhhhhhhk...',
      '....kggggggk....',
    ],
    left: [
      '......kkkk......',
      '.....kaaaak.....',
      '....kaaaaaak....',
      '....kyyyyyyk....',
      '.kkaaaaaaaaaakk.',
      '..kkskshhhhkk...',
      '..kssssshhhgk...',
      '...kgggsshgk....',
    ],
  },
  hood: {
    down: [
      '....a..aa..a....',
      '...kakkaakkak...',
      '..kcaaaaaaaack..',
      '..kcccccccccck..',
      '..kccggggggcck..',
      '..kcggeggeggck..',
      '..kcggggggggck..',
      '..kccggggggcck..',
      '..kdcccccccdk...',
    ],
    up: [
      '....a..aa..a....',
      '...kakkaakkak...',
      '..kcaaaaaaaack..',
      '..kcccccccccck..',
      '..kcccccccccck..',
      '..kcccccccccck..',
      '..kdccccccccdk..',
      '..kdccccccccdk..',
      '...kddddddddk...',
    ],
    left: [
      '.....a.aa.a.....',
      '....kakaakak....',
      '...kaaaaaaaak...',
      '..kcccccccccck..',
      '..kgggcccccccdk.',
      '..kegggcccccdk..',
      '..kggggcccccdk..',
      '..kcgggcccccdk..',
      '...kccccccccdk..',
    ],
  },
};
// 胡子（叠加在脸下方，可覆盖身体）
var BEARD = {
  long: {
    down: [
      '................', '................', '................', '................',
      '................', '................',
      '..khhsssssshhk..',
      '..khhhhhhhhhhk..',
      '..khhhgggghhhk..',
      '...khhhhhhhhk...',
      '....khhhhhhk....',
      '.....khhhhk.....',
      '......kkkk......',
    ],
    left: [
      '................', '................', '................', '................',
      '................', '................', '................',
      '..khhhhhh.......',
      '..khhhhhhk......',
      '..kghhhhhk......',
      '...khhhhhk......',
      '....khhhhk......',
      '.....kkkk.......',
    ],
  },
  short: {
    down: [
      '................', '................', '................', '................',
      '................', '................', '................',
      '...khhgggghhk...',
      '....khhhhhhk....',
      '.....khhhhk.....',
      '......kkkk......',
    ],
    left: [
      '................', '................', '................', '................',
      '................', '................', '................',
      '..khhhhhk.......',
      '...khhhhk.......',
      '....kkkk........',
    ],
  },
};
// 艾琳：银白长发、高马尾（紫色发带 a）
HEAD.pony = {
  down: [
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhk...',
    '..khhhhhhhhhhkk.',
    '..khhshhhhshhkhk',
    '..khsskssksshkhk',
    '..kgsskssksshkgk',
    '..kgkssssssgk.k.',
  ],
  up: [
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhk...',
    '..khhhhhhhhhhk..',
    '..khhhhaahhhhk..',
    '..kghhhhhhhhgk..',
    '..kgghhhhhhggk..',
    '...kkkghhgkkk...',
    '......khhk......',
    '......kghk......',
    '.......kk.......',
  ],
  left: [
    '.....kkkkkk.....',
    '....khhhhhhk....',
    '...khhhhhhhhkkk.',
    '..khhhhhhhhhahhk',
    '..kshhhhhhhhkghk',
    '..kssksshhhhgkhk',
    '..kssksshshhgkgk',
    '...kssssshhgk.kk',
  ],
};

// 身体（8 行，放在第 8~15 行）：每个方向 [帧0 站立/迈步, 帧1 下沉 1px 的跨步]
// 帧1 的第一行留空（头部整体下移 1px 盖住它），手臂一前一后摆动；长袍的袍摆在两帧间左右摆
var BODY = {
  tunic: {
    down: [[
      '...kkcccccckk...',
      '..kdkcccccckdk..',
      '..kdkcccccckdk..',
      '..kskbbbbbbksk..',
      '...kkppppppkk...',
      '....kppkkppk....',
      '....kbbkkbbk....',
      '....kkkkkkkk....',
    ], [
      '................',
      '...kkcccccckk...',
      '..kskcccccckdk..',
      '...kkcccccckdk..',
      '....kbbbbbbksk..',
      '....kppppppkk...',
      '....kppkkbbk....',
      '....kbbk.kk.....',
    ]],
    left: [[
      '.....kccccck....',
      '....kccddcck....',
      '....kccddcck....',
      '....kbbssbbk....',
      '.....kppppk.....',
      '.....kppppk.....',
      '....kbbbbbk.....',
      '....kkkkkkk.....',
    ], [
      '................',
      '.....kccccck....',
      '....kcddccck....',
      '...ksdcccccsk...',
      '....kbbbbbbk....',
      '....kppkkppk....',
      '...kbbk..kbbk...',
      '...kkk....kkk...',
    ]],
  },
  robe: {
    down: [[
      '...kkcccccckk...',
      '..kdkcccccckdk..',
      '..kdkcccccckdk..',
      '..kskccccccksk..',
      '...kcccccccck...',
      '...kccccccccck..',
      '...kddddddddddk.',
      '....kkkkkbbkkk..',
    ], [
      '................',
      '...kkcccccckk...',
      '..kskcccccckdk..',
      '...kkcccccckdk..',
      '...kcccccccksk..',
      '..kccccccccckk..',
      '.kddddddddddk...',
      '..kkkbbkkkkk....',
    ]],
    left: [[
      '.....kccccck....',
      '....kccddcck....',
      '....kccddcck....',
      '....kccsscck....',
      '....kcccccck....',
      '...kccccccck....',
      '...kdddddddk....',
      '..kbbkkkkkk.....',
    ], [
      '................',
      '.....kccccck....',
      '....kcddccck....',
      '...ksdccccccsk..',
      '....kcccccccck..',
      '....kccccccccck.',
      '.....kdddddddddk',
      '...kbbkkkkkkkk..',
    ]],
  },
  stout: {
    down: [[
      '..kkcccccccckk..',
      '.kdkcccccccckdk.',
      '.kdkcccccccckdk.',
      '.kskbbbbbbbbksk.',
      '..kkcccccccckk..',
      '...kppppppppk...',
      '...kbbbkkbbbk...',
      '...kkkkkkkkkk...',
    ], [
      '................',
      '..kkcccccccckk..',
      '.kskcccccccckdk.',
      '..kkcccccccckdk.',
      '..kkbbbbbbbbksk.',
      '...kcccccccckk..',
      '...kppppkbbbk...',
      '...kbbbk.kkk....',
    ]],
    left: [[
      '....kkccccckk...',
      '...kcccdddccck..',
      '...kcccdddccck..',
      '...kbbbsssbbbk..',
      '....kcccccccck..',
      '....kppppppk....',
      '...kbbbbbbk.....',
      '...kkkkkkkk.....',
    ], [
      '................',
      '....kkccccckk...',
      '...kccdddcccck..',
      '..ksdcccccccsk..',
      '...kbbbbbbbbk...',
      '...kppk..kppk...',
      '..kbbbk..kbbbk..',
      '..kkkkk..kkkkk..',
    ]],
  },
  // 艾琳：深紫短斗篷（a 亮 A 暗，y 金扣）罩在深色连衣裙外
  cloak: {
    down: [[
      '..kaaakyykaaak..',
      '.kaaaakcckaaaak.',
      '.kAAAkccccdkAAk.',
      '..kskddddddksk..',
      '...kccccccccck..',
      '....kppkkppk....',
      '....kbbkkbbk....',
      '....kkkkkkkk....',
    ], [
      '................',
      '..kaaakyykaaak..',
      '.kAsakcccckaaak.',
      '..kkAkccccdkAAk.',
      '...kcddddddksk..',
      '...kcccccccckk..',
      '....kppkkbbk....',
      '....kbbk.kk.....',
    ]],
    up: [[
      '..kaaaaaaaaaak..',
      '.kaaaaaaaaaaaak.',
      '.kaaaaaaaaaaaak.',
      '.kAAAAAAAAAAAAk.',
      '...kccccccccck..',
      '....kppkkppk....',
      '....kbbkkbbk....',
      '....kkkkkkkk....',
    ], [
      '................',
      '..kaaaaaaaaaak..',
      '.kaaaaaaaaaaaak.',
      '.kaaaaaaaaaaaAk.',
      '.kAAAAAAAAAAAk..',
      '...kcccccccckk..',
      '....kppkkbbk....',
      '....kbbk.kk.....',
    ]],
    left: [[
      '.....kyaaaak....',
      '....kcaaaaaak...',
      '....kcaaaaaaak..',
      '....kssAAAAAAk..',
      '.....kcccckkk...',
      '.....kppppk.....',
      '....kbbbbbk.....',
      '....kkkkkkk.....',
    ], [
      '................',
      '.....kyaaaak....',
      '....kcaaaaaaak..',
      '...kscaaaaaaaak.',
      '....kkcAAAAAAAk.',
      '....kcckkpkkkk..',
      '...kbbk..kbbk...',
      '...kkk....kkk...',
    ]],
  },
};
BODY.tunic.up = BODY.tunic.down;
BODY.robe.up = BODY.robe.down;
BODY.stout.up = BODY.stout.down;
// 小孩身体（6 行，放在第 10~15 行）
var BODY_CHILD = {
  down: [[
    '....kkcccckk....',
    '...kdkcccckdk...',
    '...kskccccksk...',
    '....kkppppkk....',
    '.....kbkkbk.....',
    '.....kkkkkk.....',
  ], [
    '................',
    '....kkcccckk....',
    '...kskcccckdk...',
    '....kkppppksk...',
    '.....kpkkbk.....',
    '.....kbk.kk.....',
  ]],
  left: [[
    '.....kcccck.....',
    '....kccdcck.....',
    '....kcbsbck.....',
    '.....kpppk......',
    '.....kbbbbk.....',
    '.....kkkkkk.....',
  ], [
    '................',
    '.....kcccck.....',
    '...kscdccsk.....',
    '....kbbbbbk.....',
    '....kbkkbk......',
    '....kk..kk......',
  ]],
};
BODY_CHILD.up = BODY_CHILD.down;

// 配件叠加（16 行坐标，'' 表示空行）。帧1 自动随身体下移 1px；
// 若某方向写成 [帧0, 帧1] 两组，则按帧取用（手持物跟随摆臂）
var ACC = {
  sword: { // 背剑（塞拉斯）
    down: ['', '', '', '', '', '............kk..', '...........kwwk.', '...........kbk..'],
    up: [
      '', '', '', '',
      '............kk..',
      '...........kbbk.',
      '..........kbbk..',
      '.........kwwwk..',
      '.........kwwk...',
      '........kwwk....',
      '.......kwwk.....',
      '......kwwk......',
      '.....kwwk.......',
      '......kk........',
    ],
    left: ['', '', '', '', '', '', '', '.............kk.', '............kbbk', '...........kwwk.', '...........kwk..'],
  },
  axe: { // 背斧（布兰）
    down: ['', '', '', '', '', '', '', '', '.............kk.', '............kaak', '............kak.', '.............k..'],
    up: [
      '', '', '', '', '', '',
      '..........kkkk..',
      '.........kaaaak.',
      '.........kaaakbk',
      '..........kkkbk.',
      '...........kbk..',
      '..........kbk...',
      '.........kbk....',
      '..........k.....',
    ],
    left: ['', '', '', '', '', '', '', '', '............kkk.', '...........kaaak', '...........kaaak', '............kbk.', '............kbk.'],
  },
  apron: { // 围裙（旅店老板）
    down: ['', '', '', '', '', '', '', '', '', '....kwwwwwwk....', '....kwwwwwwk....', '....kwwwwwwk....', '....kwwwwwwk....', '.....kwwwwk.....'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '', '...kwwk.........', '...kwwk.........', '...kwwk.........', '...kwwk.........', '....kk..........'],
  },
  goggles: { // 学徒护目镜
    down: ['', '', '', '', '...kakkaakkak...'],
    up: ['', '', '', '', '...kkkkkkkkkk...'],
    left: ['', '', '', '', '..kaakkkkkkkk...'],
  },
  staff: { // 艾琳的短杖（t 杖身，e/Y 杖头宝石），握在画面右侧的手里
    down: [[
      '', '', '',
      '.............kk.',
      '............kYek',
      '............keek',
      '.............kk.',
      '.............t..',
      '.............t..',
      '.............t..',
      '.............t..',
      '............ksk.',
      '.............t..',
      '.............t..',
      '.............k..',
    ], [
      '', '', '', '', '',
      '.............kk.',
      '............kYek',
      '............keek',
      '.............kk.',
      '.............t..',
      '.............t..',
      '.............t..',
      '............ksk.',
      '.............t..',
      '.............k..',
    ]],
    up: [[
      '', '', '',
      '..kk............',
      '.keYk...........',
      '.keek...........',
      '..kk............',
      '..t.............',
      '..t.............',
      '..t.............',
      '..t.............',
      '.ksk............',
      '..t.............',
      '..t.............',
      '..k.............',
    ], [
      '', '', '', '', '',
      '..kk............',
      '.keYk...........',
      '.keek...........',
      '..kk............',
      '..t.............',
      '..t.............',
      '..t.............',
      '.ksk............',
      '..t.............',
      '..k.............',
    ]],
    left: [[
      '', '', '', '',
      '..kk............',
      '.kYek...........',
      '.keek...........',
      '..kk............',
      '...t............',
      '...t............',
      '...t............',
      '...ks...........',
      '...t............',
      '...t............',
      '...k............',
    ], [
      '', '', '', '', '',
      '.kk.............',
      'kYek............',
      'keek............',
      '.kk.............',
      '..t.............',
      '..t.............',
      '..ts............',
      '...t............',
      '...t............',
      '...k............',
    ]],
  },
};
function pad16(rows) { return rows.map(function (r) { return r === '' ? '................' : r; }); }

function makeChar(pal, o) {
  var out = {};
  ['down', 'up', 'left'].forEach(function (dir) {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var child = o.body === 'child';
      var hy = (child ? 2 : 0) + f; // 帧1 整体下沉 1px
      var px = blank(16, 16);
      var accAt = function (a) {
        var v = ACC[a][dir];
        if (!v || !v.length) return;
        if (Array.isArray(v[0])) px = over(px, pad16(v[f]), 0, child ? 2 : 0);
        else px = over(px, pad16(v), 0, hy);
      };
      px = over(px, child ? BODY_CHILD[dir][f] : BODY[o.body][dir][f], 0, child ? 10 : 8);
      (o.under || []).forEach(accAt);
      px = over(px, HEAD[o.head][dir], 0, hy);
      if (o.beard && BEARD[o.beard][dir]) px = over(px, BEARD[o.beard][dir], 0, hy);
      (o.acc || []).forEach(accAt);
      frames.push(S(pal, px));
    }
    out[dir] = frames;
  });
  return out;
}

// @@HERO_BEGIN
// ---------------------------------------------------------------------------
// 四位主角 32x32 战斗图（面朝左，按官方立绘重画）
// 行格式：'N|内容' 表示从第 N 列开始写内容（前面补 '.'），普通字符串原样使用；
// 先只画填色和内部线条，最后由 outline() 自动描 1px 外轮廓（FX 字符不参与描边）。
// ---------------------------------------------------------------------------
function grid(list, w, h) {
  w = w || 32; h = h || 32;
  var dots = new Array(w + 1).join('.');
  var out = list.map(function (r) {
    var m = /^(\d+)\|(.*)$/.exec(r);
    if (m) r = dots.slice(0, +m[1]) + m[2];
    return (r + dots).slice(0, w);
  });
  while (out.length < h) out.push(dots);
  if (out.length > h) throw new Error('行数超过 ' + h);
  return out;
}
// 自动外描边：透明像素若 4 邻域有非 skip 的实色像素，则填 ink
function outline(px, ink, skip) {
  skip = '.' + (skip || '');
  var h = px.length, w = px[0].length;
  var solid = function (x, y) { return x >= 0 && y >= 0 && x < w && y < h && skip.indexOf(px[y][x]) < 0; };
  return px.map(function (r, y) {
    return r.replace(/./g, function (c, x) {
      if (c !== '.') return c;
      return (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) ? ink : '.';
    });
  });
}
function stack(w, h, list) { // [[rows, dx, dy], ...] 依次叠加
  var out = blank(w, h);
  list.forEach(function (l) { if (l) out = over(out, l[0], l[1] || 0, l[2] || 0); });
  return out;
}
function rotL(px) { // 逆时针旋转 90°（头顶朝左）
  var h = px.length, w = px[0].length, out = [];
  for (var y = 0; y < w; y++) { var s = ''; for (var x = 0; x < h; x++) s += px[x][w - 1 - y]; out.push(s); }
  return out;
}
function crop(px, x, y, w, h) { return px.slice(y, y + h).map(function (r) { return r.substr(x, w); }); }
function line(px, x0, y0, x1, y1, ch) { // 在 px 上画直线（Bresenham）
  var out = px.map(function (r) { return r.split(''); });
  var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
  for (;;) {
    if (y0 >= 0 && y0 < out.length && x0 >= 0 && x0 < out[0].length) out[y0][x0] = ch;
    if (x0 === x1 && y0 === y1) break;
    var e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return out.map(function (r) { return r.join(''); });
}
// 16x16 行走图：base = 帧0；帧1 = 上半身（0..split-1 行）下沉 1px，再叠加 f1 覆盖层（摆臂/迈腿）
function walk2(pal, base, split, f1) {
  var top = base.slice(0, split), bot = base.slice(split);
  var sunk = over(blank(16, 16), bot.map(function (r) { return r; }), 0, split);
  sunk = over(sunk, top, 0, 1);
  return [S(pal, outline(base, 'k')), S(pal, outline(over(sunk, f1 || []), 'k'))];
}
function hero16(pal, d) {
  return {
    down: walk2(pal, grid(d.down, 16, 16), d.split || 12, d.down1 && grid(d.down1, 16, 16)),
    up: walk2(pal, grid(d.up, 16, 16), d.split || 12, d.up1 && grid(d.up1, 16, 16)),
    left: walk2(pal, grid(d.left, 16, 16), d.split || 12, d.left1 && grid(d.left1, 16, 16)),
  };
}
function shear(px, shifts) { // shifts: [[起始行, dx], ...] 用于后仰
  return px.map(function (r, y) {
    var dx = 0;
    shifts.forEach(function (s) { if (y >= s[0]) dx = s[1]; });
    if (dx > 0) return (new Array(dx + 1).join('.') + r).slice(0, r.length);
    if (dx < 0) return (r + new Array(-dx + 1).join('.')).slice(-dx);
    return r;
  });
}
function rot180(px) { return mirror(px).reverse(); }
function R(n) { var a = []; for (var i = 0; i < n; i++) a.push(''); return a; }
// ---- 塞拉斯 ----
var HERO_SILAS = (function () {
var PAL = { k: '#24182a', e: '#24182a', s: '#f6d2aa', S: '#d8a07a', h: '#a85a3a', H: '#d08a58', g: '#6a3020',
  c: '#34466e', C: '#5470a4', d: '#1e2846', y: '#c89a48', a: '#e8a838', A: '#fad878', p: '#2e2a30', b: '#8a5a36',
  w: '#e8eef6', W: '#8e98ac', l: '#fad878', q: '#e8eef6' };
var head = grid([
  '12|h.hh..h',
  '11|hhhhhhhh.h',
  '10|hhHHhhhhhhhg',
  '10|hHhhHhhhhhhgg',
  '9|hhHhhhhhhhhhggg',
  '9|hhhhhhhhhhhhhggg',
  '8|hhhshhsshhhhhhgg',
  '9|hssssssshhhhhgg',
  '9|sskssskSShgggg',
  '9|sskssssySShhgg',
  '10|sssssSSShgg',
  '10|skkssSSgg',
]);
var headHurt = grid([
  '12|h.hh..h',
  '11|hhhhhhhh.h',
  '10|hhHHhhhhhhhg',
  '10|hHhhHhhhhhhgg',
  '9|hhHhhhhhhhhhggg',
  '9|hhhhhhhhhhhhhggg',
  '8|hhhshhsshhhhhhgg',
  '9|hskssskSShhhhgg',
  '9|ssskssskSShgggg',
  '9|sskssssskShhgg',
  '10|skkssSSShgg',
  '10|skkssSSgg',
]);
var torso = grid(R(11).concat([
  '17|ycd',
  '17|ycd',
  '11|wwyCcccddd',
  '11|Cwycccccdd',
  '11|CCycccccdd',
  '11|CCycccccdd',
  '11|CCyccccddd',
  '11|CCycccccdd',
  '11|byybbbbbbb',
  '11|cCycccccdd',
]));
var legs = grid(R(20).concat([
  '12|pppppppp',
  '11|pppppppppp',
  '11|pppp.ppppp',
  '10|ppppp.ppppp',
  '10|ppppp..pppp',
  '9|HHHHHg.HHHHHg',
  '9|bbbbbg.bbbbbg',
  '9|bbbbbg.bbbbbg',
  '8|bbbbbbg.bbbbbg',
  '7|bbbbbbbg.bbbbbbg',
  '7|ggggggg..gggggg',
]));
var tails = grid(R(21).concat([
  '9|cCCc.......cccd',
  '9|cCCc.......cccdd',
  '8|cCCcy.......ccddd',
  '8|cCCcy........cdddd',
  '8|cCcy..........cdddy',
  '8|yyy............yyy',
]));
var arm = grid(R(13).concat([
  '11|CCC',
  '10|CCCCc',
  '10|CCCcc',
  '10|CCcck',
  '10|CCcck',
  '9|yCCCy',
  '8|ssssS',
  '7|sssS',
  '7|sss',
]));
var sword = grid(R(19).concat([
  '9|b',
  '8|b',
  '5|WwwW',
  '6|wW',
  '5|wW',
  '4|wW',
  '3|wW',
  '2|wW',
  '1|wW',
  '0|wW',
  '0|W',
]));
var lantern = grid(R(19).concat([
  '21|k',
  '20|yyy',
  '20|lAl',
  '20|lll',
  '20|yyy',
]));
var scarf = grid(R(9).concat([
  '23|.AAa',
  '20|aaaAAaaa',
  '19|aaAaaayaAa',
  '10|aAAAaaaayyaaaAa',
  '10|yaaaaaayy....yaaA',
  '13|aAay.........yay',
  '13|aAa...........y',
  '14|y',
]));
// attack
var armA = grid(R(13).concat([
  '9|CCCC',
  '6|yCCCCcc',
  '4|ssyCCcc',
  '3|sssy',
  '4|sS',
]));
var swordA = grid(R(6).concat([
  '0|wW',
  '1|wW',
  '2|wW',
  '2|.wW',
  '3|.wW',
  '4|.wW',
  '5|wW',
  '1|WWWbb',
  '4|b',
]));
var legsA = grid(R(20).concat([
  '10|pppppppppp',
  '9|ppppppppppp',
  '8|pppp...pppppp',
  '7|pppp.....pppp',
  '6|ppppp......pppp',
  '5|HHHHHg......pppp',
  '5|bbbbbg.......pppp',
  '5|bbbbbg.......HHHHg',
  '4|bbbbbbg......bbbbbg',
  '3|bbbbbbbg.....bbbbbbbg',
  '3|ggggggg......gggggggg',
]));
var tailsA = grid(R(21).concat([
  '8|cCCc........cccdd',
  '7|cCCc..........ccddd',
  '7|cCcy............cdddd',
  '7|yyy..............ddyy',
  '27|yy',
]));
var scarfA = grid(R(9).concat([
  '25|aAAa',
  '20|aaaAAaaaaAAa',
  '19|aaAaaayaAaaAyy',
  '8|aAAAaaaayyaa..yyy',
  '8|yaaaaaayy',
  '11|aAay',
  '11|aAa',
  '12|y',
]));
var slash = grid(R(2).concat([
  '6|qq',
  '8|q',
  '9|q',
  '9|q',
  '9|q',
]));
var idle = outline(stack(32,32,[[torso],[legs],[tails],[lantern],[sword],[arm],[scarf],[head]]), 'k');
var attack = outline(stack(32,32,[[torso,-2,1],[legsA],[tailsA],[lantern,-2,1],[swordA],[armA],[scarfA],[head,-2,1]]), 'k', 'q');
var armC = grid(R(13).concat([
  '11|CCC',
  '10|CCCCc',
  '9|CCCCc',
  '8|yCCCy',
  '6|sssSS',
  '5|ssss',
  '5|sSS',
]));
var swordC = grid(R(3).concat([
  '6|w',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '5|wwW',
  '3|WWWWWWW',
  '6|b',
  '6|b',
  '6|b',
  '6|y',
]));
var cast = outline(stack(32,32,[[torso],[legs],[tails],[lantern],[scarf],[head],[swordC],[armC]]), 'k');
cast = over(cast, grid(['6|A', '', '3|A.l.A', '', '6|A']), 0, 0);
cast = over(cast, grid(R(19).concat(['19|l...l', '', '18|l', '24|l'])));
var HURT_SH = [[0, 3], [8, 2], [14, 1], [20, 0]];
var hurt = outline(shear(stack(32,32,[[torso],[legs],[tails],[lantern],[sword],[arm],[scarf],[headHurt]]), HURT_SH), 'k');
hurt = over(hurt, grid(['27|q', '26|qq', '26|qq', '', '', '', '', '', '', '', '0|q', '1|q', '', '0|qq']));
// ko
var headKO = grid([
  '12|h.hh..h',
  '11|hhhhhhhh.h',
  '10|hhHHhhhhhhhg',
  '10|hHhhHhhhhhhgg',
  '9|hhHhhhhhhhhhggg',
  '9|hhhhhhhhhhhhhggg',
  '8|hhhshhsshhhhhhgg',
  '9|hssssssshhhhhgg',
  '9|ssssssssShgggg',
  '9|skksskkSSShhgg',
  '10|sssssSSShgg',
  '10|sskssSSgg',
]);
var koHead = rotL(mirror(crop(headKO, 7, 0, 18, 12)));
var koBody = grid(R(21).concat([
  '25|.AAa',
  '10|aaAaa..aaaAa',
  '10|aaaaCCCCCCCCyy..bb',
  '10|yaaCCCCCCCCCCCpppbbb',
  '11|ccCCCCyCCCcpppppbbbb',
  '11|cccccccbccppppppbbbb',
  '11|dcccccyccpppppppbbbb',
  '12|dddddyddpppppppHHbg',
  '13|yyyydd..........',
  '2|wwwwwwwwwwwWW',
]));
var ko = outline(stack(32,32,[[koBody],[koHead, 0, 13]]), 'k');
var P16 = { k: '#24182a', s: '#f6d2aa', S: '#d8a07a', h: '#a85a3a', H: '#d08a58', g: '#6a3020',
  c: '#34466e', C: '#5470a4', d: '#1e2846', y: '#c89a48', a: '#e8a838', A: '#fad878', p: '#2e2a30', b: '#8a5a36',
  w: '#e8eef6', W: '#8e98ac', l: '#fad878' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '',
    '4|h.hhh.h',
    '3|hhhhhhhhhh',
    '2|hhHHhhhhhhhg',
    '2|hHhhshhhshhg',
    '2|hhssssssssgg',
    '2|hsskssssksSg',
    '3|ssssssssSS',
    '4|AAaaaaay',
    '2|CCCyAaycccdaA',
    '2|sCCcyaycccds.aa',
    '2|sCbbbybbbbds..a',
    '3|cCcpppccdl',
    '4|ppp..ppp',
    '4|bbb..bbb',
  ],
  down1: R(11).concat([
    '2|.',
    '2|sC',
    '3|cCcpppccdl',
    '4|ppp..bbb',
    '4|bbb',
  ]),
  up: [
    '',
    '4|h.hhh.h',
    '3|hhhhhhhhhh',
    '2|hhHhhhhhhhhg',
    '2|hHhhhhhhhhhg',
    '2|hhhhhhhhhhgg',
    '2|hhhhhhhhhhgg',
    '3|hhhhhhhhgg',
    '3|aaAAaaaaaa',
    '2|CCcaAAacccdaa',
    '2|sCccaaaccds.aA',
    '2|sCyyyyyyyds..a',
    '3|cCcccccccd',
    '4|ppp..ppp',
    '4|bbb..bbb',
  ],
  up1: R(11).concat([
    '2|.',
    '2|sC',
    '3|cCcccccccd',
    '4|ppp..bbb',
    '4|bbb',
  ]),
  left: [
    '',
    '5|h.hh.h',
    '4|hhhhhhhh',
    '3|hHHhhhhhhh',
    '3|hHhhhhhhhhg',
    '2|hhsshhhhhhg',
    '2|ssssssShhgg',
    '2|skssSShhggg',
    '3|ssSSSaayy',
    '4|AAaaaaaaaA',
    '4|CCyccdd.aaA',
    '4|sCyccdl...a',
    '4|cCcpppdd',
    '5|ppp.pp',
    '4|bbbb.bbb',
  ],
  left1: R(12).concat([
    '',
    '5|Cccccd',
    '5|ppppp',
    '4|bbbbbb',
  ]),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// ---- 米拉 ----
var HERO_MIRA = (function () {
var PAL = { k: '#2a2234', e: '#2a7a8a', s: '#fadcc0', S: '#e2b096', h: '#eccb72', H: '#fff0b4', g: '#b88e44',
  w: '#fbf8f0', W: '#bcc4da', b: '#94c0e4', B: '#5a86bc', n: '#26386a', y: '#d8a440', m: '#8890a8', q: '#9ad8ff' };
var head = grid(R(1).concat([
  '12|hhhhhh',
  '10|hhHHHhhhhh',
  '9|hHHhhhhhhhhh',
  '9|hHhhhhhhhhhhg',
  '8|hhhhhhhhhhh.wg',
  '8|hhhsshhhhhwWwgg',
  '8|hssssssShhhwhhg',
  '8|hskSssskShhhhhg',
  '8|hseSsssehhhhhgg',
  '9|sssssSSShhhggg',
  '9|sskssSSShhgggg',
  '10|sssSShhhggg',
]));
var torso = grid(R(12).concat([
  '13|wbwww',
  '11|wwwbywWWw',
  '10|wwwwbyyWWWw',
  '10|wwwwbbbWWWWw',
  '10|wwwwbbbbWWWW',
  '10|wwwwbbbbWWWW',
  '10|wwwwbbbbWWWW',
  '10|yyyyyyyyyyyy',
  '10|wwwwbybbWWWW',
]));
var braid = grid(R(11).concat([
  '15|hh',
  '15|Hg',
  '14|hHg',
  '14|gHh',
  '14|hHg',
  '14|gHh',
  '14|hHg',
  '14|gHh',
  '14|hHg',
  '14|yyy',
  '14|hhg',
  '14|H.g',
]));
var cape = grid(R(12).concat([
  '18|wwww',
  '17|wwwwwW',
  '18|WwwwWnn',
  '19|WwWnnnn',
  '20|nnwnnnn',
  '20|nnnnnwnn',
  '20|nnnwnnnnn',
  '21|nnnnnwnnn',
  '21|wnnnnnnnnW',
  '22|nnnwnnnWWW',
  '23|nnnnWW..',
  '24|WWW',
]));
var skirt = grid(R(21).concat([
  '9|wwwwbybbWWWWW',
  '8|wwwwwbybbWWWWWW',
  '8|wwwwwbybbbWWWWW',
  '7|wwwwwwbybbbWWWWWW',
  '7|WwwwwwbbbbbbWWWWW',
  '8|WWWWWyyyyyWWWW',
]));
var legs = grid(R(26).concat([
  '10|bbbbb.bbbbb',
  '10|wWwWw.wWwWw',
  '10|wwWww.wwWww',
  '10|wWwWw.wWwWw',
  '9|wwwwww.wwwwwW',
]));
var staffTop = grid([
  '4|w',
  '1|mm.w.mm',
  '1|m.www.m',
  '2|wwWww',
  '0|wwwWwWwww',
  '2|wwWww',
  '1|m.www.m',
  '1|mm.w.mm',
  '4|w',
]);
var bells = grid(['1|m', '0|www', '0|wWw', '0|y.y']);
var pole = grid(R(9).concat(R(22).map(function () { return '4|W'; })).concat(['4|m']));
var staff = stack(32, 32, [[pole], [staffTop], [bells, 0, 8]]);
var arm = grid(R(13).concat([
  '11|ww',
  '10|wwwW',
  '9|wwwWW',
  '7|bwwwWW',
  '3|sssbbwWW',
  '3|sssk.wWW',
  '7|bwwW',
  '5|bbbwwW',
  '3|sssbb',
  '3|sss',
]));
var hairBack = grid(R(10).concat([
  '19|hgg',
  '19|hhgg',
  '19|hhgg',
  '20|hgg',
  '20|hg',
]));
var idle = outline(stack(32,32,[[cape],[hairBack],[torso],[skirt],[legs],[head],[braid],[staff],[arm]]), 'k');
var headClosed = over(head, grid(R(8).concat(['9|ssSssssS', '9|skksskkh'])));
var headHurt = over(head, grid(R(7).concat(['10|k....k', '10|sk...sk', '10|k....k', '', '10|skk'])));
// attack：铃杖向前挥出
var poleA = line(blank(32, 32), 7, 16, 19, 22, 'W');
var staffA = stack(32, 32, [[poleA], [staffTop, -1, 12], [bells, 3, 20]]);
var armA = grid(R(13).concat([
  '11|ww',
  '10|wwwW',
  '9|wwwwWW',
  '9|bwwwWW',
  '8|sbbbwWW',
  '7|sssbbWW',
  '8|ss..sss',
  '13|ssbb',
]));
var attack = outline(stack(32,32,[[cape,1,0],[hairBack,-1,1],[torso,-1,1],[skirt],[legs],[head,-2,1],[braid,-2,1],[staffA],[armA]]), 'k');
attack = over(attack, grid(R(9).concat(['2|q', '0|q', '', '', '', '', '', '', '', '', '', '', '0|q', '2|q'])));
// cast：闭眼祈祷，星环发光
var cast = outline(stack(32,32,[[cape],[hairBack],[torso],[skirt],[legs],[headClosed],[braid],[staff],[arm]]), 'k', 'y');
cast = over(cast, grid(['8|y', '', '9|H', '0|H', '', '', '9|y', '', '', '0|y', '', '1|H']));
var hurt = outline(shear(stack(32,32,[[cape],[hairBack],[torso],[skirt],[legs],[headHurt],[braid],[staff],[arm]]), [[0, 3], [8, 2], [14, 1], [20, 0]]), 'k');
hurt = over(hurt, grid(['27|q', '26|qq', '26|qq']));
var koHead = rotL(mirror(crop(over(head, grid(R(8).concat(['9|ssSssssS', '9|skksskkh']))), 7, 0, 18, 13)));
var koBody = grid(R(21).concat([
  '11|hHhHhHhy',
  '12|wwwwwwwwnnnn',
  '11|wwwwwbbbbbwwwnnwnn',
  '11|wwwwwbbbbbwwwwWWWsswwW',
  '11|wwwwwyyyyywwwwWWWsswwww',
  '11|WWwwwbbbbbWWWWWWW..wwww',
  '12|WWWWWWWWWWnnnn',
  '13|nnwnnnnnwnn',
  '1|mmmmmmmmmmmmmmmmmmmmmmm',
]));
var ko = outline(stack(32,32,[[koBody],[koHead, 0, 12]]), 'k');
var P16 = { k: '#2a2234', e: '#2a7a8a', s: '#fadcc0', S: '#e2b096', h: '#eccb72', H: '#fff0b4', g: '#b88e44',
  w: '#fbf8f0', W: '#bcc4da', b: '#94c0e4', B: '#5a86bc', n: '#26386a', y: '#d8a440', m: '#8890a8' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '0|.w',
    '0|wWw.hhhhh',
    '0|.W.hhHHhhhh',
    '1|WhhHhhhhhhw',
    '1|WhhsshhsshWh',
    '1|Whsssssssshh',
    '1|Whsessssesgh',
    '1|WhssssssSShH',
    '1|WhwwbywwWhg',
    '0|swwwbywWWHhW',
    '0|sWwwbywwWWgWW',
    '1|Wyyyyyyyyhw',
    '1|WwwwbbwwWWy',
    '1|WwwwbbwwWWW',
    '1|W.bb...bb',
    '4|ww..ww',
  ],
  down1: R(12).concat(['1|W', '1|W', '1|W.bb..bb', '1|W.ww..ww']),
  up: [
    '',
    '4|hhhhh.w',
    '3|hhHHhhhwWw',
    '2|hhHhhhhhhWh',
    '2|hhhhhhhhhhh',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhgg',
    '2|hhhhhhhhhgg',
    '2|wwhhhhhgHwW',
    '1|wwwwhhgwwHhwW',
    '1|wwwwwwwwwhHwW',
    '1|wWwwwwwwwWyyW',
    '2|nWwwwwwwWnHW',
    '2|nnWWWWWWnnW',
    '3|.bb...bb.W',
    '4|ww...ww..W',
  ],
  up1: R(12).concat(['', '', '3|.bb..bb', '3|.ww..ww']),
  left: [
    '1|w',
    '0|wWw',
    '1|W.hhhhh',
    '1|WhhHHhhhh',
    '1|WhHhhhhhhg',
    '1|Whsshhw.hg',
    '1|WssssShWhhg',
    '1|WesssShhhgg',
    '1|WssSSHhgg',
    '0|sswbyHhwnn',
    '0|ssWbygwwnnn',
    '1|WyyyHyywnnn',
    '1|WwwbywWWnn',
    '1|WwwbbwWWW',
    '1|W..bbb.b',
    '1|W..www.w',
  ],
  left1: R(13).concat(['1|W', '1|W..bbbb', '1|W..wwww']),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// ---- 布兰 ----
var HERO_BRAN = (function () {
var PAL = { k: '#24161a', e: '#24161a', s: '#f6caa6', S: '#d4906e', r: '#9c4228', R: '#c8643a', D: '#5e2414',
  t: '#a8443a', T: '#6c2a26', a: '#a87848', A: '#d0a064', B: '#5a3c2c', o: '#c8963c', O: '#a8d0dc',
  m: '#7c7e8c', M: '#d4d8e0', n: '#e48c74', q: '#a8d0dc' };
var head = grid(R(6).concat([
  '12|sssss',
  '10|sssssssS',
  '9|sssssssssSr',
  '8|ooooooosssSrr',
  '8|oOOooOOosSSrrr',
  '8|ooooooooosSrrD',
  '8|rrsssrrssSrrrD',
  '8|skssskssSSrrD',
  '6|nnnssssSSSrrrD',
  '6|nnnsssssSrrrD',
]));
var beard = grid(R(14).concat([
  '7|rRrkkkrrrrD',
  '7|rRrrrrrrrrD',
  '7|rrRrrrrrrDD',
  '8|rrrrrrrrDD',
  '8|rRrrrrRrD',
  '8|mMm..mMm',
  '8|rRr..rRr',
  '8|mMm..mMm',
  '9|rD...rD',
  '9|r....r',
]));
var body = grid(R(15).concat([
  '14|tttttT',
  '12|ttttttttTT',
  '9|tttAAaaaaattTTT',
  '8|ttaAAaaaaaatTTTT',
  '8|ttaAaaaaaaaTtTTT',
  '8|ttaAaaaaaaaTtSST',
  '8|BBBBoBBBBBBBsSST',
  '8|aAaaaaaaaaBmsST',
  '8|aAaaaaaaaaBmT',
  '8|aAaaaaaaaaBmT',
  '9|aaaaaaaaaB',
  '9|BBBB..BBBB',
  '8|BBBBB..BBBBB',
  '7|mmBBBB..mmBBBB',
  '7|MmBBBB..MmBBBB',
]));
var axeHead = grid([
  '19|MMMMMM',
  '17|MMmmmmmmM',
  '16|MmmmmMmmmmm',
  '15|MRmmmmmmmmmm',
  '15|MRmmmMmmmmmmm',
  '15|MRmmmmmmmmBBmm',
  '16|MRmmmmmmmBBmmmm',
  '17|RRRmmmmmBBmmmm',
  '19|RRRmmmBBMmm',
  '25|.BB.m',
]);
function axeAt(x0, y0, x1, y1, hx, hy) {
  return stack(32, 32, [[line(line(blank(32, 32), x0, y0, x1, y1, 'a'), x0, y0 - 1, x1, y1 - 1, 'A')], [axeHead, hx, hy]]);
}
var axe = axeAt(0, 19, 26, 7, 0, 0);
var arm = grid(R(14).concat([
  '2|ssssk',
  '1|sSssSk',
  '1|sSsSSk',
  '2|SSSk',
]));
var idle = outline(stack(32,32,[[body],[axe],[head],[beard],[arm]]), 'k');

var headHurt = over(head, grid(R(13).concat(['8|k...k', '9|k...k', '8|k...k'])));
var beardHurt = over(beard, grid(R(14).concat(['9|kkkkk', '9|kRRRk'])));
var headClosed = over(head, grid(R(13).concat(['8|skkskks'])));
var hurt = outline(shear(stack(32,32,[[body],[axe],[headHurt],[beardHurt],[arm]]), [[0, 3], [10, 2], [16, 1], [22, 0]]), 'k');
hurt = over(hurt, grid(R(4).concat(['24|q', '23|qq', '23|qq', '', '', '', '', '', '', '', '', '', '0|q', '1|q', '', '0|qq'])));
var koHead = rotL(mirror(crop(over(head, grid(R(13).concat(['8|skkskks']))), 5, 6, 18, 10)));
var koBody = grid(R(20).concat([
  '26|MM',
  '25|mmBB',
  '11|rRrmMmr...ttt.BBBBB',
  '10|rRrrrrrrrtttttTBBBBB',
  '10|rrRrrAAaaaaaaaaBBB',
  '9|mMmrrrAaaaaaaaaaBBBB',
  '9|rRrrrrrAaaaaaaaaaBBBmM',
  '10|DrrrrDaaaaaaaaaBBBmmm',
  '11|mMm.TTTTTTTTTTT',
  '12|rD',
]));
var koAxe = grid(R(25).concat([
  '18|MMMM',
  '16|MmmmmmmBB',
  '15|MRmmmmmmBBaaaaaaaaaa',
  '16|RRmmmmmBB',
  '18|RRmm',
]));
var ko = outline(stack(32,32,[[koAxe, -13, 2],[koBody],[koHead, 0, 14]]), 'k');

var armA = grid(R(16).concat([
  '14|ssssk',
  '13|sSssSk',
  '13|sSsSSk',
  '14|SSSk',
]));
var axeA = stack(32, 32, [[line(line(blank(32, 32), 5, 24, 16, 18, 'a'), 5, 23, 16, 17, 'A')], [rot180(axeHead), 0, 0]]);
// attack：前倾，大斧向前劈下
var attack = outline(stack(32,32,[[body, -1, 0],[head,-3,2],[beard,-3,2],[axeA],[armA]]), 'k', 'q');
attack = over(attack, grid(R(14).concat(['0|q', '0|q', '1|q', '', '', '', '', '', '', '', '', '', '', '', '18|qq'])));
// cast：闭眼运劲，斧刃迸出锻火
var cast = outline(stack(32,32,[[body],[axe],[headClosed],[beard],[arm]]), 'k');
cast = over(cast, grid(['14|R..A', '', '13|A', '', '30|R', '31|A', '', '', '', '', '13|R', '', '', '', '', '', '0|A', '', '1|R']));
var P16 = { k: '#24161a', s: '#f6caa6', S: '#d4906e', r: '#9c4228', R: '#c8643a', D: '#5e2414',
  t: '#a8443a', T: '#6c2a26', a: '#a87848', A: '#d0a064', B: '#5a3c2c', o: '#c8963c', O: '#a8d0dc',
  m: '#7c7e8c', M: '#d4d8e0', n: '#e48c74' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '9|MMMM',
    '8|MmmmmmM',
    '9|mmBBmm',
    '4|sssss.aA',
    '3|sssssssa',
    '2|ooooooooo',
    '2|oOOoOOoor',
    '2|rsksskssr',
    '2|rRnnnnRrr',
    '1|ttRrrkrrrtT',
    '1|ttrRrrrRrtT',
    '1|smMaAaamMTs',
    '1|sraAaaaarTs',
    '2|BBBoBBBBB',
    '2|mBBB.mBBB',
    '2|MmBB.MmBB',
  ],
  down1: R(13).concat(['', '2|mBBB.BBBB', '2|MmBB.mmBB']),
  up: [
    '10|MMMM',
    '9|MmmmmmM',
    '10|mmBBmm',
    '4|sssss.aA',
    '3|sssssssa',
    '2|sssssssss',
    '2|oooooooooA',
    '2|rrSsssSrra',
    '2|rrrsssrrr',
    '1|tttttttttTT',
    '1|ttTttttttTT',
    '1|sttTBTTtTTs',
    '1|sttTBTtttTs',
    '2|BBBBBBBBB',
    '2|BBBB.BBBB',
    '2|BBBB.BBBB',
  ],
  up1: R(13).concat(['', '2|BBBB.BBBB', '2|BBBB.BBBB']),
  left: [
    '10|MMMM',
    '9|MmmmmmM',
    '10|mmBBmm',
    '5|sssss.a',
    '4|ssssssa',
    '3|oooooossrr',
    '3|oOOoossrrr',
    '2|nnksssSrrD',
    '1|nnnRsSrrrD',
    '2|RrrrRrtttT',
    '2|rrRrrrttTT',
    '2|mMrmMaaTsT',
    '2|AaaaaaaTs',
    '2|BBBoBBBB',
    '3|mBBB.BBB',
    '2|MmBB..mBB',
  ],
  left1: R(13).concat(['', '3|mBBBBBB', '3|MmBBBB']),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// ---- 艾琳 ----
var HERO_EILEEN = (function () {
var PAL = { k: '#1e1824', s: '#f8dcc4', S: '#dcaa92', h: '#e2e4ee', g: '#9ca2bc', v: '#6c4a9e', V: '#9070c0',
  u: '#3c2862', w: '#f6f2ea', G: '#4c4854', p: '#26222c', b: '#40343a', t: '#946038', y: '#dcb450', j: '#4a8ae8',
  r: '#ea4c38', e: '#3c2862', q: '#9ca2bc' };
var head = grid(R(2).concat([
  '13|hhhhh',
  '11|hhhhhhhhh',
  '10|hhhhhhhhghhg',
  '9|hhhhhhhhhghhg',
  '9|hhghhhhhhhghgg',
  '9|hhhshhhgshhhgg',
  '9|hsssshssSShhgg',
  '9|sskSssskSShgg',
  '9|sseSsseSShgg',
  '10|sssssSShhg',
  '10|skkssShgg',
  '11|ssSS',
]));
var tail = grid([
  '21|hhh',
  '17|Vv.vhhhg',
  '17|vvuvhhhhg',
  '18|u.uhhhhhg',
  '23|hhhhg',
  '24|hhhhg',
  '24|hhhhg',
  '25|hhhg',
  '25|hhhg',
  '26|hhg',
  '26|hhg',
  '27|hg',
  '27|g',
]);
var cloak = grid(R(10).concat([
  '18|Vu',
  '17|Vvu',
  '12|VVVvVvvvvu',
  '11|VVVvvvvvvvvu',
  '11|Vvvu.vvvvvvvu',
  '11|vvvu.vvvvvvvvu',
  '12|vu..vvvvvvvvvu',
  '17|vvvvvvvvuu',
  '18|vvvvvvvuu',
  '19|vvvvvuu',
  '20|vvvuu',
  '21|uu',
]));
var torso = grid(R(13).concat([
  '12|wwGGGG',
  '11|wwGGyGGG',
  '11|wGGGGGGG',
  '11|wGGyGGGG',
  '11|wGGGGGGG',
  '11|GGGyGGGG',
  '11|pppppppp',
]));
var skirt = grid(R(19).concat([
  '10|pppppppppppp',
  '9|ppGpppGppppGpp',
  '9|ppGpppGppppGpp',
  '8|pppGppppGpppGppp',
  '8|ppGpppGppppGpppp',
]));
var legs = grid(R(24).concat([
  '11|ss...ss',
  '10|bbbb..bbbb',
  '10|bbbb..bbbb',
  '10|bbbb..bbbb',
  '9|bbbbb..bbbb',
  '8|bbbbbb.bbbbb',
  '8|pppppp.ppppp',
]));
var book = grid(R(18).concat([
  '16|g',
  '17|g',
  '17|tttt',
  '17|tyyt',
  '17|tyyt',
  '17|tttt',
]));
var arm = grid(R(14).concat([
  '12|vvu',
  '8|wwwvvu',
  '5|sswwwwu',
  '5|ss',
]));
var wand = stack(32, 32, [[line(blank(32, 32), 7, 15, 2, 10, 't')], [grid(R(7).concat(['1|w', '0|jwj', '1|j']))]]);
var idle = outline(stack(32,32,[[tail],[cloak],[torso],[skirt],[legs],[book],[head],[wand],[arm]]), 'k');
var headClosed = over(head, grid(R(9).concat(['9|ssSsssSS', '9|skkssskk'])));
var headHurt = over(head, grid(R(8).concat(['10|k....k', '10|sk...sk', '10|k....k', '', '10|skk'])));
// attack：短杖前指，放出光弹
var armA = grid(R(14).concat([
  '5|sswwwwvvu',
  '4|ssss',
]));
var wandA = stack(32, 32, [[line(blank(32, 32), 6, 14, 1, 14, 't')], [grid(R(13).concat(['0|w', '0|j', '0|j']))]]);
var attack = outline(stack(32,32,[[tail,-1,1],[cloak,0,0],[torso,-1,1],[skirt],[legs],[book],[head,-1,1],[wandA],[armA]]), 'k', 'jq');
attack = over(attack, grid(R(12).concat(['0|q', '', '0|q'])));
// cast：短杖高举，红蓝金三颗光球环绕
var armC = grid(R(10).concat([
  '5|ss',
  '5|sss',
  '6|www',
  '7|wwwvv',
  '9|wwvvu',
  '11|vvu',
]));
var wandC = stack(32, 32, [[line(blank(32, 32), 6, 10, 3, 5, 't')], [grid(R(2).concat(['2|w', '1|jwj', '2|j']))]]);
function orb(c) { return grid(['1|' + c, '0|' + c + 'w' + c, '1|' + c]); }
var cast = outline(stack(32,32,[[tail],[cloak],[torso],[skirt],[legs],[book],[headClosed],[wandC],[armC]]), 'k', 'rjy');
cast = stack(32, 32, [[cast], [orb('r'), 0, 15], [orb('j'), 27, 17], [orb('y'), 1, 23], [grid(R(14).concat(['4|r', '5|r', '', '26|j', '25|j', '', '', '', '', '', '', '5|y', '6|y', '', '', '']))], [grid(['0|j', '', '6|j'])]]);
var hurt = outline(shear(stack(32,32,[[tail],[cloak],[torso],[skirt],[legs],[book],[headHurt],[wand],[arm]]), [[0, 3], [8, 2], [14, 1], [20, 0]]), 'k');
hurt = over(hurt, grid(['26|q', '25|qq', '25|qq', '', '', '', '', '', '', '', '0|q', '1|q', '', '0|qq']));
var koHead = rotL(mirror(crop(headClosed, 7, 0, 17, 14)));
var koBody = grid(R(21).concat([
  '',
  '12|vvvvvvvv',
  '11|VVvvvvvvvvvu..bbb',
  '11|wwwGGyGGppppppbbbbbb',
  '11|wwwGGGGGpGppGppsbbbbbbb',
  '11|vvvGGyGGppGppppsbbbbbbb',
  '12|uuuuuuupppppp...',
  '14|tttt',
  '14|tyyt',
  '2|hhhhhhhhhggg',
]));
var ko = outline(stack(32,32,[[koBody],[koHead, 0, 14]]), 'k');
var P16 = { k: '#1e1824', s: '#f8dcc4', S: '#dcaa92', h: '#e2e4ee', g: '#9ca2bc', v: '#6c4a9e', V: '#9070c0',
  u: '#3c2862', w: '#f6f2ea', G: '#4c4854', p: '#26222c', b: '#40343a', t: '#946038', y: '#dcb450', j: '#4a8ae8', e: '#5a4a8a' };
var C16 = hero16(P16, {
  split: 12,
  down: [
    '5|vVvVv',
    '4|hhhvhhh',
    '3|hhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhshhhhshhg',
    '2|hsssssssshg',
    '2|hsesssseshg',
    '2|hsssssssSSg',
    '2|VVvwwwwvVvu',
    '1|VVvvwGGwvvvu',
    '1|sVvwGyGGwvus',
    '1|svuwGyGGwuus',
    '2|vpppppppptt',
    '3|pGppGppGtyt',
    '4|bbb..bbb',
    '4|bbb..bbb',
  ],
  down1: R(12).concat(['', '3|pGppGppGtyt', '4|bbb..bbb', '4|bbb']),
  up: [
    '5|vVvVv',
    '4|hhhvhhh',
    '3|hhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhhg',
    '2|hhhhhhhhhgg',
    '2|ghhhhhhhhgg',
    '2|vvvhhhhgvvu',
    '1|VVvvvhhgvvvu',
    '1|sVvvvvhvvvus',
    '1|sVvvvvgvvvus',
    '2|vvvvvvvvvuu',
    '3|ppGppGppGp',
    '4|bbb..bbb',
    '4|bbb..bbb',
  ],
  up1: R(12).concat(['', '3|ppGppGppGp', '4|bbb..bbb', '4|bbb']),
  left: [
    '7|vVv',
    '5|hhhvhhh',
    '4|hhhhhhhhhh',
    '3|hhhhhhhhhhhh',
    '3|hhhshhhhggghh',
    '2|ssssshhhhg..hg',
    '2|sesssShhgg...h',
    '2|sssSShhgg',
    '4|SVVvvvvu',
    '3|wwwVvvvvu',
    '2|jsswGVvvvu',
    '1|j..wGGVvvvu',
    '3|ppppttvvu',
    '3|pGppGytp',
    '4|bbb.bbb',
    '4|bbb.bbb',
  ],
  left1: R(12).concat(['', '3|pGppGytp', '4|bbbbbb', '4|bbb']),
});
  return {
    bat: { idle: S(PAL, idle), attack: S(PAL, attack), cast: S(PAL, cast), hurt: S(PAL, hurt), ko: S(PAL, ko) },
    chars: C16,
  };
})();
// @@HERO_END

var K = '#24182a';      // 统一描边色
var SKIN = '#f6c79a';
var chars = {
  silas: HERO_SILAS.chars, // 按立绘重画，见上方 @@HERO 段
  mira: HERO_MIRA.chars, // 按立绘重画，见上方 @@HERO 段
  bran: HERO_BRAN.chars, // 按立绘重画，见上方 @@HERO 段
  elder: makeChar({ k: K, s: SKIN, h: '#f0f0f0', g: '#b8b8c8', w: '#ffe8d0', c: '#3a9a4a', d: '#246830', p: '#246830', b: '#5a3a20' },
    { head: 'bald', beard: 'long', body: 'robe' }),
  keeper: makeChar({ k: K, s: SKIN, h: '#a8a8b4', g: '#6e6e80', c: '#7a5a3a', d: '#523a26', p: '#523a26', b: '#3a2a1a' },
    { head: 'short', beard: 'short', body: 'robe' }),
  villager_m: makeChar({ k: K, s: SKIN, h: '#7a4a24', g: '#4e2c14', c: '#5a9a3a', d: '#3a6a24', p: '#8a6a40', b: '#4e2c14' },
    { head: 'short', body: 'tunic' }),
  villager_f: makeChar({ k: K, s: SKIN, h: '#a0542a', g: '#6a3218', c: '#d0604a', d: '#9a3a2e', p: '#9a3a2e', b: '#5a3020' },
    { head: 'long', body: 'robe' }),
  child: makeChar({ k: K, s: SKIN, h: '#f09030', g: '#b05a18', c: '#e8c040', d: '#b08a20', p: '#4a6ab0', b: '#6a3a1a' },
    { head: 'short', body: 'child' }),
  merchant: makeChar({ k: K, s: SKIN, a: '#6a4a8a', y: '#e8c040', h: '#5a3a20', g: '#5a3a20', c: '#3a8a8a', d: '#246060', p: '#6a4a30', b: '#3a2a1a' },
    { head: 'hat', body: 'tunic' }),
  innkeeper: makeChar({ k: K, s: SKIN, h: '#6a4a30', g: '#4a3020', w: '#f4f0e4', c: '#c86a3a', d: '#8a4426', p: '#5a4a3a', b: '#3a2a1a' },
    { head: 'bald', body: 'stout', acc: ['apron'] }),
  nun: makeChar({ k: K, s: SKIN, h: '#8a8a9a', w: '#2a2a48', v: '#f0f0f8', g: '#1a1a30', c: '#2a2a48', d: '#1a1a30', p: '#1a1a30', b: '#1a1a30' },
    { head: 'veil', body: 'robe' }),
  greycrown: makeChar({ k: '#0e0a14', s: SKIN, c: '#2c2438', d: '#1a1424', g: '#0e0a14', e: '#c0a0ff', a: '#a8a8b8', p: '#1a1424', b: '#0e0a14' },
    { head: 'hood', body: 'robe' }),
  apprentice: makeChar({ k: K, s: SKIN, h: '#8a5a2a', g: '#5a3a18', c: '#b08a50', d: '#7a5a30', p: '#4a5a7a', b: '#3a2a1a', a: '#7ad0e0' },
    { head: 'short', body: 'stout', acc: ['goggles'] }),
  eileen: HERO_EILEEN.chars, // 按立绘重画，见上方 @@HERO 段
};

// ---------------------------------------------------------------------------
// BATTLERS：四位主角 32x32 战斗图见上方 @@HERO 段
// ---------------------------------------------------------------------------
var battlers = { silas: HERO_SILAS.bat, mira: HERO_MIRA.bat, bran: HERO_BRAN.bat, eileen: HERO_EILEEN.bat };

// @@EN_BEGIN
// ---------------------------------------------------------------------------
// ENEMIES（面朝右）
// ---------------------------------------------------------------------------
var enemies = {
  e_jelly: S({'k': '#123a48', 'c': '#38c8d8', 'l': '#8ef0f0', 'd': '#1a8494', 'w': '#ffffff', 'e': '#10202a'}, [
    '........................',
    '........................',
    '........................',
    '............kkk.........',
    '..........kklllk........',
    '........kklllccck.......',
    '.......klllwccccck......',
    '......kllwwccccccdk.....',
    '......klwccccccccck.....',
    '.....klwcccccccccldk....',
    '....kkwcccccccccccck....',
    '...klllccccccccccccck...',
    '..kllcccccccccceccceck..',
    '.kllcccccccccccecccecdk.',
    '.kllcccccccccccccccccdk.',
    '.klccccccccccccceeeccdk.',
    '.klccccccccccccccccccdk.',
    '.kdcclccccccccccccclddk.',
    '.kddcccccccccccccccdddk.',
    '..kdddcccccccccccddddk..',
    '...kddddddddddddddddk...',
    '....kkddddddddddddkk....',
    '......kkkkkkkkkkkk......',
    '........................',
  ]),
  e_wolf: S({'k': '#1c1c28', 'g': '#8a8ea0', 'l': '#c0c4d4', 'd': '#585c72', 'n': '#3a3c50', 'y': '#ffd040', 'w': '#ffffff'}, [
    '.....................k..........',
    '....................klk.........',
    '....................kldk........',
    '.................k..klgk........',
    '................knk.klggk.......',
    '................kgkkllgggk......',
    '................kgdklgddggkk....',
    '..kkk.........k.kgdnlggdggglk...',
    'kklllk.......kgkkgnnlggggykgdk..',
    'dllgggk......kgdggnnlggggggggkk.',
    'klgggggkkkkkkggdddndlgggggggggk.',
    'kdgggggglllldgddddndggggggkkkkkk',
    'kddgggggggggdndddddndggggggwgwdk',
    '.kdgggggggggdnnddddndddgggdddddk',
    '..klgggggggggdnnndddndggggdddddk',
    '..klggggggggggdnnndddnnlgwdkkkk.',
    '..klgggggggggggddnnnnndlgwddk...',
    '..klgggggggggggggdnnnndgggdk....',
    '..kdggggggggggggggddndlggddk....',
    '..kddgggggggggggggggdlgggddk....',
    '...kddggggggggggggggggggddk.....',
    '....kdddggggggggggggggddddk.....',
    '.....kdddgggdddddgggdddddk......',
    '....kgnndgggdddddggddddnnk......',
    '....kgdnklggdkkkklgddnngnk......',
    '....kgdnklggdk..klgdkkgdnk......',
    '....kgdnklggdk..klgdkkgddk......',
    '...kngnnklgddk..klgdkknddnk.....',
    '...knnnndkdkdk.kdddkkknknnnk....',
    '....knnkkdddk..kddddk.knnnk.....',
    '.....kk..kkk....kkkk...kkk......',
    '................................',
  ]),
  e_bat: S({'k': '#1a1020', 'b': '#6a4a7a', 'l': '#9a78aa', 'd': '#432c52', 'm': '#4e2e5e', 'n': '#2e1a3a', 'r': '#ff4040', 'w': '#ffffff'}, [
    '........................',
    '........................',
    '........................',
    '........................',
    '.k.......k.....k......k.',
    'kbk.....klk...kdk....knk',
    'kbmk....klbkkkldk...kbnk',
    'kbmmk...klbbllldk.kkbbnk',
    'bbmmmkk.klbbbbbdkkbbbmmk',
    'bmmmmmbkklbbbbbbkbbmmmmn',
    'bmmmmmmnllbbbbbbdnmmmmmn',
    'nmmmmmmnlbbbbrbrdnmmmmnn',
    'nmmmmmmnlbbbbbbbdnmmmmnn',
    'kbnnnmmndbbbbwbwdnnnnmnk',
    'knnnnmnnddbbbbdddnnnnnnk',
    'knnkknnnndddddddnnnkknnk',
    '.kk.knnkkndddddkknnk.kk.',
    '.....kk..kkkdkk..kk.....',
    '............k...........',
    '........................',
    '........................',
    '........................',
    '........................',
    '........................',
  ]),
  e_shroom: S({'k': '#24122a', 'p': '#a03ab8', 'P': '#d070e0', 'q': '#601a78', 'y': '#d8f060', 's': '#f0dcb0', 'S': '#fff4d8', 't': '#c0a070'}, [
    '........................',
    '........................',
    '.......kkkkkkkkkk.......',
    '.....kkPPPPPPPPPPkk.....',
    '...kkPPPpyypppppppPkk...',
    '..kPyPppyyypppppypppPk..',
    '.kPyyypppppppppyyypppqk.',
    '.kPpypppppyypppppyppppk.',
    'kPPppppppyyyypppppppppqk',
    'kPyyppppppyypppppppyypqk',
    'kPpppppppppppppppppyppqk',
    'kqqqqqqqqqqqqqqqqqqqqqqk',
    'kqqqqqqqqqqqqqqqqqqqqqqk',
    '.kkkkkkSSSSkSSSktkkkkkk.',
    '......kSssskkskktk......',
    '......kSsskksssktk......',
    '......kSsssskkkstk......',
    '......kSsssssssstk......',
    '......kSsssssssstk......',
    '......kSsssssssssk......',
    '.....kttstttttstttk.....',
    '.....kttttttttttttk.....',
    '......kkttkkkkttkk......',
    '........kk....kk........',
  ]),
  e_imp: S({'k': '#200c14', 'r': '#d04040', 'l': '#f27a5a', 'd': '#8a2028', 'm': '#5a2a6a', 'n': '#3a1648', 'h': '#4a3a3a', 'y': '#ffe040', 'e': '#200c14', 'w': '#ffffff'}, [
    '.........k............k.....',
    '........khk..........khk.k..',
    '.........khk........khhh.h..',
    '.........khhk.kkkkkkhhhhhh..',
    '.........khhhkllllllhhk.....',
    '..k.......khhllrrrrrrhkk....',
    '.knk......khllrrrrrrrrhhk...',
    '.knmk.....kllrrrrkkrrkdhk...',
    '.knmmk....klrrrrryerryehk...',
    '.knmmmk..kdlrrrrrrrrrrddk...',
    '..knmmmk..kdrrrrrrkwkwkhk...',
    '..knmmmmk.klrrrrrrrkkkdhk...',
    '..knmmmmmk.klrrrrrrrddhhk...',
    '..knnnmmmnkllrrrrrrrrkhhk...',
    '.knnnnnmmnllrrrrrrrrdddhk...',
    '.knnnknmmnlrrrrrrrdddddhk...',
    'knkkk.knnnlrrrrrrrdddkhhk...',
    '.k....knnnlrrrrrrrdkkkhhk...',
    '.......knklrrrrrrddk.khhk...',
    '........kklrrrrrrddk.khhk...',
    '........kdlrddddrrk..khhk...',
    '......kkddrrddddrrdk.khhk...',
    '...kkkdddklrdkkklrdk.khhk...',
    '.kkddddkkklddk.kdrdk.khhk...',
    'kddddkk..klddk.kdrdk.khhk...',
    '.kddk....kddk...kddk.khhk...',
    '..kk.....kddk...kddk..kk....',
    '..........kk.....kk.........',
  ]),
  e_bones: S({'k': '#1a1418', 'b': '#e6dcc0', 'l': '#fffaea', 'd': '#a89c80', 'r': '#8a5a2a', 'R': '#b07a3a', 'q': '#5a3a1a', 's': '#b8c0cc', 'w': '#fffaea', 'S': '#6e7686', 'i': '#6e7686', 'I': '#b8c0cc', 'j': '#3a2a1a', 'e': '#ff3030', 'y': '#b07a3a'}, [
    '................................',
    '.............kkkkkkkk...........',
    '............kIIIIIIIIk..........',
    '...........kIIiiiiiiiik......kk.',
    '..........kIIiiiiiiiiijk....kSSk',
    '..........kjjjjjjjjjjjjk....kSSk',
    '..........kjjjjjjjjjjjjk...kSSk.',
    '...........klllllllkkdk....kSSk.',
    '...........kdbbbbbbkedk...kSSk..',
    '...........kddbbbbbbbdk...kSSk..',
    '............klbbbkbkbkk..kSSk...',
    '......kkkk.kkklbbbbbddk.kwSSk...',
    '.....kRRRRkdlllbbbbbddk.kSSk....',
    '....kRRrrrrddbkbkbkbdk.kwSSk....',
    '...kRRrrrrqrdbkbkbkbddkkSSk.....',
    '..kRRrqrrrrrqlbbbbbddjdSSSk.....',
    '..kRrrryrrrrqlbbbbdddjjjSk......',
    '..kRrryRyrqrqlbbbbddkkjjjk......',
    '..kRqrryrrrrqlbbbbdk.kdSjjk.....',
    '..kqqrrrrrrqqlbbbbdk..kkkjk.....',
    '..kqqrrrrrqqqddddbddk....k......',
    '...kqqrrrqqqlddddbdk............',
    '....kqqqqqqkldkkkldk............',
    '.....kqqqqkkldk.klbk............',
    '......kkkkklddk.kdbdk...........',
    '..........klddk.kdbdk...........',
    '..........kldk...kldk...........',
    '..........kldk...kldk...........',
    '..........klbk...klbkk..........',
    '.........kddddk..kddddk.........',
    '.........kddddk..kddddk.........',
    '..........kkkk....kkkk..........',
  ]),
  e_wisp: S({'k': '#141440', 'p': '#5a6ae0', 'P': '#9aa8ff', 'q': '#3a3aa0', 'c': '#c8f0ff', 'w': '#ffffff'}, [
    '........................',
    '........................',
    '.........k..............',
    '........kqk.............',
    '..k.....kPk.....k.......',
    '.kqk....kPpk...kqk......',
    '.kqpk..kPPpqk.kPqk......',
    '..kPpk.kPpppkkPPqk......',
    '..kPppkkPppppPPppk......',
    '..kPpppkPqqqqqqppqk.....',
    '..kqppppqqqqqqqqpqk.....',
    '..kqpppqqqwwwwwqqpk.....',
    '...kPppqqwwcccccqpqk....',
    '...kqppqwwckcckccPqk....',
    '...kqppqwcckcckccPqk....',
    '....kPpqcccccccccPqk....',
    '....kqppcccckkcccqqk....',
    '....kqqppcccccccqqqk....',
    '.....kqqppcccccqqqk.....',
    '......kqqqqqqqqqqk......',
    '.......kqqqqqqqqk.......',
    '........kkkkkkkk........',
    '........................',
    '........................',
  ]),
  e_beetle: S({'k': '#18121a', 'r': '#8a7a6a', 'l': '#b8a890', 'd': '#5a4a40', 's': '#6e5e52', 'h': '#3e3448', 'H': '#6e6284', 'L': '#9a8eb0', 'y': '#ffb030'}, [
    '................................',
    '................................',
    '................................',
    '................................',
    '............................kk..',
    '...........................khhk.',
    '..........kkkkkkk...........kLk.',
    '.......kkklllllllkkk........kLHk',
    '.....kkllllrrrkrrrllkk..k...kLhh',
    '....klllrrrrrkrrrrrrrkkkhk..kLhh',
    '...kllkrrrrsrkrrrrrrrdkLhk..kLhk',
    '..kllrrkrrrrksrrsrrsdddkHk..kLhk',
    '.kllssrrkrsskrsrrrrdddLkHhk.kLhk',
    '.klrrrrrksrrkrrsrsdddLkHHHkkLLhk',
    '.klsrrskrsrrrkssssddLLkHHHhkLhhk',
    '.klrrrrkrsrrsrkrsrdLLkHHHhhhLhhk',
    '.klsrsrrrrrrrrkrrrdLHkHhhhhLLhk.',
    '.klrrrrrssrsrrrsrrdLHHHhhhhLhhk.',
    '.kdrrrsrrrrrrrrrrrdhHHHhLLhhhhhk',
    '.kddrrsrrrrsrrrrrrshhHHhLHyhhhhk',
    '..kdddddddddddddddddhhHhhhHhhhhk',
    '...kdddddddddddddddddhhhhhhhhhhk',
    '....kkhhkkkkkhhkkkkhHkhhhkhhhhkk',
    '....khhhk...khhk...khhkkk.kkkhhh',
    '....khhk....khk....khhhk.....kkh',
    '..kkhhk....kHhk.....khhkkk.....k',
    '.khhhhk....khhk......khhhhk.....',
    '.khhkk.....khhk......khhhhk.....',
    '..kk........kk........kkkk......',
    '................................',
    '................................',
    '................................',
  ]),
  boss_golem: S({'k': '#140f14', 'b': '#8a7e72', 'l': '#b6aa98', 'd': '#5a5048', 's': '#6e6458', 'B': '#5e564e', 'D': '#3c3632', 'g': '#5e8e3a', 'v': '#2a0838', 'V': '#9a48e0', 'W': '#f0c8ff'}, [
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '................................................................',
    '.............................kggkgggkkkk........................',
    '............................kgggggggglllk.......................',
    '...........................kllbgbbgbbbsbbk......................',
    '..........................kllbbbbbbbbbbbbdk.....................',
    '..........................klbbbbbbbbbbbbbdk.....................',
    '..........................klbbbbsbkkkkkkkdk.....................',
    '..........................klbbbbbbbkVWWVkbkkkkkkkk..............',
    '..........................klbbbbbbbskVVkbbsgggglllkk............',
    '.........kgggkkkk........kklbbbbbbbbbbbbbbggbsggbbblk...........',
    '........kggbggbbbk....kkklllsbsbbbbbbbbbbbbbbsbbbbbbbk..........',
    '.......kbbBBBBBBBBk.kkllllbbbbbbbbbbkdkkbsbbbbbbbbbbbdk.........',
    '......kbbBDBBBBBBDDklllbbbsbbbbbbsbbbbkbbbbbbbbbbbsbbdk.........',
    '.....kbbBBBBBBBBDDDllbbbbbbbbbbbbbbbbbbbbsbbbbbbbbsbbdk.........',
    '.....kbBBBDDBBBDDDldbbbsbbbsbbsbbbbbbVbbsbbbbbbbbbbbbdk.........',
    '.....kbBBBBBBBDDDllbdbbbbbbbbbbbbbbbbbVbbbbbbbbbbbsbsdk.........',
    '.....kbBBBBBBDDDllbbddbbbbbbbbbbsbbbsbbVbbsbbbbbsbbbbdk.........',
    '.....kDBBDDBBBDllbbbbbdbbsbVbbbbbbbbbbbbVbbbbbbbbbbbddk.........',
    '.....kDDBBBBBDDlbbbbbbbbbbbbVsddddVVdbbbVbbbbbbbsbbbddk.........',
    '......kDBBBBBDDlbbbbbbbbbbbbbVdddvvvvdbVbbbbbbbbbbbbdk..........',
    '.......kbBBBBDllbbbbbbbbbbbbbdVVvVWWVvVVbsbbbbbbbbbbdk..........',
    '.......kbBBBBDlbbbbbbbbbbbbbbdVvVWWWWVvbbbbbbbbbsbbbdk..........',
    '......kbbBDBBDlbsbbbbbbbbbbbbdVvWWWWWWvVbbbbbbbbbbbbbk..........',
    '......kbDBBBBDlbbsbbbbbbbbbbbdVvVWWWWVvbbbbbbsbbbbbbbdk.........',
    '......kbBDBBBDdbbbbbbbbbbsbbVVVvvVWWVvvVVVbbbbbbbbdbbdk.........',
    '......kbBBBBBDdbbbbbsbbbbbbVbdvvvvvvvvdbbVbbsbbsbbbdbdk.........',
    '......kbBDBBBBDlsbbbbsbbbVbbbdvvVvvvvVdbbbVbbbbbbbbddbk.........',
    '......kbBBBDBDDdbbbbbbbbVbsbsbdVvvvvvdVbbbbVbbbbbbbbbbdk........',
    '.....kbbBBBBBDDddbbbbbbbbbbbbbbdVddddlbbbbbsddbbbbsbsbdk........',
    '.....kbBBBBBBDkkddbbbbsbbbbbbbbbVbbbbbbbbbbdddbbsbbbbsdk........',
    '.....kbBBBBBBDk.kddbbbbbbbbbbbsbbbbbbbbbbbdddkdbbbbbbbbk........',
    '.....kbBBBBBBDk..kddsbbbdddbbbbbbbbbbbbbsbdddkdbbbbbbbbdk.......',
    '.....kbBDBBDBDk...klbbbbbbbddbbbsbbbbbbbbsdk..klbbbbsbbdk.......',
    '.....kbBBDBBDDk....klsbbbbbbbbbbbbsbsbbbbbbk..klbbbsbbbdk.......',
    '....kbbBBBBBDDk...kllbbssbsbbbbbbbbbbbbbbbbbk.kdbbbbsbbbk.......',
    '....kbBBBDBDDk...kllbsbbbbbbbbbbbbbbbbbsbbbbdkklbbbsbbbbbk......',
    '....kbBBBBBBBk...klbbbbbbbbbbbbbbbbbbbbbbbbbdk.klbbbbbbbbbk.....',
    '...kbbBBBBBBBDk..klbbbbbbbbbbbbbbbbsbbbsbbbbdkkllbbbbsbbbbbk....',
    '...kbBBDBBBBBDk..klbbbbsbbbbsbbbbbbbbbbbbbbbdkllbbbbddsbbbsdk...',
    '..kbbBBBBBBBBBDk.kdbbbbsbbbbbbbsbbbbbbbssbbddklbsbbdbbbbbbbdk...',
    '..kbBBBBBBBBBBDk.kddbbbsbbbbbbbbbbbsbssbsbbddklbbbbbbbbbbbbdk...',
    '..kDBBBBBBBBBDDk..kddddddddddddddbbbbbbsbbbdkklbbbbbbbbbbbbdk...',
    '..kDBBBBBBBBBDDk..kDdddddddddddddbbbbbbbbbbdkkdbbbsbbsbbsbddk...',
    '...kDDBBBBBDDDk...kbDDDDDDDDDkkkklbbbbbbbbbdkkddbsbbbbbbsdddk...',
    '...kDDDDDDDDDDk...kbBBBBDBBBDk..klbbsdbbbbbdk.kddbbbbbbbdddk....',
    '....kkDDDDDDkk....kbBBBBBBBBDk..klbbbddbbbbdk..kddddddddddk.....',
    '......kkkkkk......kbBBBBBBBBDk..klbbbbsdbbbdk...kddddddddk......',
    '..................kbBBBBBBBBDk..klbbbbbsbbbdk....kkkkkkkk.......',
    '................kkkbBBDDBBBBBk..klbbbbbbbbbbkkk.................',
    '...............kbbbbBBBBBBBBBBkkllbbbbbbbbbbbllk................',
    '..............kbbBBBBBBBBBBBBBDllsbbsbsbbsbbbbsdk...............',
    '..............kbBBBBBBBDBBBBBBDlbsbbbsbbbbbbbbbdk...............',
    '..............kbBBBBBBBBBBBBBBDlbbbbbbbbbbbbssbdk...............',
    '..............kDDBBBBBBBBBDBBDDdbbbbbbbsbbbbbbddk...............',
    '..............kDDDDDDDDDDDDDDDDdddddddddddddddddk...............',
    '...............kDDDDDDDDDDDDDDkkdddddddddddddddk................',
    '................kkkkkkkkkkkkkk..kkkkkkkkkkkkkkk.................',
    '................................................................',
  ]),
};
// @@EN_END

module.exports = {
  tiles: tiles,
  objects: objects,
  chars: chars,
  battlers: battlers,
  enemies: enemies,
};
