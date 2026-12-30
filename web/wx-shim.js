// 浏览器环境模拟 wx 小游戏 API（仅用于本地预览）
(function () {
  var screen = document.getElementById('screen');
  var first = true;
  window.GameGlobal = window;
  window.__adDevSimulate = true; // 浏览器预览：显示补给入口并使用模拟广告
  function touchList(e) {
    var out = [];
    if (e.changedTouches) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        out.push({ identifier: t.identifier, clientX: t.clientX, clientY: t.clientY });
      }
    } else out.push({ identifier: 999, clientX: e.clientX, clientY: e.clientY });
    return { touches: out, changedTouches: out };
  }
  var mouseDown = false;
  var imgDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  window.wx = {
    createCanvas: function () {
      if (first) { first = false; return screen; }
      return document.createElement('canvas');
    },
    getWindowInfo: function () {
      var w = window.innerWidth, h = window.innerHeight;
      var info = { windowWidth: w, windowHeight: h, pixelRatio: window.devicePixelRatio || 1 };
      // #phone：模拟刘海屏（左侧 44/844 宽度不安全）
      if (/phone/.test(location.hash)) info.safeArea = { left: Math.round(w * 0.052), right: w, top: 0, bottom: h, width: w - Math.round(w * 0.052), height: h };
      return info;
    },
    getMenuButtonBoundingClientRect: function () {
      var w = window.innerWidth, h = window.innerHeight;
      if (!/phone/.test(location.hash)) return null;
      var bw = w * 0.103, bh = h * 0.082;
      return { left: w - bw - w * 0.012, top: h * 0.02, right: w - w * 0.012, bottom: h * 0.02 + bh, width: bw, height: bh };
    },
    getSystemInfoSync: function () { return this.getWindowInfo(); },
    onTouchStart: function (cb) {
      screen.addEventListener('touchstart', function (e) { e.preventDefault(); cb(touchList(e)); }, { passive: false });
      screen.addEventListener('mousedown', function (e) { mouseDown = true; cb(touchList(e)); });
    },
    onTouchMove: function (cb) {
      screen.addEventListener('touchmove', function (e) { e.preventDefault(); cb(touchList(e)); }, { passive: false });
      screen.addEventListener('mousemove', function (e) { if (mouseDown) cb(touchList(e)); });
    },
    onTouchEnd: function (cb) {
      screen.addEventListener('touchend', function (e) { cb(touchList(e)); });
      window.addEventListener('mouseup', function (e) { if (mouseDown) { mouseDown = false; cb(touchList(e)); } });
    },
    onTouchCancel: function (cb) { screen.addEventListener('touchcancel', function (e) { cb(touchList(e)); }); },
    onKeyDown: function (cb) {
      window.addEventListener('keydown', function (e) {
        if (/Arrow|Space|Tab/.test(e.code)) e.preventDefault();
        if (!e.repeat) cb({ key: e.key, code: e.code });
      });
    },
    onKeyUp: function (cb) { window.addEventListener('keyup', function (e) { cb({ key: e.key, code: e.code }); }); },
    createWebAudioContext: function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      return new AC();
    },
    onShow: function (cb) { document.addEventListener('visibilitychange', function () { if (!document.hidden) cb(); }); },
    onHide: function (cb) { document.addEventListener('visibilitychange', function () { if (document.hidden) cb(); }); },
    getStorageSync: function (k) { var v = localStorage.getItem(k); return v == null ? '' : v; },
    setStorageSync: function (k, v) { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); },
    removeStorageSync: function (k) { localStorage.removeItem(k); },
    createInnerAudioContext: function () {
      var a = new Audio();
      var api = { volume: 1, loop: false };
      Object.defineProperty(api, 'src', { set: function (v) { a.src = /^(https?:|data:|\/)/.test(v) ? v : '../' + v; } });
      api.play = function () { a.volume = api.volume; a.loop = api.loop; var p = a.play(); if (p && p.catch) p.catch(function () {}); };
      api.stop = function () { a.pause(); a.currentTime = 0; };
      api.destroy = function () { a.pause(); };
      api.onError = function (cb) { a.addEventListener('error', cb); };
      return api;
    },
    createImage: function () {
      var img = new Image();
      Object.defineProperty(img, 'src', {
        set: function (v) { imgDesc.set.call(img, /^(https?:|data:|\/)/.test(v) ? v : '../' + v); },
        get: function () { return imgDesc.get.call(img); },
      });
      return img;
    },
  };
})();
