// ATB 侧视战斗
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const ST = require('../systems/state.js');
const UI = require('../ui/ui.js');
const AU = require('../systems/audio.js');
const FX_SE = { slash: 'slash', hit: 'hit', fire: 'fire', ice: 'ice', thunder: 'thunder', holy: 'holy', heal: 'heal', dark: 'dark', charge: 'magic' };

const PANEL_Y = 158;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const ST_NAME = { poison: '中毒', silence: '沉默', sleep: '睡眠', stone: '石化' };
const ST_TAG = { poison: ['毒', '#c080ff'], silence: ['默', '#80d0ff'], sleep: ['睡', '#a0a0ff'], stone: ['石', '#b0b0b0'] };
function isMagic(sk) {
  if (!sk) return false;
  if (sk.magic != null) return !!sk.magic;
  return ['mag', 'heal', 'revive', 'cure'].indexOf(sk.type) >= 0;
}

function weighted(list) {
  let sum = 0;
  list.forEach((x) => (sum += x[1]));
  let r = Math.random() * sum;
  for (const x of list) {
    r -= x[1];
    if (r <= 0) return x[0];
  }
  return list[list.length - 1][0];
}

class Battle {
  constructor(game, groupId, opts) {
    this.game = game;
    this.kind = 'battle';
    this.opts = opts || {};
    const grp = DB.groups[groupId];
    if (!grp) throw new Error('敌人组不存在: ' + groupId);
    this.bg = grp.bg || 'field';
    this.bgm = grp.bgm || null;
    this.t = 0;
    this.fx = [];
    this.pops = [];
    this.queue = [];
    this.ready = [];
    this.acting = null;
    this.submenu = false;
    this.phase = 'intro';
    this.done = false;
    this.result = null;
    this.msg = null;
    this.escapeTries = 0;
    this.heroes = ST.s.party.map((id, i) => this.makeHero(id, i));
    this.enemies = grp.enemies.map((eid, i) => this.makeEnemy(eid, i));
    this.layoutEnemies();
    this.noEscape = this.opts.noEscape || this.enemies.some((e) => e.src.boss);
    this.boss = this.enemies.some((e) => e.src.boss);
    game.input.showPad = false;
    this.mainTask = game.tasks.spawn(this.mainFlow());
    game.tasks.spawn(this.cmdLoop());
  }
  // ---------- 单位 ----------
  makeHero(id, i) {
    const h = ST.hero(id);
    const st = ST.stats(h);
    const d = DB.heroes[id];
    const u = Object.assign({}, st, {
      side: 'hero', id, i, ref: h, name: d.name, battler: d.battler || id,
      hp: Math.min(h.hp, st.mhp), mp: Math.min(h.mp, st.mmp),
      atb: Math.random() * 40, status: (function (o) { const r = {}; if (o.poison) r.poison = true; if (o.stone) r.stone = true; return r; })(ST.normSt(h)), immune: ST.immuneOf(h), special: d.special || null, oath: h.oath || 0, reso: { el: null, n: 0 }, buffs: { atk: 0, def: 0 }, defending: false, waiting: false,
      weak: [], resist: [], ox: 30, oy: 0, pose: 'idle', poseT: 0, flash: 0, alpha: 1, w: 24, h: 24,
    });
    const bimg = G.battler(u.battler, 'idle');
    Object.assign(u, { w: bimg.width || 24, h: bimg.height || 24,
    });
    u.x = this.game.W - 38 - u.w + (i % 2) * 12;
    const n = ST.s.party.length;
    u.y = (n >= 4 ? 52 + i * 25 : 60 + i * 30) + 24 - u.h; // 脚底对齐地面（地平线约 y=64~70），4 人时排得更紧
    return u;
  }
  makeEnemy(eid, i) {
    const d = DB.enemies[eid];
    if (!d) throw new Error('敌人不存在: ' + eid);
    const img = G.enemy(d.sprite);
    const u = {
      side: 'enemy', id: eid, i, src: d, name: d.name, sprite: d.sprite,
      mhp: d.hp, hp: d.hp, mmp: d.mp || 0, mp: d.mp || 0, atk: d.atk, def: d.def, mag: d.mag || 0, mdf: d.mdf || 0, spd: d.spd || 5,
      atb: Math.random() * 30, status: {}, buffs: { atk: 0, def: 0 }, defending: false, waiting: false,
      weak: d.weak || [], resist: d.resist || [], immune: d.immune || [], reso: { el: null, n: 0 },
      ox: -40, oy: 0, flash: 0, alpha: 1, dying: 0, w: img.width, h: img.height,
    };
    return u;
  }
  layoutEnemies() {
    const W = this.game.W;
    const n = this.enemies.length;
    const left = 14, right = Math.min(W - 110, W * 0.58);
    if (n === 1) {
      const e = this.enemies[0];
      e.x = Math.round((left + right) / 2 - e.w / 2);
      e.y = Math.round(Math.min(104, 152 - e.h / 2) - e.h / 2);
      return;
    }
    const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
    const rowsN = Math.ceil(n / cols);
    const cw = (right - left) / cols;
    this.enemies.forEach((e, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const top = rowsN > 1 ? 56 : 70, rh = (150 - top) / rowsN;
      e.x = Math.round(left + c * cw + cw / 2 - e.w / 2 + (r % 2 ? cw * 0.18 : 0));
      e.y = Math.round(Math.max(40, top + r * rh + rh / 2 - e.h / 2 + (c % 2 ? 6 : 0)));
    });
  }
  alive(list) {
    return list.filter((u) => u.hp > 0);
  }
  standing(list) {
    return list.filter((u) => u.hp > 0 && !u.status.stone);
  }
  canAct(u) {
    return u.hp > 0 && !u.status.stone && !u.status.sleep;
  }
  allies(u) {
    return u.side === 'hero' ? this.heroes : this.enemies;
  }
  foes(u) {
    return u.side === 'hero' ? this.enemies : this.heroes;
  }
  center(u) {
    return { x: u.x + u.ox + u.w / 2, y: u.y + u.oy + u.h / 2 };
  }
  // ---------- 主流程 ----------
  *mainFlow() {
    // 入场
    for (let f = 0; f < 24; f++) {
      this.heroes.forEach((h) => (h.ox = Math.max(0, h.ox - 1.5)));
      this.enemies.forEach((e) => (e.ox = Math.min(0, e.ox + 2)));
      yield 1;
    }
    this.heroes.forEach((h) => (h.ox = 0));
    this.enemies.forEach((e) => (e.ox = 0));
    if (this.opts.preempt) this.heroes.forEach((h) => (h.atb = 100));
    this.heroes.forEach((h) => {
      if (h.hp <= 0) h.pose = 'ko';
    });
    this.phase = 'main';
    while (true) {
      if (!this.standing(this.enemies).length) return yield* this.victory();
      if (!this.standing(this.heroes).length) {
        if (yield* this.defeat()) continue; // 看广告复活后继续战斗
        return;
      }
      if (this.escaped) return yield* this.escape();
      if (this.queue.length) {
        const act = this.queue.shift();
        yield* this.execute(act);
        continue;
      }
      yield 1;
    }
  }
  *cmdLoop() {
    while (!this.done) {
      this.ready = this.ready.filter((u) => this.canAct(u) && !u.waiting);
      if (this.phase !== 'main' || !this.ready.length) {
        yield 1;
        continue;
      }
      const u = this.ready[0];
      if (ST.s.autoBattle) {
        const foes = this.alive(this.enemies);
        if (foes.length) {
          u.waiting = true;
          this.ready.shift();
          this.queue.push({ actor: u, kind: 'attack', targets: [pick(foes)] });
        }
        yield 1;
        continue;
      }
      this.activeHero = u;
      const act = yield* this.heroCommand(u);
      this.activeHero = null;
      this.submenu = false;
      if (act === 'next') {
        this.ready.push(this.ready.shift());
        continue;
      }
      if (act && u.hp > 0 && this.phase === 'main') {
        u.waiting = true;
        this.ready = this.ready.filter((r) => r !== u);
        this.queue.push(act);
      }
      yield 1;
    }
  }
  autoRect() {
    return { x: Math.min(this.game.W - 50, this.game.capL - 50), y: 4, w: 46, h: 18 };
  }
  autoInput(inp) {
    if (this.phase === 'end' || this.phase === 'victory') return false;
    const r = this.autoRect();
    if (inp.pressed.menu || (inp.tap && UI.inRect(inp.tap, r.x - 4, r.y - 4, r.w + 8, r.h + 8))) {
      ST.s.autoBattle = !ST.s.autoBattle;
      AU.se(ST.s.autoBattle ? 'ok' : 'cancel');
      inp.consume();
      return true;
    }
    return false;
  }
  update(inp) {
    this.t++;
    inp.showPad = false;
    this.autoInput(inp);
    for (const u of this.heroes.concat(this.enemies)) {
      if (u.flash > 0) u.flash--;
      if (u.poseT > 0 && --u.poseT === 0) u.pose = u.hp > 0 ? 'idle' : 'ko';
    }
    this.fx = this.fx.filter((f) => ++f.t < f.life);
    this.pops = this.pops.filter((p) => ++p.t < 60);
    if (this.msg && --this.msg.t <= 0) this.msg = null;
    if (this.phase !== 'main' || this.acting || this.submenu || this.queue.length || this.game.tipPause) return;
    for (const u of this.heroes.concat(this.enemies)) {
      if (u.hp <= 0 || u.waiting || u.status.stone) continue;
      if (u.status.sleep) {
        if (--u.sleepT <= 0) {
          delete u.status.sleep;
          this.pop(u, '醒来', '#ffffff');
        }
        continue;
      }
      if (u.atb < 100) {
        u.atb += (15 + u.spd * 2.5) / 60;
        if (u.atb >= 100) u.atb = 100;
      }
      if (u.atb >= 100) {
        if (u.side === 'hero') {
          if (this.ready.indexOf(u) < 0) this.ready.push(u);
        } else {
          u.waiting = true;
          this.queue.push(this.enemyAI(u));
        }
      }
    }
  }
  // ---------- 玩家指令 ----------
  *heroCommand(u) {
    const game = this.game;
    const d = DB.heroes[u.id];
    const skills = ST.skillsOf(u.ref);
    while (true) {
      const oathId = u.special === 'oath' && u.oath >= 100 ? ST.oathSkill(u.ref) : null;
      const cmds = [];
      if (oathId) cmds.push({ id: 'oath', text: '誓约', color: '#ffb060' });
      cmds.push({ id: 'attack', text: '攻击' });
      cmds.push({ id: 'skill', text: d.cmdName || '技能', disabled: !skills.length });
      cmds.push({ id: 'item', text: '物品' });
      cmds.push({ id: 'defend', text: '防御' });
      cmds.push({ id: 'escape', text: '逃跑', disabled: this.noEscape });
      let cur = Math.max(0, cmds.findIndex((c) => c.id === (u.lastCmd || 'attack')));
      if (oathId) cur = 0;
      const list = new UI.List(game, {
        items: cmds, x: 4, y: PANEL_Y - 4 - (cmds.length > 5 ? 14 : 0), w: 74, rowH: 14, maxRows: 6, pad: 5, cursor: cur, cancel: true, noOutsideCancel: true,
        abortIf: () => u.hp <= 0 || this.phase !== 'main' || ST.s.autoBattle || !this.canAct(u),
        outsideHit: () => true,
      });
      list.update = ((orig) =>
        function (inp) {
          if (this._battle.autoInput(inp)) return;
          if (inp.tap && !UI.inRect(inp.tap, this.x, this.y, this.w, this.h)) {
            const hit = this._battle.unitAt(inp.tap, 'enemy');
            if (hit) {
              this._tapTarget = hit;
              return this.finish(100);
            }
          }
          return orig.call(this, inp);
        })(list.update);
      list._battle = this;
      if (oathId && !ST.flag('_tip_oath')) {
        ST.setFlag('_tip_oath');
        this.game.tipPause = true;
        yield* UI.notice(game, '【誓约槽】\n塞拉斯的誓约槽满了！受伤或攻击命中都会积累，\n满槽后可使用不耗 MP 的强力「誓约」技。');
        this.game.tipPause = false;
      }
      const c = yield* UI.run(game, list);
      if (c === -2) return null;
      if (c === -1) return this.ready.length > 1 ? 'next' : null;
      if (c === 100) {
        u.lastCmd = 'attack';
        return { actor: u, kind: 'attack', targets: [list._tapTarget] };
      }
      const id = cmds[c].id;
      if (id !== 'oath') u.lastCmd = id;
      if (id === 'oath') {
        const sk = DB.skills[oathId];
        const t = yield* this.selectTarget(u, sk.target, sk);
        if (t) return { actor: u, kind: 'skill', skill: oathId, targets: t, oath: true };
      } else if (id === 'attack') {
        const t = yield* this.selectTarget(u, 'enemy');
        if (t) return { actor: u, kind: 'attack', targets: t };
      } else if (id === 'skill') {
        this.submenu = true;
        const r = yield* this.skillMenu(u, skills);
        this.submenu = false;
        if (r) return r;
      } else if (id === 'item') {
        this.submenu = true;
        const r = yield* this.itemMenu(u);
        this.submenu = false;
        if (r) return r;
      } else if (id === 'defend') {
        return { actor: u, kind: 'defend' };
      } else if (id === 'escape') {
        return { actor: u, kind: 'escape' };
      }
    }
  }
  *skillMenu(u, skills) {
    const game = this.game;
    const W = game.W;
    let cur = 0;
    while (true) {
      const items = skills.map((id) => {
        const sk = DB.skills[id];
        return { text: sk.name, right: sk.mp, disabled: u.mp < (sk.mp || 0), id };
      });
      const list = new UI.List(game, {
        items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 15, maxRows: 5, cursor: cur, tapTwice: true,
        title: DB.heroes[u.id].name + '  MP ' + u.mp + '/' + u.mmp,
        abortIf: () => u.hp <= 0 || this.phase !== 'main' || ST.s.autoBattle,
        onDraw: (ctx, i) => this.drawDesc(ctx, items[i] && DB.skills[items[i].id].desc),
      });
      const c = yield* UI.run(game, list);
      if (c < 0) return null;
      cur = c;
      const sk = DB.skills[items[c].id];
      const t = yield* this.selectTarget(u, sk.target, sk);
      if (t) return { actor: u, kind: 'skill', skill: items[c].id, targets: t };
    }
  }
  *itemMenu(u) {
    const game = this.game;
    const W = game.W;
    let cur = 0;
    while (true) {
      const ids = Object.keys(ST.s.items).filter((id) => {
        const it = DB.items[id];
        return it && it.type === 'use' && it.battle !== false && !(it.effect && (it.effect.expBoost || it.effect.repel));
      });
      const items = ids.map((id) => ({ text: DB.items[id].name, right: '×' + ST.count(id), id }));
      const list = new UI.List(game, {
        items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 15, maxRows: 5, cursor: cur, tapTwice: true, title: '物品', empty: '（没有可用的物品）',
        abortIf: () => u.hp <= 0 || this.phase !== 'main' || ST.s.autoBattle,
        onDraw: (ctx, i) => this.drawDesc(ctx, items[i] && DB.items[items[i].id].desc),
      });
      const c = yield* UI.run(game, list);
      if (c < 0) return null;
      cur = c;
      const it = DB.items[items[c].id];
      let tt = it.target || 'ally';
      if (it.effect && it.effect.revive) tt = 'ally_dead';
      const t = yield* this.selectTarget(u, tt);
      if (t) return { actor: u, kind: 'item', item: items[c].id, targets: t };
    }
  }
  drawDesc(ctx, text) {
    if (!text) return;
    const W = this.game.W;
    const y = this.game.top + 104;
    G.win(ctx, 6, y, W - 12, 22);
    G.text(ctx, text, 14, y + 5, { size: 11 });
  }
  candidates(u, tt) {
    const al = this.allies(u), fo = this.foes(u);
    switch (tt) {
      case 'enemy':
      case 'enemies':
        return this.alive(fo);
      case 'ally':
      case 'allies':
        return this.alive(al);
      case 'ally_dead':
        return al.filter((x) => x.hp <= 0);
      case 'self':
        return [u];
      default:
        return this.alive(fo);
    }
  }
  unitAt(p, side) {
    const list = side === 'enemy' ? this.alive(this.enemies) : this.heroes;
    for (const e of list) {
      if (UI.inRect(p, e.x + e.ox - 4, e.y + e.oy - 4, e.w + 8, e.h + 8)) return e;
    }
    // 英雄状态栏
    if (side !== 'enemy') {
      const W = this.game.W, px = Math.max(Math.round(W * 0.38), 168);
      for (let i = 0; i < this.heroes.length; i++) {
        const rh = this.heroes.length >= 4 ? 18 : 22;
        if (UI.inRect(p, px, PANEL_Y + 10 + i * rh, W - px, rh)) return this.heroes[i];
      }
    }
    return null;
  }
  *selectTarget(u, tt, sk) {
    const cands = this.candidates(u, tt);
    if (!cands.length) {
      yield* UI.notice(this.game, tt === 'ally_dead' ? '没有需要复活的同伴。' : '没有目标。', { auto: 60 });
      return null;
    }
    const all = tt === 'enemies' || tt === 'allies';
    const self = this;
    let idx = 0;
    if (tt === 'ally' && sk && (sk.type === 'heal' || sk.type === 'cure')) {
      // 默认选 HP 比例最低的
      let best = 1e9;
      cands.forEach((c, i) => {
        if (c.hp / c.mhp < best) {
          best = c.hp / c.mhp;
          idx = i;
        }
      });
    } else if (tt === 'ally' && !sk) {
      idx = Math.max(0, cands.indexOf(u));
    }
    const w = {
      done: false, result: null, t: 0,
      update(inp) {
        this.t++;
        if (u.hp <= 0 || self.phase !== 'main' || ST.s.autoBattle) return this.end(null);
        for (let i = cands.length - 1; i >= 0; i--) {
          if (cands[i].hp <= 0 && tt !== 'ally_dead') cands.splice(i, 1);
        }
        if (idx >= cands.length) idx = 0;
        if (!cands.length) return this.end(null);
        if (!all) {
          if (inp.rep.up || inp.rep.left) idx = (idx + cands.length - 1) % cands.length;
          if (inp.rep.down || inp.rep.right) idx = (idx + 1) % cands.length;
        }
        if (inp.pressed.a) return this.end(all ? cands.slice() : [cands[idx]]);
        if (inp.pressed.b) return this.end(null);
        if (inp.tap) {
          const side = cands[0].side === 'enemy' ? 'enemy' : 'hero';
          const hit = self.unitAt(inp.tap, side);
          if (hit && cands.indexOf(hit) >= 0) {
            if (all) return this.end(cands.slice());
            return this.end([hit]);
          }
          if (all && inp.tap.y < PANEL_Y) return this.end(cands.slice());
          if (inp.tap.y < PANEL_Y || !hit) return this.end(null);
        }
      },
      end(r) {
        this.done = true;
        this.result = r;
      },
      draw(ctx) {
        const bob = Math.floor(this.t / 10) % 2;
        const show = all ? cands : [cands[idx]];
        if (all && Math.floor(this.t / 8) % 2) return;
        show.forEach((c) => {
          if (!c) return;
          const cx = c.side === 'enemy' ? c.x + c.ox + c.w / 2 - 6 : c.x + c.ox - 14;
          const cy = c.side === 'enemy' ? c.y + c.oy - 6 : c.y + c.oy + 8;
          if (c.side === 'enemy') {
            G.drawHand(ctx, c.x + c.ox - 14 - bob, c.y + c.oy + c.h / 2 - 4);
          } else G.drawHand(ctx, cx - bob, cy);
        });
        G.win(ctx, 6, 4, 150, 20);
        G.text(ctx, all ? '选择目标：全体' : '选择目标：' + (cands[idx] ? cands[idx].name : ''), 14, 8, { size: 11 });
      },
    };
    return yield* UI.run(this.game, w);
  }
  // ---------- 敌人 AI ----------
  enemyAI(u) {
    const list = u.src.skills && u.src.skills.length ? u.src.skills : [['attack', 1]];
    let id = weighted(list);
    let sk = DB.skills[id];
    if (id !== 'attack' && (!sk || (sk.mp || 0) > u.mp || (u.status.silence && isMagic(sk)))) id = 'attack';
    if (id === 'attack') return { actor: u, kind: 'attack', targets: [this.aiTarget(u, 'enemy')] };
    sk = DB.skills[id];
    let tt = sk.target;
    let targets;
    if (tt === 'enemies' || tt === 'allies') targets = this.candidates(u, tt);
    else if (tt === 'self') targets = [u];
    else if (tt === 'ally') {
      const al = this.alive(this.allies(u));
      targets = [al.sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0]];
    } else targets = [this.aiTarget(u, tt)];
    return { actor: u, kind: 'skill', skill: id, targets };
  }
  aiTarget(u) {
    return pick(this.alive(this.foes(u)));
  }
  retarget(act, tt) {
    const u = act.actor;
    let ts = (act.targets || []).filter((t) => t && (tt === 'ally_dead' ? t.hp <= 0 : t.hp > 0));
    if (ts.length) return ts;
    if (tt === 'ally_dead') return [];
    const pool = this.candidates(u, tt === 'self' ? 'self' : tt || 'enemy');
    if (!pool.length) return [];
    if (tt === 'enemies' || tt === 'allies') return pool;
    return [pick(pool)];
  }
  // ---------- 执行 ----------
  *execute(act) {
    const u = act.actor;
    if (u.hp <= 0 || !this.canAct(u)) {
      u.waiting = false;
      u.atb = 0;
      return;
    }
    this.acting = u;
    u.defending = false;
    if (u.buffs.atk > 0) u.buffs.atk--;
    if (u.buffs.def > 0) u.buffs.def--;
    // 中毒
    if (u.status.poison) {
      const dmg = Math.max(1, Math.floor(u.mhp * 0.08));
      this.damage(u, dmg, '#c080ff');
      yield 24;
      if (u.hp <= 0) {
        yield* this.afterDeaths();
        this.acting = null;
        return;
      }
    }
    const hero = u.side === 'hero';
    if (act.kind === 'attack') {
      const ts = this.retarget(act, 'enemy');
      if (ts.length) {
        yield* this.preAnim(u, 'attack');
        for (const t of ts) {
          this.addFx(hero ? 'slash' : 'hit', t);
          yield 8;
          this.physHit(u, t, 100, null);
        }
        yield 26;
        yield* this.postAnim(u);
      }
    } else if (act.kind === 'skill') {
      const sk = DB.skills[act.skill];
      const cost = act.oath ? 0 : sk.mp || 0;
      if (u.status.silence && isMagic(sk)) {
        this.say(u.name + ' 被沉默了，无法施法！');
        yield 40;
      } else if (u.mp < cost) {
        this.say(u.name + ' 的 MP 不足！');
        yield 40;
      } else {
        u.mp -= cost;
        if (act.oath) u.oath = 0;
        this.say((act.oath ? '誓约·' : '') + sk.name);
        // 元素共鸣
        let resoMul = 1;
        if (u.special === 'resonance' && sk.type === 'mag' && ['fire', 'ice', 'thunder'].indexOf(sk.element) >= 0) {
          if (u.reso.el === sk.element) u.reso.n = Math.min(3, u.reso.n + 1);
          else u.reso = { el: sk.element, n: 0 };
          resoMul = 1 + 0.2 * u.reso.n;
          if (u.reso.n > 0) this.pop(u, '共鸣×' + u.reso.n, '#ffd0ff');
        }
        act.resoMul = resoMul;
        const ts = this.retarget(act, sk.target);
        const phys = sk.type === 'phys';
        yield* this.preAnim(u, phys ? 'attack' : 'cast');
        const anim = sk.anim || (phys ? 'slash' : sk.type === 'heal' ? 'heal' : sk.element || 'hit');
        for (const t of ts) this.addFx(anim, t);
        yield 18;
        for (const t of ts) this.applySkill(u, t, sk, ts.length, act.resoMul || 1);
        yield 30;
        yield* this.postAnim(u);
      }
    } else if (act.kind === 'item') {
      const it = DB.items[act.item];
      if (ST.count(act.item) <= 0) {
        this.say('物品不足！');
        yield 40;
      } else {
        ST.addItem(act.item, -1);
        this.say(it.name);
        const tt = it.effect && it.effect.revive ? 'ally_dead' : it.target || 'ally';
        const ts = this.retarget(act, tt);
        yield* this.preAnim(u, 'cast');
        const ef = it.effect || {};
        for (const t of ts) this.addFx(ef.damage ? ef.damage.element || 'fire' : 'heal', t);
        yield 18;
        for (const t of ts) this.applyItem(u, t, it);
        yield 30;
        yield* this.postAnim(u);
      }
    } else if (act.kind === 'defend') {
      u.defending = true;
      this.say(u.name + ' 摆出防御姿态');
      u.pose = 'idle';
      yield 30;
    } else if (act.kind === 'escape') {
      this.escapeTries++;
      const chance = 0.55 + this.escapeTries * 0.15;
      this.say('逃跑……');
      yield 20;
      if (Math.random() < chance) {
        this.escaped = true;
        AU.se('escape');
      } else {
        this.say('没能逃掉！');
        yield 40;
      }
    }
    u.atb = 0;
    u.waiting = false;
    yield* this.afterDeaths();
    this.acting = null;
  }
  *preAnim(u, pose) {
    if (u.side === 'hero') {
      for (let i = 0; i < 6; i++) {
        u.ox -= 3;
        yield 1;
      }
      u.pose = pose;
      u.poseT = 0;
      if (pose === 'cast') {
        this.addFx('charge', u);
        yield 18;
      } else yield 4;
    } else {
      for (let i = 0; i < 4; i++) {
        u.flash = 3;
        yield 4;
        u.flash = 0;
        yield 3;
      }
    }
  }
  *postAnim(u) {
    if (u.side === 'hero') {
      u.pose = u.hp > 0 ? 'idle' : 'ko';
      while (u.ox < 0) {
        u.ox = Math.min(0, u.ox + 3);
        yield 1;
      }
    }
  }
  *afterDeaths() {
    let any = false;
    for (const e of this.enemies) {
      if (e.hp <= 0 && !e.dying) {
        e.dying = 1;
        any = true;
      }
    }
    if (any) {
      AU.se('die');
      for (let f = 0; f < 24; f++) {
        this.enemies.forEach((e) => {
          if (e.dying && e.alpha > 0) e.alpha = Math.max(0, e.alpha - 1 / 24);
        });
        yield 1;
      }
    }
    for (const h of this.heroes) {
      if (h.hp <= 0) {
        h.pose = 'ko';
        h.atb = 0;
        h.status = {};
        h.buffs = { atk: 0, def: 0 };
      }
    }
  }
  say(text) {
    this.msg = { text, t: 60 };
  }
  // ---------- 计算 ----------
  elemMul(t, el) {
    if (!el) return 1;
    if (t.weak.indexOf(el) >= 0) return 1.5;
    if (t.resist.indexOf(el) >= 0) return 0.5;
    return 1;
  }
  physHit(u, t, power, el, sk) {
    if (Math.random() < 0.05 && !(sk && sk.sure)) {
      this.pop(t, 'Miss', '#ffffff');
      AU.se('miss');
      return;
    }
    const atk = u.atk * (u.buffs.atk > 0 ? u.buffs.atkMul || 1.5 : 1);
    const def = t.def * (t.buffs.def > 0 ? t.buffs.defMul || 1.5 : 1);
    let d = (atk * 2 - def) * (power / 100) * rand(0.85, 1);
    const crit = Math.random() < 0.05;
    if (crit) {
      d *= 1.5;
      AU.se('crit');
    }
    if (t.defending) d *= 0.5;
    d *= this.elemMul(t, el);
    this.damage(t, Math.max(1, Math.round(d)), crit ? '#ffe040' : null);
    if (t.status.sleep && t.hp > 0) {
      delete t.status.sleep;
      this.pop(t, '醒来', '#ffffff', 14);
    }
    if (u.special === 'oath') u.oath = Math.min(100, (u.oath || 0) + 6);
    if (sk && sk.status) this.tryStatus(t, sk.status, sk.chance);
  }
  magHit(u, t, power, el, sk, n, mul) {
    power *= mul || 1;
    const mdf = t.mdf * (t.buffs.def > 0 ? 1 + ((t.buffs.defMul || 1.5) - 1) / 2 : 1);
    let d = (u.mag * 2 - mdf) * (power / 100) * rand(0.9, 1);
    if (t.defending) d *= 0.5;
    d *= this.elemMul(t, el);
    this.damage(t, Math.max(1, Math.round(d)));
    if (sk && sk.status) this.tryStatus(t, sk.status, sk.chance);
  }
  tryStatus(t, st, chance) {
    if (t.hp <= 0 || !st) return;
    if (t.immune && t.immune.indexOf(st) >= 0) return;
    if (t.status[st]) return;
    if (Math.random() < (chance == null ? 1 : chance)) {
      t.status[st] = true;
      if (st === 'sleep') t.sleepT = 420 + Math.floor(Math.random() * 120);
      if (st === 'stone') {
        t.atb = 0;
        if (t.side === 'hero') this.ready = this.ready.filter((r) => r !== t);
      }
      this.pop(t, ST_NAME[st] || st, '#c080ff', 14);
    }
  }
  cure(t, list) {
    let any = false;
    for (const k of list) {
      if (t.status[k]) {
        delete t.status[k];
        any = true;
      }
    }
    return any;
  }
  heal(t, n) {
    n = Math.max(1, Math.round(n));
    t.hp = Math.min(t.mhp, t.hp + n);
    this.pop(t, String(n), '#60ff80');
  }
  applySkill(u, t, sk, n, mul) {
    const p = sk.power || 100;
    switch (sk.type) {
      case 'phys':
        return this.physHit(u, t, p, sk.element, sk);
      case 'mag':
        return this.magHit(u, t, p, sk.element, sk, n, mul);
      case 'heal':
        if (t.hp <= 0) return;
        return this.heal(t, u.mag * (p / 100) * rand(0.9, 1));
      case 'revive':
        if (t.hp > 0) return;
        t.hp = Math.max(1, Math.round(p <= 100 ? (t.mhp * p) / 100 : u.mag * (p / 100)));
        t.pose = 'idle';
        t.atb = 0;
        this.pop(t, '复活', '#60ff80');
        return;
      case 'cure':
        if (t.hp <= 0) return;
        this.cure(t, sk.cures || ['poison', 'silence', 'sleep']);
        this.pop(t, '解除', '#a0e0ff');
        if (sk.power) this.heal(t, u.mag * (p / 100));
        return;
      case 'buff_atk':
        if (t.hp <= 0) return;
        t.buffs.atk = 4;
        t.buffs.atkMul = 1 + (sk.power || 50) / 100;
        this.pop(t, '攻击↑', '#ffb060');
        AU.se('buff');
        return;
      case 'buff_def':
        if (t.hp <= 0) return;
        t.buffs.def = 4;
        t.buffs.defMul = 1 + (sk.power || 50) / 100;
        this.pop(t, '防御↑', '#80c0ff');
        AU.se('buff');
        return;
      default:
        return this.physHit(u, t, p, sk.element, sk);
    }
  }
  applyItem(u, t, it) {
    const e = it.effect || {};
    if (e.damage) {
      let d = e.damage.power * rand(0.9, 1) * this.elemMul(t, e.damage.element);
      this.damage(t, Math.max(1, Math.round(d)));
      return;
    }
    if (e.revive) {
      if (t.hp > 0) return;
      t.hp = Math.max(1, Math.round(t.mhp * e.revive));
      t.pose = 'idle';
      t.atb = 0;
      this.pop(t, '复活', '#60ff80');
      return;
    }
    if (t.hp <= 0) return;
    if (e.hp) this.heal(t, e.hp);
    if (e.hpPct) this.heal(t, t.mhp * e.hpPct);
    if (e.mp) {
      t.mp = Math.min(t.mmp, t.mp + e.mp);
      this.pop(t, 'MP+' + e.mp, '#80c0ff', e.hp ? 14 : 0);
    }
    if (e.cure) {
      this.cure(t, e.cure === true ? Object.keys(ST_NAME) : e.cure);
      if (!e.hp && !e.mp) this.pop(t, '解除', '#a0e0ff');
    }
  }
  damage(t, n, color) {
    t.hp = Math.max(0, t.hp - n);
    if (t.special === 'oath' && t.hp > 0) t.oath = Math.min(100, (t.oath || 0) + Math.ceil((n / t.mhp) * 90));
    this.pop(t, String(n), color || '#ffffff');
    t.flash = 10;
    if (t.side === 'hero' && t.hp > 0) {
      t.pose = 'hurt';
      t.poseT = 16;
    }
    if (t.hp <= 0 && t.side === 'hero') t.pose = 'ko';
    this.game.shake = Math.max(this.game.shake, t.side === 'hero' ? 4 : 2);
  }
  pop(t, text, color, dy) {
    const c = this.center(t);
    this.pops.push({ x: c.x, y: c.y - 6 - (dy || 0), text, color, t: 0 });
  }
  addFx(type, t) {
    if (FX_SE[type] && this.lastSeT !== this.t) {
      this.lastSeT = this.t;
      AU.se(FX_SE[type]);
    }
    const c = this.center(t);
    const f = { type, x: c.x, y: c.y, t: 0, life: 30, parts: [] };
    for (let i = 0; i < 14; i++) f.parts.push({ a: Math.random() * Math.PI * 2, r: Math.random(), s: 0.5 + Math.random() });
    this.fx.push(f);
  }
  // ---------- 结算 ----------
  *victory() {
    this.phase = 'victory';
    this.ready = [];
    AU.playBgm('victory', { fade: 0, restart: true });
    yield 20;
    this.heroes.forEach((h) => {
      if (h.hp > 0) {
        h.pose = 'cast';
        h.poseT = 0;
      }
    });
    let exp = 0, gold = 0;
    const drops = [];
    for (const e of this.enemies) {
      exp += e.src.exp || 0;
      gold += e.src.gold || 0;
      for (const d of e.src.drops || []) if (Math.random() < d[1]) drops.push(d[0]);
    }
    const boost = ST.s.expBoost > 0;
    if (boost) {
      exp *= 2;
      ST.s.expBoost--;
    }
    this.writeBack();
    ST.s.gold += gold;
    ST.s.battles = (ST.s.battles || 0) + 1;
    drops.forEach((id) => ST.addItem(id, 1));
    const game = this.game;
    yield* UI.notice(game, '胜利！\n获得 ' + exp + ' 经验值' + (boost ? '（×2）' : '') + '　' + gold + ' 金币', { y: 60 });
    if (drops.length) {
      const names = {};
      drops.forEach((id) => (names[id] = (names[id] || 0) + 1));
      yield* UI.notice(game, '得到了 ' + Object.keys(names).map((id) => DB.items[id].name + (names[id] > 1 ? '×' + names[id] : '')).join('、') + '！', { y: 60 });
    }
    for (const h of this.heroes) {
      const ups = ST.gainExp(h.ref, exp);
      for (const up of ups) {
        AU.se('levelup');
        let s = DB.heroes[h.id].name + ' 升到了 Lv ' + up.lv + '！';
        if (up.skills.length) s += '\n学会了 ' + up.skills.map((k) => DB.skills[k].name).join('、') + '！';
        yield* UI.notice(game, s, { y: 60 });
      }
    }
    this.finish('win');
  }
  // 返回 true 表示看广告复活、继续战斗
  *defeat() {
    this.phase = 'defeat';
    this.ready = [];
    AU.stopBgm(90);
    yield 40;
    yield* UI.notice(this.game, '全军覆没……', { y: 60 });
    const ADS = require('../systems/ads.js');
    if (ADS.enabled() && !this.revived) {
      const c = yield* UI.choice(this.game, '要看一段广告，让大家重新站起来吗？\n（全员以一半 HP 复活，每场战斗限一次）', ['看广告复活', '放弃']);
      if (c === 0 && (yield* this.adRevive())) return true;
    }
    this.writeBack();
    this.finish('lose');
    return false;
  }
  *adRevive() {
    const game = this.game;
    const ADS = require('../systems/ads.js');
    const CU = require('../ui/curtain.js');
    const star = CU.pickHero();
    yield* CU.scene(game, star, 'sorry');
    const ok = yield ADS.show(game);
    if (!ok) {
      yield* UI.notice(game, '广告未看完，无法复活。');
      return false;
    }
    yield* CU.scene(game, star, 'thanks');
    this.revived = true;
    for (const h of this.heroes) {
      h.hp = Math.max(1, Math.floor(h.mhp * 0.5));
      h.status = {};
      h.buffs = { atk: 0, def: 0 };
      h.pose = 'idle';
      h.poseT = 0;
      h.atb = 0;
      h.waiting = false;
      h.defending = false;
      this.pop(h, '复活', '#60ff80');
    }
    this.queue = [];
    this.ready = [];
    game.flash = { color: '#fff6c0', a: 0.9 };
    AU.se('holy');
    AU.playBgm(this.bgm && AU.has(this.bgm) ? this.bgm : this.boss ? 'boss' : 'battle', { fade: 0, restart: true });
    this.phase = 'main';
    return true;
  }
  *escape() {
    this.phase = 'escape';
    for (let f = 0; f < 30; f++) {
      this.heroes.forEach((h) => {
        if (h.hp > 0) h.ox += 3;
      });
      yield 1;
    }
    this.writeBack();
    this.finish('escape');
  }
  writeBack() {
    for (const h of this.heroes) {
      h.ref.hp = h.hp;
      h.ref.mp = h.mp;
      const keep = {};
      if (h.hp > 0 && h.status.poison) keep.poison = true;
      if (h.hp > 0 && h.status.stone) keep.stone = true;
      h.ref.status = keep;
      h.ref.oath = h.oath || 0;
    }
  }
  finish(r) {
    this.result = r;
    this.done = true;
    this.phase = 'end';
  }
  // ---------- 绘制 ----------
  drawBg(ctx) {
    const W = this.game.W, H = this.game.H;
    const bg = this.bg;
    const conf = {
      field: { sky: ['#4a7be0', '#a8d0f8'], ground: 'grass', g2: 'grass2', horizon: 70 },
      cave: { sky: ['#0c0810', '#2a2030'], ground: 'cave_floor', g2: 'cave_floor', horizon: 64, wall: 'cave_wall' },
      boss: { sky: ['#08020c', '#301038'], ground: 'dark_floor', g2: 'dark_floor', horizon: 64, wall: 'pillar' },
      desert: { sky: ['#e08a50', '#f8d8a0'], ground: 'dune', g2: 'sand', horizon: 70, hill: '#c08850' },
      sea: { sky: ['#3a78d0', '#b8e0f8'], ground: 'water', g2: 'water2', horizon: 70, hill: '#5a7aa8' },
      snow: { sky: ['#8aa0c8', '#e8f0fa'], ground: 'snow', g2: 'ice', horizon: 70, hill: '#b8c8e0' },
      marsh: { sky: ['#5a6a70', '#a8b8a8'], ground: 'swamp', g2: 'grass2', horizon: 70, hill: '#4a6050' },
      ruins: { sky: ['#1a1008', '#4a3420'], ground: 'ruins_floor', g2: 'ruins_floor', horizon: 64, wall: 'mural' },
      library: { sky: ['#100a18', '#2a2038'], ground: 'floor_wood', g2: 'floor_wood', horizon: 64, wall: 'bookshelf' },
      monastery: { sky: ['#0a1020', '#283850'], ground: 'ice', g2: 'floor_stone', horizon: 64, wall: 'stone_wall' },
      tower: { sky: ['#0c0618', '#2a1840'], ground: 'tower_floor', g2: 'star_floor', horizon: 64, wall: 'tower_wall' },
      abyss: { sky: ['#000000', '#200808'], ground: 'ash', g2: 'ash', horizon: 64, wall: 'cave_wall', tint: 'rgba(160,30,20,' },
    }[bg] || { sky: ['#4a7be0', '#a8d0f8'], ground: 'grass', g2: 'grass2', horizon: 70 };
    const g = ctx.createLinearGradient(0, 0, 0, conf.horizon);
    g.addColorStop(0, conf.sky[0]);
    g.addColorStop(1, conf.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, conf.horizon);
    if (conf.wall) {
      for (let x = 0; x < W; x += 16) for (let y = 0; y < conf.horizon; y += 16) ctx.drawImage(G.tile(conf.wall), x, y);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, W, conf.horizon);
    } else {
      // 远山
      ctx.fillStyle = conf.hill || '#5c8a6a';
      for (let x = 0; x < W; x += 2) {
        const h = 14 + Math.sin(x / 37) * 8 + Math.sin(x / 13) * 3;
        ctx.fillRect(x, conf.horizon - h, 2, h);
      }
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.8;
      [[40, 18, 30], [W * 0.5, 12, 40], [W * 0.8, 26, 26]].forEach(([x, y, w]) => {
        ctx.fillRect(Math.round(x), y, w, 5);
        ctx.fillRect(Math.round(x) + 6, y - 3, w - 12, 3);
      });
      ctx.globalAlpha = 1;
    }
    for (let y = conf.horizon; y < H; y += 16)
      for (let x = 0; x < W; x += 16) ctx.drawImage(G.tile((x / 16 + y / 16) % 3 ? conf.ground : conf.g2), x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, conf.horizon, W, 3);
    if (conf.tint) {
      ctx.fillStyle = conf.tint + (0.12 + Math.sin(this.t / 40) * 0.06) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (bg === 'boss') {
      const a = 0.15 + Math.sin(this.t / 30) * 0.08;
      ctx.fillStyle = 'rgba(120,40,160,' + a + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }
  drawWorld(ctx) {
    this.drawBg(ctx);
    // 敌人
    for (const e of this.enemies) {
      if (e.alpha <= 0) continue;
      const x = Math.round(e.x + e.ox), y = Math.round(e.y + e.oy);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 4, y + e.h - 2, e.w - 8, 3);
      ctx.globalAlpha = e.alpha;
      const fl = e.flash > 0 && Math.floor(e.flash / 2) % 2 === 0;
      ctx.drawImage(e.dying ? G.enemy(e.sprite, '#b04080') : fl ? G.enemy(e.sprite, '#ffffff') : e.status.stone ? G.enemy(e.sprite, '#8c8c8c') : G.enemy(e.sprite), x, y);
      if (!e.dying) this.drawStatusFx(ctx, e, x, y);
      if (e.dying) {
        ctx.globalAlpha = e.alpha * e.alpha;
        ctx.drawImage(G.enemy(e.sprite), x, y);
      }
      ctx.globalAlpha = 1;
    }
    // 英雄
    for (const h of this.heroes) {
      let pose = h.pose;
      if (h.hp > 0 && pose === 'idle' && h.hp < h.mhp * 0.25) pose = 'hurt';
      if (h.hp <= 0) pose = 'ko';
      const x = Math.round(h.x + h.ox), y = Math.round(h.y + h.oy);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(x + 4, y + h.h - 2, h.w - 8, 3);
      const fl = h.flash > 0 && Math.floor(h.flash / 2) % 2 === 0;
      const bob = this.activeHero === h && Math.floor(this.t / 15) % 2 ? -1 : 0;
      if (h.status.stone || h.status.sleep) pose = h.status.stone ? 'idle' : 'hurt';
      ctx.drawImage(G.battler(h.battler, pose, fl ? '#ffffff' : h.status.stone ? '#8c8c8c' : null), x, y + bob);
      if (h.hp > 0) this.drawStatusFx(ctx, h, x, y);
      if (h.defending) {
        ctx.strokeStyle = 'rgba(160,200,255,0.7)';
        ctx.strokeRect(x - 2.5, y - 1.5, h.w + 4, h.h + 3);
      }
    }
    this.drawFx(ctx);
  }
  drawStatusFx(ctx, u, x, y) {
    const t = this.t;
    if (u.status.poison) {
      ctx.fillStyle = '#b060ff';
      ctx.fillRect(x + 4 + ((t >> 3) % 12), y - 2 - ((t >> 2) % 4), 2, 2);
    }
    if (u.status.sleep) {
      ctx.fillStyle = '#e0e0ff';
      const k = (t % 60) / 60;
      const zx = x + u.w - 4 + k * 6, zy = y - k * 10;
      ctx.fillRect(Math.round(zx), Math.round(zy), 4, 1);
      ctx.fillRect(Math.round(zx) + 2, Math.round(zy) + 1, 1, 1);
      ctx.fillRect(Math.round(zx) + 1, Math.round(zy) + 2, 1, 1);
      ctx.fillRect(Math.round(zx), Math.round(zy) + 3, 4, 1);
    }
    if (u.status.silence) {
      ctx.fillStyle = '#80d0ff';
      for (let i = 0; i < 3; i++) if (Math.floor(t / 15) % 4 > i) ctx.fillRect(x + u.w / 2 - 4 + i * 3, y - 4, 2, 2);
    }
  }
  drawFx(ctx) {
    for (const f of this.fx) {
      const k = f.t / f.life;
      const x = f.x, y = f.y;
      ctx.globalAlpha = 1 - k * 0.6;
      switch (f.type) {
        case 'slash': {
          ctx.fillStyle = '#ffffff';
          for (let i = -1; i <= 1; i++) {
            const len = Math.min(1, k * 3) * 22;
            for (let j = 0; j < len; j++) ctx.fillRect(Math.round(x - 11 + j + i * 5), Math.round(y - 11 + j), 2, 1);
          }
          break;
        }
        case 'hit': {
          ctx.fillStyle = k < 0.3 ? '#ffffff' : '#ffd040';
          const r = 4 + k * 10;
          f.parts.slice(0, 8).forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a) * r), Math.round(y + Math.sin(p.a) * r), 2, 2));
          break;
        }
        case 'fire': {
          f.parts.forEach((p, i) => {
            ctx.fillStyle = i % 3 === 0 ? '#fff080' : i % 3 === 1 ? '#ff8020' : '#e02010';
            const px = x + Math.cos(p.a) * p.r * 12, py = y + 8 - k * 30 * p.s + Math.sin(p.a) * 4;
            ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
          });
          break;
        }
        case 'ice': {
          f.parts.forEach((p, i) => {
            ctx.fillStyle = i % 2 ? '#e0ffff' : '#60c0ff';
            const px = x + (p.r - 0.5) * 28, py = y - 30 + k * 34 * p.s;
            ctx.fillRect(Math.round(px), Math.round(py), 2, 5);
          });
          break;
        }
        case 'thunder': {
          if (Math.floor(f.t / 3) % 2 === 0) {
            ctx.fillStyle = '#fff060';
            let px = x;
            for (let py = y - 60; py < y + 8; py += 4) {
              px += (Math.random() - 0.5) * 8;
              ctx.fillRect(Math.round(px), py, 3, 4);
            }
          }
          break;
        }
        case 'holy': {
          ctx.strokeStyle = '#fffbd0';
          ctx.beginPath();
          ctx.arc(x, y, 4 + k * 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          f.parts.forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a + k * 3) * 16 * p.r), Math.round(y + Math.sin(p.a + k * 3) * 16 * p.r), 2, 2));
          break;
        }
        case 'heal': {
          f.parts.forEach((p, i) => {
            ctx.fillStyle = i % 2 ? '#a0ffb0' : '#ffffff';
            ctx.fillRect(Math.round(x + (p.r - 0.5) * 22), Math.round(y + 10 - k * 28 * p.s), 2, 2);
          });
          break;
        }
        case 'dark': {
          ctx.fillStyle = '#a040e0';
          const r = 22 * (1 - k);
          f.parts.forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a + k * 6) * r), Math.round(y + Math.sin(p.a + k * 6) * r), 3, 3));
          break;
        }
        case 'charge': {
          ctx.fillStyle = '#ffffff';
          const r = 16 * (1 - k);
          f.parts.slice(0, 8).forEach((p) => ctx.fillRect(Math.round(x + Math.cos(p.a) * r), Math.round(y + Math.sin(p.a) * r), 2, 2));
          break;
        }
        default: {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  drawUI(ctx) {
    const W = this.game.W, H = this.game.H;
    const lx = Math.max(Math.round(W * 0.38), 168);
    const nx = 86; // 左侧留给指令窗口
    // 敌人名单
    G.win(ctx, 0, PANEL_Y, lx, H - PANEL_Y);
    const names = {};
    const order = [];
    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      if (!names[e.name]) {
        names[e.name] = 0;
        order.push(e.name);
      }
      names[e.name]++;
    });
    order.slice(0, 4).forEach((n, i) => G.text(ctx, n + (names[n] > 1 ? ' ×' + names[n] : ''), nx, PANEL_Y + 8 + i * 17, { size: 11 }));
    if (this.boss) {
      const b = this.enemies.find((e) => e.src.boss && e.hp > 0);
      if (b) G.bar(ctx, nx, H - 10, lx - nx - 10, 3, b.hp / b.mhp, '#e04060');
    }
    // 队伍状态
    G.win(ctx, lx, PANEL_Y, W - lx, H - PANEL_Y);
    const colHP = lx + 64;
    G.text(ctx, 'HP', colHP + 20, PANEL_Y + 4, { size: 8, color: '#a0a8d8' });
    this.heroes.forEach((h, i) => {
      const y = PANEL_Y + (this.heroes.length >= 4 ? 11 : 14) + i * (this.heroes.length >= 4 ? 18 : 22);
      const act = this.activeHero === h;
      const nameCol = h.hp <= 0 ? '#ff6060' : act ? '#ffe680' : '#ffffff';
      G.text(ctx, h.name, lx + 10, y, { size: 11, color: nameCol });
      let tx = lx + 10 + G.measure(ctx, h.name, 11) + 2;
      for (const k in h.status) {
        const tg = ST_TAG[k];
        if (!tg) continue;
        G.text(ctx, tg[0], tx, y + 2, { size: 8, color: tg[1] });
        tx += 9;
      }
      if (h.special === 'oath' && h.hp > 0) {
        const full = h.oath >= 100;
        G.bar(ctx, lx + 10, y + 13, 40, 2, h.oath / 100, full ? (Math.floor(this.t / 6) % 2 ? '#fff' : '#ff9040') : '#d06030');
      }
      const hpCol = h.hp <= 0 ? '#ff6060' : h.hp < h.mhp * 0.25 ? '#ffd040' : '#ffffff';
      G.text(ctx, h.hp + '/' + h.mhp, colHP + 46, y, { size: 11, color: hpCol, align: 'right' });
      G.text(ctx, 'MP ' + h.mp, colHP + 54, y, { size: 10, color: '#a0d0ff' });
      const bx = W - 64, bw = 54;
      const full = h.atb >= 100 && h.hp > 0;
      G.bar(ctx, bx, y + 4, bw, 5, h.hp > 0 ? h.atb / 100 : 0, full ? (Math.floor(this.t / 6) % 2 ? '#ffffff' : '#ffe040') : '#e0c040');
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.strokeRect(bx - 0.5, y + 3.5, bw + 1, 6);
    });
    // 自动战斗按钮
    if (this.phase === 'main' || this.phase === 'intro') {
      const r = this.autoRect();
      const on = !!ST.s.autoBattle;
      G.win(ctx, r.x, r.y, r.w, r.h, on ? { c1: '#2f9a4a', c2: '#0e4a1e', border: Math.floor(this.t / 20) % 2 ? '#ffffff' : '#a0ffa0' } : {});
      G.text(ctx, on ? '自动中' : '自动', r.x + r.w / 2, r.y + 3, { size: 11, align: 'center', color: on ? '#ffffff' : '#d0d4f0' });
    }
    // 行动名称
    if (this.msg) {
      const w = G.measure(ctx, this.msg.text, 12) + 30;
      G.win(ctx, (W - w) / 2, 4, w, 22);
      G.text(ctx, this.msg.text, W / 2, 9, { size: 12, align: 'center' });
    }
    // 伤害数字
    for (const p of this.pops) {
      const k = p.t;
      const bounce = k < 12 ? -Math.sin((k / 12) * Math.PI) * 10 : k < 18 ? -Math.sin(((k - 12) / 6) * Math.PI) * 3 : 0;
      ctx.globalAlpha = k > 45 ? (60 - k) / 15 : 1;
      G.text(ctx, p.text, p.x, p.y + bounce, { size: 12, bold: true, align: 'center', color: p.color });
      ctx.globalAlpha = 1;
    }
  }
}

module.exports = Battle;
