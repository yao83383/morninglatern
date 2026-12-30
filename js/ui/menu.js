// 地图菜单、商店、旅店、存档界面
const G = require('../core/gfx.js');
const DB = require('../data/db.js');
const MAPS = require('../data/maps.js');
const ST = require('../systems/state.js');
const ADS = require('../systems/ads.js');
const UI = require('./ui.js');
const AU = require('../systems/audio.js');

function fmtTime(frames) {
  const m = Math.floor(frames / 3600);
  return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2);
}

const ROW_H = 44;
const NR = () => Math.max(3, Math.min(4, ST.s.party.length)); // 队伍面板行数

// 队伍面板（主菜单左侧）
function drawParty(ctx, game, x, y, w, highlight) {
  G.win(ctx, x, y, w, ROW_H * NR() + 12);
  ST.partyHeroes().forEach((h, i) => {
    const st = ST.stats(h);
    const d = DB.heroes[h.id];
    const ry = y + 6 + i * ROW_H;
    if (highlight === i) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 4, ry, w - 8, ROW_H - 2);
    }
    const face = G.face(d.portrait || h.id);
    if (face) G.drawSmooth(ctx, face, x + 22, ry + 2, 38, 38);
    else ctx.drawImage(G.battler(d.battler || h.id, h.hp > 0 ? 'idle' : 'ko'), x + 26, ry + 8, 24, 24);
    const tx = x + 68;
    G.text(ctx, d.name, tx, ry + 3, { size: 12, color: h.hp > 0 ? '#fff' : '#ff6060' });
    G.text(ctx, d.cls || '', tx, ry + 19, { size: 10, color: '#b0b8e0' });
    G.text(ctx, 'Lv ' + h.lv, tx + 62, ry + 3, { size: 11, color: '#ffe680' });
    const sto = ST.normSt(h);
    const tags = [['poison', '毒', '#c080ff'], ['silence', '默', '#80d0ff'], ['stone', '石', '#b0b0b0']].filter((x) => sto[x[0]]);
    tags.forEach((x, k) => G.text(ctx, x[1], tx + 62 + k * 11, ry + 19, { size: 10, color: x[2] }));
    const bx = tx + 104, bw = Math.max(60, w - (bx - x) - 12);
    G.text(ctx, 'HP', bx, ry + 2, { size: 9, color: '#a0a8d8' });
    G.text(ctx, h.hp + '/' + st.mhp, bx + bw, ry + 1, { size: 11, align: 'right' });
    G.bar(ctx, bx, ry + 15, bw, 3, h.hp / st.mhp, '#60e070');
    G.text(ctx, 'MP', bx, ry + 21, { size: 9, color: '#a0a8d8' });
    G.text(ctx, h.mp + '/' + st.mmp, bx + bw, ry + 20, { size: 11, align: 'right' });
    G.bar(ctx, bx, ry + 34, bw, 3, st.mmp ? h.mp / st.mmp : 0, '#60a0ff');
  });
}

function partyBounds(game) {
  return { x: 6, y: 6, w: game.W - 118 };
}

// 选择队员
function* pickMember(game, o) {
  o = o || {};
  const b = partyBounds(game);
  const list = new UI.List(game, {
    items: ST.partyHeroes().map((h) => ({ text: '' })),
    x: b.x + 2, y: b.y, w: 24, rowH: ROW_H, maxRows: 4, pad: 6, noWindow: true, noOutsideCancel: false,
    outsideHit: (p) => {
      if (UI.inRect(p, b.x, b.y, b.w, ROW_H * NR() + 12)) {
        const i = Math.floor((p.y - b.y - 6) / ROW_H);
        if (i >= 0 && i < ST.s.party.length) {
          list.cursor = i;
          list.finish(i);
          return true;
        }
      }
      return false;
    },
  });
  const hint = o.hint ? new UI.Box(game, { drawFn: (ctx) => {
    G.win(ctx, b.x, game.H - 28, b.w, 22);
    G.text(ctx, o.hint, b.x + 10, game.H - 23, { size: 11, color: '#ffe680' });
  } }) : null;
  if (hint) game.ui.push(hint);
  const r = yield* UI.run(game, list);
  if (hint) game.ui.splice(game.ui.indexOf(hint), 1);
  return r;
}

