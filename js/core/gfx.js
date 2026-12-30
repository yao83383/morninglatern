// 像素精灵缓存、文字、窗口绘制
const SPR = require('../data/sprites.js');
// 各章追加的像素图（可选）
function mergeSpr(X) {
  for (const cat in X) SPR[cat] = Object.assign(SPR[cat] || {}, X[cat]);
}
try {
  mergeSpr(require('../data/sprites_ch.js'));
} catch (e) {}
try {
  mergeSpr(require('../data/sprites_en.js'));
} catch (e) {}
try {
  mergeSpr(require('../data/sprites_mascot.js'));
} catch (e) {}

const cache = {};
const warned = {};

function newCanvas(w, h) {
  const c = wx.createCanvas();
  c.width = w;
  c.height = h;
  return c;
}

function build(sp, flip, solid) {
  if (!sp || !sp.px || !sp.px.length) return null;
  const h = sp.px.length;
  let w = 0;
  sp.px.forEach((r) => (w = Math.max(w, r.length)));
  const c = newCanvas(w, h);
  const x = c.getContext('2d');
  const pal = sp.pal || {};
  for (let j = 0; j < h; j++) {
    const row = sp.px[j];
    let i = 0;
    while (i < row.length) {
      const ch = row[i];
      const col = pal[ch];
      if (ch === '.' || ch === ' ' || !col) {
        i++;
        continue;
      }
      let k = i + 1;
      while (k < row.length && row[k] === ch) k++;
      x.fillStyle = solid || col;
      if (flip) x.fillRect(w - k, j, k - i, 1);
      else x.fillRect(i, j, k - i, 1);
      i = k;
    }
  }
  return c;
}

function missing(key, w, h) {
  if (!warned[key]) {
    warned[key] = true;
    console.warn('[gfx] missing sprite', key);
  }
  const k = 'missing_' + w + 'x' + h;
  if (!cache[k]) {
    const c = newCanvas(w, h);
    const x = c.getContext('2d');
    x.fillStyle = '#ff00ff';
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#000';
    x.fillRect(0, 0, w / 2, h / 2);
    x.fillRect(w / 2, h / 2, w / 2, h / 2);
    cache[k] = c;
  }
  return cache[k];
}

function get(key, sp, flip, solid, mw, mh) {
  const ck = key + (flip ? '|f' : '') + (solid ? '|' + solid : '');
  if (cache[ck] !== undefined) return cache[ck] || missing(key, mw, mh);
  cache[ck] = build(sp, flip, solid);
  return cache[ck] || missing(key, mw, mh);
}

const G = {
  newCanvas,
  tile(key) {
    return get('t:' + key, SPR.tiles && SPR.tiles[key], false, null, 16, 16);
  },
  obj(key) {
    return get('o:' + key, SPR.objects && SPR.objects[key], false, null, 16, 16);
  },
  char(key, dir, frame) {
    const c = SPR.chars && SPR.chars[key];
    const d = dir === 'right' ? 'left' : dir;
    const frames = c && (c[d] || c.down);
    const sp = frames && (frames[frame % frames.length] || frames[0]);
    return get('c:' + key + ':' + d + ':' + frame, sp, dir === 'right', null, 16, 16);
  },
  battler(key, pose, solid) {
    const b = SPR.battlers && SPR.battlers[key];
    const sp = b && (b[pose] || b.idle);
    return get('b:' + key + ':' + pose, sp, false, solid, 24, 24);
  },
  enemy(key, solid) {
    return get('e:' + key, SPR.enemies && SPR.enemies[key], false, solid, 32, 32);
  },
  // 吉祥物：mascots[id][pose]，run 等可为多帧数组；flip 为水平镜像
  mascot(id, pose, frame, flip) {
    const m = SPR.mascots && SPR.mascots[id];
    if (!m) return null;
    let sp = m[pose] || m.idle;
    if (Array.isArray(sp)) sp = sp[(frame || 0) % sp.length];
    return get('m:' + id + ':' + pose + ':' + (frame || 0), sp, !!flip, null, 32, 32);
  },
  hasMascot(id) {
    return !!(SPR.mascots && SPR.mascots[id]);
  },
  hasObj(key) {
    return !!(SPR.objects && SPR.objects[key]);
  },
  hasChar(key) {
    return !!(SPR.chars && SPR.chars[key]);
  },
};

// ---------- UI 图标（引擎自带） ----------
const HAND = {
  pal: { k: '#202020', w: '#ffffff', g: '#b8b8c8' },
  px: [
    '..kkkk......',
    '.kwwwwkkkk..',
    'kwwwwwwwwwk.',
    'kwwwwwkkkkk.',
    'kwwwwwwwwk..',
    'kgwwwwkkk...',
    '.kggwwwk....',
    '..kkkkk.....',
  ],
};
G.hand = function () {
  return get('ui:hand', HAND, false, null, 12, 8);
};

