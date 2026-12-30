// 《晨灯物语》完整版追加美术（美术 A）：第 2~5 章 NPC 行走图、新地块、新物件
// 格式与 sprites.js 相同（docs/GDD.md 4.1），由引擎 mergeSpr 合并进 sprites.js。
// Sprite = { pal: { 'a':'#rrggbb', ... }, px: ['....', ...] }，'.' 为透明，每行长度一致。
// 纯数据模块：辅助函数只做字符串拼接/叠加，不依赖任何平台 API。
// 角色沿用 sprites.js 的「头部模板 + 身体模板 + 配件叠加」做法与字母约定：
//   k 描边 s 肤色 h 发色 g 发色暗部 c 衣服 d 衣服暗部 p 裤子 b 靴/腰带，其余为各角色附加色。
'use strict';

// ---------------------------------------------------------------------------
// 辅助函数（与 sprites.js 同款）
// ---------------------------------------------------------------------------
function S(pal, px) { return { pal: pal, px: px }; }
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
function swap(px, map) {
  return px.map(function (r) { return r.replace(/./g, function (c) { return map[c] !== undefined ? map[c] : c; }); });
}
function pad16(rows) { return rows.map(function (r) { return r === '' ? '................' : r; }); }
// 逐像素修改：fn(ch, x, y) 返回新字符
function mapPx(px, fn) {
  return px.map(function (r, y) { return r.split('').map(function (c, x) { return fn(c, x, y); }).join(''); });
}
function setPx(px, list) { // list: [[x, y, ch], ...]
  return mapPx(px, function (c, x, y) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === x && list[i][1] === y) return list[i][2];
    return c;
  });
}