function* mainMenu(game) {
  const W = game.W, H = game.H;
  const b = partyBounds(game);
  const bg = new UI.Box(game, {
    drawFn: (ctx) => {
      ctx.fillStyle = 'rgba(0,0,20,0.55)';
      ctx.fillRect(0, 0, W, H);
      drawParty(ctx, game, b.x, b.y, b.w);
      const iy = H - 52;
      G.win(ctx, W - 106, iy, 100, 46);
      G.text(ctx, '金币', W - 98, iy + 7, { size: 10, color: '#a0a8d8' });
      G.text(ctx, ST.s.gold + ' G', W - 14, iy + 6, { size: 11, align: 'right', color: '#ffe680' });
      G.text(ctx, '时间', W - 98, iy + 25, { size: 10, color: '#a0a8d8' });
      G.text(ctx, fmtTime(ST.s.frames), W - 14, iy + 24, { size: 11, align: 'right' });
      const mn = (MAPS[ST.s.map] || {}).name || '';
      G.win(ctx, b.x, ROW_H * NR() + 22, b.w, 22);
      G.text(ctx, '所在地：' + mn, b.x + 10, ROW_H * NR() + 27, { size: 11 });
    },
  });
  game.ui.push(bg);
  let cur = 0;
  while (true) {
    const left = ADS.remaining();
    const items = [
      { id: 'item', text: '物品' }, { id: 'skill', text: '技能' }, { id: 'equip', text: '装备' }, { id: 'status', text: '状态' },
      { id: 'order', text: '队列' }, { id: 'quest', text: '任务' }, { id: 'save', text: '存档' },
    ];
    if (ADS.enabled()) items.push({ id: 'ad', text: '补给', right: left + '/' + ADS.CONFIG.dailyLimit, color: '#a0ffa0' });
    items.push({ id: 'settings', text: '设置' });
    const list = new UI.List(game, { items, x: W - 106, y: game.top, w: 100, rowH: 16, size: 12, maxRows: 9, cursor: cur });
    const c = yield* UI.run(game, list);
    if (c < 0) break;
    cur = c;
    const id = items[c].id;
    if (id === 'item') yield* itemMenu(game);
    else if (id === 'skill') yield* skillMenu(game);
    else if (id === 'equip') yield* equipMenu(game);
    else if (id === 'status') yield* statusMenu(game);
    else if (id === 'order') yield* orderMenu(game);
    else if (id === 'quest') yield* questMenu(game);
    else if (id === 'save') yield* saveMenu(game, true);
    else if (id === 'ad') yield* adSupply(game);
    else if (id === 'settings' && (yield* settingsMenu(game)) === 'title') {
      game.ui.splice(game.ui.indexOf(bg), 1);
      game.toTitle();
      return;
    }
  }
  const i = game.ui.indexOf(bg);
  if (i >= 0) game.ui.splice(i, 1);
}

// ---------- 队列（选择队长） ----------
function* orderMenu(game) {
  if (ST.s.party.length < 2) {
    yield* UI.notice(game, '队伍里只有一个人。', { auto: 60 });
    return;
  }
  const m = yield* pickMember(game, { hint: '选择队长（地图上行走的角色）' });
  if (m <= 0) return;
  const id = ST.s.party.splice(m, 1)[0];
  ST.s.party.unshift(id);
  yield* UI.notice(game, DB.heroes[id].name + ' 成为了队长。', { auto: 80 });
}

// ---------- 任务 ----------
function* questMenu(game) {
  const W = game.W, H = game.H;
  const qs = Object.keys(DB.quests || {}).filter((id) => {
    const q = DB.quests[id];
    return (q.start && ST.flag(q.start)) || (q.done && ST.flag(q.done));
  });
  const items = qs.map((id) => {
    const q = DB.quests[id];
    const done = q.done && ST.flag(q.done);
    return { text: q.name, right: done ? '已完成' : '进行中', rightColor: done ? '#80ff80' : '#ffe680', id };
  });
  const list = new UI.List(game, {
    items, x: 6, y: game.top, w: W - 12, rowH: 16, maxRows: 7, title: '任务', tapTwice: true, empty: '（还没有接到任务）',
    onDraw: (ctx, i) => {
      const q = items[i] && DB.quests[items[i].id];
      G.win(ctx, 6, H - 58, W - 12, 52);
      if (!q) return;
      const lines = G.wrap(ctx, (q.giver ? '委托人：' + q.giver + '　' : '') + (q.desc || '') + (q.reward ? '　报酬：' + q.reward : ''), W - 32, 11);
      lines.slice(0, 3).forEach((l, k) => G.text(ctx, l, 14, H - 52 + k * 14, { size: 11 }));
    },
  });
  while (true) {
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    list.done = false;
  }
}

