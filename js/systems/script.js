// 剧情脚本解释器（指令见 docs/DATA_SPEC.md）
const SCRIPTS = require('../data/scripts.js');
const DB = require('../data/db.js');
const ST = require('./state.js');
const UI = require('../ui/ui.js');
const MENU = require('../ui/menu.js');
const AU = require('./audio.js');

const ABORT = { abort: true };

function* moveAlong(game, id, path) {
  const ms = game.mapScene;
  const obj = id === 'player' ? ms.player : ms.ev(id) && ms.ev(id).m;
  if (!obj) return;
  const ev = id === 'player' ? null : ms.ev(id);
  if (ev) ev.scripted = true;
  ms.scriptMove = id === 'player';
  const map = { U: 'up', D: 'down', L: 'left', R: 'right' };
  for (const ch of String(path).toUpperCase()) {
    const d = map[ch];
    if (!d) continue;
    obj.step(d, 1);
    while (obj.moving) yield 1;
  }
  if (id === 'player') {
    ST.s.x = obj.x;
    ST.s.y = obj.y;
    ST.s.dir = obj.dir;
  }
  ms.scriptMove = false;
  if (ev) ev.scripted = false;
}

function* run(game, id, depth) {
  depth = depth || 0;
  if (depth > 40) {
    console.warn('脚本嵌套过深', id);
    return;
  }
  const cmds = SCRIPTS[id];
  if (!cmds) {
    console.warn('脚本不存在', id);
    return;
  }
  for (let pc = 0; pc < cmds.length; pc++) {
    const c = cmds[pc];
    const op = c[0];
    switch (op) {
      case 'say':
        yield* UI.say(game, c[1], c[2]);
        break;
      case 'if':
        if (ST.flag(c[1])) return yield* run(game, c[2], depth + 1);
        break;
      case 'ifnot':
        if (!ST.flag(c[1])) return yield* run(game, c[2], depth + 1);
        break;
      case 'ifitem':
        // ['ifitem', itemId, 数量, scriptId]：持有数量 >= 数量 时跳转
        if (ST.count(c[1]) >= (c[2] || 1)) return yield* run(game, c[3], depth + 1);
        break;
      case 'ifgold':
        if (ST.s.gold >= c[1]) return yield* run(game, c[2], depth + 1);
        break;
      case 'goto':
        return yield* run(game, c[1], depth + 1);
      case 'choice': {
        const opts = c[2] || [];
        const i = yield* UI.choice(game, c[1], opts.map((o) => o[0]));
        const tgt = opts[i] && opts[i][1];
        if (tgt) return yield* run(game, tgt, depth + 1);
        return;
      }
      case 'set':
        ST.setFlag(c[1], true);
        break;
      case 'unset':
        ST.setFlag(c[1], false);
        break;
      case 'item': {
        const it = DB.items[c[1]];
        const n = c[2] == null ? 1 : c[2];
        if (!it) break;
        ST.addItem(c[1], n);
        if (n > 0) AU.se('item');
        if (!c[3]) yield* UI.notice(game, (n >= 0 ? '获得了 ' : '失去了 ') + it.name + (Math.abs(n) > 1 ? ' ×' + Math.abs(n) : '') + (n >= 0 ? '！' : '。'));
        break;
      }
      case 'gold':
        ST.s.gold = Math.max(0, ST.s.gold + c[1]);
        if (!c[2]) yield* UI.notice(game, (c[1] >= 0 ? '获得了 ' : '支付了 ') + Math.abs(c[1]) + ' 金币。');
        break;
      case 'join':
        ST.join(c[1]);
        AU.se('levelup');
        yield* UI.notice(game, DB.heroes[c[1]].name + ' 加入了队伍！');
        break;
      case 'leave':
        ST.leave(c[1]);
        break;
      case 'heal':
        ST.healAll();
        break;
      case 'inn': {
        const price = c[1] || 0;
        const ok = yield* UI.confirm(game, '住宿一晚 ' + price + ' 金币，要休息吗？');
        if (!ok) break;
        if (ST.s.gold < price) {
          yield* UI.notice(game, '金币不够……');
          break;
        }
        ST.s.gold -= price;
        yield* game.fadeOut(30);
        ST.healAll();
        AU.stopBgm(0);
        AU.se('save');
        yield 70;
        AU.playBgm(game.mapScene.bgm, { restart: true, fade: 0 });
        yield* game.fadeIn(30);
        yield* UI.notice(game, '好好休息了一晚，HP/MP 全部恢复了！', { auto: 120 });
        break;
      }
      case 'shop':
        yield* MENU.shop(game, c[1]);
        break;
      case 'battle': {
        const r = yield* game.battleGen(c[1], { noEscape: true });
        if (r === 'lose') {
          if (c[2]) {
            ST.healAll();
            return yield* run(game, c[2], depth + 1);
          }
          yield* game.gameOver();
          return ABORT;
        }
        break;
      }
      case 'warp':
        yield* game.warpTo(c[1], c[2], c[3], c[4]);
        break;
      case 'face': {
        const ms = game.mapScene;
        if (c[1] === 'player') ms.player.dir = c[2];
        else if (ms.ev(c[1])) ms.ev(c[1]).m.dir = c[2];
        break;
      }
      case 'move':
        yield* moveAlong(game, c[1], c[2]);
        break;
      case 'show':
        ST.setFlag('_hide_' + game.mapScene.id + '_' + c[1], false);
        break;
      case 'hide':
        ST.setFlag('_hide_' + game.mapScene.id + '_' + c[1], true);
        break;
      case 'wait':
        yield c[1] || 30;
        break;
      case 'shake':
        game.shake = c[1] || 20;
        yield c[1] || 20;
        break;
      case 'flash':
        game.flash = { color: c[1] || '#ffffff', a: 1 };
        yield 10;
        break;
      case 'fadeout':
        yield* game.fadeOut(c[1] || 30);
        break;
      case 'fadein':
        yield* game.fadeIn(c[1] || 30);
        break;
      case 'tile':
        game.mapScene.setTile(c[1], c[2], c[3]);
        break;
      case 'bgm':
        if (c[1]) AU.playBgm(c[1]);
        else AU.stopBgm(c[2] || 30);
        break;
      case 'se':
        AU.se(c[1]);
        break;
      case 'chapter':
        ST.s.chapter = c[1];
        yield* game.chapterCard(c[1], c[2]);
        break;
      case 'forge':
        yield* MENU.forge(game);
        break;
      case 'learn': {
        const h = ST.hero(c[1]);
        if (h && DB.skills[c[2]] && ST.learn(h, c[2])) {
          AU.se('levelup');
          yield* UI.notice(game, DB.heroes[c[1]].name + ' 学会了「' + DB.skills[c[2]].name + '」！');
        }
        break;
      }
      case 'ship':
        ST.s.ship = { map: c[1], x: c[2], y: c[3] };
        ST.setFlag('has_ship', true);
        break;
      case 'status': {
        const h = ST.hero(c[1]);
        if (h) {
          const so = ST.normSt(h);
          if (c[2]) so[c[2]] = true;
          else h.status = {};
        }
        break;
      }
      case 'tip':
        yield* game.tip(c[1]);
        break;
      case 'end_game':
        yield* game.endGame();
        return ABORT;
      case 'notice':
        yield* UI.notice(game, c[1]);
        break;
      case 'end_demo':
        yield* game.endDemo();
        return ABORT;
      default:
        console.warn('未知指令', op, c);
    }
  }
}

module.exports = { run };
