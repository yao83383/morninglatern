// 校验并渲染 js/data/music.js 为 WAV（out/music/*.wav），打印每首时长、峰值、各声部 step 数
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const SY = require(path.join(root, 'js/systems/synth.js'));
const M = require(path.join(root, 'js/data/music.js'));
fs.mkdirSync(path.join(root, 'out/music'), { recursive: true });
let err = 0;
const only = process.argv[2];
for (const k in M) {
  if (only && k !== only) continue;
  const tr = M[k];
  const steps = tr.channels.map((c) => { try { return SY.parse(c.notes).steps; } catch (e) { err++; console.log('ERR', k, c.inst, e.message); return -1; } });
  if (new Set(steps).size > 1) { err++; console.log('ERR', k, '声部 step 数不一致', steps.join(',')); }
  tr.channels.forEach((c) => {
    if (!SY.INST[c.inst]) { err++; console.log('ERR', k, '未知乐器', c.inst); }
    if (c.inst !== 'drums') SY.parse(c.notes).events.forEach((e) => e.notes.forEach((n) => { if (!SY.noteFreq(n)) { err++; console.log('ERR', k, c.inst, '非法音符', n); } }));
  });
  const t0 = Date.now();
  const pcm = SY.render(tr, 22050);
  let peak = 0, rms = 0;
  for (const x of pcm.data) { peak = Math.max(peak, Math.abs(x)); rms += x * x; }
  rms = Math.sqrt(rms / pcm.data.length);
  fs.writeFileSync(path.join(root, 'out/music', k + '.wav'), Buffer.from(SY.toWav(pcm)));
  console.log(k.padEnd(10), 'bpm', tr.bpm, 'steps', steps[0], 'dur', pcm.loopEnd.toFixed(1) + 's', 'peak', peak.toFixed(2), 'rms', rms.toFixed(3), 'render', Date.now() - t0 + 'ms');
}
console.log(err ? err + ' error(s)' : 'OK');
process.exit(err ? 1 : 0);