// ---------- 锻造 ----------
function* forge(game) {
  const W = game.W, H = game.H;
  if (!ST.inParty('bran')) {
    yield* UI.notice(game, '需要布兰在队伍里才能锻造。');
    return;
  }
  let cur = 0;
  while (true) {
    const chOf = (id) => {
      const r = DB.recipes[id];
      if (r.chapter) return r.chapter;
      const m = /^c(\d)_/.exec(id);
      return m ? Number(m[1]) : 1;
    };
    const ids = Object.keys(DB.recipes || {}).filter((id) => DB.items[DB.recipes[id].result] && chOf(id) <= (ST.s.chapter || 1));
    const can = (r) => ST.s.gold >= (r.gold || 0) && Object.keys(r.materials || {}).every((m) => ST.count(m) >= r.materials[m]);
    const items = ids.map((id) => {
      const r = DB.recipes[id];
      return { text: DB.items[r.result].name, right: (r.gold || 0) + 'G', disabled: !can(r), id };
    });
    const list = new UI.List(game, {
      items, x: 6, y: game.top, w: W - 12, rowH: 15, maxRows: 7, cursor: cur, tapTwice: true, title: '布兰的锻造　持有 ' + ST.s.gold + 'G', empty: '（还没有可用的配方）',
      onDraw: (ctx, i) => {
        G.win(ctx, 6, H - 58, W - 12, 52);
        const r = items[i] && DB.recipes[items[i].id];
        if (!r) return;
        const it = DB.items[r.result];
        G.text(ctx, it.desc || '', 14, H - 52, { size: 11 });
        let x = 14;
        for (const m in r.materials || {}) {
          const have = ST.count(m), need = r.materials[m];
          const s = (DB.items[m] ? DB.items[m].name : m) + ' ' + have + '/' + need;
          G.text(ctx, s, x, H - 34, { size: 11, color: have >= need ? '#a0ffa0' : '#ff9090' });
          x += G.measure(ctx, s, 11) + 14;
        }
      },
    });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    const r = DB.recipes[items[c].id];
    if (!(yield* UI.confirm(game, '花费 ' + (r.gold || 0) + ' 金币和素材，锻造「' + DB.items[r.result].name + '」？'))) continue;
    ST.s.gold -= r.gold || 0;
    for (const m in r.materials || {}) ST.addItem(m, -r.materials[m]);
    ST.addItem(r.result, 1);
    AU.se('hit');
    game.shake = 8;
    yield 12;
    AU.se('hit');
    yield 12;
    AU.se('levelup');
    yield* UI.notice(game, '叮——当！' + '\n' + '锻造出了「' + DB.items[r.result].name + '」！');
  }
}

// ---------- 设置 ----------
function* settingsMenu(game) {
  const W = game.W;
  const st = AU.settings;
  let cur = 0;
  while (true) {
    const items = [
      { text: '背景音乐', right: st.bgm ? '开' : '关' },
      { text: '音效', right: st.se ? '开' : '关' },
      { text: '文字速度', right: ['慢', '中', '快'][st.textSpeed == null ? 1 : st.textSpeed] },
      { text: '战斗自动攻击', right: ST.s.autoBattle ? '开' : '关' },
      { text: '回到标题画面', color: '#ffb0b0' },
    ];
    const list = new UI.List(game, { items, x: (W - 220) / 2, y: 50, w: 220, rowH: 20, size: 12, cursor: cur, title: '设置' });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    if (c === 0) st.bgm = !st.bgm;
    else if (c === 1) st.se = !st.se;
    else if (c === 2) st.textSpeed = ((st.textSpeed == null ? 1 : st.textSpeed) + 1) % 3;
    else if (c === 3) ST.s.autoBattle = !ST.s.autoBattle;
    else if (c === 4) {
      if (yield* UI.confirm(game, '回到标题画面吗？（未存档的进度会丢失）')) return 'title';
      continue;
    }
    AU.applySettings();
  }
}

// ---------- 物品 ----------
function fieldUsable(it) {
  if (it && it.type === 'tome') return true;
  if (!it || it.type !== 'use' || it.field === false) return false;
  const e = it.effect || {};
  return !!(e.hp || e.mp || e.hpPct || e.revive || e.cure || e.expBoost || e.repel);
}
function applyHeal(h, e) {
  const st = ST.stats(h);
  const stObj = ST.normSt(h);
  const before = { hp: h.hp, mp: h.mp, status: JSON.stringify(stObj) };
  if (e.revive) {
    if (h.hp > 0) return false;
    h.hp = Math.max(1, Math.round(st.mhp * e.revive));
  } else if (h.hp <= 0) return false;
  if (e.hp) h.hp = Math.min(st.mhp, h.hp + e.hp);
  if (e.hpPct) h.hp = Math.min(st.mhp, h.hp + Math.round(st.mhp * e.hpPct));
  if (e.mp) h.mp = Math.min(st.mmp, h.mp + e.mp);
  if (e.cure) (e.cure === true ? Object.keys(stObj) : e.cure).forEach((k) => delete stObj[k]);
  return before.hp !== h.hp || before.mp !== h.mp || before.status !== JSON.stringify(stObj);
}