// ---------------------------------------------------------------------------
// CHARS：头部模板（8~10 行，放在第 0 行起；帧1 整体下沉 1px）
// ---------------------------------------------------------------------------
var HEAD = {
  // 以下 4 个与 sprites.js 同形，保证新旧 NPC 头身比一致
  short: {
    down: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..kghhhhhhhhgk..',
      '..kkhhshhshhkk..', '...kssksskssk...', '...kssksskssk...', '....kssssssk....'],
    up: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..kghhhhhhhhgk..',
      '..kkhhhhhhhhkk..', '...khhhhhhhhk...', '...kghhhhhhgk...', '....kggggggk....'],
    left: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhgk..',
      '..kshhhhhhhhgkk.', '..kssksshhhhgk..', '..kssksshshhgk..', '...kssssshhgk...'],
  },
  long: {
    down: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..',
      '..khhsssssshhk..', '..khsskssksshk..', '..khsskssksshk..', '..khgssssssghk..',
      '..khk......khk..', '..kk........kk..'],
    up: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..',
      '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '..kghhhhhhhhgk..',
      '..kgghhhhhhggk..', '...kkkkkkkkkk...'],
    left: ['.....kkkkkk.....', '....khhhhhhk....', '...khhhhhhhhk...', '..khhhhhhhhhhk..',
      '..kshhhhhhhhhk..', '..kssksshhhhhk..', '..kssksshhhhgk..', '...kssssshhhgk..',
      '.......khhhggk..', '........kkkkk...'],
  },
  veil: {
    down: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kwvvvvvvvvwk..',
      '..kwhhhhhhhhwk..', '..kwsskssksswk..', '..kwsskssksswk..', '..kwwsssssswwk..',
      '..kwwk....kwwk..', '..kkk......kkk..'],
    up: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kwvvvvvvvvwk..',
      '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kgwwwwwwwwgk..',
      '..kggwwwwwwggk..', '...kkkkkkkkkk...'],
    left: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwwwk...', '..kvvvvvvwwwwk..',
      '..khhhhwwwwwgk..', '..ksskswwwwwgk..', '..ksskswwwwwgk..', '...ksssssswwgk..',
      '.......kwwwggk..', '........kkkkk...'],
  },
  bald: {
    down: ['.....kkkkkk.....', '....kssssssk....', '...ksssssswsk...', '..khsssssssshk..',
      '..khsssssssshk..', '..khsskssksshk..', '..khsskssksshk..', '...kssssssssk...'],
    up: ['.....kkkkkk.....', '....kssssssk....', '...kssssssssk...', '..khsssssssshk..',
      '..khhhhhhhhhhk..', '..khhhhhhhhhhk..', '...khhhhhhhhk...', '....kggggggk....'],
    left: ['.....kkkkkk.....', '....kssssssk....', '...ksswssssk....', '..kssssssshhk...',
      '..ksssssshhhk...', '..kssksshshhk...', '..kssksshhhgk...', '...kssssshggk...'],
  },
  // 水手：红色头巾（r 亮 R 暗），脑后打结
  bandana: {
    down: ['.....kkkkkk.....', '....krrrrrrk....', '...krrrrwrrrk...', '..kRrrrrrrrrRk..',
      '..kkRRRRRRRRkk..', '...kssksskssk...', '...kssksskssk...', '....kssssssk....'],
    up: ['.....kkkkkk.....', '....krrrrrrk....', '...krrrrrrrrk...', '..kRrrrrrrrrRk..',
      '..khRRRrrRRRhk..', '...khhkRRkhhk...', '...kghkrRkhgk...', '....kggkkggk....'],
    left: ['.....kkkkkk.....', '....krrrrrrk....', '...krrrrwrrrk...', '..krrrrrrrrrRkk.',
      '..ksRRRRRRRRRrRk', '..kssksshhhhgkRk', '..kssksshshhgk.k', '...kssssshhgk...'],
  },
  // 港务长：海军蓝三角帽（a 帽 y 金边），络腮胡（h）
  tricorn: {
    down: ['..kk........kk..', '.kaakkkkkkkkaak.', '.kaaaaaaaaaaaak.', '..kyaaaaaaaayk..',
      '..kkyyyaayyykk..', '..khsskssksshk..', '..khhsssssshhk..', '...khhhsshhhk...',
      '....khhhhhhk....', '.....kkkkkk.....'],
    up: ['..kk........kk..', '.kaakkkkkkkkaak.', '.kaaaaaaaaaaaak.', '.kyaaaaaaaaaayk.',
      '..kyyyyyyyyyyk..', '..khhhhhhhhhhk..', '...khhhhhhhhk...', '....kggggggk....'],
    left: ['...k.......kk...', '..kakkkkkkkaak..', '.kaaaaaaaaaaaak.', 'kyaaaaaaaaaayk..',
      '.kkyyyyyyyyyk...', '..kssksshhhhgk..', '..khhhhshhhhgk..', '...khhhhhhhgk...',
      '...khhhhk.......', '....kkkk........'],
  },
  // 沙漠男子：米色头巾（w 亮 v 暗）缠头并遮住口鼻，只露眼睛
  wrap: {
    down: ['.....kkkkkk.....', '....kwwwwwwk....', '...kvvwwwwwwk...', '..kwwvvvwwwwwk..',
      '..kvvvvvvvvvvk..', '..kwsskssksswk..', '..kwwwwwwwwwwk..', '...kvwwwwwwvk...'],
    up: ['.....kkkkkk.....', '....kwwwwwwk....', '...kwwwwwwvvk...', '..kwwwwwvvvwwk..',
      '..kwwvvvvwwwwk..', '..kvvwwwwwwwwk..', '..kvwwwwwwwwvk..', '...kvvvwwvvvk...',
      '.......kwk......', '.......kvk......', '........k.......'],
    left: ['.....kkkkkk.....', '....kwwwwwwk....', '...kvvwwwwwwk...', '..kwwvvvwwwwwk..',
      '..kvvvvvvvvvvk..', '..ksskswwwwwvkk.', '..kwwwwwwwwwvkwk', '...kvwwwwwwvkkvk',
      '.............kk.'],
  },
  // 商队长：宽檐沙色帽（a 帽 y 帽带），胡茬（g）
  widehat: {
    down: ['.....kkkkkk.....', '....kaaaaaak....', '....kyyyyyyk....', '.kkaaaaaaaaaakk.',
      'kaaaaaaaaaaaaaak', '.kkkhsksskshkkk.', '...khsssssshk...', '....kggggggk....'],
    up: ['.....kkkkkk.....', '....kaaaaaak....', '....kyyyyyyk....', '.kkaaaaaaaaaakk.',
      'kaaaaaaaaaaaaaak', '.kkkhhhhhhhhkkk.', '...khhhhhhhhk...', '....kggggggk....'],
    left: ['......kkkkkk....', '.....kaaaaaak...', '.....kyyyyyyk...', '..kkaaaaaaaaaakk',
      'kaaaaaaaaaaaaaak', '.kkskshhhhhkk...', '..kssssshhhgk...', '...kgggsshgk....'],
  },
  // 灰衣信徒：尖顶兜帽，兜帽里只有阴影（g），看不见脸
  cowl: {
    down: ['......kkk.......', '.....kccck......', '....kcccccck....', '...kcccccccck...',
      '..kccddddddcck..', '..kcdggggggdck..', '..kcdggggggdck..', '..kccdggggdcck..',
      '..kdccccccccdk..'],
    up: ['......kkk.......', '.....kccck......', '....kcccccck....', '...kcccccccck...',
      '..kcccccccccck..', '..kcccccccccck..', '..kdccccccccdk..', '..kddccccccddk..',
      '..kddddddddddk..'],
    left: ['......kkk.......', '.....kccck......', '....kcccccck....', '...kcccccccck...',
      '..kddcccccccck..', '..kgggdccccccdk.', '..kgggdccccccdk.', '..kggdcccccccdk.',
      '..kdcccccccccdk.'],
  },
  // 霜钟镇男子：皮兜帽（u 皮 v 暗）+ 白毛边（w）
  furhood: {
    down: ['.....kkkkkk.....', '....kuuuuuuk....', '...kuuuuuuuuk...', '..kuwwwwwwwwuk..',
      '..kwwsssssswwk..', '..kwsskssksswk..', '..kwsskssksswk..', '..kwwsssssswwk..',
      '...kwwwwwwwwk...'],
    up: ['.....kkkkkk.....', '....kuuuuuuk....', '...kuuuuuuuuk...', '..kuuuuuuuuuuk..',
      '..kuuuuuuuuuuk..', '..kuuuuuuuuuuk..', '..kvuuuuuuuuvk..', '..kwvvvvvvvvwk..',
      '...kwwwwwwwwk...'],
    left: ['.....kkkkkk.....', '....kuuuuuuk....', '...kuuuuuuuuk...', '..kwwwuuuuuuuk..',
      '..kssswuuuuuvk..', '..ksskswuuuuvk..', '..ksssswuuuuvk..', '...kwwwwuuuuvk..',
      '....kwwwwvvvk...'],
  },
  // 灯卫骑士：银盔（i 亮 I 暗），顶上一颗小星灯（y/Y）
  helm: {
    down: ['.......kk.......', '......kYyk......', '....kkkyykkk....', '...kiiiiiiiik...',
      '..kiiiiIiiiiik..', '..kIkkkkkkkkIk..', '..kiiiiIIiiiik..', '...kIiiiiiiIk...'],
    up: ['.......kk.......', '......kYyk......', '....kkkyykkk....', '...kiiiiiiiik...',
      '..kiiiiiiiiiik..', '..kiiiiiiiiiik..', '..kIiiiiiiiiIk..', '...kIIIIIIIIk...'],
    left: ['.......kk.......', '......kYyk......', '....kkkyykkk....', '...kiiiiiiiik...',
      '..kiiiiiiiiiik..', '..kIkkkiiiiiIk..', '..kiIiiiiiiiIk..', '...kIiiiiiiIk...'],
  },
  // 首座维斯塔：高耸的金色七芒星冠（y/Y，中央 r 宝石），长发（h）
  starcrown: {
    down: ['.......kk.......', '......kYYk......', '...k..kyyk..k...', '..kyk.kyrk.kyk..',
      '..kyykyyyykyyk..', '..kkyyyyyyyykk..', '..khsskssksshk..', '..khsskssksshk..',
      '..khgssssssghk..', '..khk......khk..', '..kk........kk..'],
    up: ['.......kk.......', '......kYYk......', '...k..kyyk..k...', '..kyk.kyyk.kyk..',
      '..kyykyyyykyyk..', '..kkyyyyyyyykk..', '..khhhhhhhhhhk..', '..kghhhhhhhhgk..',
      '..kgghhhhhhggk..', '..kgghhhhhhggk..', '...kkkkkkkkkk...'],
    left: ['.......kk.......', '......kYYk......', '...k..kyyk..k...', '..kyk.kyrk.kyk..',
      '..kyykyyyykyyk..', '..kkyyyyyyyykk..', '..kssksshhhhhk..', '..kssksshhhhgk..',
      '...kssssshhhgk..', '.......khhhggk..', '........kkkkk...'],
  },
};
// 胡子叠加（16 行坐标，帧1 随头部下沉）
var BEARD = {
  long: {
    down: ['', '', '', '', '', '', '..khhsssssshhk..', '..khhhhhhhhhhk..', '..khhhgggghhhk..',
      '...khhhhhhhhk...', '....khhhhhhk....', '.....khhhhk.....', '......kkkk......'],
    left: ['', '', '', '', '', '', '', '..khhhhhh.......', '..khhhhhhk......', '..kghhhhhk......',
      '...khhhhhk......', '....khhhhk......', '.....kkkk.......'],
  },
  short: {
    down: ['', '', '', '', '', '', '', '...khhgggghhk...', '....khhhhhhk....', '.....khhhhk.....', '......kkkk......'],
    left: ['', '', '', '', '', '', '', '..khhhhhk.......', '...khhhhk.......', '....kkkk........'],
  },
};

