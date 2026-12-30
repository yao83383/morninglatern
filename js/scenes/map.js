// 地图场景：图块、事件、主角移动、遇敌
const G = require('../core/gfx.js');
const TILES = require('../core/tiles.js');
const MAPS = require('../data/maps.js');
const SCRIPTS = require('../data/scripts.js');
const DB = require('../data/db.js');
const ST = require('../systems/state.js');
const AU = require('../systems/audio.js');

const DX = { up: 0, down: 0, left: -1, right: 1 };
const DY = { up: -1, down: 1, left: 0, right: 0 };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DIRS = ['up', 'down', 'left', 'right'];
// 队长代表色（控制按键高亮用）；DB.heroes[id].color 可覆盖
const HERO_COLOR = { silas: '#4f8cf5', mira: '#f2cf5b', bran: '#e8743c', eileen: '#a874ec' };
function leadColor() {
  const id = ST.s.party[0];
  const d = DB.heroes[id] || {};
  return d.color || HERO_COLOR[id] || '#ffe680';
}
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
const BLOCKING = { npc: 1, chest: 1, save: 1, boulder: 1, switch: 1, block: 1, stele: 1 };

class Mover {
  constructor(x, y, dir) {
    this.x = x;
    this.y = y;
    this.px = x * 16;
    this.py = y * 16;
    this.dir = dir || 'down';
    this.moving = false;
    this.speed = 1;
    this.anim = 0;
  }
  step(dir, speed) {
    this.dir = dir;
    this.x += DX[dir];
    this.y += DY[dir];
    this.moving = true;
    this.speed = speed || 1;
  }
  tick() {
    if (!this.moving) return false;
    const tx = this.x * 16, ty = this.y * 16;
    const sp = this.speed;
    if (this.px < tx) this.px = Math.min(tx, this.px + sp);
    if (this.px > tx) this.px = Math.max(tx, this.px - sp);
    if (this.py < ty) this.py = Math.min(ty, this.py + sp);
    if (this.py > ty) this.py = Math.max(ty, this.py - sp);
    this.anim += sp;
    if (this.px === tx && this.py === ty) {
      this.moving = false;
      return true;
    }
    return false;
  }
  frame() {
    return this.moving ? Math.floor(this.anim / 8) % 2 : 0;
  }
}