function* itemMenu(game) {
  const W = game.W, H = game.H;
  let cur = 0;
  while (true) {
    const ids = Object.keys(ST.s.items).filter((id) => DB.items[id]);
    ids.sort((a, b) => order(a) - order(b));
    const items = ids.map((id) => ({ text: DB.items[id].name, right: '×' + ST.count(id), disabled: !fieldUsable(DB.items[id]), id }));
    let desc = '';
    const list = new UI.List(game, {
      items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 16, maxRows: game.top > 10 ? 8 : 9, cursor: cur, title: '物品', tapTwice: true, empty: '（空）',
      onDraw: (ctx, i) => {
        const it = items[i] && DB.items[items[i].id];
        G.win(ctx, 6, H - 30, W - 12, 24);
        G.text(ctx, it ? it.desc || '' : '', 14, H - 24, { size: 11 });
      },
    });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    const id = items[c].id;
    const it = DB.items[id];
    const e = it.effect || {};
    if (it.type === 'tome') {
      const hid = it.hero || 'eileen';
      if (!ST.inParty(hid)) {
        yield* UI.notice(game, '书上的符文晦涩难懂……\n也许懂魔法的人能读懂。');
        continue;
      }
      const h = ST.hero(hid);
      if (!ST.learn(h, it.skill)) {
        yield* UI.notice(game, DB.heroes[hid].name + ' 已经掌握了这个法术。');
        continue;
      }
      ST.addItem(id, -1);
      AU.se('levelup');
      yield* UI.notice(game, DB.heroes[hid].name + ' 读完了 ' + it.name + '，\n学会了「' + DB.skills[it.skill].name + '」！');
      continue;
    }
    if (e.expBoost) {
      ST.s.expBoost = (ST.s.expBoost || 0) + e.expBoost;
      ST.addItem(id, -1);
      yield* UI.notice(game, '接下来 ' + ST.s.expBoost + ' 场战斗经验值×2！', { auto: 120 });
      continue;
    }
    if (e.repel) {
      ST.s.repel = (ST.s.repel || 0) + e.repel;
      ST.addItem(id, -1);
      yield* UI.notice(game, '点燃了驱魔香。魔物暂时不会靠近。', { auto: 120 });
      continue;
    }
    if (it.target === 'allies') {
      let any = false;
      ST.partyHeroes().forEach((h) => (any = applyHeal(h, e) || any));
      if (any) ST.addItem(id, -1);
      else yield* UI.notice(game, '没有效果。', { auto: 60 });
      continue;
    }
    // 单体：连续使用
    while (ST.count(id) > 0) {
      const m = yield* pickMember(game, { hint: '对谁使用 ' + it.name + '？（剩 ' + ST.count(id) + '）' });
      if (m < 0) break;
      const h = ST.partyHeroes()[m];
      if (applyHeal(h, e)) ST.addItem(id, -1);
      else yield* UI.notice(game, '没有效果。', { auto: 50 });
    }
  }
}
function order(id) {
  const t = DB.items[id].type;
  return ({ use: 0, tome: 1, material: 2, weapon: 3, armor: 4, accessory: 5, key: 6 }[t] || 0) * 1000 + Object.keys(DB.items).indexOf(id);
}

// ---------- 技能 ----------
function* skillMenu(game) {
  const W = game.W, H = game.H;
  const m = yield* pickMember(game, { hint: '谁的技能？' });
  if (m < 0) return;
  const h = ST.partyHeroes()[m];
  let cur = 0;
  while (true) {
    const ids = ST.skillsOf(h);
    const items = ids.map((id) => {
      const sk = DB.skills[id];
      const usable = sk.field && ['heal', 'revive', 'cure'].indexOf(sk.type) >= 0 && h.hp > 0 && h.mp >= (sk.mp || 0);
      return { text: sk.name, right: sk.mp || 0, disabled: !usable, id };
    });
    const list = new UI.List(game, {
      items, x: 6, y: game.top, w: W - 12, cols: 2, rowH: 16, maxRows: game.top > 10 ? 7 : 8, cursor: cur, tapTwice: true,
      title: DB.heroes[h.id].name + '  MP ' + h.mp + '/' + ST.stats(h).mmp, empty: '（还没有学会技能）',
      onDraw: (ctx, i) => {
        const sk = items[i] && DB.skills[items[i].id];
        G.win(ctx, 6, H - 30, W - 12, 24);
        G.text(ctx, sk ? sk.desc || '' : '', 14, H - 24, { size: 11 });
      },
    });
    const c = yield* UI.run(game, list);
    if (c < 0) return;
    cur = c;
    const sk = DB.skills[items[c].id];
    const targets = [];
    if (sk.target === 'allies') targets.push(...ST.partyHeroes());
    else {
      const t = yield* pickMember(game, { hint: '对谁使用 ' + sk.name + '？' });
      if (t < 0) continue;
      targets.push(ST.partyHeroes()[t]);
    }
    let any = false;
    for (const t of targets) {
      const st = ST.stats(t);
      const p = sk.power || 100;
      if (sk.type === 'heal' && t.hp > 0 && t.hp < st.mhp) {
        t.hp = Math.min(st.mhp, t.hp + Math.round(ST.stats(h).mag * (p / 100) * (0.9 + Math.random() * 0.1)));
        any = true;
      } else if (sk.type === 'revive' && t.hp <= 0) {
        t.hp = Math.max(1, Math.round(p <= 100 ? (st.mhp * p) / 100 : ST.stats(h).mag * (p / 100)));
        any = true;
      } else if (sk.type === 'cure' && t.hp > 0) {
        const so = ST.normSt(t);
        for (const k of sk.cures || ['poison', 'silence', 'sleep']) {
          if (so[k]) {
            delete so[k];
            any = true;
          }
        }
      }
    }
    if (any) h.mp -= sk.mp || 0;
    else yield* UI.notice(game, '没有效果。', { auto: 50 });
  }
}

