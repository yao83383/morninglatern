// 入口：创建屏幕画布、启动主循环
require('./data/content.js');
const Game = require('./game.js');
const ST = require('./systems/state.js');

const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
let cssW = info.windowWidth, cssH = info.windowHeight;
const dpr = info.pixelRatio || 1;

const screen = typeof canvas !== 'undefined' ? canvas : wx.createCanvas();
screen.width = Math.round(cssW * dpr);
screen.height = Math.round(cssH * dpr);

const game = new Game(screen, cssW, cssH, info);
GameGlobal.__game = game;

// 切后台时自动存档
if (wx.onHide)
  wx.onHide(() => {
    try {
      if (ST.s && game.scene && game.scene.kind === 'map' && !game.busy) ST.save(0);
    } catch (e) {}
  });

let last = 0, acc = 0;
const STEP = 1000 / 60;
function loop(t) {
  if (!last) last = t;
  acc += Math.min(100, t - last);
  last = t;
  let n = 0;
  while (acc >= STEP && n < 4) {
    game.update();
    acc -= STEP;
    n++;
  }
  game.draw();
  requestAnimationFrame(loop);
}
game.toTitle();
requestAnimationFrame(loop);