// ---------- 外部图片（立绘 / 头像，可选） ----------
let ART = { standing: {} };
try {
  ART = require('../data/art.js');
} catch (e) {}
const images = {};
// 已有图片清单：不在清单里的直接跳过，避免请求不存在的文件
let MANIFEST = null;
try {
  MANIFEST = require('../data/art_manifest.js');
} catch (e) {}
function inManifest(kind, id) {
  return !MANIFEST || (MANIFEST[kind] || []).indexOf(id) >= 0;
}
G.image = function (path) {
  let p = images[path];
  if (!p) {
    p = images[path] = { ok: false, img: null };
    try {
      const img = wx.createImage();
      img.onload = () => (p.ok = true);
      img.onerror = () => (p.ok = false);
      img.src = path;
      p.img = img;
    } catch (e) {}
  }
  return p.ok ? p.img : null;
};
// 全身立绘
G.standing = function (id) {
  return id && inManifest('standing', id) ? G.image('images/standing/' + id + '.png') : null;
};
// 头像：优先 images/portraits/<id>.png，其次从立绘按 art.js 的 face 裁剪；返回 {img,sx,sy,sw,sh}
G.face = function (id) {
  const p = G.portrait(id);
  if (p) return { img: p, sx: 0, sy: 0, sw: p.width, sh: p.height };
  const st = G.standing(id);
  const cfg = ART.standing && ART.standing[id];
  if (st && cfg && cfg.face) {
    const W = st.width;
    return { img: st, sx: cfg.face[0] * W, sy: cfg.face[1] * W, sw: cfg.face[2] * W, sh: cfg.face[2] * W };
  }
  return null;
};
// 平滑缩放绘制高清图（立绘不走像素风）
G.drawSmooth = function (ctx, f, dx, dy, dw, dh) {
  const old = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
  if (f.sw != null) ctx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, dx, dy, dw, dh);
  else ctx.drawImage(f, dx, dy, dw, dh);
  ctx.imageSmoothingEnabled = old;
};

// ---------- 头像（外部 PNG，可选） ----------
const portraits = {};
G.portrait = function (id) {
  if (!id || !inManifest('portraits', id)) return null;
  let p = portraits[id];
  if (!p) {
    p = portraits[id] = { ok: false, img: null };
    try {
      const img = wx.createImage();
      img.onload = () => (p.ok = true);
      img.onerror = () => (p.ok = false);
      img.src = 'images/portraits/' + id + '.png';
      p.img = img;
    } catch (e) {
      p.ok = false;
    }
  }
  return p.ok ? p.img : null;
};

// ---------- 文字 ----------
G.FONT = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
G.font = function (size, bold) {
  return (bold ? 'bold ' : '') + size + 'px ' + G.FONT;
};
G.text = function (ctx, s, x, y, o) {
  o = o || {};
  const size = o.size || 11;
  ctx.font = G.font(size, o.bold);
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = 'top';
  if (o.shadow !== false) {
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillText(s, x + 0.7, y + 0.7);
  }
  ctx.fillStyle = o.color || '#ffffff';
  ctx.fillText(s, x, y);
};
G.measure = function (ctx, s, size) {
  ctx.font = G.font(size || 11);
  return ctx.measureText(s).width;
};
// 按宽度自动换行（逐字），支持 \n
G.wrap = function (ctx, s, maxW, size) {
  ctx.font = G.font(size || 11);
  const out = [];
  String(s)
    .split('\n')
    .forEach((para) => {
      let line = '';
      for (const ch of para) {
        const t = line + ch;
        if (ctx.measureText(t).width > maxW && line) {
          out.push(line);
          line = ch;
        } else line = t;
      }
      out.push(line);
    });
  return out;
};

// ---------- 窗口 ----------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
G.roundRect = rr;
G.win = function (ctx, x, y, w, h, o) {
  o = o || {};
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.c1 || '#3a4cc0');
  g.addColorStop(1, o.c2 || '#0d1658');
  ctx.globalAlpha = o.alpha == null ? 0.96 : o.alpha;
  rr(ctx, x, y, w, h, 3);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, x + 1.6, y + 1.6, w - 3.2, h - 3.2, 2);
  ctx.stroke();
  ctx.strokeStyle = o.border || '#e8e8f4';
  rr(ctx, x + 0.6, y + 0.6, w - 1.2, h - 1.2, 3);
  ctx.stroke();
};
G.bar = function (ctx, x, y, w, h, ratio, color, back) {
  ctx.fillStyle = back || 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, h);
};
G.drawHand = function (ctx, x, y) {
  ctx.drawImage(G.hand(), x, y, 12, 8);
};

module.exports = G;