// ---------- 装备 ----------
function* equipMenu(game) {
  const W = game.W;
  const m = yield* pickMember(game, { hint: '更换谁的装备？' });
  if (m < 0) return;
  const h = ST.partyHeroes()[m];
  const d = DB.heroes[h.id];
  let slotCur = 0;
  while (true) {
    const slots = ['weapon', 'armor', 'acc'];
    const nm = (id) => (id && DB.items[id] ? DB.items[id].name : '—');
    const st = ST.stats(h);
    const info = new UI.Box(game, {
      drawFn: (ctx) => {
        G.win(ctx, W / 2 + 4, game.top, W / 2 - 10, 120);
        G.text(ctx, d.name + '  Lv' + h.lv, W / 2 + 14, game.top + 6, { size: 12, color: '#ffe680' });
        const rows = [['攻击', st.atk], ['防御', st.def], ['魔力', st.mag], ['魔防', st.mdf], ['速度', st.spd]];
        rows.forEach((r, i) => {
          G.text(ctx, r[0], W / 2 + 14, game.top + 26 + i * 17, { size: 11, color: '#a0a8d8' });
          G.text(ctx, String(r[1]), W / 2 + 80, game.top + 26 + i * 17, { size: 11, align: 'right' });
        });
      },
    });
    game.ui.push(info);
    const list = new UI.List(game, {
      items: [{ text: '武器', right: nm(h.equip.weapon) }, { text: '防具', right: nm(h.equip.armor) }, { text: '饰品', right: nm(h.equip.acc) }],
      x: 6, y: 6, w: W / 2 - 6, rowH: 18, size: 12, cursor: slotCur, title: '装备',
    });
    const c = yield* UI.run(game, list);
    game.ui.splice(game.ui.indexOf(info), 1);
    if (c < 0) return;
    slotCur = c;
    const slot = slots[c];
    const ids = Object.keys(ST.s.items).filter((id) => {
      const it = DB.items[id];
      const ty = slot === 'acc' ? 'accessory' : slot;
      return it && it.type === ty && (!it.equip || it.equip.indexOf(h.id) >= 0);
    });
    const mainKey = { weapon: 'atk', armor: 'def', acc: null }[slot];
    const opts = [{ text: '（卸下）', id: null }].concat(ids.map((id) => {
      const o = { text: DB.items[id].name, right: '×' + ST.count(id), id };
      if (mainKey) {
        const r = gearDiff(h, slot, id).find((x) => x.k === mainKey);
        if (r.d) {
          o.right = (r.d > 0 ? '▲' : '▼') + Math.abs(r.d);
          o.rightColor = r.d > 0 ? '#5cf07a' : '#ff6b6b';
        }
      }
      return o;
    }));
    const preview = (id) => {
      const fake = { id: h.id, lv: h.lv, equip: Object.assign({}, h.equip) };
      fake.equip[slot] = id;
      return ST.stats(fake);
    };
    const pl = new UI.List(game, {
      items: opts, x: 6, y: 6, w: W / 2 - 6, rowH: 16, maxRows: 8, title: { weapon: '选择武器', armor: '选择防具', acc: '选择饰品' }[slot], tapTwice: true,
      onDraw: (ctx, i) => {
        const nid = opts[i] ? opts[i].id : null;
        const rows = gearDiff(h, slot, nid);
        G.win(ctx, W / 2 + 4, game.top, W / 2 - 10, 132);
        G.text(ctx, d.name + ' 装备后', W / 2 + 14, game.top + 6, { size: 12, color: '#ffe680' });
        rows.forEach((r, k) => {
          const yy = game.top + 24 + k * 14;
          G.text(ctx, r.n, W / 2 + 14, yy, { size: 10, color: '#a0a8d8' });
          G.text(ctx, String(r.a), W / 2 + 74, yy, { size: 10, align: 'right' });
          G.text(ctx, '→', W / 2 + 80, yy, { size: 10, color: '#a0a8d8' });
          G.text(ctx, String(r.b), W / 2 + 118, yy, { size: 10, align: 'right', color: r.d > 0 ? '#5cf07a' : r.d < 0 ? '#ff6b6b' : '#fff' });
          if (r.d) {
            arrow(ctx, W / 2 + 124, yy + 3, r.d > 0);
            G.text(ctx, String(Math.abs(r.d)), W / 2 + 133, yy, { size: 10, color: r.d > 0 ? '#5cf07a' : '#ff6b6b' });
          }
        });
        const it = nid && DB.items[nid];
        if (it) G.text(ctx, gearStatLine(it) || it.desc || '', W / 2 + 14, game.top + 24 + 7 * 14 + 2, { size: 9, color: '#c0c4e0' });
      },
    });
    const pc = yield* UI.run(game, pl);
    if (pc < 0) continue;
    const nid = opts[pc].id;
    const old = h.equip[slot];
    if (old) ST.addItem(old, 1);
    if (nid) ST.addItem(nid, -1);
    h.equip[slot] = nid;
    ST.clampHero(h);
  }
}


