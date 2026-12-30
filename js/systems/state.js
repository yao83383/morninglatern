// 游戏存档状态 + 角色属性计算 + 本地存档
const DB = require('../data/db.js');

const SAVE_KEY = 'starlantern_save_';
const SLOTS = [0, 1, 2, 3]; // 0 = 自动存档

const S = { cur: null };

function expNext(lv) {
  return 15 * lv * lv + 10 * lv;
}

function makeHero(id, lv) {
  const d = DB.heroes[id];
  const h = { id, lv: lv || d.lv || 1, exp: 0, equip: Object.assign({ weapon: null, armor: null, acc: null }, d.equip || {}), status: {}, extra: [], oath: 0 };
  const st = stats(h);
  h.hp = st.mhp;
  h.mp = st.mmp;
  return h;
}

function stats(h) {
  const d = DB.heroes[h.id];
  const L = h.lv - 1;
  const b = d.base, g = d.growth || {};
  const f = (k) => Math.floor((b[k] || 0) + (g[k] || 0) * L);
  const s = { mhp: f('hp'), mmp: f('mp'), atk: f('atk'), def: f('def'), mag: f('mag'), mdf: f('mdf'), spd: f('spd') };
  for (const slot of ['weapon', 'armor', 'acc']) {
    const it = h.equip[slot] && DB.items[h.equip[slot]];
    if (!it) continue;
    s.atk += it.atk || 0;
    s.def += it.def || 0;
    s.mag += it.mag || 0;
    s.mdf += it.mdf || 0;
    s.spd += it.spd || 0;
    s.mhp += it.hp || 0;
    s.mmp += it.mp || 0;
  }
  return s;
}

function skillsOf(h) {
  const d = DB.heroes[h.id];
  const base = Object.keys(d.skills || {})
    .map(Number)
    .filter((lv) => lv <= h.lv)
    .sort((a, b) => a - b)
    .map((lv) => d.skills[lv]);
  const all = base.concat(h.extra || []);
  return all.filter((id, i) => DB.skills[id] && all.indexOf(id) === i);
}

// 状态：对象形式 {poison:true, ...}；兼容旧存档的字符串
function normSt(h) {
  if (!h.status || typeof h.status === 'string') h.status = h.status ? { [h.status]: true } : {};
  return h.status;
}
function immuneOf(h) {
  const out = [];
  for (const slot of ['weapon', 'armor', 'acc']) {
    const it = h.equip && h.equip[slot] && DB.items[h.equip[slot]];
    if (it && it.immune) out.push(...it.immune);
  }
  return out;
}
// 当前等级可用的最强誓约技
function oathSkill(h) {
  const d = DB.heroes[h.id];
  if (!d.oath) return null;
  let best = null;
  Object.keys(d.oath)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((lv) => {
      if (lv <= h.lv && DB.skills[d.oath[lv]]) best = d.oath[lv];
    });
  return best;
}

function newGame() {
  const st = DB.start;
  const s = {
    party: st.party.slice(),
    heroes: {},
    gold: st.gold || 0,
    items: Object.assign({}, st.items || {}),
    flags: {},
    map: st.map,
    x: st.x,
    y: st.y,
    dir: st.dir || 'down',
    tileMods: {},
    frames: 0,
    expBoost: 0,
    repel: 0,
    ad: { day: '', n: 0 },
    battles: 0,
    chapter: 1,
    vehicle: null,
    ship: null,
  };
  for (const id in DB.heroes) s.heroes[id] = makeHero(id);
  S.cur = s;
  return s;
}

