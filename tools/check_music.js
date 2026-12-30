// 乐理辅助检查：node tools/check_music.js [曲名]
// - 每小节 step 数（按 | 切分）是否一致
// - 旋律/琶音声部在强拍（4/4: 第1、3拍；3/4: 第1拍）上的音是否属于同时发声的和声声部（pad/strings/pluck/arp/bass/sbass，取该拍起点附近一拍内发声的音）
// - lead 声部(第 0 声部)音域 C4~D6，贝斯音域 E1~D3
// - 峰值 / rms
// - 声部数 ≤ 5、时长 ≤ 60 秒、渲染耗时、loop 字段；STORY 12.8 曲目 id 是否齐全
const path = require('path');
const root = path.resolve(__dirname, '..');
const SY = require(path.join(root, 'js/systems/synth.js'));
const M = require(path.join(root, 'js/data/music.js'));
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return (Number(m[3]) + 1) * 12 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const HARM = ['pad', 'strings', 'pluck', 'arp', 'bass', 'sbass'];
const only = process.argv[2];
let warnN = 0;
// 手机实时渲染的限制
const MAX_VOICES = 5, MAX_SEC = 60, MAX_RENDER_MS = 1500;
// docs/STORY.md 12.8 曲目表里的 id 必须全部存在
if (!only) {
  const fs = require('fs');
  const storyPath = path.join(root, 'docs/STORY.md');
  if (fs.existsSync(storyPath)) {
    const story = fs.readFileSync(storyPath, 'utf8');
    const sec = (story.split(/^### /m).find((s) => s.startsWith('12.8')) || '').split(/^## /m)[0];
    if (sec) {
      const ids = [...sec.matchAll(/^\|\s*([a-z0-9_]+)\s*\|/gm)].map((m) => m[1]).filter((s) => s !== 'id');
      const miss = ids.filter((id) => !M[id]);
      console.log(`STORY 12.8 曲目 ${ids.length} 首，缺失 ${miss.length} 首${miss.length ? '：' + miss.join(', ') : ''}`);
      warnN += miss.length;
    }
  }
}
for (const k in M) {
  if (only && k !== only) continue;
  const tr = M[k];
  const out = [];
  const segs = tr.channels.map((c) => c.notes.split('|').map((s) => SY.parse(s).steps));
  const barLen = segs[0][0];
  tr.channels.forEach((c, i) => segs[i].forEach((n, b) => { if (n !== barLen) out.push(`${c.inst} 第${b + 1}小节 ${n} step (应为 ${barLen})`); }));
  const strong = barLen === 12 ? 12 : 8;
  const parsed = tr.channels.map((c) => SY.parse(c.notes).events);
  const sounding = (t) => {
    const pcs = new Set();
    tr.channels.forEach((c, i) => {
      if (!HARM.includes(c.inst)) return;
      parsed[i].forEach((e) => { if (e.t < t + 5 && e.t + e.len > t) e.notes.forEach((n) => pcs.add(midi(n) % 12)); });
    });
    return pcs;
  };
  tr.channels.forEach((c, i) => {
    if (c.inst === 'drums') return;
    parsed[i].forEach((e) => {
      e.notes.forEach((n) => {
        const m = midi(n);
        if (i === 0 && (m < 60 || m > 86)) out.push(`${c.inst} 音域外 ${n} @${e.t}`);
        if ((c.inst === 'bass' || c.inst === 'sbass') && (m < 28 || m > 50)) out.push(`${c.inst} 音域外 ${n} @${e.t}`);
        if (!HARM.includes(c.inst) && e.t % strong === 0) {
          const pcs = sounding(e.t);
          if (pcs.size && !pcs.has(m % 12)) out.push(`${c.inst} 强拍非和弦音 ${n} @小节${Math.floor(e.t / barLen) + 1}+${e.t % barLen}`);
        }
      });
    });
  });
  if (tr.channels.length > MAX_VOICES) out.push(`声部数 ${tr.channels.length} 超过 ${MAX_VOICES}`);
  if (typeof tr.loop !== 'boolean') out.push('缺少 loop:true/false');
  const t0 = Date.now();
  const pcm = SY.render(tr, 22050);
  const renderMs = Date.now() - t0;
  if (pcm.loopEnd > MAX_SEC) out.push(`时长 ${pcm.loopEnd.toFixed(1)}s 超过 ${MAX_SEC}s`);
  if (renderMs > MAX_RENDER_MS) out.push(`渲染耗时 ${renderMs}ms 超过 ${MAX_RENDER_MS}ms`);
  let peak = 0, rms = 0;
  for (const x of pcm.data) { peak = Math.max(peak, Math.abs(x)); rms += x * x; }
  rms = Math.sqrt(rms / pcm.data.length);
  if (peak > 0.95) out.push('峰值过高 ' + peak.toFixed(3));
  if (rms < 0.08 || rms > 0.2) out.push('rms 超出 0.08~0.2: ' + rms.toFixed(3));
  console.log(`${k.padEnd(10)} 小节长 ${barLen} 小节数 ${segs[0].length} 声部 ${tr.channels.length} 时长 ${pcm.loopEnd.toFixed(1)}s peak ${peak.toFixed(2)} rms ${rms.toFixed(3)} 渲染 ${renderMs}ms`);
  out.forEach((s) => console.log('   WARN', s));
  warnN += out.length;
}
console.log(warnN ? warnN + ' warning(s)' : 'ALL CLEAN');