// ---------- 装备属性对比（商店 / 装备界面共用） ----------
const STAT_KEYS = [['atk', '攻击'], ['def', '防御'], ['mag', '魔力'], ['mdf', '魔防'], ['spd', '速度'], ['mhp', 'HP'], ['mmp', 'MP']];
const SLOT_OF = { weapon: 'weapon', armor: 'armor', accessory: 'acc' };
function isGear(it) {
  return it && !!SLOT_OF[it.type];
}
function canEquip(h, it) {
  return isGear(it) && (!it.equip || it.equip.indexOf(h.id) >= 0);
}
// 某角色把 slot 换成 newId 后的属性差
function gearDiff(h, slot, newId) {
  const fake = { id: h.id, lv: h.lv, equip: Object.assign({}, h.equip) };
  fake.equip[slot] = newId;
  const a = ST.stats(h), b = ST.stats(fake);
  return STAT_KEYS.map(([k, n]) => ({ k, n, a: a[k], b: b[k], d: b[k] - a[k] }));
}
// 小三角箭头：上升绿色、下降红色
function arrow(ctx, x, y, up) {
  ctx.fillStyle = up ? '#5cf07a' : '#ff6b6b';
  ctx.beginPath();
  if (up) {
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x + 3.5, y);
    ctx.lineTo(x + 7, y + 6);
  } else {
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3.5, y + 6);
    ctx.lineTo(x + 7, y);
  }
  ctx.closePath();
  ctx.fill();
}
// 一段属性变化文字：攻击 45→57 ▲12，返回绘制宽度
function drawDelta(ctx, x, y, r, full) {
  let cx = x;
  G.text(ctx, r.n, cx, y, { size: 10, color: '#a0a8d8' });
  cx += G.measure(ctx, r.n, 10) + 3;
  if (full) {
    const s = r.a + '→' + r.b;
    G.text(ctx, s, cx, y, { size: 10 });
    cx += G.measure(ctx, s, 10) + 2;
  }
  if (r.d !== 0) {
    arrow(ctx, cx, y + 3, r.d > 0);
    cx += 8;
    const s = String(Math.abs(r.d));
    G.text(ctx, s, cx, y, { size: 10, color: r.d > 0 ? '#5cf07a' : '#ff6b6b' });
    cx += G.measure(ctx, s, 10);
  }
  return cx - x;
}
// 道具自身的属性一行
function gearStatLine(it) {
  const m = { atk: 'atk', def: 'def', mag: 'mag', mdf: 'mdf', spd: 'spd', hp: 'mhp', mp: 'mmp' };
  const out = [];
  for (const k in m) if (it[k]) out.push(STAT_KEYS.find((x) => x[0] === m[k])[1] + (it[k] > 0 ? '+' : '') + it[k]);
  if (it.immune && it.immune.length) out.push('免疫:' + it.immune.map((x) => ({ poison: '毒', silence: '沉默', sleep: '睡眠', stone: '石化' }[x] || x)).join('/'));
  return out.join('  ');
}
// 全队对比面板
function drawGearCompare(ctx, x, y, w, h, itemId) {
  const it = DB.items[itemId];
  G.win(ctx, x, y, w, h);
  if (!it) return;
  G.text(ctx, it.name, x + 8, y + 5, { size: 12, color: '#ffe680' });
  const line = gearStatLine(it);
  if (line) G.text(ctx, line, x + w - 8, y + 6, { size: 10, align: 'right', color: '#d8dcf4' });
  let ry = y + 22;
  const heroes = ST.partyHeroes();
  const rowH = Math.min(34, Math.floor((h - 26) / Math.max(1, heroes.length)));
  heroes.forEach((hero) => {
    const d = DB.heroes[hero.id];
    const ok = canEquip(hero, it);
    const face = G.face(d.portrait || hero.id);
    ctx.globalAlpha = ok ? 1 : 0.4;
    if (face) G.drawSmooth(ctx, face, x + 6, ry + 1, rowH - 6, rowH - 6);
    else ctx.drawImage(G.char(d.sprite || hero.id, 'down', 0), x + 6, ry + 4, 16, 16);
    const tx = x + 6 + rowH - 2;
    G.text(ctx, d.name, tx, ry + 1, { size: 11, color: ok ? '#fff' : '#9098b8' });
    const slot = SLOT_OF[it.type];
    if (!ok) G.text(ctx, '无法装备', tx, ry + 15, { size: 10, color: '#9098b8' });
    else if (hero.equip[slot] === itemId) G.text(ctx, '已装备', tx, ry + 15, { size: 10, color: '#ffe680' });
    else {
      const cur = hero.equip[slot] && DB.items[hero.equip[slot]];
      G.text(ctx, '现：' + (cur ? cur.name : '—'), tx + 46, ry + 1, { size: 9, color: '#9098b8' });
      const diffs = gearDiff(hero, slot, itemId).filter((r) => r.d !== 0);
      if (!diffs.length) G.text(ctx, '无变化', tx, ry + 15, { size: 10, color: '#c0c4e0' });
      let cx = tx;
      for (const r of diffs) {
        if (cx > x + w - 40) break;
        cx += drawDelta(ctx, cx, ry + 15, r, diffs.length <= 2) + 8;
      }
    }
    ctx.globalAlpha = 1;
    ry += rowH;
  });
}

