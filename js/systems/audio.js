// 音频：BGM（循环、淡入淡出）+ 音效。优先 WebAudio，不支持时 BGM 回退到 InnerAudioContext + 临时 WAV 文件。
const SY = require('./synth.js');
let MUSIC = {};
try {
  MUSIC = require('../data/music.js');
} catch (e) {
  console.warn('music.js 未就绪');
}

const SR = 22050;
const SETTINGS_KEY = 'starlantern_settings';

const SFX = {
  cursor: { wave: 'square', duty: 0.25, f0: 1200, f1: 1200, dur: 0.035, vol: 0.08 },
  ok: { wave: 'square', duty: 0.25, f0: 880, f1: 1760, dur: 0.07, vol: 0.1 },
  cancel: { wave: 'square', duty: 0.25, f0: 700, f1: 350, dur: 0.07, vol: 0.1 },
  bad: { wave: 'square', duty: 0.5, f0: 140, f1: 110, dur: 0.14, vol: 0.12 },
  text0: { wave: 'square', duty: 0.5, f0: 560, f1: 540, dur: 0.022, vol: 0.045 },
  text1: { wave: 'square', duty: 0.5, f0: 760, f1: 740, dur: 0.022, vol: 0.04 },
  text2: { wave: 'square', duty: 0.5, f0: 400, f1: 380, dur: 0.026, vol: 0.05 },
  text3: { wave: 'triangle', f0: 300, f1: 280, dur: 0.03, vol: 0.09 },
  hit: { wave: 'noise', f0: 1, f1: 1, dur: 0.12, decay: 28, vol: 0.32 },
  crit: { wave: 'noise', f0: 1, f1: 1, dur: 0.22, decay: 14, vol: 0.4 },
  slash: { wave: 'noise', f0: 1, f1: 1, dur: 0.1, decay: 35, vol: 0.25 },
  miss: { wave: 'sine', f0: 900, f1: 350, dur: 0.12, vol: 0.12 },
  magic: { wave: 'triangle', f0: 300, f1: 1500, dur: 0.32, curve: 0.6, vol: 0.18 },
  fire: { wave: 'noise', f0: 1, f1: 1, dur: 0.45, decay: 6, vol: 0.25 },
  ice: { wave: 'square', duty: 0.125, f0: 2400, f1: 1800, dur: 0.3, vol: 0.06 },
  thunder: { wave: 'noise', f0: 1, f1: 1, dur: 0.55, decay: 4.5, vol: 0.38 },
  dark: { wave: 'saw', f0: 220, f1: 70, dur: 0.45, vol: 0.12 },
  holy: { track: { bpm: 480, channels: [{ inst: 'bell', notes: 'E6:1 G#6:1 B6:1 E7:4' }] } },
  heal: { track: { bpm: 420, channels: [{ inst: 'bell', notes: 'C6:1 E6:1 G6:1 C7:4' }] } },
  buff: { track: { bpm: 360, channels: [{ inst: 'lead2', notes: 'G5:1 C6:1 G6:3' }] } },
  die: { wave: 'square', duty: 0.5, f0: 500, f1: 50, dur: 0.35, vol: 0.12 },
  escape: { wave: 'square', duty: 0.25, f0: 300, f1: 1400, dur: 0.28, vol: 0.1 },
  encounter: { track: { bpm: 600, channels: [{ inst: 'lead2', notes: 'C5:1 E5:1 G5:1 C6:1 E5:1 G5:1 C6:1 E6:1 G5:1 C6:1 E6:1 G6:3' }] } },
  chest: { track: { bpm: 360, channels: [{ inst: 'bell', notes: 'G5:1 C6:1 E6:4' }] } },
  save: { track: { bpm: 200, channels: [{ inst: 'bell', notes: 'E6:2 G6:2 C7:6' }] } },
  levelup: { track: { bpm: 300, channels: [{ inst: 'lead', notes: 'C5:2 E5:2 G5:2 C6:2 R:1 G5:1 C6:6' }, { inst: 'pad', notes: 'C4+E4:8 E4+G4:8' }] } },
  // ---- 开箱 ----
  drumroll: { track: { bpm: 520, channels: [{ inst: 'drums', notes: 'S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1 S:1', vol: 0.7 }, { inst: 'sbass', notes: 'C2:4 C#2:4 D2:4 D#2:4 E2:4 F2:4', vol: 0.8 }] } },
  burst: { track: { bpm: 480, channels: [{ inst: 'drums', notes: 'K+C:6 K:2', vol: 1.2 }, { inst: 'lead2', notes: 'C4:1 G4:1 C5:1 G5:1 C6:4' }] } },
  chestland: { track: { bpm: 600, channels: [{ inst: 'drums', notes: 'K+T:3' }] } },
  jingle_common: { track: { bpm: 380, channels: [{ inst: 'bell', notes: 'C6:2 E6:2 G6:6' }, { inst: 'pad', notes: 'C4+E4+G4:10' }] } },
  jingle_rare: { track: { bpm: 380, channels: [{ inst: 'lead', notes: 'G5:1 B5:1 D6:1 G6:2 F#6:1 G6:1 B6:6' }, { inst: 'bell', notes: 'G6:2 D6:2 G6:2 B6:7' }, { inst: 'pad', notes: 'G4+B4+D5:13' }] } },
  jingle_epic: { track: { bpm: 360, channels: [{ inst: 'lead', notes: 'C6:1 E6:1 G6:1 C7:2 G6:1 C7:1 E7:1 D7:1 C7:7' }, { inst: 'bell', notes: 'C7:2 G6:2 E7:2 C7:2 G7:8' }, { inst: 'strings', notes: 'C5+E5+G5:8 F5+A5+C6:4 E5+G5+C6:4' }, { inst: 'drums', notes: 'K+C:4 S:1 S:1 S:1 S:1 K+C:6' }] } },
  // ---- 搞笑过场 ----
  boing: { wave: 'square', duty: 0.5, f0: 160, f1: 620, dur: 0.28, curve: 0.5, vol: 0.12 },
  bonk: { track: { bpm: 600, channels: [{ inst: 'drums', notes: 'K+T:3', vol: 1.3 }, { inst: 'bell', notes: 'E5:1 C5:3' }] } },
  whoosh: { wave: 'noise', f0: 1, f1: 1, dur: 0.35, decay: 7, vol: 0.22 },
  skid: { wave: 'noise', f0: 1, f1: 1, dur: 0.3, decay: 9, vol: 0.18 },
  pop: { wave: 'sine', f0: 500, f1: 1200, dur: 0.08, vol: 0.15 },
  dash: { wave: 'square', duty: 0.25, f0: 300, f1: 900, dur: 0.18, vol: 0.08 },
  coin: { wave: 'square', duty: 0.25, f0: 1800, f1: 2600, dur: 0.06, vol: 0.06 },
  item: { track: { bpm: 420, channels: [{ inst: 'pluck', notes: 'E6:1 C6:1 G6:3' }] } },
};