// ---------------------------------------------------------------------------
// CHARS：身体模板（8 行，放在第 8~15 行）。[帧0, 帧1]，帧1 第一行留空（下沉 1px）、摆臂、袍摆摆动
// ---------------------------------------------------------------------------
var BODY = {
  tunic: {
    down: [[
      '...kkcccccckk...', '..kdkcccccckdk..', '..kdkcccccckdk..', '..kskbbbbbbksk..',
      '...kkppppppkk...', '....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....',
    ], [
      '................', '...kkcccccckk...', '..kskcccccckdk..', '...kkcccccckdk..',
      '....kbbbbbbksk..', '....kppppppkk...', '....kppkkbbk....', '....kbbk.kk.....',
    ]],
    left: [[
      '.....kccccck....', '....kccddcck....', '....kccddcck....', '....kbbssbbk....',
      '.....kppppk.....', '.....kppppk.....', '....kbbbbbk.....', '....kkkkkkk.....',
    ], [
      '................', '.....kccccck....', '....kcddccck....', '...ksdcccccsk...',
      '....kbbbbbbk....', '....kppkkppk....', '...kbbk..kbbk...', '...kkk....kkk...',
    ]],
  },
  robe: {
    down: [[
      '...kkcccccckk...', '..kdkcccccckdk..', '..kdkcccccckdk..', '..kskccccccksk..',
      '...kcccccccck...', '...kccccccccck..', '...kddddddddddk.', '....kkkkkbbkkk..',
    ], [
      '................', '...kkcccccckk...', '..kskcccccckdk..', '...kkcccccckdk..',
      '...kcccccccksk..', '..kccccccccckk..', '.kddddddddddk...', '..kkkbbkkkkk....',
    ]],
    left: [[
      '.....kccccck....', '....kccddcck....', '....kccddcck....', '....kccsscck....',
      '....kcccccck....', '...kccccccck....', '...kdddddddk....', '..kbbkkkkkk.....',
    ], [
      '................', '.....kccccck....', '....kcddccck....', '...ksdccccccsk..',
      '....kcccccccck..', '....kccccccccck.', '.....kdddddddddk', '...kbbkkkkkkkk..',
    ]],
  },
  stout: {
    down: [[
      '..kkcccccccckk..', '.kdkcccccccckdk.', '.kdkcccccccckdk.', '.kskbbbbbbbbksk.',
      '..kkcccccccckk..', '...kppppppppk...', '...kbbbkkbbbk...', '...kkkkkkkkkk...',
    ], [
      '................', '..kkcccccccckk..', '.kskcccccccckdk.', '..kkcccccccckdk.',
      '..kkbbbbbbbbksk.', '...kcccccccckk..', '...kppppkbbbk...', '...kbbbk.kkk....',
    ]],
    left: [[
      '....kkccccckk...', '...kcccdddccck..', '...kcccdddccck..', '...kbbbsssbbbk..',
      '....kcccccccck..', '....kppppppk....', '...kbbbbbbk.....', '...kkkkkkkk.....',
    ], [
      '................', '....kkccccckk...', '...kccdddcccck..', '..ksdcccccccsk..',
      '...kbbbbbbbbk...', '...kppk..kppk...', '..kbbbk..kbbbk..', '..kkkkk..kkkkk..',
    ]],
  },
  // 斗篷（n 亮 N 暗，y 扣子）罩在衣服外
  cloak: {
    down: [[
      '..knnnkyyknnnk..', '.knnnnkcckknnnk.', '.kNNNkccccdkNNk.', '..kskddddddksk..',
      '...kccccccccck..', '....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....',
    ], [
      '................', '..knnnkyyknnnk..', '.kNsnkcccckknnk.', '..kkNkccccdkNNk.',
      '...kcddddddksk..', '...kcccccccckk..', '....kppkkbbk....', '....kbbk.kk.....',
    ]],
    up: [[
      '..knnnnnnnnnnk..', '.knnnnnnnnnnnnk.', '.knnnnnnnnnnnnk.', '.kNNNNNNNNNNNNk.',
      '...kccccccccck..', '....kppkkppk....', '....kbbkkbbk....', '....kkkkkkkk....',
    ], [
      '................', '..knnnnnnnnnnk..', '.knnnnnnnnnnnnk.', '.knnnnnnnnnnnNk.',
      '.kNNNNNNNNNNNk..', '...kcccccccckk..', '....kppkkbbk....', '....kbbk.kk.....',
    ]],
    left: [[
      '.....kynnnnk....', '....kcnnnnnnk...', '....kcnnnnnnnk..', '....kssNNNNNNk..',
      '.....kcccckkk...', '.....kppppk.....', '....kbbbbbk.....', '....kkkkkkk.....',
    ], [
      '................', '.....kynnnnk....', '....kcnnnnnnnk..', '...kscnnnnnnnnk.',
      '....kkcNNNNNNNk.', '....kcckkpkkkk..', '...kbbk..kbbk...', '...kkk....kkk...',
    ]],
  },
  // 水手：蓝白条纹短衫（c 白 m 蓝条），卷起的裤腿（q），赤脚（s）
  sailor: {
    down: [[
      '...kkcccccckk...', '..kckmmmmmmkck..', '..kskccccccksk..', '..kskbbbbbbksk..',
      '...kkppppppkk...', '....kqqkkqqk....', '....ksskkssk....', '....kkkkkkkk....',
    ], [
      '................', '...kkcccccckk...', '..kskmmmmmmkck..', '...kkcccccckck..',
      '....kbbbbbbksk..', '....kppppppkk...', '....kqqkkssk....', '....kssk.kk.....',
    ]],
    left: [[
      '.....kccccck....', '....kmmcmmmk....', '....kccsccck....', '....kbbssbbk....',
      '.....kppppk.....', '.....kqqqqk.....', '....ksssssk.....', '....kkkkkkk.....',
    ], [
      '................', '.....kccccck....', '....kmcmmmmk....', '...ksscccccsk...',
      '....kbbbbbbk....', '....kqqkkqqk....', '...kssk..kssk...', '...kkk....kkk...',
    ]],
  },
  // 首座：金白长袍拖地，不露脚（y 金色前襟）
  gown: {
    down: [[
      '...kkcyyyyckk...', '..kdkccyycckdk..', '..kdkccyycckdk..', '..kskccyyccksk..',
      '...kcccyyccck...', '..kccccyyccccck.', '..kddddyyddddddk', '..kkkkkkkkkkkkkk',
    ], [
      '................', '...kkcyyyyckk...', '..kskccyycckdk..', '...kkccyycckdk..',
      '...kcccyyccksk..', '.kccccyyccccck..', 'kddddddyyddddk..', 'kkkkkkkkkkkkkk..',
    ]],
    left: [[
      '.....kycccck....', '....kyccddck....', '....kyccddck....', '....kyccssck....',
      '....kycccccck...', '...kyccccccck...', '..kydddddddddk..', '.kkkkkkkkkkkkk..',
    ], [
      '................', '.....kycccck....', '....kycddcck....', '...ksyccccccsk..',
      '....kycccccccck.', '....kyccccccccck', '...kydddddddddk.', '..kkkkkkkkkkkk..',
    ]],
  },
};
BODY.tunic.up = BODY.tunic.down;
BODY.robe.up = BODY.robe.down;
BODY.stout.up = BODY.stout.down;
BODY.sailor.up = BODY.sailor.down;
BODY.gown.up = BODY.gown.down.map(function (f) { return f.map(function (r, i) { return i <= 1 ? r.replace(/y/g, 'c') : r.replace(/y/g, i >= 6 ? 'd' : 'c'); }); });
// 小孩身体（6 行，放在第 10~15 行）
var BODY_CHILD = {
  down: [[
    '....kkcccckk....', '...kdkcccckdk...', '...kskccccksk...', '....kkppppkk....', '.....kbkkbk.....', '.....kkkkkk.....',
  ], [
    '................', '....kkcccckk....', '...kskcccckdk...', '....kkppppksk...', '.....kpkkbk.....', '.....kbk.kk.....',
  ]],
  left: [[
    '.....kcccck.....', '....kccdcck.....', '....kcbsbck.....', '.....kpppk......', '.....kbbbbk.....', '.....kkkkkk.....',
  ], [
    '................', '.....kcccck.....', '...kscdccsk.....', '....kbbbbbk.....', '....kbkkbk......', '....kk..kk......',
  ]],
};
BODY_CHILD.up = BODY_CHILD.down;