// ---------- 状态 ----------
function* statusMenu(game) {
  const W = game.W, H = game.H;
  let m = yield* pickMember(game, { hint: '查看谁的状态？' });
  if (m < 0) return;
  const h = ST.partyHeroes()[m];
  const d = DB.heroes[h.id];
  const st = ST.stats(h);
  const box = {
    done: false,
    update(inp) {
      if (inp.pressed.a || inp.pressed.b || inp.tap) this.done = true;
    },
    draw(ctx) {
      const dy = game.top - 6;
      ctx.save();
      ctx.translate(0, dy);
      G.win(ctx, 6, 6, W - 12, H - 12 - dy, { alpha: 1 });
      this.drawBody(ctx);
      ctx.restore();
    },
    drawBody(ctx) {
      const stand = G.standing(h.id);
      const face = G.face(d.portrait || h.id);
      if (stand) {
        // 全身立绘：靠右显示，高度贴合窗口
        const sh = H - 16 - (game.top - 6), sw = (stand.width / stand.height) * sh;
        ctx.globalAlpha = 0.95;
        G.drawSmooth(ctx, stand, W - sw - 4, 8, sw, sh);
        ctx.globalAlpha = 1;
      }
      if (face) G.drawSmooth(ctx, face, 16, 16, 64, 64);
      else ctx.drawImage(G.battler(d.battler || h.id, 'idle'), 24, 24, 48, 48);
      G.text(ctx, d.name, 92, 18, { size: 14, color: '#ffe680' });
      G.text(ctx, d.cls + '   Lv ' + h.lv, 92, 38, { size: 12 });
      G.text(ctx, '下一级还需 ' + (ST.expNext(h.lv) - h.exp) + ' 经验', 92, 56, { size: 11, color: '#b0b8e0' });
      const rows = [['HP', h.hp + '/' + st.mhp], ['MP', h.mp + '/' + st.mmp], ['攻击', st.atk], ['防御', st.def], ['魔力', st.mag], ['魔防', st.mdf], ['速度', st.spd]];
      rows.forEach((r, i) => {
        G.text(ctx, r[0], 22, 90 + i * 17, { size: 11, color: '#a0a8d8' });
        G.text(ctx, String(r[1]), 130, 90 + i * 17, { size: 11, align: 'right' });
      });
      const nm = (id) => (id && DB.items[id] ? DB.items[id].name : '—');
      G.text(ctx, '武器  ' + nm(h.equip.weapon), 160, 90, { size: 11 });
      G.text(ctx, '防具  ' + nm(h.equip.armor), 160, 107, { size: 11 });
      G.text(ctx, '饰品  ' + nm(h.equip.acc), 160, 124, { size: 11 });
      G.text(ctx, '技能', 160, 144, { size: 11, color: '#a0a8d8' });
      ST.skillsOf(h).slice(0, 12).forEach((id, i) => {
        const sk = DB.skills[id];
        G.text(ctx, sk.name + (sk.mp ? ' ' + sk.mp : ''), 160 + (i % 3) * 84, 160 + Math.floor(i / 3) * 15, { size: 10 });
      });
      if (d.bio && !stand) {
        const lines = G.wrap(ctx, d.bio, W - 120 - 200, 10);
        lines.slice(0, 4).forEach((l, i) => G.text(ctx, l, 280, 18 + i * 14, { size: 10, color: '#c0c4e0' }));
      }
    },
  };
  yield* UI.run(game, box);
}

// ---------- 存档 / 读档 ----------
function slotLabel(i) {
  const d = ST.peek(i);
  const name = i === 0 ? '自动' : '存档 ' + i;
  if (!d) return { text: name, right: '— 空 —' };
  const sm = d.summary || {};
  const mn = (MAPS[sm.map] || {}).name || '';
  return { text: name + '  ' + (sm.chapter > 1 ? '第' + sm.chapter + '章 ' : '') + mn, right: 'Lv' + sm.lv + '  ' + fmtTime(sm.frames || 0) };
}
function* saveMenu(game, isSave) {
  const W = game.W;
  const slots = isSave ? [1, 2, 3] : [0, 1, 2, 3];
  const items = slots.map((i) => {
    const l = slotLabel(i);
    if (!isSave && l.right === '— 空 —') l.disabled = true;
    return l;
  });
  const list = new UI.List(game, { items, x: (W - 300) / 2, y: 40, w: 300, rowH: 22, size: 12, title: isSave ? '保存到哪个位置？' : '读取哪个存档？' });
  const c = yield* UI.run(game, list);
  if (c < 0) return -1;
  const slot = slots[c];
  if (isSave) {
    if (ST.peek(slot) && !(yield* UI.confirm(game, '覆盖这个存档吗？'))) return -1;
    const ok = ST.save(slot);
    yield* UI.notice(game, ok ? '已保存。' : '存档失败！', { auto: 80 });
  }
  return slot;
}

// ---------- 广告补给 ----------
function* adSupply(game) {
  yield* require('./adpanel.js').adSupply(game);
}

