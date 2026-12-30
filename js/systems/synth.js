// 芯片音乐合成器：把曲谱渲染成单声道 PCM（Float32Array）。纯计算，不依赖任何 API。
// 曲谱格式见 docs/MUSIC_SPEC.md

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteFreq(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return 0;
  let n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + n;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// "C5:2 E5:2 | R:4 C4+E4+G4:8 K+H:2" -> [{t, len, notes:[...]}]
function parse(str) {
  const out = [];
  let t = 0;
  const toks = String(str).replace(/\|/g, ' ').trim().split(/\s+/);
  for (const tok of toks) {
    if (!tok) continue;
    const [head, lenS] = tok.split(':');
    const len = Number(lenS || 1);
    if (!(len > 0)) throw new Error('bad token: ' + tok);
    if (head !== 'R' && head !== '-') out.push({ t, len, notes: head.split('+') });
    t += len;
  }
  return { events: out, steps: t };
}

// 乐器定义
const INST = {
  lead: { wave: 'square', duty: 0.5, a: 0.006, d: 0.12, s: 0.7, r: 0.05, vib: 5, vibDepth: 0.006, vibDelay: 0.18, vol: 0.18 },
  lead2: { wave: 'square', duty: 0.25, a: 0.004, d: 0.1, s: 0.6, r: 0.04, vib: 5.5, vibDepth: 0.005, vibDelay: 0.2, vol: 0.16 },
  pluck: { wave: 'square', duty: 0.125, a: 0.002, d: 0.18, s: 0.0, r: 0.02, vol: 0.14 },
  arp: { wave: 'square', duty: 0.25, a: 0.002, d: 0.08, s: 0.35, r: 0.02, vol: 0.09 },
  bell: { wave: 'bell', a: 0.002, d: 0.6, s: 0.0, r: 0.1, vol: 0.2 },
  flute: { wave: 'sine', a: 0.03, d: 0.1, s: 0.85, r: 0.08, vib: 4.5, vibDepth: 0.008, vibDelay: 0.25, vol: 0.24 },
  pad: { wave: 'triangle', a: 0.08, d: 0.2, s: 0.75, r: 0.15, vol: 0.12 },
  strings: { wave: 'saw', a: 0.06, d: 0.2, s: 0.7, r: 0.12, vol: 0.07, lp: 0.25 },
  bass: { wave: 'triangle', a: 0.004, d: 0.1, s: 0.8, r: 0.03, vol: 0.3 },
  sbass: { wave: 'square', duty: 0.5, a: 0.003, d: 0.12, s: 0.45, r: 0.02, vol: 0.1, lp: 0.2 },
  drums: { wave: 'drums', vol: 0.32 },
};

function osc(wave, ph, duty) {
  const p = ph - Math.floor(ph);
  switch (wave) {
    case 'square':
      return p < duty ? 1 : -1;
    case 'triangle':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    case 'saw':
      return 2 * p - 1;
    case 'sine':
      return Math.sin(p * 6.283185307);
    case 'bell':
      return Math.sin(p * 6.283185307) * 0.7 + Math.sin(p * 6.283185307 * 2.76) * 0.3;
    default:
      return 0;
  }
}

let noiseSeed = 22222;
function noise() {
  noiseSeed = (noiseSeed * 1103515245 + 12345) & 0x7fffffff;
  return (noiseSeed / 0x3fffffff) - 1;
}

function drumHit(buf, start, kind, sr, vol) {
  const n = buf.length;
  if (kind === 'K') {
    const len = Math.floor(sr * 0.16);
    let ph = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      const f = 45 + 110 * Math.exp(-t * 30);
      ph += f / sr;
      buf[start + i] += Math.sin(ph * 6.283185307) * Math.exp(-t * 18) * vol * 1.4;
    }
  } else if (kind === 'S') {
    const len = Math.floor(sr * 0.14);
    let ph = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      ph += 190 / sr;
      buf[start + i] += (noise() * 0.75 + Math.sin(ph * 6.283185307) * 0.4) * Math.exp(-t * 22) * vol * 0.8;
    }
  } else if (kind === 'H' || kind === 'O') {
    const len = Math.floor(sr * (kind === 'O' ? 0.18 : 0.04));
    let prev = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      const x = noise();
      const hp = x - prev;
      prev = x;
      buf[start + i] += hp * Math.exp(-t * (kind === 'O' ? 14 : 70)) * vol * 0.35;
    }
  } else if (kind === 'T') {
    const len = Math.floor(sr * 0.2);
    let ph = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      ph += (90 + 80 * Math.exp(-t * 20)) / sr;
      buf[start + i] += Math.sin(ph * 6.283185307) * Math.exp(-t * 12) * vol;
    }
  } else if (kind === 'C') {
    const len = Math.floor(sr * 0.6);
    let prev = 0;
    for (let i = 0; i < len && start + i < n; i++) {
      const t = i / sr;
      const x = noise();
      buf[start + i] += (x - prev * 0.5) * Math.exp(-t * 5) * vol * 0.3;
      prev = x;
    }
  }
}