// ---------------------------------------------------------------------------
// CHARS：配件（16 行坐标，'' 为空行）。单组 = 随帧下沉；[帧0, 帧1] = 按帧取用（手持物跟着摆臂）
// 叠加层次：back（身体后）→ 身体 → under（头部后）→ 头 → 胡子 → acc（最上层）
// ---------------------------------------------------------------------------
var LANTERN_DOWN = [[
  '', '', '', '', '', '', '', '', '', '', '',
  '............kk..', '...........kkkk.', '...........kLLk.', '...........kLlk.', '...........kkkk.',
], [
  '', '', '', '', '', '', '', '', '', '', '', '',
  '............kk..', '...........kkkk.', '...........kLLk.', '...........kkkk.',
]];
var LANTERN_LEFT = [[
  '', '', '', '', '', '', '', '', '', '', '', '',
  '.......k........', '......kkkk......', '......kLLk......', '......kLlk......',
], [
  '', '', '', '', '', '', '', '', '', '', '', '',
  '...k............', '..kkkk..........', '..kLLk..........', '..kLlk..........',
]];
var ACC = {
  // 提灯（L 灯罩 l 灯底）：老海德是亮的，灰衣信徒是灭的（调色板不同）
  lantern: {
    down: LANTERN_DOWN,
    up: LANTERN_DOWN.map(function (f) { return f.map(function (r) { return r.split('').reverse().join(''); }); }),
    left: LANTERN_LEFT,
  },
  // 学者怀里抱着书（a 封面 w 书页），领口星形徽章（y）
  book: {
    down: ['', '', '', '', '', '', '', '', '', '.......y........',
      '.....kkkkkk.....', '....skaaaaks....', '.....kwwwwk.....', '.....kkkkkk.....'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '', '', '...kkkk.........', '...kaaaks.......', '...kwwwk........', '...kkkk.........'],
  },
  badge: { down: [], up: [], left: ['', '', '', '', '', '', '', '', '', '.....y..........'] },
  // 单片眼镜（m 镜片反光 y 金链）
  monocle: {
    down: ['', '', '', '', '', '.........my.....', '..........y.....'],
    up: [],
    left: ['', '', '', '', '', '....ym..........', '....y...........'],
  },
  // 金纽扣（双排）
  buttons: {
    down: ['', '', '', '', '', '', '', '', '', '......y..y......', '', '......y..y......'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '', '....y...........', '', '.....y..........'],
  },
  // 腰间红布带（沙漠男子）
  sash: {
    down: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '.........bk.....'],
    up: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '......kb........'],
    left: ['', '', '', '', '', '', '', '', '', '', '', '', '.....bbbbbb.....', '..........bk....'],
  },
  // 修士腰绳 + 一串小铃铛（y）
  bells: {
    down: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '.....y.y.y......'],
    up: ['', '', '', '', '', '', '', '', '', '', '', '', '....bbbbbbbb....', '......y.y.y.....'],
    left: ['', '', '', '', '', '', '', '', '', '', '', '', '.....bbbbbb.....', '.....y.y........'],
  },
  // 白色毛绒围巾
  scarf: {
    down: ['', '', '', '', '', '', '', '', '....kwwwwwwk....', '.....kwwwwk.....', '.........kwk....', '..........k.....'],
    up: ['', '', '', '', '', '', '', '', '....kwwwwwwk....'],
    left: ['', '', '', '', '', '', '', '', '....kwwwwwk.....', '.....kwwwwkk....', '.........kwk....', '..........k.....'],
  },
  // 皮围裙（u）
  apron: {
    down: ['', '', '', '', '', '', '', '', '....kuk..kuk....', '....kuuuuuuk....', '...kuuuuuuuuk...',
      '...kuuuuuuuuk...', '...kuuuuuuuuk...', '....kuuuuuuk....'],
    up: ['', '', '', '', '', '', '', '', '', '', '', '...kkkkkkkkkk...'],
    left: ['', '', '', '', '', '', '', '', '', '...kuuk.........', '..kuuuk.........', '..kuuuk.........', '..kuuuk.........', '...kkk..........'],
  },
  // 白色披风（w 亮 v 暗）：正面在身后、背面盖住身体
  cape_back: {
    down: ['', '', '', '', '', '', '', '', '..kwwwwwwwwwwk..', '.kwwwwwwwwwwwwk.', '.kwwwwwwwwwwwwk.',
      '.kwwwwwwwwwwwwk.', '.kvwwwwwwwwwwvk.', '..kvvvvvvvvvvk..', '...kkkkkkkkkk...'],
    up: [],
    left: ['', '', '', '', '', '', '', '', '.........kwk....', '........kwwwk...', '........kwwwwk..',
      '........kwwwwk..', '........kwwwwwk.', '........kvvvvvk.', '.........kkkkk..'],
  },
  cape_front: {
    down: [], left: [],
    up: ['', '', '', '', '', '', '', '', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..',
      '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kvvvvvvvvvvk..', '...kkkkkkkkkk...'],
  },
  // 鼓鼓的行囊（q 布 Q 暗 r 铺盖卷 y 扣）
  pack_back: {
    down: ['', '', '', '', '', '', '.kkkkkkkkkkkkkk.', 'krrrrrrrrrrrrrrk', 'kqqqqqqqqqqqqqqk', 'kqqqqqqqqqqqqqqk',
      'kqqqqqqqqqqqqqqk', 'kQQQQQQQQQQQQQQk', '.kkkkkkkkkkkkkk.'],
    up: [],
    left: ['', '', '', '', '', '', '', '..........krrk..', '.........kqqqqk.', '.........kqqqqk.',
      '.........kqQqqk.', '.........kqqqqk.', '.........kQQQQk.', '..........kkkk..'],
  },
  pack_front: {
    down: [], left: [],
    up: ['', '', '', '', '', '', '....kkkkkkkk....', '...krrrrrrrrk...', '...kkkkkkkkkk...',
      '...kQQQQQQQQk...', '...kqQQQQQQqk...', '...kqqqQQqqqk...', '...kqqqqqqqqk...', '...kQQQQQQQQk...', '....kkkkkkkk....'],
  },
  // 行囊背带（正面）
  straps: { down: ['', '', '', '', '', '', '', '', '....Q......Q....', '....Q......Q....', '....Q......Q....'], up: [], left: [] },
  // 首座的长杖（t 杖身，顶端金色星 y/Y）
  star_staff: {
    down: [[
      '', '', '', '.............k..', '............kYk.', '...........kYyYk', '............kYk.', '.............t..',
      '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............t..', '.............k..',
    ], [
      '', '', '', '', '.............k..', '............kYk.', '...........kYyYk', '............kYk.',
      '.............t..', '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............k..',
    ]],
    up: [[
      '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............', '..t.............',
      '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..t.............', '..k.............',
    ], [
      '', '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............',
      '..t.............', '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..k.............',
    ]],
    left: [[
      '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............', '..t.............',
      '..t.............', '..t.............', '..t.............', '..tks...........', '..t.............', '..t.............', '..k.............',
    ], [
      '', '', '', '', '..k.............', '.kYk............', 'kYyYk...........', '.kYk............',
      '..t.............', '..t.............', '..t.............', '..t.............', '..tks...........', '..t.............', '..k.............',
    ]],
  },
  // 长老弯头木杖（t）
  crook: {
    down: [[
      '', '', '', '', '...........kkk..', '..........kttk..', '..........kk.tk.', '.............tk.',
      '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............t..', '.............k..',
    ], [
      '', '', '', '', '', '...........kkk..', '..........kttk..', '..........kk.tk.',
      '.............tk.', '.............t..', '.............t..', '.............t..', '............ksk.', '.............t..', '.............k..',
    ]],
    up: [[
      '', '', '', '', '..kkk...........', '..kttk..........', '.kt.kk..........', '.kt.............',
      '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..t.............', '..k.............',
    ], [
      '', '', '', '', '', '..kkk...........', '..kttk..........', '.kt.kk..........',
      '.kt.............', '..t.............', '..t.............', '..t.............', '.ksk............', '..t.............', '..k.............',
    ]],
    left: [[
      '', '', '', '', '.kkk............', 'kttk............', 'kt.kk...........', 'kt..............',
      '.t..............', '.t..............', '.t..............', '.tks............', '.t..............', '.t..............', '.k..............',
    ], [
      '', '', '', '', '', '.kkk............', 'kttk............', 'kt.kk...........',
      'kt..............', '.t..............', '.t..............', '.t..............', '.tks............', '.t..............', '.k..............',
    ]],
  },
  // 积灰的铁冠（i 亮 I 暗，x 黑色星核）——洛温揭面后仍戴着
  iron_crown: {
    down: ['...k.kk..kk.k...', '...kikxkkxkik...', '...kiiiIIiiiik..'],
    up: ['...k.kk..kk.k...', '...kikIkkIkik...', '...kiiiIIiiiik..'],
    left: ['...k.kk..kk.k...', '...kxkikkikik...', '...kiiiIIiiiik..'],
  },
};
// 身体部位的手（行 10 以下的 s）换色：手套 / 绷带
function handsTo(ch) {
  return function (px) { return mapPx(px, function (c, x, y) { return y >= 10 && c === 's' ? ch : c; }); };
}
// 手腕上方一格变成金镯
function bracelets(px) {
  return mapPx(px, function (c, x, y) {
    if (y < 9 || (c !== 'd' && c !== 'c')) return c;
    return px[y + 1] && px[y + 1][x] === 's' ? 'y' : c;
  });
}