class MapScene {
  constructor(game) {
    this.game = game;
    this.kind = 'map';
    this.t = 0;
  }
  load(id, x, y, dir) {
    const def = MAPS[id];
    if (!def) throw new Error('地图不存在: ' + id);
    this.id = id;
    this.def = def;
    this.grid = def.tiles.map((r) => r.split(''));
    this.h = this.grid.length;
    this.w = 0;
    this.grid.forEach((r) => (this.w = Math.max(this.w, r.length)));
    const mods = ST.s.tileMods[id] || {};
    for (const k in mods) {
      const [mx, my] = k.split(',').map(Number);
      if (this.grid[my]) this.grid[my][mx] = mods[k];
    }
    this.computeUnder();
    this.events = (def.events || []).map((ev) => {
      const e = { def: ev, id: ev.id, type: ev.type };
      let bx = ev.x, by = ev.y;
      if (ev.type === 'boulder' && ev.fixedIf && ST.flag(ev.fixedIf)) {
        const sv = (ST.s.boulders || {})[id + ':' + ev.id];
        if (sv) {
          bx = sv[0];
          by = sv[1];
        }
      }
      e.m = new Mover(bx, by, ev.dir || 'down');
      e.home = { x: ev.x, y: ev.y };
      e.wait = 60 + Math.floor(Math.random() * 120);
      return e;
    });
    this.player = new Mover(x, y, dir || 'down');
    this.encSteps = 0;
    this.place = this.placeName(id);
    this.signs = this.computeSigns();
    // 地点横幅：进入新地点时显示约 3 秒（同一区域内进出室内时只显示一次小横幅）
    this.bannerBig = !!(this.place.region && this.place.region !== this.lastRegion);
    this.lastRegion = this.place.region;
    this.banner = def.name ? 200 : 0;
    this.bgm = def.bgm || (/^cave/.test(id) ? 'cave' : /field/.test(id) ? 'field' : 'village');
    if (ST.s.vehicle === 'ship' && !(ST.s.ship && ST.s.ship.map === id)) ST.s.vehicle = null;
    if (ST.s.vehicle === 'ship') ST.s.ship = { map: id, x, y };
    AU.playBgm(this.curBgm());
    this.checkPlates(true);
    const s = ST.s;
    s.map = id;
    s.x = x;
    s.y = y;
    s.dir = this.player.dir;
  }
  // 门头招牌：根据门后房间的功能自动判断（旅店 / 教堂 / 武器防具 / 道具）
  roomKinds(mapId) {
    const T = MAPS[mapId];
    if (!T) return [];
    const kinds = {};
    if (/教堂|圣堂|church/i.test((T.name || '') + mapId)) kinds.church = 1;
    const seen = {};
    const scan = (sid, depth) => {
      const sc = SCRIPTS[sid];
      if (!sc || seen[sid] || depth > 3) return;
      seen[sid] = 1;
      for (const c of sc) {
        if (c[0] === 'inn') kinds.inn = 1;
        else if (c[0] === 'shop') {
          const list = DB.shops[c[1]] || [];
          const gear = list.some((it) => DB.items[it] && ['weapon', 'armor'].indexOf(DB.items[it].type) >= 0);
          kinds[gear ? 'arms' : 'items'] = 1;
        } else if (c[0] === 'goto' || c[0] === 'if' || c[0] === 'ifnot') scan(c[c.length - 1], depth + 1);
        else if (c[0] === 'ifitem') scan(c[3], depth + 1);
        else if (c[0] === 'choice') (c[2] || []).forEach((o) => o[1] && scan(o[1], depth + 1));
      }
    };
    for (const ev of T.events || []) if (ev.script) scan(ev.script, 0);
    return ['inn', 'church', 'arms', 'items'].filter((k) => kinds[k]);
  }
  computeSigns() {
    const out = [];
    if (this.isInterior(this.def)) return out;
    const used = {};
    for (const ev of this.def.events || []) {
      if (ev.type !== 'warp' || !MAPS[ev.to] || !this.isInterior(MAPS[ev.to])) continue;
      const kinds = this.roomKinds(ev.to);
      if (!kinds.length) continue;
      // 门：warp 在门格上，或门在 warp 正上方
      let dx = ev.x, dy = ev.y;
      if (this.grid[dy] && this.grid[dy][dx] !== 'd' && this.grid[dy - 1] && this.grid[dy - 1][dx] === 'd') dy -= 1;
      const wallAt = (x, y) => {
        const t = this.tileAt(x, y);
        return t && t.solid && !t.over && t.key !== 'door' && !used[x + ',' + y];
      };
      const spots = kinds.length === 1 ? [[dx, dy - 1], [dx - 1, dy], [dx + 1, dy]] : [[dx - 1, dy - 1], [dx + 1, dy - 1], [dx - 1, dy], [dx + 1, dy]];
      let ki = 0;
      for (const [x, y] of spots) {
        if (ki >= kinds.length) break;
        if (!wallAt(x, y)) continue;
        used[x + ',' + y] = 1;
        out.push({ x, y, key: 'sign_' + kinds[ki++] });
      }
    }
    return out;
  }
  // 室内小地图归属到所在城镇：晨风村 · 守灯人的家
  isInterior(def) {
    if (!def || def.world || def.region === false) return false;
    if (def.region) return true;
    const h = def.tiles.length, w = def.tiles[0].length;
    return w <= 22 && h <= 14 && !def.encounter && !(def.encounterZones && def.encounterZones.length);
  }
  placeName(id) {
    const def = MAPS[id];
    const name = def.name || '';
    if (def.world) return { region: name || '艾瑟兰', sub: '', full: name || '艾瑟兰' };
    let region = null;
    if (typeof def.region === 'string') region = def.region;
    else if (this.isInterior(def)) {
      for (const ev of def.events || []) {
        const T = MAPS[ev.to];
        const town = T && !T.world && !this.isInterior(T) && !T.encounter && !(T.encounterZones && T.encounterZones.length) && !T.dark;
        if (ev.type === 'warp' && town) {
          region = MAPS[ev.to].name;
          break;
        }
      }
    }
    if (region && region !== name) return { region, sub: name, full: region + ' · ' + name };
    return { region: name, sub: '', full: name };
  }
  curBgm() {
    return ST.s.vehicle === 'ship' && AU.has('sail') ? 'sail' : this.bgm;
  }
  shipPos() {
    const s = ST.s;
    if (!s.ship || s.ship.map !== this.id || !ST.flag('has_ship') || s.vehicle === 'ship') return null;
    return s.ship;
  }
  // 压力板：有巨石（或 player:true 时主角）压着就置 flag
  checkPlates(silent) {
    for (const e of this.events) {
      if (e.type !== 'plate' || !this.active(e) || !e.def.flag) continue;
      const pressed =
        this.events.some((b) => b.type === 'boulder' && this.active(b) && !b.m.moving && b.m.x === e.m.x && b.m.y === e.m.y) ||
        (e.def.player && this.player && this.player.x === e.m.x && this.player.y === e.m.y && !this.player.moving);
      const f = e.def.flag;
      if (pressed && !ST.flag(f)) {
        ST.setFlag(f);
        if (!silent) AU.se('ok');
        const k = '_plate_' + this.id + '_' + e.id;
        if (e.def.script && !ST.flag(k)) {
          ST.setFlag(k);
          this.game.runScript(e.def.script);
        }
      } else if (!pressed && ST.flag(f) && !e.def.latch) ST.setFlag(f, false);
    }
  }
  // 物件型图块（透明底）下面垫的地面
  computeUnder() {
    this.under = {};
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const t = TILES[this.grid[y][x]];
        if (t && t.over) this.under[x + ',' + y] = this.groundNear(x, y);
      }
  }
  groundNear(x, y) {
    for (let r = 1; r <= 3; r++) {
      const cnt = {};
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const t = this.tileAt(x + dx, y + dy);
          if (!t || t.over || t.solid || t.anim) continue;
          if (['door', 'bridge', 'stairs_down', 'stairs_up', 'village', 'cave_entrance', 'city', 'castle', 'tower', 'dock', 'carpet'].indexOf(t.key) >= 0) continue;
          cnt[t.key] = (cnt[t.key] || 0) + (Math.abs(dx) + Math.abs(dy) === 1 ? 3 : 1);
        }
      let best = null, bn = 0;
      for (const k in cnt) if (cnt[k] > bn) { bn = cnt[k]; best = k; }
      if (best) return best;
    }
    return 'grass';
  }
  // ---------- 查询 ----------
  active(e) {
    const d = e.def;
    if (d.showIf && !ST.flag(d.showIf)) return false;
    if (d.hideIf && ST.flag(d.hideIf)) return false;
    if (ST.flag('_hide_' + this.id + '_' + e.id)) return false;
    return true;
  }
  ev(id) {
    return this.events.find((e) => e.id === id);
  }
  tileAt(x, y) {
    if (y < 0 || y >= this.h || x < 0 || x >= this.w) return null;
    return TILES[this.grid[y][x]] || TILES[' '];
  }
  solid(x, y) {
    const t = this.tileAt(x, y);
    return !t || !!t.solid;
  }
  eventsAt(x, y) {
    return this.events.filter((e) => this.active(e) && e.m.x === x && e.m.y === y);
  }
  blocked(x, y, self) {
    if (this.solid(x, y)) return true;
    for (const e of this.events) {
      if (e === self || !BLOCKING[e.type] || !this.active(e)) continue;
      if (e.m.x === x && e.m.y === y) return true;
    }
    if (self && self !== this.player && this.player.x === x && this.player.y === y) return true;
    const sp = this.shipPos();
    if (sp && sp.x === x && sp.y === y) return true;
    return false;
  }
  setTile(x, y, ch) {
    if (!this.grid[y]) return;
    this.grid[y][x] = ch;
    const t = TILES[ch];
    if (t && t.over) this.under[x + ',' + y] = this.under[x + ',' + y] || this.groundNear(x, y);
    const mods = (ST.s.tileMods[this.id] = ST.s.tileMods[this.id] || {});
    mods[x + ',' + y] = ch;
  }
  // ---------- 更新 ----------
  update(inp, free) {
    const game = this.game;
    this.t++;
    if (this.banner > 0 && game.fade < 0.05 && !game.trans) this.banner--;
    inp.showPad = free;
    // NPC
    for (const e of this.events) {
      if (e.type !== 'npc' || !this.active(e)) continue;
      e.m.tick();
      if (e.def.move === 'wander' && free && !e.m.moving && !e.scripted) {
        if (--e.wait <= 0) {
          e.wait = 60 + Math.floor(Math.random() * 150);
          const d = DIRS[Math.floor(Math.random() * 4)];
          const nx = e.m.x + DX[d], ny = e.m.y + DY[d];
          e.m.dir = d;
          if (Math.abs(nx - e.home.x) <= 2 && Math.abs(ny - e.home.y) <= 2 && !this.blocked(nx, ny, e)) e.m.step(d, 0.5);
        }
      }
    }
    for (const e of this.events) {
      if (e.type === 'boulder' && e.m.moving && e.m.tick()) {
        ST.s.boulders = ST.s.boulders || {};
        ST.s.boulders[this.id + ':' + e.id] = [e.m.x, e.m.y];
        this.checkPlates();
      }
    }
    const p = this.player;
    if (p.moving) {
      if (p.tick()) {
        ST.s.x = p.x;
        ST.s.y = p.y;
        ST.s.dir = p.dir;
        if (!this.scriptMove) this.onArrive();
        this.checkPlates();
        if (game.busy || game.ui.length) return; // 刚触发了剧情/传送/战斗，本帧不再接受移动
      }
    }
    if (!free || p.moving) return;
    if (inp.pressed.menu) {
      inp.consume();
      return game.openMenu();
    }
    if (inp.pressed.ad && require('../systems/ads.js').enabled()) {
      inp.consume();
      return game.runTask(require('../ui/adpanel.js').adSupply(game));
    }
    if (inp.pressed.a) {
      inp.consume();
      return this.interact();
    }
    const d = inp.dir();
    if (d) {
      p.dir = d;
      ST.s.dir = d;
      const nx = p.x + DX[d], ny = p.y + DY[d];
      if (ST.s.vehicle === 'ship') return this.sail(d, nx, ny);
      const bo = this.events.find((e) => e.type === 'boulder' && this.active(e) && e.m.x === nx && e.m.y === ny);
      if (bo) {
        if (bo.m.moving) return;
        const bx = nx + DX[d], by = ny + DY[d];
        const bt = this.tileAt(bx, by);
        const hasWarp = this.eventsAt(bx, by).some((e) => e.type === 'warp' || e.type === 'trigger');
        if (bt && !bt.anim && !hasWarp && !this.blocked(bx, by, bo)) {
          bo.m.step(d, 1);
          AU.se('cancel');
          p.step(d, 1);
          if (!ST.flag('_tip_boulder')) {
            ST.setFlag('_tip_boulder');
            game.runTask(game.noticeGen('【机关】巨石可以朝前方推动。\n把它们推到压力板上试试看。', { auto: 200 }));
          }
        }
        return;
      }
      if (!this.blocked(nx, ny, p)) p.step(d, inp.held.b ? 2 : 1);
    }
  }
  sail(d, nx, ny) {
    const p = this.player;
    const t = this.tileAt(nx, ny);
    if (!t) return;
    if (t.key === 'water') {
      p.step(d, 2);
      return;
    }
    // 靠岸下船
    if (!t.solid && !this.blocked(nx, ny, p)) {
      ST.s.ship = { map: this.id, x: p.x, y: p.y };
      ST.s.vehicle = null;
      p.step(d, 1);
      AU.playBgm(this.bgm);
    }
  }
  interact() {
    const p = this.player;
    let fx = p.x + DX[p.dir], fy = p.y + DY[p.dir];
    let list = this.eventsAt(fx, fy).filter((e) => e.type !== 'warp' && e.type !== 'trigger');
    // 隔着柜台说话
    if (!list.length) {
      const t = this.tileAt(fx, fy);
      if (t && t.counter) {
        fx += DX[p.dir];
        fy += DY[p.dir];
        list = this.eventsAt(fx, fy).filter((e) => e.type === 'npc');
      }
    }
    const e = list[0];
    const game = this.game;
    const sp = this.shipPos();
    if (!e && sp && sp.x === p.x + DX[p.dir] && sp.y === p.y + DY[p.dir]) {
      ST.s.vehicle = 'ship';
      ST.s.ship = { map: this.id, x: sp.x, y: sp.y };
      p.step(p.dir, 1);
      AU.se('ok');
      AU.playBgm(this.curBgm());
      if (!ST.flag('_tip_ship')) {
        ST.setFlag('_tip_ship');
        game.runTask(game.noticeGen('【船】在水面上自由航行。\n朝陆地方向前进就能靠岸下船。', { auto: 200 }));
      }
      return;
    }
    if (!e) return;
    if (e.type === 'npc') {
      if (!e.m.moving) e.m.dir = OPP[p.dir];
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'sign') {
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'chest') {
      game.runTask(game.openChest(this, e));
    } else if (e.type === 'save') {
      game.runTask(game.savePoint());
    } else if (e.type === 'switch') {
      const f = e.def.flag;
      if (f) ST.setFlag(f, !ST.flag(f));
      AU.se('cursor');
      game.shake = 4;
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'block') {
      if (e.def.script) game.runScript(e.def.script);
    } else if (e.type === 'stele') {
      game.runTask(game.readStele(e));
    }
  }
  onArrive() {
    const p = this.player;
    const game = this.game;
    const evs = this.eventsAt(p.x, p.y);
    for (const e of evs) {
      if (e.type === 'warp') {
        const d = e.def;
        game.runTask(game.warpTo(d.to, d.tx, d.ty, d.dir || p.dir));
        return;
      }
      if (e.type === 'trigger') {
        const key = '_trig_' + this.id + '_' + e.id;
        if (e.def.once && ST.flag(key)) continue;
        if (e.def.once) ST.setFlag(key);
        game.runScript(e.def.script);
        return;
      }
    }
    // 遇敌
    let enc = ST.s.vehicle === 'ship' ? this.def.seaEncounter : this.def.encounter;
    // 分区遇敌：encounterZones: [{ rect:[x1,y1,x2,y2], steps, groups }]，命中区域优先
    if (ST.s.vehicle !== 'ship' && this.def.encounterZones) {
      const z = this.def.encounterZones.find((z) => p.x >= z.rect[0] && p.y >= z.rect[1] && p.x <= z.rect[2] && p.y <= z.rect[3]);
      if (z) enc = z;
    }
    if (enc && enc.groups && enc.groups.length) {
      if (ST.s.repel > 0) {
        ST.s.repel--;
        if (ST.s.repel === 0) game.runTask(game.noticeGen('驱魔香的效果消失了。', { auto: 90 }));
        return;
      }
      // 安全区：Boss 厅地面、存档点 3 格内、map.safe 矩形
      if (this.grid[p.y][p.x] === 'D' && ST.s.vehicle !== 'ship') return;
      for (const e of this.events) {
        if (e.type === 'save' && this.active(e) && Math.abs(e.m.x - p.x) + Math.abs(e.m.y - p.y) <= 3) return;
      }
      for (const r of this.def.safe || []) {
        if (p.x >= r[0] && p.y >= r[1] && p.x <= r[2] && p.y <= r[3]) return;
      }
      this.encSteps++;
      if (this.encSteps > 5 && Math.random() < 1 / (enc.steps || 24)) {
        this.encSteps = 0;
        const g = enc.groups[Math.floor(Math.random() * enc.groups.length)];
        game.runTask(game.encounter(g));
      }
    }
  }
  // ---------- 绘制 ----------
  camera() {
    const W = this.game.W, H = this.game.H;
    const p = this.player;
    const mw = this.w * 16, mh = this.h * 16;
    let cx = p.px + 8 - W / 2, cy = p.py + 8 - H / 2;
    cx = mw <= W ? (mw - W) / 2 : Math.max(0, Math.min(mw - W, cx));
    cy = mh <= H ? (mh - H) / 2 : Math.max(0, Math.min(mh - H, cy));
    return { x: Math.round(cx), y: Math.round(cy) };
  }
  drawWorld(ctx) {
    const W = this.game.W, H = this.game.H;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const cam = this.camera();
    const x0 = Math.max(0, Math.floor(cam.x / 16)), y0 = Math.max(0, Math.floor(cam.y / 16));
    const x1 = Math.min(this.w - 1, Math.floor((cam.x + W) / 16)), y1 = Math.min(this.h - 1, Math.floor((cam.y + H) / 16));
    const af = Math.floor(this.t / 32) % 2;
    for (let y = y0; y <= y1; y++) {
      const row = this.grid[y];
      for (let x = x0; x <= x1; x++) {
        const t = TILES[row[x]] || TILES[' '];
        const key = t.anim ? t.anim[af] : t.key;
        if (t.over) ctx.drawImage(G.tile(this.under[x + ',' + y] || 'grass'), x * 16 - cam.x, y * 16 - cam.y);
        ctx.drawImage(G.tile(key), x * 16 - cam.x, y * 16 - cam.y);
      }
    }
    // 门头招牌
    for (const sg of this.signs || []) {
      if (!G.hasObj(sg.key)) continue;
      const sx = sg.x * 16 - cam.x, sy = sg.y * 16 - cam.y;
      if (sx < -16 || sy < -16 || sx > W || sy > H) continue;
      ctx.drawImage(G.obj(sg.key), sx, sy);
    }
    // 压力板（地面层）
    for (const e of this.events) {
      if (e.type !== 'plate' || !this.active(e)) continue;
      ctx.drawImage(G.obj(e.def.flag && ST.flag(e.def.flag) ? 'plate_on' : 'plate'), e.m.x * 16 - cam.x, e.m.y * 16 - cam.y);
    }
    // 精灵按 y 排序
    const list = [];
    const OBJ = { chest: 1, save: 1, npc: 1, boulder: 1, switch: 1, block: 1, stele: 1 };
    for (const e of this.events) {
      if (!this.active(e)) continue;
      if (OBJ[e.type]) list.push(e);
    }
    const sp = this.shipPos();
    if (sp) list.push({ type: 'ship', m: { px: sp.x * 16, py: sp.y * 16 } });
    list.push({ type: 'player', m: this.player });
    list.sort((a, b) => a.m.py - b.m.py);
    for (const e of list) {
      const sx = Math.round(e.m.px - cam.x), sy = Math.round(e.m.py - cam.y);
      if (sx < -16 || sy < -16 || sx > W || sy > H) continue;
      if (e.type === 'ship' || (e.type === 'player' && ST.s.vehicle === 'ship')) {
        const bob = Math.round(Math.sin(this.t / 12));
        ctx.drawImage(G.obj('ship'), sx, sy + bob);
      } else if (e.type === 'boulder') {
        ctx.drawImage(G.obj(e.def.sprite || 'boulder'), sx, sy);
      } else if (e.type === 'switch') {
        ctx.drawImage(G.obj(e.def.flag && ST.flag(e.def.flag) ? 'switch_on' : 'switch_off'), sx, sy);
      } else if (e.type === 'block') {
        ctx.drawImage(G.obj(e.def.sprite || 'gate'), sx, sy);
      } else if (e.type === 'stele') {
        ctx.drawImage(G.obj('stele'), sx, sy);
        if (Math.floor(this.t / 20) % 3 === 0) {
          ctx.fillStyle = 'rgba(160,200,255,0.8)';
          ctx.fillRect(sx + 4 + ((this.t >> 2) % 8), sy + 2, 1, 1);
        }
      } else if (e.type === 'player') {
        const lead = ST.s.party[0] || 'silas';
        ctx.drawImage(G.char(DB.heroes[lead].sprite || lead, e.m.dir, e.m.frame()), sx, sy - 2);
      } else if (e.type === 'npc') {
        ctx.drawImage(G.char(e.def.sprite, e.m.dir, e.m.frame()), sx, sy - 2);
      } else if (e.type === 'chest') {
        const open = ST.flag('chest_' + e.id);
        ctx.drawImage(G.obj(open ? 'chest_open' : 'chest_closed'), sx, sy);
      } else if (e.type === 'save') {
        const bob = Math.round(Math.sin(this.t / 15) * 1.5);
        ctx.globalAlpha = 0.85 + Math.sin(this.t / 10) * 0.15;
        ctx.drawImage(G.obj('save_point'), sx, sy + bob);
        ctx.globalAlpha = 1;
      }
    }
    if (this.def.dark) {
      const p = this.player;
      const px = p.px + 8 - cam.x, py = p.py + 8 - cam.y;
      const g = ctx.createRadialGradient(px, py, 24, px, py, 170);
      g.addColorStop(0, 'rgba(0,0,12,0)');
      g.addColorStop(1, 'rgba(0,0,12,0.62)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }
  drawUI(ctx) {
    const game = this.game, W = game.W;
    const pl = this.place || { full: this.def.name || '' };
    if (this.banner > 0 && pl.full) {
      const a = Math.min(1, this.banner / 30, (200 - this.banner) / 15);
      ctx.globalAlpha = a;
      if (this.bannerBig) {
        // 新区域：大横幅（区域名 + 子地点）
        const w = Math.max(G.measure(ctx, pl.region, 16), G.measure(ctx, pl.sub || '', 11)) + 60;
        const h = pl.sub ? 40 : 30;
        G.win(ctx, (W - w) / 2, 14, w, h);
        G.text(ctx, pl.region, W / 2, 19, { size: 16, align: 'center', bold: true, color: '#ffe680' });
        if (pl.sub) G.text(ctx, pl.sub, W / 2, 38, { size: 11, align: 'center', color: '#d8dcf4' });
        ctx.fillStyle = '#ffe680';
        ctx.fillRect(W / 2 - 30, 37 + (pl.sub ? 0 : -2), 60, 0.6);
      } else {
        const w = G.measure(ctx, pl.full, 12) + 36;
        G.win(ctx, (W - w) / 2, 14, w, 22);
        G.text(ctx, pl.full, W / 2, 18.5, { size: 12, align: 'center', color: '#ffe680' });
      }
      ctx.globalAlpha = 1;
    }
    const inp = game.input;
    if (!inp.showPad) return;
    // 常驻地点标签（左上角）
    let ly = 4;
    if (pl.full && this.banner <= 0) {
      const w = G.measure(ctx, pl.full, 9) + 14;
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = 'rgba(8,10,40,0.7)';
      G.roundRect(ctx, 4, 4, w, 13, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
      G.text(ctx, pl.full, 11, 6, { size: 9, color: '#f0e8c8' });
      ly = 20;
    }
    if (ST.s.repel > 0) G.text(ctx, '驱魔 ' + ST.s.repel, 8, ly, { size: 9, color: '#c0ffc0' });
    if (ST.s.expBoost > 0) G.text(ctx, '经验×2 剩' + ST.s.expBoost + '场', 8, ly + 12, { size: 9, color: '#ffe080' });
    // 浮动摇杆：按下处为中心
    const pt = inp.padTouch();
    const dir = inp.padDir();
    const base = pt ? pt.origin : inp.pad;
    const R = inp.pad.r;
    const LC = leadColor();
    ctx.globalAlpha = pt ? 0.45 : 0.18;
    ctx.fillStyle = pt ? rgba(LC, 0.35) : '#000';
    ctx.beginPath();
    ctx.arc(base.x, base.y, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = pt ? 0.9 : 0.35;
    ctx.strokeStyle = pt ? LC : '#fff';
    ctx.lineWidth = pt ? 1.5 : 1;
    ctx.stroke();
    ctx.lineWidth = 1;
    const arrows = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    for (const k in arrows) {
      const [ax, ay] = arrows[k];
      const cx = base.x + ax * R * 0.68, cy = base.y + ay * R * 0.68;
      ctx.globalAlpha = dir === k ? 1 : pt ? 0.55 : 0.3;
      ctx.fillStyle = dir === k ? LC : '#fff';
      ctx.beginPath();
      ctx.moveTo(cx + ax * 5, cy + ay * 5);
      ctx.lineTo(cx - ay * 5 - ax * 2, cy + ax * 5 - ay * 2);
      ctx.lineTo(cx + ay * 5 - ax * 2, cy - ax * 5 - ay * 2);
      ctx.closePath();
      ctx.fill();
    }
    if (pt) {
      let dx = pt.p.x - base.x, dy = pt.p.y - base.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len > R * 0.6) {
        dx = (dx / len) * R * 0.6;
        dy = (dy / len) * R * 0.6;
      }
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = dir ? LC : '#d8dcff';
      ctx.beginPath();
      ctx.arc(base.x + dx, base.y + dy, R * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.5;
      G.text(ctx, '按住左侧任意处滑动', base.x, base.y + R + 3, { size: 8, align: 'center' });
    }
    ctx.globalAlpha = 1;
    const btn = (b, label, held) => {
      ctx.globalAlpha = held ? 0.8 : 0.4;
      ctx.fillStyle = held ? LC : '#000';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = held ? '#fff' : rgba(LC, 0.9);
      ctx.lineWidth = held ? 1.5 : 1;
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.9;
      G.text(ctx, label, b.x, b.y - 6, { size: 11, align: 'center' });
    };
    btn(inp.btnA, '调查', inp.held.a);
    btn(inp.btnB, '跑', inp.held.b);
    // 广告补给礼盒
    if (require('../systems/ads.js').enabled()) require('../ui/adpanel.js').drawGiftButton(ctx, inp.btnAd, this.t, inp.held.ad, require('../systems/ads.js').remaining());
    // 菜单按钮
    const mb = inp.btnMenu;
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = inp.held.menu ? LC : '#000';
    ctx.beginPath();
    ctx.arc(mb.x, mb.y, mb.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#fff';
    for (let i = -1; i <= 1; i++) ctx.fillRect(mb.x - 7, mb.y + i * 5 - 1, 14, 2);
    ctx.globalAlpha = 1;
  }
}

MapScene.DX = DX;
MapScene.DY = DY;
module.exports = MapScene;