// ---------- 商店 ----------
function* shop(game, shopId) {
  const W = game.W, H = game.H;
  const stock = (DB.shops[shopId] || []).filter((id) => DB.items[id]);
  const goldBox = new UI.Box(game, {
    drawFn: (ctx) => {
      G.win(ctx, Math.min(W - 110, game.capL - 108), 6, 104, 22);
      G.text(ctx, ST.s.gold + ' G', Math.min(W - 110, game.capL - 108) + 94, 11, { size: 12, align: 'right', color: '#ffe680' });
    },
  });
  game.ui.push(goldBox);
  let mode = 0;
  while (true) {
    mode = yield* UI.run(game, new UI.List(game, { items: [{ text: '购买' }, { text: '出售' }, { text: '离开' }], x: 6, y: 6, w: 80, rowH: 17, size: 12, cursor: mode }));
    if (mode < 0 || mode === 2) break;
    let cur = 0;
    while (true) {
      const buying = mode === 0;
      const ids = buying ? stock : Object.keys(ST.s.items).filter((id) => DB.items[id] && DB.items[id].type !== 'key' && DB.items[id].price);
      const price = (id) => (buying ? DB.items[id].price : Math.floor(DB.items[id].price / 2));
      const items = ids.map((id) => ({ text: DB.items[id].name, right: price(id) + 'G', disabled: buying && price(id) > ST.s.gold, id }));
      const LW = Math.round(W * 0.42);
      const list = new UI.List(game, {
        items, x: 6, y: 32, w: LW, cols: 1, rowH: 15, maxRows: 12, cursor: cur, tapTwice: true, title: buying ? '购买' : '出售', empty: '（没有可出售的物品）',
        onDraw: (ctx, i) => {
          const id = items[i] && items[i].id;
          const px = LW + 10, pw = W - px - 6, py = 32, ph = H - py - 6;
          if (!id) return G.win(ctx, px, py, pw, ph);
          const it = DB.items[id];
          if (isGear(it)) {
            drawGearCompare(ctx, px, py, pw, ph - 20, id);
            G.win(ctx, px, py + ph - 20, pw, 20);
            G.text(ctx, '持有 ' + ST.count(id) + '　' + (it.desc || ''), px + 8, py + ph - 16, { size: 10, color: '#c0c4e0' });
          } else {
            G.win(ctx, px, py, pw, ph);
            G.text(ctx, it.name, px + 8, py + 6, { size: 12, color: '#ffe680' });
            G.wrap(ctx, it.desc || '', pw - 16, 11).slice(0, 5).forEach((l, k) => G.text(ctx, l, px + 8, py + 26 + k * 15, { size: 11 }));
            G.text(ctx, '持有 ' + ST.count(id), px + 8, py + ph - 18, { size: 10, color: '#b0b8e0' });
          }
        },
      });
      // 装备类在列表右侧标出"有人能提升"
      items.forEach((o) => {
        const it = DB.items[o.id];
        if (buying && isGear(it)) {
          const better = ST.partyHeroes().some((h) => canEquip(h, it) && gearDiff(h, SLOT_OF[it.type], o.id).some((r) => r.d > 0) && !gearDiff(h, SLOT_OF[it.type], o.id).some((r) => r.d < 0));
          if (better) o.mark = 'up';
        }
      });
      const c = yield* UI.run(game, list);
      if (c < 0) break;
      cur = c;
      const id = items[c].id;
      const it = DB.items[id];
      const max = buying ? Math.min(99 - ST.count(id), Math.floor(ST.s.gold / price(id))) : ST.count(id);
      if (max <= 0) continue;
      const q = yield* UI.run(game, new UI.Quantity(game, { label: it.name, max, price: price(id) }));
      if (!q) continue;
      if (buying) {
        ST.s.gold -= price(id) * q;
        ST.addItem(id, q);
      } else {
        ST.s.gold += price(id) * q;
        ST.addItem(id, -q);
      }
      if (buying && isGear(it)) {
        // 询问是否立即装备
        const who = ST.partyHeroes().filter((h) => canEquip(h, it));
        if (who.length && (yield* UI.confirm(game, '现在就装备吗？'))) {
          let h = who[0];
          if (who.length > 1) {
            const k = yield* UI.choice(game, '给谁装备？', who.map((x) => {
              const ds = gearDiff(x, SLOT_OF[it.type], id).filter((r) => r.d);
              return DB.heroes[x.id].name + (ds.length ? '  ' + ds.slice(0, 2).map((r) => r.n + (r.d > 0 ? '▲' : '▼') + Math.abs(r.d)).join(' ') : '');
            }));
            h = who[k] || who[0];
          }
          const sl = SLOT_OF[it.type];
          const old = h.equip[sl];
          if (old) ST.addItem(old, 1);
          ST.addItem(id, -1);
          h.equip[sl] = id;
          ST.clampHero(h);
        }
      }
    }
  }
  game.ui.splice(game.ui.indexOf(goldBox), 1);
}

module.exports = { mainMenu, saveMenu, shop, fmtTime, adSupply, forge };