function makeChar(pal, o) {
  var out = {};
  ['down', 'up', 'left'].forEach(function (dir) {
    var frames = [];
    for (var f = 0; f < 2; f++) {
      var child = o.body === 'child';
      var hunch = o.hunch ? 1 : 0;
      var hy = (child ? 2 : 0) + f + hunch;
      var hx = o.hunch && dir === 'left' ? -1 : 0;
      var px = blank(16, 16);
      var accAt = function (a) {
        var v = ACC[a][dir];
        if (!v || !v.length) return;
        if (Array.isArray(v[0])) px = over(px, pad16(v[f]), 0, child ? 2 : 0);
        else px = over(px, pad16(v), 0, f + (child ? 2 : 0));
      };
      (o.back || []).forEach(accAt);
      var body = child ? BODY_CHILD : BODY[o.body];
      px = over(px, body[dir][f], 0, child ? 10 : 8);
      (o.under || []).forEach(accAt);
      var head = HEAD[o.head];
      px = over(px, head[dir] || head.down, hx, hy);
      if (o.beard && BEARD[o.beard][dir]) px = over(px, BEARD[o.beard][dir], hx, hy);
      (o.acc || []).forEach(accAt);
      if (o.headAcc) o.headAcc.forEach(function (a) { px = over(px, pad16(ACC[a][dir]), hx, hy); });
      (o.post || []).forEach(function (fn) { px = fn(px, dir, f, hy); });
      frames.push(S(pal, px));
    }
    out[dir] = frames;
  });
  return out;
}
// 驼背：背后（朝左时在右侧）补一块隆起
function hump(px, dir, f) {
  if (dir !== 'left') return px;
  return over(px, pad16(['', '', '', '', '', '', '', '', '..........kk....', '..........ddk...', '..........ddk...']), 0, f);
}