const A = {
  ctx: null,
  mode: 'none',
  cache: {},
  cur: null,
  curName: null,
  settings: { bgm: true, se: true, textSpeed: 1 },
  fadeList: [],
  lastText: 0,
};

function loadSettings() {
  try {
    const raw = wx.getStorageSync(SETTINGS_KEY);
    if (raw) Object.assign(A.settings, typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch (e) {}
}

A.saveSettings = function () {
  try {
    wx.setStorageSync(SETTINGS_KEY, JSON.stringify(A.settings));
  } catch (e) {}
};

A.init = function () {
  loadSettings();
  try {
    if (wx.createWebAudioContext) {
      A.ctx = wx.createWebAudioContext();
      A.mode = 'web';
    } else if (wx.createInnerAudioContext && wx.getFileSystemManager) {
      A.mode = 'inner';
    }
  } catch (e) {
    console.warn('audio init failed', e);
    A.mode = 'none';
  }
  // 首次触摸时恢复音频（iOS / 浏览器自动播放限制）
  const resume = () => {
    if (A.ctx && A.ctx.resume && A.ctx.state !== 'running') A.ctx.resume();
  };
  try {
    wx.onTouchStart(resume);
    if (wx.onKeyDown) wx.onKeyDown(resume);
    if (wx.onShow) wx.onShow(() => {
      resume();
      if (A.mode === 'inner' && A.cur && A.cur.inner) A.cur.inner.play();
    });
  } catch (e) {}
};

const MAX_MUSIC_CACHE = 6;
let lru = [];
function touch(key) {
  lru = lru.filter((k) => k !== key);
  lru.push(key);
  while (lru.length > MAX_MUSIC_CACHE) {
    const old = lru.shift();
    if (A.cur && 'm:' + A.cur.name === old) {
      lru.unshift(old);
      break;
    }
    delete A.cache[old];
  }
}
function pcmOf(name, isSfx) {
  const key = (isSfx ? 's:' : 'm:') + name;
  if (!isSfx) touch(key);
  if (A.cache[key]) return A.cache[key];
  const def = isSfx ? SFX[name] : MUSIC[name];
  if (!def) return null;
  const pcm = isSfx ? SY.renderSfx(def, SR) : SY.render(def, SR);
  A.cache[key] = { pcm, buffer: null, file: null };
  return A.cache[key];
}

function bufferOf(entry) {
  if (entry.buffer) return entry.buffer;
  const d = entry.pcm.data;
  const b = A.ctx.createBuffer(1, d.length, SR);
  if (b.copyToChannel) b.copyToChannel(d, 0);
  else b.getChannelData(0).set(d);
  entry.buffer = b;
  entry.pcm = { sr: entry.pcm.sr, loopEnd: entry.pcm.loopEnd, data: null }; // 释放 PCM，只保留 AudioBuffer
  return b;
}

function fileOf(name, entry) {
  if (entry.file) return entry.file;
  const fs = wx.getFileSystemManager();
  const p = wx.env.USER_DATA_PATH + '/bgm_' + name + '.wav';
  fs.writeFileSync(p, SY.toWav(entry.pcm));
  entry.file = p;
  entry.pcm = { sr: entry.pcm.sr, data: null };
  return p;
}

// 后台预渲染（标题画面空闲时调用）
A.warm = function (names) {
  const list = (names || Object.keys(MUSIC)).slice();
  const next = () => {
    const n = list.shift();
    if (!n) return;
    try {
      const e = pcmOf(n, false);
      if (e && A.mode === 'web') bufferOf(e);
    } catch (err) {
      console.warn('warm', n, err);
    }
    setTimeout(next, 40);
  };
  setTimeout(next, 200);
};

function stopCur(fadeFrames) {
  const c = A.cur;
  if (!c) return;
  A.cur = null;
  if (c.inner) {
    try {
      c.inner.stop();
      c.inner.destroy();
    } catch (e) {}
    return;
  }
  if (!fadeFrames) {
    try {
      c.src.stop();
    } catch (e) {}
    return;
  }
  A.fadeList.push({ c, t: fadeFrames, n: fadeFrames, from: c.gain.gain.value });
}

A.playBgm = function (name, opts) {
  opts = opts || {};
  if (name === A.curName && A.cur && !opts.restart) return;
  stopCur(opts.fade == null ? 20 : opts.fade);
  A.curName = name;
  if (!name || !A.settings.bgm || A.mode === 'none' || !MUSIC[name]) return;
  try {
    const e = pcmOf(name, false);
    if (!e) return;
    const loop = MUSIC[name].loop !== false;
    if (A.mode === 'web') {
      const src = A.ctx.createBufferSource();
      src.buffer = bufferOf(e);
      src.loop = loop;
      const gain = A.ctx.createGain();
      gain.gain.value = 0.9;
      src.connect(gain);
      gain.connect(A.ctx.destination);
      src.start(0);
      A.cur = { src, gain, name };
    } else if (A.mode === 'inner') {
      const ia = wx.createInnerAudioContext();
      ia.src = fileOf(name, e);
      ia.loop = loop;
      ia.volume = 0.9;
      ia.play();
      A.cur = { inner: ia, name };
    }
  } catch (err) {
    console.warn('bgm', name, err);
  }
};

A.stopBgm = function (fade) {
  stopCur(fade == null ? 30 : fade);
  A.curName = null;
};

// 角色拟人声：phrase = 'sorry' | 'thanks' | 'yay'
const VOICE_PITCH = { silas: 1.0, mira: 1.35, bran: 0.62, eileen: 1.18 };
const PHRASES = {
  // "对不起~"：嘟-布-奇～（先降后摇摆上扬，带点委屈）
  sorry: (b) => [
    { f0: b * 1.3, f1: b * 1.1, d: 0.13, v: 'o' },
    { f0: b * 1.05, f1: b * 0.9, d: 0.12, v: 'u' },
    { f0: b * 1.2, f1: b * 0.85, d: 0.18, v: 'i' },
    { f0: b * 0.9, f1: b * 1.25, d: 0.32, v: 'i' },
  ],
  // "谢谢您！"：嘻-嘻-嗯～（欢快上扬）
  thanks: (b) => [
    { f0: b * 1.1, f1: b * 1.25, d: 0.1, v: 'e' },
    { f0: b * 1.25, f1: b * 1.4, d: 0.1, v: 'e' },
    { f0: b * 1.3, f1: b * 1.9, d: 0.34, v: 'i' },
  ],
  yay: (b) => [
    { f0: b * 1.2, f1: b * 1.6, d: 0.12, v: 'a' },
    { f0: b * 1.6, f1: b * 2.1, d: 0.26, v: 'a' },
  ],
};
// 真人语音文件：audio/voice/<角色>_<短语>.wav（由 Gemini 生成），没有文件时退回合成声
const voiceFiles = {};
function playVoiceFile(heroId, phrase) {
  if (!wx.createInnerAudioContext) return false;
  const key = heroId + '_' + phrase;
  if (voiceFiles[key] === false) return false;
  try {
    let ia = voiceFiles[key];
    if (!ia) {
      ia = wx.createInnerAudioContext();
      ia.src = 'audio/voice/' + key + '.wav';
      ia.volume = 1;
      if (ia.onError) ia.onError(() => (voiceFiles[key] = false));
      voiceFiles[key] = ia;
    }
    if (ia.stop) ia.stop();
    ia.play();
    return true;
  } catch (e) {
    voiceFiles[key] = false;
    return false;
  }
}
// 日语模糊音的音节与语调（b 为角色基础音高）
const MUMBLE = {
  // ご・め・ん・な・さ・い～：低起、升高、结尾拖长撒娇地先降后扬
  sorry: (b) => [
    { c: 'g', v: 'o', f0: b * 0.95, f1: b * 1.0, d: 0.07 },
    { c: 'm', v: 'e', f0: b * 1.3, f1: b * 1.32, d: 0.07 },
    { c: 'n', v: 'a', f0: b * 1.32, f1: b * 1.3, d: 0.06 },
    { c: 's', v: 'a', f0: b * 1.3, f1: b * 1.2, d: 0.07 },
    { c: '', v: 'i', f0: b * 1.15, f1: b * 0.95, d: 0.12 },
    { c: '', v: 'i', f0: b * 0.95, f1: b * 1.3, d: 0.2 },
  ],
  // あ・り・が・と・う！：a 低起，后面升高，结尾弹跳上扬
  thanks: (b) => [
    { c: '', v: 'a', f0: b * 1.0, f1: b * 1.05, d: 0.07 },
    { c: 'r', v: 'i', f0: b * 1.35, f1: b * 1.38, d: 0.06 },
    { c: 'g', v: 'a', f0: b * 1.38, f1: b * 1.36, d: 0.07 },
    { c: 't', v: 'o', f0: b * 1.36, f1: b * 1.3, d: 0.08 },
    { c: '', v: 'u', f0: b * 1.3, f1: b * 1.75, d: 0.16 },
  ],
};
A.voiceMode = 'mumble'; // 'mumble' = 合成日语模糊音；'file' = audio/voice 下的语音文件
A.voice = function (heroId, phrase) {
  if (!A.settings.se) return;
  if (A.voiceMode === 'mumble' && MUMBLE[phrase] && A.mode === 'web') {
    const key = 'm:' + heroId + ':' + phrase;
    try {
      if (!A.cache[key]) {
        const base = 300 * (VOICE_PITCH[heroId] || 1);
        A.cache[key] = { pcm: SY.renderMumble(MUMBLE[phrase](base), SR, { vib: 8 + (VOICE_PITCH[heroId] || 1) * 3 }), buffer: null };
      }
      const src = A.ctx.createBufferSource();
      src.buffer = bufferOf(A.cache[key]);
      src.connect(A.ctx.destination);
      src.start(0);
      return;
    } catch (e) {}
  }
  if (!A.settings.se) return;
  if (A.voiceMode === 'file' && PHRASES[phrase] && phrase !== 'yay' && playVoiceFile(heroId, phrase)) return;
  if (A.mode !== 'web') return;
  const key = 'v:' + heroId + ':' + phrase;
  try {
    if (!A.cache[key]) {
      const base = 330 * (VOICE_PITCH[heroId] || 1);
      const pcm = SY.renderVoice(PHRASES[phrase](base), SR, { vib: 9 + (VOICE_PITCH[heroId] || 1) * 3 });
      A.cache[key] = { pcm, buffer: null };
    }
    const src = A.ctx.createBufferSource();
    src.buffer = bufferOf(A.cache[key]);
    src.connect(A.ctx.destination);
    src.start(0);
  } catch (e) {}
};
// 背景音乐变速（开箱时越来越快）
A.setRate = function (r) {
  try {
    if (A.cur && A.cur.src && A.cur.src.playbackRate) A.cur.src.playbackRate.value = r;
  } catch (e) {}
};
A.se = function (name) {
  if (!A.settings.se || A.mode !== 'web' || !SFX[name]) return;
  try {
    const e = pcmOf(name, true);
    const src = A.ctx.createBufferSource();
    src.buffer = bufferOf(e);
    src.connect(A.ctx.destination);
    src.start(0);
  } catch (err) {}
};

// 对话打字声：按说话人决定音色，限频
A.textBlip = function (voice) {
  const now = Date.now();
  if (now - A.lastText < 45) return;
  A.lastText = now;
  A.se('text' + (voice || 0));
};

A.update = function () {
  for (const f of A.fadeList) {
    f.t--;
    try {
      f.c.gain.gain.value = Math.max(0, (f.from * f.t) / f.n);
      if (f.t <= 0) f.c.src.stop();
    } catch (e) {}
  }
  A.fadeList = A.fadeList.filter((f) => f.t > 0);
};

A.applySettings = function () {
  A.saveSettings();
  if (!A.settings.bgm) {
    const n = A.curName;
    stopCur(0);
    A.curName = n;
  } else if (A.curName && !A.cur) {
    const n = A.curName;
    A.curName = null;
    A.playBgm(n);
  }
};

A.has = (name) => !!MUSIC[name];
A.SFX = SFX;
module.exports = A;
