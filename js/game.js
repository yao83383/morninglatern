// 游戏主控：场景切换、渲染管线、通用流程
const G = require('./core/gfx.js');
const Input = require('./core/input.js');
const Tasks = require('./core/tasks.js');
const DB = require('./data/db.js');
const MAPS = require('./data/maps.js');
const ST = require('./systems/state.js');
const UI = require('./ui/ui.js');
const MENU = require('./ui/menu.js');
const SCRIPT = require('./systems/script.js');
const MapScene = require('./scenes/map.js');
const Battle = require('./scenes/battle.js');
const TitleScene = require('./scenes/title.js');
const AU = require('./systems/audio.js');

class Game {
  constructor(screen, cssW, cssH, info) {
    this.screen = screen;
    this.ctx = screen.getContext('2d');
    this.H = 240;
    this.S = screen.height / this.H;
    // 安全区（刘海/挖孔）：左右留黑边，所有内容画在安全区内
    const cs = cssH / this.H;
    const sa = info && info.safeArea;
    let sl = 0, sr = 0;
    if (sa && sa.width > 0) {
      sl = Math.max(0, Math.min(48, sa.left / cs));
      sr = Math.max(0, Math.min(48, (cssW - sa.right) / cs));
    }
    this.ox = Math.round(sl);
    this.W = Math.floor(screen.width / this.S - sl - sr);
    // 微信右上角胶囊按钮
    let cap = null;
    try {
      cap = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect();
    } catch (e) {}
    if (cap && cap.width > 0) {
      this.capL = Math.floor(cap.left / cs - this.ox) - 4;
      this.capY = (cap.top + cap.height / 2) / cs;
      this.top = Math.ceil(cap.bottom / cs) + 3;
    } else {
      this.capL = this.W;
      this.capY = 20;
      this.top = 6;
    }
    this.buf = G.newCanvas(this.W, this.H);
    this.bctx = this.buf.getContext('2d');
    this.input = new Input(this.W, this.H, cs, { ox: this.ox, capL: this.capL, capY: this.capY });
    this.input.adEnabled = () => require('./systems/ads.js').enabled();
    this.tasks = new Tasks();
    this.tasks.onError = (e) => {
      this.busy = 0;
      this.ui.length = 0;
      this.errorMsg = String((e && e.message) || e);
      this.errorT = 300;
    };
    this.ui = [];
    this.scene = null;
    this.mapScene = new MapScene(this);
    this.fade = 0;
    this.flash = null;
    this.shake = 0;
    this.busy = 0;
    this.frame = 0;
    this.trans = 0;
    AU.init();
    // 预加载头像 / 立绘
    for (const id in DB.speakers || {}) G.face((DB.speakers[id] || {}).portrait);
    for (const id in DB.heroes) G.standing(id);
    this.audioWarmed = false;
  }
  // ---------- 主循环 ----------
  update() {
    this.frame++;
    const inp = this.input;
    inp.update();
    let top = null;
    for (let i = this.ui.length - 1; i >= 0; i--) {
      if (!this.ui[i].passive) {
        top = this.ui[i];
        break;
      }
    }
    if (top) {
      inp.showPad = false;
      top.update(inp);
      inp.consume();
    }
    if (this.scene) this.scene.update(inp, !top && !this.busy && !this.trans);
    this.tasks.update();
    if (ST.s && this.scene && this.scene.kind !== 'title') ST.s.frames++;
    if (this.shake > 0) this.shake--;
    if (this.flash) {
      this.flash.a -= 0.08;
      if (this.flash.a <= 0) this.flash = null;
    }
    if (this.errorT > 0) this.errorT--;
    AU.update();
  }
  draw() {
    const ctx = this.ctx, b = this.bctx;
    const W = this.W, H = this.H, S = this.S;
    b.imageSmoothingEnabled = false;
    if (this.scene) this.scene.drawWorld(b);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, this.screen.width, this.screen.height);
    const sx = this.shake > 0 ? Math.round((Math.random() - 0.5) * 4) * S : 0;
    const sy = this.shake > 0 ? Math.round((Math.random() - 0.5) * 3) * S : 0;
    const ox = this.ox * S;
    ctx.drawImage(this.buf, ox + sx, sy, W * S, H * S);
    ctx.setTransform(S, 0, 0, S, ox, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    if (this.trans > 0) this.drawTrans(ctx);
    if (this.scene && this.scene.drawUI) this.scene.drawUI(ctx);
    if (this.fade > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + this.fade + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.flash) {
      ctx.globalAlpha = Math.max(0, this.flash.a);
      ctx.fillStyle = this.flash.color;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    for (const w of this.ui) w.draw(ctx);
    if (this.errorT > 0) {
      G.win(ctx, 4, 4, W - 8, 20, { c1: '#a02020', c2: '#500808' });
      G.text(ctx, '脚本错误：' + this.errorMsg, 10, 8, { size: 10 });
    }
    ctx.restore();
  }
  drawTrans(ctx) {
    // 遇敌过场：碎裂横条
    const W = this.W, H = this.H;
    const k = this.trans;
    ctx.fillStyle = '#000';
    const n = 12;
    for (let i = 0; i < n; i++) {
      const w = Math.max(0, Math.min(1, k * 1.6 - (i % 2 ? 0.3 : 0))) * W;
      const y = (i * H) / n;
      if (i % 2) ctx.fillRect(W - w, y, w, H / n + 1);
      else ctx.fillRect(0, y, w, H / n + 1);
    }
  }
  // ---------- 任务 ----------
  runTask(gen) {
    this.busy++;
    return this.tasks.spawn(gen, () => (this.busy = Math.max(0, this.busy - 1)));
  }
  runScript(id) {
    return this.runTask(SCRIPT.run(this, id));
  }
  *noticeGen(text, o) {
    yield* UI.notice(this, text, o);
  }
  *fadeOut(n) {
    n = n || 20;
    for (let i = 1; i <= n; i++) {
      this.fade = i / n;
      yield 1;
    }
    this.fade = 1;
  }
  *fadeIn(n) {
    n = n || 20;
    for (let i = n - 1; i >= 0; i--) {
      this.fade = i / n;
      yield 1;
    }
    this.fade = 0;
  }
  // ---------- 场景 ----------
  toTitle() {
    this.tasks.clear();
    this.ui.length = 0;
    this.busy = 0;
    this.fade = 0;
    this.trans = 0;
    this.scene = new TitleScene(this);
    this.input.flush();
    AU.playBgm('title');
    if (!this.audioWarmed) {
      this.audioWarmed = true;
      AU.warm(['battle', 'victory', 'village']);
    }
    this.tasks.spawn(this.titleMenu());
  }
  *titleMenu() {
    // 开场：夜空 -> 黎明，点击可跳过
    const sc = this.scene;
    yield () => {
      if (this.input.tap || this.input.pressed.a) sc.skipIntro && sc.skipIntro();
      return !sc.dawn || sc.t >= 560;
    };
    this.input.flush();
    yield 10;
    while (true) {
      const latest = ST.latestSlot();
      const items = [{ text: '新的旅程' }, { text: '继续', disabled: latest < 0 }, { text: '读取存档', disabled: latest < 0 }];
      const list = new UI.List(this, { items, x: 14, y: this.H - 80, w: 104, rowH: 18, size: 12, cancel: false, cursor: latest >= 0 ? 1 : 0 });
      list.alphaWin = true;
      const c = yield* UI.run(this, list);
      if (c === 0) {
        if (latest >= 0 && !(yield* UI.confirm(this, '开始新的旅程吗？（已有存档不会被删除）'))) continue;
        return yield* this.startNew();
      }
      if (c === 1) return yield* this.startLoad(latest);
      if (c === 2) {
        const MENU2 = require('./ui/menu.js');
        const slot = yield* MENU2.saveMenu(this, false);
        if (slot >= 0) return yield* this.startLoad(slot);
      }
    }
  }
  *startNew() {
    yield* this.fadeOut(30);
    ST.newGame();
    const st = DB.start;
    this.mapScene.load(st.map, st.x, st.y, st.dir);
    this.scene = this.mapScene;
    yield* this.fadeIn(30);
    if (st.script) {
      this.busy++;
      try {
        yield* SCRIPT.run(this, st.script);
      } finally {
        this.busy = Math.max(0, this.busy - 1);
      }
    }
  }
  *startLoad(slot) {
    yield* this.fadeOut(30);
    if (!ST.load(slot)) {
      this.fade = 0;
      yield* UI.notice(this, '读取失败。');
      return this.toTitle();
    }
    const s = ST.s;
    this.mapScene.load(s.map, s.x, s.y, s.dir);
    this.scene = this.mapScene;
    yield* this.fadeIn(30);
  }
  openMenu() {
    this.runTask(MENU.mainMenu(this));
  }
  autosave() {
    if (ST.s) ST.save(0);
  }
  *warpTo(map, x, y, dir) {
    if (!MAPS[map]) {
      yield* UI.notice(this, '（地图 ' + map + ' 尚未制作）');
      return;
    }
    yield* this.fadeOut(14);
    this.mapScene.load(map, x, y, dir || this.mapScene.player.dir);
    this.scene = this.mapScene;
    this.autosave();
    yield 4;
    yield* this.fadeIn(14);
  }
  *openChest(ms, e) {
    const key = 'chest_' + e.id;
    if (ST.flag(key)) {
      yield* UI.notice(this, '宝箱是空的。', { auto: 60 });
      return;
    }
    ST.setFlag(key);
    const d = e.def;
    if (d.gold) {
      ST.s.gold += d.gold;
      AU.se('chest');
      yield* UI.notice(this, '打开了宝箱。\n获得了 ' + d.gold + ' 金币！');
    } else if (d.item && DB.items[d.item]) {
      const n = d.qty || 1;
      ST.addItem(d.item, n);
      AU.se('chest');
      yield* UI.notice(this, '打开了宝箱。\n获得了 ' + DB.items[d.item].name + (n > 1 ? ' ×' + n : '') + '！');
    }
  }
  *savePoint() {
    ST.healAll();
    AU.se('save');
    this.flash = { color: '#fff6c0', a: 0.8 };
    yield* UI.notice(this, '星光温暖着你们……\nHP、MP 全部恢复了。');
    if (yield* UI.confirm(this, '要存档吗？')) yield* MENU.saveMenu(this, true);
  }
  *readStele(e) {
    const d = e.def;
    const hid = d.hero || 'mira';
    const sk = DB.skills[d.skill];
    AU.se('holy');
    this.flash = { color: '#a0c8ff', a: 0.6 };
    if (!ST.inParty(hid) || !sk) {
      yield* UI.notice(this, '石碑上刻着闪烁的星图。\n……完全看不懂。');
      return;
    }
    const h = ST.hero(hid);
    if (!ST.learn(h, d.skill)) {
      yield* UI.notice(this, '星图已经铭刻在' + DB.heroes[hid].name + '心中。');
      return;
    }
    if (!ST.flag('_tip_stele')) {
      ST.setFlag('_tip_stele');
      yield* UI.notice(this, '【星图石碑】\n米拉能读懂石碑上的星图，\n从中领悟新的祈祷。各地都散落着这样的石碑。');
    }
    AU.se('levelup');
    yield* UI.notice(this, DB.heroes[hid].name + ' 读懂了石碑上的星图，\n领悟了「' + sk.name + '」！');
  }
  *tip(text) {
    const key = '_tip_' + text.length + '_' + text.slice(0, 8);
    if (ST.flag(key)) return;
    ST.setFlag(key);
    const was = this.tipPause;
    this.tipPause = true;
    yield* UI.notice(this, text);
    this.tipPause = was;
  }
  *chapterCard(n, title) {
    const W = this.W, H = this.H;
    const NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
    yield* this.fadeOut(30);
    const card = {
      done: false, t: 0, passive: false,
      update(inp) {
        this.t++;
        if (this.t > 60 && (inp.pressed.a || inp.tap)) this.done = true;
        if (this.t > 300) this.done = true;
      },
      draw(ctx) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, W, H);
        const a = Math.min(1, this.t / 40);
        ctx.globalAlpha = a;
        G.text(ctx, '第' + (NUM[n] || n) + '章', W / 2, H / 2 - 34, { size: 14, align: 'center', color: '#a8b0e8' });
        G.text(ctx, title || '', W / 2, H / 2 - 10, { size: 22, align: 'center', bold: true, color: '#fff2b0' });
        ctx.fillStyle = '#fff2b0';
        ctx.fillRect(W / 2 - 60 * a, H / 2 + 22, 120 * a, 1);
        ctx.globalAlpha = 1;
      },
    };
    AU.se('save');
    yield* UI.run(this, card);
    this.autosave();
    yield* this.fadeIn(30);
  }
  *endGame() {
    this.autosave();
    yield* this.fadeOut(90);
    AU.playBgm(AU.has('credits') ? 'credits' : 'ending');
    const W = this.W, H = this.H;
    const lines = (DB.credits || ['晨灯物语', '', '—— 完 ——']).slice();
    const roll = {
      done: false, t: 0,
      update(inp) {
        this.t++;
        const max = lines.length * 18 + H / 2 - 20;
        this.sc = Math.min(this.t * 0.4, max);
        if (this.sc >= max && (inp.pressed.a || inp.tap)) this.done = true;
      },
      draw(ctx) {
        ctx.fillStyle = 'rgba(6,2,16,' + Math.max(0.35, 0.85 - this.t / 1500) + ')';
        ctx.fillRect(0, 0, W, H);
        lines.forEach((l, i) => {
          const y = H + 20 - (this.sc || 0) + i * 18;
          if (y < -20 || y > H + 10) return;
          const head = /^【/.test(l);
          G.text(ctx, l, W / 2, y, { size: head ? 12 : 11, align: 'center', color: head ? '#ffe680' : '#e0e4ff' });
        });
      },
    };
    this.fade = 0;
    this.scene = new TitleScene(this, 'credits');
    yield* UI.run(this, roll);
    this.toTitle();
  }
  *battleGen(groupId, opts) {
    // 过场
    this.input.showPad = false;
    AU.stopBgm(0);
    AU.se('encounter');
    this.flash = { color: '#ffffff', a: 1 };
    yield 8;
    this.flash = { color: '#ffffff', a: 1 };
    yield 8;
    for (let i = 0; i <= 20; i++) {
      this.trans = i / 20;
      yield 1;
    }
    const prev = this.scene;
    const b = new Battle(this, groupId, opts);
    this.scene = b;
    AU.playBgm(b.bgm && AU.has(b.bgm) ? b.bgm : b.boss ? 'boss' : 'battle', { fade: 0, restart: true });
    this.trans = 0;
    this.fade = 1;
    yield* this.fadeIn(12);
    if (!ST.flag('_tip_battle')) {
      ST.setFlag('_tip_battle');
      yield* this.tip('【战斗】角色名右侧的计量槽（ATB）蓄满就能行动。\n打开指令菜单时时间照常流动，进入子菜单时暂停。\n右上角「自动」可以让大家自动普通攻击。');
    }
    const r = yield b;
    yield* this.fadeOut(16);
    this.scene = prev;
    this.ui.length = 0;
    if (prev && prev.bgm) AU.playBgm(prev.bgm, { fade: 0, restart: true });
    if (r !== 'lose') this.autosave();
    yield* this.fadeIn(12);
    return r;
  }
  *encounter(groupId) {
    const r = yield* this.battleGen(groupId, {});
    if (r === 'lose') yield* this.gameOver();
  }
  *gameOver() {
    AU.stopBgm(60);
    yield* this.fadeOut(40);
    this.fade = 1;
    yield* UI.notice(this, 'GAME OVER\n\n星灯的光芒……熄灭了。', { y: 90 });
    const slot = ST.latestSlot();
    if (slot >= 0) {
      const c = yield* UI.choice(this, '', ['读取最近存档', '回到标题']);
      if (c === 0) {
        this.ui.length = 0;
        return yield* this.startLoad(slot);
      }
    }
    this.toTitle();
  }
  *endDemo() {
    this.autosave();
    yield* this.fadeOut(60);
    this.scene = new TitleScene(this, 'end');
    AU.playBgm('ending');
    yield* this.fadeIn(60);
    yield () => this.input.tap || this.input.pressed.a;
    this.toTitle();
  }
}

module.exports = Game;