var K = '#24182a';      // 统一描边色（与 sprites.js 一致）
var SKIN = '#f6c79a';
var SKIN_TAN = '#d89a6a'; // 沙漠居民
var chars = {
  // ---- 第 2 章 潮鸣港 ----
  sailor: makeChar({ k: K, s: SKIN, h: '#5a3a20', g: '#962018', r: '#d83a2a', R: '#962018', w: '#f4f4f4',
    c: '#f4f4f4', m: '#3a5ab0', p: '#d8c8a0', q: '#f4f4f4', b: '#5a3a20' },
  { head: 'bandana', body: 'sailor' }),
  scholar: makeChar({ k: K, s: SKIN, h: '#2a2236', g: '#16121e', c: '#34408a', d: '#222a5e', b: '#1a1a3a',
    y: '#f0c850', a: '#a03a3a', w: '#f4ecd8' },
  { head: 'short', body: 'robe', acc: ['book', 'badge'] }),
  severin: makeChar({ k: K, s: SKIN, h: '#dcdce4', g: '#a0a0b0', w: '#ffe8d0', c: '#2e6a4a', d: '#1c4430', b: '#3a2a1a',
    m: '#c8f0ff', y: '#f0c850' },
  { head: 'bald', beard: 'long', body: 'robe', hunch: true, headAcc: ['monocle'], post: [hump] }),
  captain: makeChar({ k: K, s: SKIN, a: '#1e2850', y: '#e8c040', h: '#4a2e1a', g: '#2e1c10', c: '#26346a', d: '#161e44',
    p: '#e8e4d8', b: '#1a1420' },
  { head: 'tricorn', body: 'stout', acc: ['buttons'] }),
  lightkeeper: makeChar({ k: K, s: SKIN, h: '#f2f2f6', g: '#b0b4c4', c: '#d8a820', d: '#94701a', b: '#5a3a20',
    L: '#fffbe0', l: '#ff9a30' },
  { head: 'short', beard: 'long', body: 'robe', acc: ['lantern'] }),

  // ---- 第 3 章 萨鲁姆绿洲 ----
  desert_m: makeChar({ k: K, s: SKIN_TAN, w: '#ece0c4', v: '#b8a684', c: '#c89a48', d: '#8e6a2c', b: '#c8302a' },
    { head: 'wrap', body: 'robe', acc: ['sash'] }),
  desert_f: makeChar({ k: K, s: SKIN_TAN, w: '#f08a30', v: '#f0c850', h: '#2e1c12', g: '#b8601c',
    c: '#3a3a90', d: '#22225e', b: '#2a1a12', y: '#f8d040' },
  { head: 'veil', body: 'robe', post: [bracelets] }),
  desert_elder: makeChar({ k: K, s: '#c48a5c', w: '#f4f0e6', v: '#d4ccbc', h: '#9a9a9a', g: '#c8c0b0',
    c: '#f4f0e6', d: '#c8c0b0', b: '#6a4a30', t: '#9a6a38' },
  { head: 'veil', body: 'robe', hunch: true, acc: ['crook'], post: [hump] }),
  caravan: makeChar({ k: K, s: SKIN_TAN, a: '#dcc488', y: '#5a3820', h: '#3a2412', g: '#5a3820',
    n: '#5a3820', N: '#3a2412', c: '#dcc488', d: '#a8884e', p: '#3a2412', b: K,
    q: '#8a9a6a', Q: '#5e6c44', r: '#a8402e' },
  { head: 'widehat', body: 'cloak', back: ['pack_back'], under: ['pack_front'], acc: ['straps'] }),
  greyrobe: makeChar({ k: '#1a1820', s: '#a8a4ac', c: '#7e7a86', d: '#56525e', g: '#1a1820', b: '#3a3640',
    L: '#c4c0bc', l: '#9a968f' },
  { head: 'cowl', body: 'robe', acc: ['lantern'] }),

  // ---- 第 4 章 霜钟镇 / 霜冠修院 ----
  snow_m: makeChar({ k: K, s: SKIN, u: '#8a5a34', v: '#5e3a20', w: '#f2ece0', c: '#8a5a34', d: '#5e3a20',
    p: '#4a3a30', b: '#2e2018', m: '#c84a3a' },
  { head: 'furhood', body: 'stout', post: [handsTo('m')] }),
  snow_f: makeChar({ k: K, s: SKIN, h: '#7a4a28', g: '#4a3228', r: '#f07a7a', w: '#f8f6f2',
    n: '#c8343a', N: '#8a2028', y: '#f8f6f2', c: '#6a4a3a', d: '#4a3228', p: '#4a3228', b: '#4a3228' },
  {
    head: 'long', body: 'cloak', acc: ['scarf'],
    post: [function (px, dir, f, hy) { // 冻红的脸颊
      return dir === 'down' ? setPx(px, [[5, 7 + hy, 'r'], [10, 7 + hy, 'r']]) : dir === 'left' ? setPx(px, [[6, 7 + hy, 'r']]) : px;
    }],
  }),
  bellringer: makeChar({ k: K, s: SKIN, h: '#d8a478', g: '#b88458', w: '#ffe8d0', c: '#4e6a72', d: '#34484e',
    p: '#4a3a30', b: K, u: '#6a4428', W: '#ffe8d0' },
  { head: 'bald', body: 'stout', acc: ['apron'], post: [handsTo('W')] }),
  monk: makeChar({ k: K, s: SKIN, h: '#c0c0c8', g: '#8a8a96', w: '#ffe8d0', c: '#cac6c0', d: '#8e8a86', b: '#8a6a40', y: '#f0c850' },
    { head: 'bald', body: 'robe', acc: ['bells'] }),
  knight: makeChar({ k: K, s: SKIN, i: '#dce0ec', I: '#8a90a8', y: '#f8d860', Y: '#fffbe0',
    c: '#c4ccdc', d: '#7e86a0', p: '#7e86a0', b: '#4a5068', w: '#f6f6fa', v: '#c0c4d4' },
  { head: 'helm', body: 'tunic', back: ['cape_back'], under: ['cape_front'], post: [handsTo('d')] }),

  // ---- 第 5 章 星冠城 ----
  high_keeper: makeChar({ k: K, s: SKIN, h: '#f2e6c0', g: '#c8b888', y: '#e8b838', Y: '#fff4c0', r: '#e04a5a',
    c: '#f8f4ea', d: '#d4c8a8', t: '#a07828' },
  { head: 'starcrown', body: 'gown', acc: ['star_staff'] }),
  lowen: makeChar({ k: '#0e0a14', s: SKIN, h: '#d4d4dc', g: '#9a9aac', c: '#2c2438', d: '#1a1424', b: '#0e0a14',
    i: '#7c7870', I: '#4e4a4c', x: '#6a3a9a', r: '#c8606a' },
  {
    head: 'long', body: 'robe', headAcc: ['iron_crown'],
    post: [function (px, dir, f, hy) { // 左脸颊的星纹烫伤
      if (dir === 'down') return setPx(px, [[10, 7 + hy, 'r'], [11, 6 + hy, 'r']]);
      if (dir === 'left') return setPx(px, [[4, 7 + hy, 'r'], [5, 6 + hy, 'r']]);
      return px;
    }],
  }),
  young_lowen: makeChar({ k: K, s: SKIN, h: '#a8482a', g: '#6e2a18', c: '#f6f6f2', d: '#c8ccdc', p: '#e8e8f0', b: SKIN, y: '#f0c850' },
    {
      head: 'short', body: 'child',
      post: [function (px, dir, f) { // 灯童袍的金色领口
        return dir === 'up' ? px : setPx(px, dir === 'down' ? [[7, 10 + f, 'y'], [8, 10 + f, 'y']] : [[6, 10 + f, 'y']]);
      }],
    }),
};