function renderNote(buf, start, durS, freq, ins, sr, vol) {
  const rel = ins.r || 0.03;
  const total = Math.floor((durS + rel) * sr);
  const n = buf.length;
  let ph = 0;
  let lp = 0;
  const a = ins.a || 0.005, d = ins.d || 0.1, s = ins.s == null ? 0.7 : ins.s;
  const duty = ins.duty || 0.5;
  for (let i = 0; i < total; i++) {
    const idx = start + i;
    if (idx >= n) break;
    const t = i / sr;
    let env;
    if (t < a) env = t / a;
    else if (t < a + d) env = 1 - (1 - s) * ((t - a) / d);
    else env = s;
    if (s === 0 && t >= a + d) env = 0;
    if (t > durS) env *= Math.max(0, 1 - (t - durS) / rel);
    if (env <= 0 && t > a) {
      if (t > durS) break;
      continue;
    }
    let f = freq;
    if (ins.vib && t > (ins.vibDelay || 0)) f *= 1 + Math.sin(t * 6.283185307 * ins.vib) * ins.vibDepth;
    ph += f / sr;
    let v = osc(ins.wave, ph, duty);
    if (ins.lp) {
      lp += (v - lp) * ins.lp;
      v = lp;
    }
    buf[idx] += v * env * vol;
  }
}

// 渲染整首曲子
function render(track, sr) {
  sr = sr || 22050;
  const stepS = 60 / track.bpm / 4;
  const parsed = track.channels.map((c) => parse(c.notes));
  let steps = 0;
  parsed.forEach((p) => (steps = Math.max(steps, p.steps)));
  const len = Math.ceil(steps * stepS * sr);
  const tail = track.loop ? 0 : Math.ceil(sr * 1.0);
  const buf = new Float32Array(len + tail);
  track.channels.forEach((c, ci) => {
    const ins = Object.assign({}, INST[c.inst] || INST.lead, c.opts || {});
    const vol = (ins.vol || 0.15) * (c.vol == null ? 1 : c.vol);
    const gate = c.gate == null ? 0.92 : c.gate;
    for (const ev of parsed[ci].events) {
      const start = Math.floor(ev.t * stepS * sr);
      for (const nm of ev.notes) {
        if (ins.wave === 'drums') drumHit(buf, start, nm, sr, vol);
        else {
          const f = noteFreq(nm);
          if (f) renderNote(buf, start, ev.len * stepS * gate, f, ins, sr, vol / Math.sqrt(ev.notes.length));
        }
      }
    }
  });
  // 循环曲：把超出结尾的尾音叠回开头
  if (track.loop) {
    // （音符尾音已截断在 len 内，这里做 5ms 首尾交叉淡化防爆音）
    const fx = Math.floor(sr * 0.005);
    for (let i = 0; i < fx; i++) buf[len - 1 - i] *= i / fx;
  }
  // 软削波
  const m = track.master == null ? 1 : track.master;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i] * m;
    buf[i] = x > 1 ? 1 : x < -1 ? -1 : x - (x * x * x) / 3 * 0.3;
  }
  return { data: buf, sr, loopEnd: len / sr };
}

// 音效：频率扫描
function renderSfx(def, sr) {
  sr = sr || 22050;
  if (def.track) return render(def.track, sr);
  const len = Math.floor(def.dur * sr);
  const buf = new Float32Array(len);
  let ph = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr, k = t / def.dur;
    const f = def.f0 * Math.pow(def.f1 / def.f0, def.curve ? Math.pow(k, def.curve) : k);
    ph += f / sr;
    const v = def.wave === 'noise' ? noise() : osc(def.wave || 'square', ph, def.duty || 0.5);
    const env = Math.min(1, t / 0.003) * (def.decay ? Math.exp(-t * def.decay) : 1 - k);
    buf[i] = v * env * (def.vol || 0.3);
  }
  return { data: buf, sr, loopEnd: len / sr };
}