const api = {
  get s() {
    return S.cur;
  },
  newGame,
  expNext,
  stats,
  skillsOf,
  normSt,
  immuneOf,
  oathSkill,
  inParty(id) {
    return S.cur.party.indexOf(id) >= 0;
  },
  learn(h, skillId) {
    h.extra = h.extra || [];
    if (skillsOf(h).indexOf(skillId) >= 0) return false;
    h.extra.push(skillId);
    return true;
  },
  hero(id) {
    return S.cur.heroes[id];
  },
  partyHeroes() {
    return S.cur.party.map((id) => S.cur.heroes[id]);
  },
  flag(f) {
    return !!S.cur.flags[f];
  },
  setFlag(f, v) {
    if (v === false) delete S.cur.flags[f];
    else S.cur.flags[f] = true;
  },
  count(id) {
    return S.cur.items[id] || 0;
  },
  addItem(id, n) {
    const c = (S.cur.items[id] || 0) + n;
    if (c <= 0) delete S.cur.items[id];
    else S.cur.items[id] = Math.min(99, c);
  },
  join(id) {
    const s = S.cur;
    if (s.party.indexOf(id) >= 0) return;
    const h = s.heroes[id];
    const st = stats(h);
    h.hp = st.mhp;
    h.mp = st.mmp;
    s.party.push(id);
  },
  leave(id) {
    const s = S.cur;
    s.party = s.party.filter((p) => p !== id);
  },
  healAll() {
    for (const id in S.cur.heroes) {
      const h = S.cur.heroes[id];
      const st = stats(h);
      h.hp = st.mhp;
      h.mp = st.mmp;
      h.status = {};
    }
  },
  clampHero(h) {
    const st = stats(h);
    h.hp = Math.min(h.hp, st.mhp);
    h.mp = Math.min(h.mp, st.mmp);
  },
  // 返回 [{lv, skills:[id]}...]
  gainExp(h, n) {
    const out = [];
    if (h.hp <= 0) return out;
    h.exp += n;
    while (h.exp >= expNext(h.lv) && h.lv < 99) {
      h.exp -= expNext(h.lv);
      const before = stats(h);
      const oldSkills = skillsOf(h);
      h.lv++;
      const after = stats(h);
      h.hp += after.mhp - before.mhp;
      h.mp += after.mmp - before.mmp;
      const ns = skillsOf(h).filter((k) => oldSkills.indexOf(k) < 0);
      out.push({ lv: h.lv, skills: ns });
    }
    return out;
  },
  // ---------- 存档 ----------
  save(slot) {
    const s = S.cur;
    const lead = s.heroes[s.party[0]];
    const data = {
      v: 1,
      savedAt: Date.now(),
      summary: {
        lv: lead ? lead.lv : 1,
        name: lead ? DB.heroes[lead.id].name : '',
        map: s.map,
        chapter: s.chapter || 1,
        frames: s.frames,
        party: s.party.slice(),
      },
      state: s,
    };
    try {
      wx.setStorageSync(SAVE_KEY + slot, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error('save failed', e);
      return false;
    }
  },
  peek(slot) {
    try {
      const raw = wx.getStorageSync(SAVE_KEY + slot);
      if (!raw) return null;
      const d = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return d && d.state ? d : null;
    } catch (e) {
      return null;
    }
  },
  load(slot) {
    const d = api.peek(slot);
    if (!d) return false;
    const s = d.state;
    // 兼容：新增角色补全
    for (const id in DB.heroes) if (!s.heroes[id]) s.heroes[id] = makeHero(id);
    s.tileMods = s.tileMods || {};
    s.ad = s.ad || { day: '', n: 0 };
    s.chapter = s.chapter || 1;
    for (const id in s.heroes) {
      const h = s.heroes[id];
      normSt(h);
      h.equip.acc = h.equip.acc || null;
      h.extra = h.extra || [];
      h.oath = h.oath || 0;
    }
    S.cur = s;
    return true;
  },
  latestSlot() {
    let best = -1, t = 0;
    for (const i of SLOTS) {
      const d = api.peek(i);
      if (d && d.savedAt > t) {
        t = d.savedAt;
        best = i;
      }
    }
    return best;
  },
  SLOTS,
};

module.exports = api;