// ---------------------------------------------------------------------------
// TILES 16x16（不透明）
// ---------------------------------------------------------------------------
// M 壁画墙：砂岩墙面刻着星辰坠落、人们仰望的壁画，刻线填着褪色的金（g/G）
var P_MURAL = { l: '#ecd09a', s: '#d2aa6c', S: '#ac844e', o: '#6a4426', g: '#b8963e', G: '#e4c468' };
var MURAL = [
  'llllllllllllllll',
  'sGsSsGsSsGsSsGsS',
  'SSSSSSSSSSSSSSSS',
  'oooooooooooooooo',
  'sssssssssssssGss',
  'ssssssssssssGGGs',
  'sssssssssssssGss',
  'ssssssssssssgsss',
  'sssssssssssgssss',
  'ssossssssSgssoss',
  'sooossssgGssooos',
  'ssosssSGGGSssoss',
  'sososoooooososos',
  'oooooooooooooooo',
  'SlSSSlSSSlSSSlSS',
  'oooooooooooooooo',
];
// e 墨池：浓稠的紫黑墨水，表面一抹紫光反光
var P_INK = { k: '#0e0814', a: '#1c1028', b: '#2a1a3c', p: '#6a3a9a', P: '#c090f0' };
var INK_POOL = [
  'aaaaaaaaaaaaaaaa',
  'aaaabbbbaaaaaaaa',
  'aaabbaabbaaaaaaa',
  'aaaaaaaaaaaaaakk',
  'aaaaaaaaaaaaaaaa',
  'aaPpaaaaaaaaaaaa',
  'aaapPpbaaaaaaaaa',
  'aaaaabbaaaaaaaaa',
  'kaaaaaaaaaabbbba',
  'aaaaaaaaaabbaabb',
  'aaaaaaaaaaaaaaaa',
  'aaaaaaaaaaaaapaa',
  'aakkaaaaaaaapPpa',
  'aaaaaaaaaaaaapaa',
  'aaaaabbbbaaaaaaa',
  'aaaabbaabbaaaaaa',
];
// Z 星纹地板：深蓝石板，中央嵌发光的金色七芒星（程序生成星形，保证 7 个角对称）
var P_STARF = { k: '#0c1230', b: '#1e2a5a', B: '#18224c', l: '#33427e', o: '#8a6a2a', y: '#e8c050', Y: '#fff0a8' };
var STAR_FLOOR = (function () {
  var R = 5.9, r = 2.3, cx = 7.5, cy = 7.7, poly = [];
  for (var i = 0; i < 14; i++) {
    var ang = -Math.PI / 2 + i * Math.PI / 7, rad = i % 2 ? r : R;
    poly.push([cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]);
  }
  function inside(x, y) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  var rows = [];
  for (var y = 0; y < 16; y++) {
    var s = '';
    for (var x = 0; x < 16; x++) {
      var ch;
      if (x === 15 || y === 15) ch = 'k';
      else if (x === 0 || y === 0) ch = 'l';
      else if (inside(x + 0.5, y + 0.5)) {
        var d = Math.sqrt((x + 0.5 - cx) * (x + 0.5 - cx) + (y + 0.5 - cy) * (y + 0.5 - cy));
        ch = d < 1.3 ? 'Y' : 'y';
      } else {
        // 星形外缘一圈暗金描边
        var edge = inside(x + 1.5, y + 0.5) || inside(x - 0.5, y + 0.5) || inside(x + 0.5, y + 1.5) || inside(x + 0.5, y - 0.5);
        ch = edge ? 'o' : ((x * 7 + y * 3) % 11 === 0 ? 'B' : 'b');
        if (edge && (x + y) % 2) ch = 'b'; // 外缘只留一半暗金点，避免星形发糊
      }
      s += ch;
    }
    rows.push(s);
  }
  return rows;
})();

var tiles = {
  mural: S(P_MURAL, MURAL),
  star_floor: S(P_STARF, STAR_FLOOR),
  ink_pool: S(P_INK, INK_POOL),
};