// PCM -> WAV ArrayBuffer（16bit），用于不支持 WebAudio 时的回退
function toWav(pcm) {
  const d = pcm.data, sr = pcm.sr;
  const ab = new ArrayBuffer(44 + d.length * 2);
  const v = new DataView(ab);
  const ws = (o, s) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  ws(0, 'RIFF');
  v.setUint32(4, 36 + d.length * 2, true);
  ws(8, 'WAVE');
  ws(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  ws(36, 'data');
  v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return ab;
}

module.exports = { render, renderSfx, parse, noteFreq, toWav, INST };

// ---------------- 拟人电子声（俏皮的"小人语"） ----------------
// syl: [{ f0, f1, d, v }]  f0→f1 为音节内滑音（Hz），d 为时长（秒），v 为元音 'a'|'o'|'i'|'u'|'e'
const VOWEL = { a: [800, 1200], o: [500, 900], u: [350, 800], i: [300, 2300], e: [450, 1900] };
function renderVoice(syl, sr, opts) {
  sr = sr || 22050;
  opts = opts || {};
  const gapS = 0.035;
  let total = 0;
  syl.forEach((s) => (total += s.d + gapS));
  const n = Math.ceil((total + 0.1) * sr);
  const buf = new Float32Array(n);
  let pos = 0, ph = 0, f1p = 0, f2p = 0;
  for (const s of syl) {
    const len = Math.floor(s.d * sr);
    const fm = VOWEL[s.v] || VOWEL.a;
    for (let i = 0; i < len; i++) {
      const t = i / sr, k = i / len;
      // 滑音 + 快速颤音（俏皮感）
      let f = s.f0 * Math.pow(s.f1 / s.f0, k);
      f *= 1 + Math.sin(t * 2 * Math.PI * (opts.vib || 9)) * (opts.vibDepth || 0.035);
      ph += f / sr;
      const p = ph - Math.floor(ph);
      // 声门脉冲：窄脉冲 + 锯齿混合
      const src = (p < 0.18 ? 1 : -0.22) * 0.6 + (2 * p - 1) * 0.4;
      // 两个"共振峰"：用随基频相位同步的正弦近似
      f1p += fm[0] / sr;
      f2p += fm[1] / sr;
      const form = Math.sin(f1p * 6.283) * 0.55 + Math.sin(f2p * 6.283) * 0.25;
      const env = Math.min(1, t / 0.012) * Math.min(1, (s.d - t) / 0.04);
      buf[pos + i] = (src * 0.55 + src * form * 0.9) * env * (opts.vol || 0.5);
    }
    pos += len + Math.floor(gapS * sr);
  }
  return { data: buf, sr, loopEnd: n / sr };
}
module.exports.renderVoice = renderVoice;

// ---------------- 拟人日语"模糊音"（带辅音的音节合成） ----------------
// syl: [{ c, v, f0, f1, d }]  c 辅音：'' | 'g' | 'k' | 't' | 'm' | 'n' | 's' | 'r'；v 元音；f0→f1 滑音；d 元音时长
function renderMumble(syl, sr, opts) {
  sr = sr || 22050;
  opts = opts || {};
  let total = 0.12;
  syl.forEach((s) => (total += s.d + 0.08));
  const buf = new Float32Array(Math.ceil(total * sr));
  let pos = 0, ph = 0, nz = 0, lp = 0;
  const vib = opts.vib || 8, vibDepth = opts.vibDepth || 0.03, vol = opts.vol || 0.85;
  const noise = () => ((nz = (nz * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;
  const voiced = (len, f0, f1, fm, ampK) => {
    for (let i = 0; i < len && pos + i < buf.length; i++) {
      const t = i / sr, k = i / len;
      let f = f0 * Math.pow(f1 / f0, k);
      f *= 1 + Math.sin((pos + i) / sr * 2 * Math.PI * vib) * vibDepth;
      ph += f / sr;
      const p = ph - Math.floor(ph);
      const src = (p < 0.2 ? 1 : -0.25) * 0.6 + (2 * p - 1) * 0.4;
      const form = Math.sin(ph * 2 * Math.PI * (fm[0] / f)) * 0.5 + Math.sin(ph * 2 * Math.PI * (fm[1] / f)) * 0.22;
      const env = Math.min(1, t / 0.012) * Math.min(1, (len / sr - t) / 0.03);
      buf[pos + i] += (src * 0.5 + src * form) * env * vol * ampK(k);
    }
    pos += len;
  };
  for (const s of syl) {
    const fm = VOWEL[s.v] || VOWEL.a;
    const c = s.c || '';
    if (c === 's') {
      const len = Math.floor(0.07 * sr);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const x = noise();
        buf[pos + i] += (x - prev) * 0.35 * vol * Math.sin((i / len) * Math.PI);
        prev = x;
      }
      pos += len;
    } else if (c === 'g' || c === 'k' || c === 't') {
      const len = Math.floor((c === 'g' ? 0.02 : 0.025) * sr);
      for (let i = 0; i < len; i++) buf[pos + i] += noise() * 0.3 * vol * (1 - i / len);
      pos += len;
    } else if (c === 'm' || c === 'n') {
      voiced(Math.floor(0.05 * sr), s.f0 * 0.95, s.f0, c === 'm' ? [250, 1100] : [280, 1500], () => 0.6);
    } else if (c === 'r') {
      voiced(Math.floor(0.025 * sr), s.f0, s.f0, [350, 1300], () => 0.5);
    }
    voiced(Math.floor(s.d * sr), s.f0, s.f1, fm, () => 1);
    pos += Math.floor(0.015 * sr);
  }
  // 模糊：低通
  const blur = opts.blur == null ? 0.45 : opts.blur;
  if (blur > 0) {
    const k = 1 - blur * 0.75;
    for (let i = 0; i < buf.length; i++) {
      lp += (buf[i] - lp) * k;
      buf[i] = lp;
    }
  }
  return { data: buf, sr, loopEnd: buf.length / sr };
}
module.exports.renderMumble = renderMumble;
