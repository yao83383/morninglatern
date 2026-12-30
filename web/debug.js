// 调试钩子：通过 URL hash 直接跳到指定状态，便于截图测试
// 例：index.html#new&map=village,15,12&step=60   #new&party=silas,mira,bran&lv=8&battle=f_wolf&step=200
window.addEventListener('load', function () {
  var h = decodeURIComponent(location.hash.slice(1));
  if (!h) return;
  setTimeout(function () {
    var g = GameGlobal.__game, R = window.__require;
    var ST = R('./js/systems/state.js'), DB = R('./js/data/db.js');
    function step(n) { for (var i = 0; i < n; i++) g.update(); }
    h.split('&').forEach(function (op) {
      var kv = op.split('='), k = kv[0], v = kv[1] || '';
      if (k === 'new') {
        g.tasks.clear(); g.ui.length = 0; g.busy = 0; g.fade = 0;
        ST.newGame();
        var s = DB.start; g.mapScene.load(s.map, s.x, s.y, s.dir); g.scene = g.mapScene;
      } else if (k === 'map') { var a = v.split(','); g.mapScene.load(a[0], +a[1], +a[2], a[3] || 'down'); g.scene = g.mapScene; }
      else if (k === 'party') ST.s.party = v.split(',');
      else if (k === 'lv') { for (var id in ST.s.heroes) ST.s.heroes[id].lv = +v; ST.healAll(); }
      else if (k === 'flag') v.split(',').forEach(function (f) { ST.setFlag(f, true); });
      else if (k === 'battle') { g.runTask(g.battleGen(v, {})); }
      else if (k === 'menu') g.openMenu();
      else if (k === 'script') g.runScript(v);
      else if (k === 'step') step(+v);
      else if (k === 'press') v.split(',').forEach(function (b) { g.input.latch[b] = true; step(10); });
      else if (k === 'pad') { var o = { x: 60, y: 180 }, v = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[v]; g.input.touches[77] = { role: 'pad', origin: o, p: { x: o.x + v[0] * 18, y: o.y + v[1] * 18 }, dir: kv[1] }; }
      else if (k === 'lead') { var arr = ST.s.party; arr.splice(arr.indexOf(v), 1); arr.unshift(v); }
      else if (k === 'holdA') { g.input.touches[78] = { role: 'a', p: { x: 0, y: 0 }, origin: { x: 0, y: 0 } }; }
      else if (k === 'shop') { var MENU = R('./js/ui/menu.js'); g.runTask(MENU.shop(g, v)); }
      else if (k === 'gold') { ST.s.gold = +v; }
      else if (k === 'equipmenu') { g.openMenu(); }
      else if (k === 'ad') { g.runTask(R('./js/ui/adpanel.js').adSupply(g)); }
      else if (k === 'chapter') { ST.s.chapter = +v; }
      else if (k === 'chests') { var A = R('./js/systems/ads.js'); var rs = v.split(',').map(function (rk) { return { type: 'gold', gold: 100, qty: 100, rarity: rk, name: rk === 'epic' ? '星穹斗篷' : rk === 'rare' ? '启明卷轴' : '1200 金币' }; }); g.runTask(R('./js/ui/chestfx.js').reveal(g, rs)); }
      else if (k === 'curtain') { var pr = v.split(','); g.runTask(R('./js/ui/curtain.js').scene(g, pr[0], pr[1])); }
      else if (k === 'coinbag') { g.runTask(R('./js/ui/chestfx.js').coinBag(g, +v)); }
      else if (k === 'herb5') { g.runTask(R('./js/ui/chestfx.js').reveal(g, [{ type: 'item', id: 'herb', qty: 5, rarity: 'common', name: '疗伤草 ×5' }])); }
      else if (k === 'doom') { var b = g.scene; if (b && b.heroes) b.heroes.forEach(function (h) { h.hp = 0; }); }
      else if (k === 'say') { var UI = R('./js/ui/ui.js'); g.runTask(UI.say(g, v, '塞拉斯，这一次……我会跟你一起去。\n你砍得倒魔物，可治不好伤口。')); }
      else if (k === 'hp') { var p = v.split(','); ST.s.heroes[p[0]].hp = +p[1]; }
    });
  }, 30);
});
// 模拟胶囊按钮外框，便于截图检查遮挡
window.addEventListener('load', function () {
  if (!/phone/.test(location.hash)) return;
  var r = wx.getMenuButtonBoundingClientRect();
  var d = document.createElement('div');
  d.style.cssText = 'position:fixed;border-radius:99px;background:rgba(255,255,255,.85);border:1px solid #ccc;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
  document.body.appendChild(d);
});
// 打开状态界面（调试）
window.addEventListener('load', function () {
  if (!/statusTest/.test(location.hash)) return;
  setTimeout(function () {
    var g = GameGlobal.__game;
    g.input.latch.menu = true;
  }, 400);
});