// ---------------------------------------------------------------------------
// OBJECTS 16x16（可透明）
// ---------------------------------------------------------------------------
// 石化的人：灰白粗糙石像，双手护在脸前、身体后仰的惊恐姿势，脚边一点灰
var P_STONEP = { o: '#34323a', l: '#dcd8d0', s: '#b4b0a8', S: '#86827c', d: '#5a5650', a: '#9e9a94' };
var STONE_PERSON = [
  '.......oooo.....',
  '..oo..olsssoo...',
  '.olso.lsdsdSo...',
  '.olsooosssSSo.oo',
  '..oslsooSdSo.osl',
  '...oSso.oSSoosSo',
  '....oSsolssosSo.',
  '.....oSlssSsSo..',
  '......olsssSo...',
  '......olsSsSo...',
  '.....olssSSSo...',
  '.....olsSoSSo...',
  '....olsSo.oSSo..',
  '....olSo..oSdo..',
  '..aaoSSoa.oSSoa.',
  '.aaaooooaaaoooaa',
];
// 黑色星核：拳头大的黑晶，表面紫色裂纹在发光
var P_BCORE = { o: '#08060c', k: '#1c1626', K: '#3a3050', p: '#9a50e0', P: '#e8c0ff', g: '#4a2a70' };
var BLACK_CORE = [
  '................',
  '................',
  '.......g........',
  '.......oo.......',
  '......oKko......',
  '.....oKkPko..g..',
  '....oKkkpkko....',
  '....oKkpkkko....',
  '...oKkkpkkkko...',
  '...oKkkkpPkko...',
  '.g.okKkkkpkko...',
  '....okkkpkkko...',
  '.....okpkkko....',
  '......okkko.....',
  '.....gooooog....',
  '................',
];
// 篝火：交叉的木柴 + 橙黄火苗（campfire / campfire2 两帧，引擎暂时只用第 1 帧）
var P_FIRE = { o: '#2a1a10', w: '#9a6436', W: '#5e3a1e', r: '#d8401e', f: '#f8902a', y: '#ffe070', Y: '#fffbe0', a: '#7a7680', A: '#4e4a54' };
var CAMPFIRE = [
  '................',
  '................',
  '.......r........',
  '.......rr.......',
  '......rfr...r...',
  '......rfyr.rr...',
  '.....rffyrrfr...',
  '.....rfyyffyr...',
  '....rffyYyyfr...',
  '....rfyYYYyfr...',
  '..oorffyYyyfroo.',
  '.owwWrrffffrWwwo',
  '.oWwwwWrrrWwwWo.',
  'aAoWWwwwwwwWWoAa',
  '.aAoooWWWWoooAa.',
  '..aAa......aAa..',
];
var CAMPFIRE2 = [
  '................',
  '................',
  '........r.......',
  '.......rr..r....',
  '.......rfr.r....',
  '......ryfrrfr...',
  '.....rryffrfr...',
  '.....rfyyfyfr...',
  '....rffyyYyfr...',
  '....rfyYYYyffr..',
  '..oorfyyYyyfroo.',
  '.owwWrrffffrWwwo',
  '.oWwwwWrrrWwwWo.',
  'aAoWWwwwwwwWWoAa',
  '.aAoooWWWWoooAa.',
  '..aAa......aAa..',
];

// ---------------------------------------------------------------------------
// 建筑门头招牌（16x16，透明背景，画在门正上方的墙面格上）
// 统一底板：两根短链 + 深色描边木板，光源左上（h 亮边 / b 木面 / B 暗边）。
// 图标叠加在木板中央，每个图标只额外用 3 种颜色。
// ---------------------------------------------------------------------------
var P_SIGNB = { o: '#3a2412', h: '#e8bc78', b: '#b07a44', B: '#74461f', S: '#a4a4b4' };
var SIGN_BOARD = [
  '...S........S...',
  '..S.S......S.S..',
  '.oooooooooooooo.',
  '.ohhhhhhhhhhhbo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.ohbbbbbbbbbbBo.',
  '.obBBBBBBBBBBBo.',
  '.oooooooooooooo.',
];
function signPal(extra) { var p = {}, k; for (k in P_SIGNB) p[k] = P_SIGNB[k]; for (k in extra) p[k] = extra[k]; return p; }
// 旅店：冒泡沫的啤酒杯
var ICON_INN = [
  '...w.w....',
  '.wwwwwww..',
  'owwwwwwo..',
  'oyyyyyYooo',
  'owyyyyYo.o',
  'owyyyyYo.o',
  'owyyyyYo.o',
  'oyyyyyYooo',
  'oYYYYYYo..',
  '.oooooo...',
];
// 教堂：金色十字架
var ICON_CHURCH = [
  '...oooo...',
  '...owyo...',
  'oooowyoooo',
  'owwwwyyyyo',
  'oyyyyyYYYo',
  'ooooyYoooo',
  '...oyYo...',
  '...oyYo...',
  '...oyYo...',
  '...oooo...',
];
// 武器防具店：白十字蓝盾在后，剑斜挎在前（剑尖右上、金色护手、剑柄左下）。整张手绘，底板同 SIGN_BOARD
var SIGN_ARMS_PX = [
  '...S........S...',
  '..S.S......S.S..',
  '.oooooooooooooo.',
  '.ohhhhhhhhhhowo.',
  '.oooooooobbowvo.',
  '.oovvvvvobowvoo.',
  '.oovrwrvoowvoBo.',
  '.oovwwwvowvobBo.',
  '.oovrwrowvobbBo.',
  '.oovrrowvobbbBo.',
  '.ohohowvobbbbBo.',
  '.ohbohobbbbbbBo.',
  '.ohoBohobbbbbBo.',
  '.ooBobbbbbbbbBo.',
  '.ohoBBBBBBBBBBo.',
  '.oooooooooooooo.',
];
// 道具店：红色药水瓶 + 软木塞
var ICON_ITEMS = [
  '...oooo...',
  '...ohbo...',
  '...obBo...',
  '..oowwoo..',
  '...owro...',
  '..owrrRo..',
  '.owrrrrRo.',
  '.orwrrrRo.',
  '.orrrrRRo.',
  '..oRRRRo..',
  '...oooo...',
];
var SIGN_INN = S(signPal({ w: '#fff8e4', y: '#f0b02c', Y: '#b06a18' }), over(SIGN_BOARD, ICON_INN, 3, 4));
var SIGN_CHURCH = S(signPal({ w: '#fff6b8', y: '#f4cc30', Y: '#b07c14' }), over(SIGN_BOARD, ICON_CHURCH, 3, 4));
var SIGN_ARMS = S(signPal({ w: '#eef2f8', v: '#8c94ac', r: '#3a5cb0' }), SIGN_ARMS_PX);
var SIGN_ITEMS = S(signPal({ w: '#ffffff', r: '#e83040', R: '#982030' }), over(SIGN_BOARD, ICON_ITEMS, 3, 3));

var objects = {
  stone_person: S(P_STONEP, STONE_PERSON),
  black_core: S(P_BCORE, BLACK_CORE),
  campfire: S(P_FIRE, CAMPFIRE),
  campfire2: S(P_FIRE, CAMPFIRE2),
  sign_inn: SIGN_INN,
  sign_church: SIGN_CHURCH,
  sign_arms: SIGN_ARMS,
  sign_items: SIGN_ITEMS,
};

module.exports = { tiles: tiles, objects: objects, chars: chars, battlers: {} };
