// 《晨灯物语》BGM 曲谱（全部原创）。格式见 docs/MUSIC_SPEC.md，合成器见 js/systems/synth.js。
// 1 step = 16 分音符；4/4 一小节 16 step，3/4 一小节 12 step。
// 每首曲子先写和弦走向（注释），旋律强拍落在和弦音上；伴奏声部由和弦表生成。
// 校验：node tools/render_music.js   乐理检查：node tools/check_music.js

// ---------- 小工具 ----------
const bars = (list) => list.join(' | ');
// 按下标序列展开和弦音：arp('C4+E4+G4', [0,1,2,1], 2) -> 'C4:2 E4:2 G4:2 E4:2'
const arp = (chord, pat, len) => {
  const t = chord.split('+');
  return pat.map((i) => t[i] + ':' + len).join(' ');
};
const times = (s, n) => Array(n).fill(s);

// =====================================================================
// title：D 大调，76 bpm，4/4，16 小节（约 50.5 秒）
// | Dmaj7 | Gmaj7 | Bm7 | Asus4 A | Dmaj7 | Gmaj7 | Em7 | A7sus4 A7 |
// | Bm    | G     | F#m | G       | Em7   | A     | Gmaj7 | Asus4 A |
// 钟琴八分音符琶音 = 星光闪烁；长笛唱主旋律；pad 铺底；贝斯缓慢根音-五音。
// =====================================================================
const TITLE_CH = [
  // [pad 和弦, 钟琴琶音音组, 贝斯根音, 贝斯五音]
  ['F#3+A3+C#4', 'D5+F#5+A5+C#6', 'D2', 'A1'],
  ['F#3+B3+D4', 'D5+F#5+G5+B5', 'G1', 'D2'],
  ['F#3+A3+D4', 'D5+F#5+A5+B5', 'B1', 'F#2'],
  ['A3+D4+E4:8 A3+C#4+E4', 'A4+E5+A5+E5', 'A1', 'E2'],
  ['F#3+A3+C#4', 'D5+F#5+A5+C#6', 'D2', 'A1'],
  ['F#3+B3+D4', 'D5+F#5+G5+B5', 'G1', 'D2'],
  ['G3+B3+D4', 'E5+G5+B5+D6', 'E2', 'B1'],
  ['G3+A3+D4:8 G3+C#4+E4', 'A4+E5+G5+A5', 'A1', 'E2'],
  ['F#3+B3+D4', 'D5+F#5+B5+D6', 'B1', 'F#2'],
  ['G3+B3+D4', 'D5+G5+B5+D6', 'G1', 'D2'],
  ['F#3+A3+C#4', 'C#5+F#5+A5+C#6', 'F#2', 'C#2'],
  ['G3+B3+D4', 'D5+G5+B5+D6', 'G1', 'D2'],
  ['G3+B3+D4', 'E5+G5+B5+D6', 'E2', 'B1'],
  ['A3+C#4+E4', 'C#5+E5+A5+C#6', 'A1', 'E2'],
  ['F#3+B3+D4', 'D5+F#5+G5+B5', 'G1', 'D2'],
  ['A3+D4+E4:8 A3+C#4+E4', 'A4+E5+A5+E5', 'A1', 'E2'],
];
const title = {
  bpm: 76,
  loop: true,
  master: 0.85,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.95,
      notes: bars([
        'A4:4 D5:4 F#5:6 E5:2', 'F#5:8 D5:4 B4:4', 'D5:6 E5:2 F#5:4 A5:4', 'E5:12 R:4',
        'A4:4 D5:4 F#5:6 E5:2', 'B5:8 G5:4 F#5:4', 'E5:6 G5:2 B5:4 A5:4', 'A5:8 G5:4 E5:4',
        'B5:6 A5:2 F#5:8', 'G5:6 F#5:2 D5:8', 'C#6:6 B5:2 A5:8', 'B5:8 G5:4 D5:4',
        'B4:4 E5:4 G5:4 B5:4', 'C#6:12 B5:2 A5:2', 'B5:6 A5:2 F#5:4 D5:4', 'E5:8 C#5:4 E5:4',
      ]),
    },
    { inst: 'bell', vol: 0.6, notes: bars(TITLE_CH.map((c) => arp(c[1], [0, 1, 2, 3, 2, 1, 2, 1], 2))) },
    { inst: 'pad', vol: 1.0, gate: 0.98, notes: bars(TITLE_CH.map((c) => (c[0].includes(':') ? c[0] + ':8' : c[0] + ':16'))) },
    { inst: 'bass', vol: 0.8, notes: bars(TITLE_CH.map((c) => `${c[2]}:12 ${c[3]}:4`)) },
  ],
};

// =====================================================================
// village：G 大调，120 bpm，3/4 圆舞曲，32 小节（48 秒）
// A : | G | G | C | G | Em | Am | D | D7 |
// A': | G | G | C | G | Em | Am D | G | G |
// B : | C | D | Bm | Em | C | D | Em | D7 |
// A'': 同 A'
// 低音在第 1 拍，拨弦和弦在第 2、3 拍（嘭-恰-恰），很轻的鼓。
// =====================================================================
const VG = {
  G: 'B3+D4+G4', C: 'C4+E4+G4', Em: 'B3+E4+G4', Am: 'A3+C4+E4',
  D: 'A3+D4+F#4', D7: 'A3+C4+F#4', Bm: 'B3+D4+F#4',
};
// 每小节：[和弦(第2拍), 和弦(第3拍), 贝斯]
const VBAR = (c, b, c3, b3) => [VG[c], VG[c3 || c], b3 ? `${b}:4 R:4 ${b3}:4` : `${b}:4 R:8`];
const V_A2 = [
  VBAR('G', 'G2'), VBAR('G', 'D2'), VBAR('C', 'C2'), VBAR('G', 'G2'),
  VBAR('Em', 'E2'), [VG.Am, VG.D, 'A1:4 R:4 D2:4'], VBAR('G', 'G2'), VBAR('G', 'G2', null, 'B1'),
];
const V_HARM = [
  VBAR('G', 'G2'), VBAR('G', 'D2'), VBAR('C', 'C2'), VBAR('G', 'G2'),
  VBAR('Em', 'E2'), VBAR('Am', 'A1'), VBAR('D', 'D2'), VBAR('D7', 'D2', null, 'F#2'),
  ...V_A2,
  VBAR('C', 'C2'), VBAR('D', 'D2'), VBAR('Bm', 'B1'), VBAR('Em', 'E2'),
  VBAR('C', 'C2'), VBAR('D', 'D2'), VBAR('Em', 'E2'), VBAR('D7', 'D2', null, 'F#2'),
  ...V_A2.slice(0, 7), VBAR('G', 'G2', null, 'D2'),
];
const V_MEL_A2 = [
  'D5:8 B4:2 C5:2', 'D5:4 G4:4 B4:4', 'E5:8 G5:4', 'G5:8 D5:4',
  'E5:8 B4:4', 'C5:4 E5:4 D5:2 C5:2', 'B4:4 G4:8',
];
const village = {
  bpm: 120,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead2', vol: 1.0, gate: 0.9,
      notes: bars([
        'D5:8 B4:2 C5:2', 'D5:4 G4:4 B4:4', 'E5:8 D5:2 C5:2', 'D5:8 B4:4',
        'E5:4 B4:4 G4:4', 'A4:4 C5:4 E5:4', 'F#5:8 E5:2 D5:2', 'C5:8 A4:4',
        ...V_MEL_A2, 'R:6 G4:2 A4:2 B4:2',
        'C5:4 E5:4 G5:4', 'A5:8 F#5:4', 'F#5:6 E5:2 D5:4', 'E5:8 B4:4',
        'C5:4 E5:4 G5:4', 'F#5:6 G5:2 A5:4', 'G5:6 F#5:2 E5:4', 'F#5:4 D5:4 C5:4',
        ...V_MEL_A2, 'R:4 G4:4 B4:4',
      ]),
    },
    { inst: 'pluck', vol: 0.9, notes: bars(V_HARM.map((h) => `R:4 ${h[0]}:4 ${h[1]}:4`)) },
    { inst: 'bass', vol: 0.8, gate: 0.8, notes: bars(V_HARM.map((h) => h[2])) },
    { inst: 'drums', vol: 0.3, notes: bars(times('K:4 H:4 H:4', 32)) },
  ],
};

// =====================================================================
// field：C 大调，132 bpm，4/4，24 小节（约 43.6 秒）
// A : | C | G | Am | F  | C  | G | F  | G  |
// A': | C | G | Am | Em | F  | C | Dm | G7 |
// B : | Am | F | C | G  | Am | F | Bb | G  |   （Bb = bVII，英雄感）
// =====================================================================
const FC = {
  // [弦乐和弦, 琶音音组, 贝斯 根/五/八]
  C: ['E3+G3+C4', 'C4+E4+G4', ['C2', 'G2', 'C3']],
  G: ['D3+G3+B3', 'B3+D4+G4', ['G1', 'D2', 'G2']],
  Am: ['E3+A3+C4', 'A3+C4+E4', ['A1', 'E2', 'A2']],
  F: ['F3+A3+C4', 'A3+C4+F4', ['F1', 'C2', 'F2']],
  Em: ['E3+G3+B3', 'B3+E4+G4', ['E2', 'B1', 'E2']],
  Dm: ['D3+F3+A3', 'A3+D4+F4', ['D2', 'A1', 'D2']],
  G7: ['D3+F3+B3', 'B3+D4+F4', ['G1', 'D2', 'G2']],
  Bb: ['D3+F3+Bb3', 'Bb3+D4+F4', ['Bb1', 'F2', 'Bb2']],
};
const F_PROG = [
  'C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G',
  'C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G7',
  'Am', 'F', 'C', 'G', 'Am', 'F', 'Bb', 'G',
];
const F_DRUM = 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
const F_FILL = 'K:2 H:2 S:2 H:2 S:2 S:2 S:1 S:1 S:2';
const field = {
  bpm: 132,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.88,
      notes: bars([
        'C5:3 C5:1 G4:4 C5:4 E5:4', 'D5:6 C5:2 B4:4 G4:4', 'A4:3 A4:1 C5:4 E5:4 A5:4', 'A5:6 G5:2 F5:4 C5:4',
        'E5:3 E5:1 G5:4 E5:4 C5:4', 'D5:6 E5:2 D5:4 B4:4', 'A4:4 C5:4 F5:6 E5:2', 'D5:10 R:2 G4:2 B4:2',
        'C5:3 C5:1 G4:4 C5:4 E5:4', 'G5:6 F5:2 D5:4 B4:4', 'C5:3 C5:1 E5:4 A5:4 G5:4', 'G5:6 E5:2 B4:8',
        'A4:4 C5:4 F5:4 A5:4', 'G5:6 F5:2 E5:4 C5:4', 'D5:4 F5:4 A5:4 F5:4', 'G5:8 F5:4 D5:4',
        'E5:6 D5:2 C5:4 E5:4', 'F5:8 C5:4 A4:4', 'G4:4 C5:4 E5:4 G5:4', 'G5:6 A5:2 G5:4 D5:4',
        'A5:6 G5:2 E5:4 C5:4', 'F5:6 E5:2 C5:4 A4:4', 'D5:4 F5:4 Bb5:8', 'B5:8 G5:2 F5:2 D5:2 B4:2',
      ]),
    },
    { inst: 'arp', vol: 0.8, gate: 0.7, notes: bars(F_PROG.map((c) => arp(FC[c][1], [0, 2, 1, 2, 0, 2, 1, 2], 2))) },
    { inst: 'strings', vol: 0.9, gate: 0.98, notes: bars(F_PROG.map((c) => FC[c][0] + ':16')) },
    {
      inst: 'bass', vol: 0.75, gate: 0.75,
      notes: bars(F_PROG.map((c) => { const [r, f, o] = FC[c][2]; return `${r}:4 ${r}:2 ${f}:2 ${o}:4 ${f}:2 ${r}:2`; })),
    },
    { inst: 'drums', vol: 0.5, notes: bars(F_PROG.map((c, i) => ((i + 1) % 8 === 0 ? F_FILL : F_DRUM))) },
  ],
};

// =====================================================================
// cave：D 小调，72 bpm，4/4，12 小节（40 秒）
// | Dm | Dm | Bb/D | Dm7 | Gm/D | Gm/D | Eb/D | Dm |  （D 持续低音，Eb = 弗里几亚 bII）
// | Bb | Gm | Eb   | A   |                           （A 大三和弦，导音 C# 回到 Dm）
// 钟琴零星“滴水”，底鼓轻轻的心跳。
// =====================================================================
const CAVE_PAD = [
  'D3+F3+A3', 'D3+F3+A3', 'D3+F3+Bb3', 'F3+A3+C4', 'D3+G3+Bb3', 'D3+G3+Bb3',
  'Eb3+G3+Bb3', 'D3+F3+A3', 'D3+F3+Bb3', 'D3+G3+Bb3', 'Eb3+G3+Bb3', 'C#3+E3+A3',
];
const cave = {
  bpm: 72,
  loop: true,
  master: 0.8,
  channels: [
    {
      inst: 'flute', vol: 0.9, gate: 0.95,
      notes: bars([
        'D5:8 R:4 A4:4', 'F5:6 E5:2 D5:8', 'D5:12 R:4', 'R:8 C5:4 A4:4',
        'Bb4:6 A4:2 G4:8', 'D5:6 C5:2 Bb4:8', 'Eb5:8 D5:4 Bb4:4', 'A4:12 R:4',
        'F5:8 D5:4 Bb4:4', 'G4:4 Bb4:4 D5:8', 'G4:8 Bb4:4 Eb5:4', 'E5:8 C#5:8',
      ]),
    },
    {
      inst: 'bell', vol: 0.6,
      notes: bars([
        'R:10 A5:2 R:4', 'R:4 D6:2 R:10', 'R:12 F5:2 R:2', 'R:6 C6:2 R:8',
        'R:10 G5:2 R:4', 'R:2 D6:2 R:12', 'R:8 G5:2 R:6', 'R:14 A5:2',
        'R:4 F5:2 R:10', 'R:10 D6:2 R:4', 'R:6 Bb5:2 R:8', 'R:8 E5:2 R:2 A5:2 R:2',
      ]),
    },
    { inst: 'pad', vol: 1.0, gate: 0.98, notes: bars(CAVE_PAD.map((c) => c + ':16')) },
    {
      inst: 'bass', vol: 0.9, gate: 0.98,
      notes: bars([...times('D2:16', 8), 'Bb1:16', 'G1:16', 'Eb2:16', 'A1:16']),
    },
    { inst: 'drums', vol: 0.35, notes: bars(times('K:2 K:14', 12)) },
  ],
};

// =====================================================================
// battle：E 小调，160 bpm，4/4，24 小节（36 秒）
// A : | Em | Em | C | D | Em | Em | Am | B  |   （B 大三和弦，和声小调 D#）
// A': | Em | Em | C | D | G  | D  | C  | B  |
// B : | Am | Em | Am | Em | F | C | B  | B7 |   （F = 那不勒斯和弦）
// =====================================================================
const BC = {
  // [十六分琶音音组, 贝斯 根, 贝斯 跳音, 弦乐和弦]
  Em: ['E4+G4+B4', 'E2', 'B1', 'E3+G3+B3'],
  C: ['C4+E4+G4', 'C2', 'C3', 'E3+G3+C4'],
  D: ['D4+F#4+A4', 'D2', 'A1', 'D3+F#3+A3'],
  Am: ['A3+C4+E4', 'A1', 'A2', 'E3+A3+C4'],
  B: ['B3+D#4+F#4', 'B1', 'B2', 'D#3+F#3+B3'],
  B7: ['B3+D#4+A4', 'B1', 'A2', 'D#3+A3+B3'],
  G: ['D4+G4+B4', 'G1', 'G2', 'D3+G3+B3'],
  F: ['C4+F4+A4', 'F1', 'F2', 'F3+A3+C4'],
};
const B_PROG = [
  'Em', 'Em', 'C', 'D', 'Em', 'Em', 'Am', 'B',
  'Em', 'Em', 'C', 'D', 'G', 'D', 'C', 'B',
  'Am', 'Em', 'Am', 'Em', 'F', 'C', 'B', 'B7',
];
const B_DRUM = 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
const B_CRASH = 'K+C:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
const B_FILL = 'K:2 H:2 S:2 H:2 K:2 S:2 S:1 S:1 S:2';
const B_TOMS = 'K:2 H:2 S:2 H:2 T:2 T:2 S:1 S:1 S:2';
const battle = {
  bpm: 160,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.85,
      notes: bars([
        'E5:3 B4:3 E5:2 G5:4 F#5:2 E5:2', 'B4:8 R:4 B4:2 D5:2', 'E5:3 C5:3 E5:2 G5:4 E5:4', 'F#5:6 E5:2 D5:4 A4:4',
        'E5:3 B4:3 E5:2 G5:4 A5:2 B5:2', 'B5:6 A5:2 G5:4 E5:4', 'C6:6 B5:2 A5:4 E5:4', 'F#5:8 D#5:4 B4:4',
        'E5:3 B4:3 E5:2 G5:4 F#5:2 E5:2', 'B4:8 R:4 B4:2 D5:2', 'E5:3 C5:3 E5:2 G5:4 E5:4', 'F#5:6 E5:2 F#5:4 A5:4',
        'B5:8 G5:4 D5:4', 'A5:8 F#5:4 D5:4', 'C6:6 B5:2 G5:4 E5:4', 'F#5:4 D#5:4 B4:4 D#5:4',
        'A4:2 C5:2 E5:2 A5:2 E5:4 C5:4', 'B4:2 E5:2 G5:2 B5:2 G5:4 E5:4', 'C5:2 E5:2 A5:2 C6:2 A5:4 E5:4', 'G5:6 F#5:2 E5:4 B4:4',
        'A5:6 G5:2 F5:4 C5:4', 'G5:6 F5:2 E5:4 C5:4', 'D#5:4 F#5:4 B5:8', 'A5:4 F#5:4 D#5:4 B4:4',
      ]),
    },
    { inst: 'arp', vol: 0.75, gate: 0.6, notes: bars(B_PROG.map((c) => arp(BC[c][0], [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1], 1))) },
    { inst: 'strings', vol: 0.8, gate: 0.98, notes: bars(B_PROG.map((c) => BC[c][3] + ':16')) },
    {
      inst: 'bass', vol: 0.75, gate: 0.6,
      notes: bars(B_PROG.map((c) => { const [, r, o] = BC[c]; return `${r}:2 ${r}:2 ${o}:2 ${r}:2 ${r}:2 ${o}:2 ${r}:2 ${o}:2`; })),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(B_PROG.map((c, i) => (i === 23 ? B_TOMS : (i + 1) % 8 === 0 ? B_FILL : i % 8 === 0 ? B_CRASH : B_DRUM))),
    },
  ],
};

// =====================================================================
// boss：C 小调，168 bpm，4/4，32 小节（约 45.7 秒）
// 前奏: | Cm | Cm | Db | G |                         （Db = 那不勒斯 bII，半音压迫感）
// A : | Cm | Cm | Ab | G7 | Cm | Cm | Db | G7 |
// B : | Fm | Fm | Cm | Cm | Ab | Bb | G  | G7 |
// C : | Cm | G7/B | Cm/Bb | F/A | Fm/Ab | G | Ab | G |   （半音下行低音 C-B-Bb-A-Ab-G）
// 尾 : | Ab | Bb | B°7 | G7 |                      （低音 Ab-Bb-B 半音上行回到 C）
// =====================================================================
const KC = {
  // [弦乐和弦, 十六分琶音音组, 贝斯 根, 贝斯 八度]
  Cm: ['G3+C4+Eb4', 'C4+Eb4+G4', 'C2', 'C3'],
  Db: ['F3+Ab3+Db4', 'Db4+F4+Ab4', 'Db2', 'Db3'],
  G: ['G3+B3+D4', 'B3+D4+G4', 'G1', 'G2'],
  G7: ['F3+B3+D4', 'B3+D4+F4', 'G1', 'G2'],
  Ab: ['Ab3+C4+Eb4', 'C4+Eb4+Ab4', 'Ab1', 'Ab2'],
  Fm: ['F3+Ab3+C4', 'C4+F4+Ab4', 'F1', 'F2'],
  Bb: ['F3+Bb3+D4', 'D4+F4+Bb4', 'Bb1', 'Bb2'],
  'G7/B': ['G3+B3+D4+F4', 'B3+D4+F4', 'B1', 'B2'],
  'Cm/Bb': ['G3+Bb3+Eb4', 'Bb3+Eb4+G4', 'Bb1', 'Bb2'],
  'F/A': ['F3+A3+C4', 'A3+C4+F4', 'A1', 'A2'],
  'Fm/Ab': ['F3+Ab3+C4', 'Ab3+C4+F4', 'Ab1', 'Ab2'],
  Bdim7: ['Ab3+B3+D4+F4', 'B3+D4+F4+Ab4', 'B1', 'B2'],
};
const K_PROG = [
  'Cm', 'Cm', 'Db', 'G',
  'Cm', 'Cm', 'Ab', 'G7', 'Cm', 'Cm', 'Db', 'G7',
  'Fm', 'Fm', 'Cm', 'Cm', 'Ab', 'Bb', 'G', 'G7',
  'Cm', 'G7/B', 'Cm/Bb', 'F/A', 'Fm/Ab', 'G', 'Ab', 'G',
  'Ab', 'Bb', 'Bdim7', 'G7',
];
const K_DRUM = 'K:2 H:2 S:2 K:2 K:2 H:2 S:2 H:2';
const K_CRASH = 'K+C:2 H:2 S:2 K:2 K:2 H:2 S:2 H:2';
const K_FILL = 'K:2 T:2 S:2 T:2 S:1 S:1 T:2 S:1 S:1 S:2';
const boss = {
  bpm: 168,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.85,
      notes: bars([
        'C5:2 G4:2 C5:2 D5:2 Eb5:2 D5:2 C5:2 G4:2', 'C5:2 G4:2 C5:2 D5:2 Eb5:2 F5:2 G5:4',
        'Ab5:2 F5:2 Db5:2 F5:2 Ab5:2 F5:2 Db5:2 F5:2', 'G5:2 D5:2 B4:2 D5:2 G5:2 F5:2 D5:2 B4:2',
        'C5:4 G4:2 C5:2 Eb5:4 D5:2 C5:2', 'G5:6 F5:2 Eb5:4 D5:4', 'C5:4 Eb5:4 Ab5:6 G5:2', 'G5:6 F5:2 D5:4 B4:4',
        'C5:4 G4:2 C5:2 Eb5:4 D5:2 C5:2', 'Eb5:2 F5:2 G5:4 C6:8', 'Ab5:6 F5:2 Db5:4 F5:4', 'B4:6 C5:2 D5:4 F5:4',
        'F5:4 Ab5:4 C6:6 Bb5:2', 'Ab5:6 G5:2 F5:8', 'G5:4 Eb5:4 C5:6 D5:2', 'Eb5:8 G5:4 C6:4',
        'C6:6 Bb5:2 Ab5:4 Eb5:4', 'F5:6 Eb5:2 D5:4 Bb4:4', 'B4:4 D5:4 G5:8', 'F5:4 D5:4 B4:4 G4:4',
        'G5:12 Eb5:4', 'G5:8 F5:4 D5:4', 'Eb5:8 G5:4 Bb5:4', 'A5:8 F5:4 C5:4',
        'Ab5:8 F5:4 C5:4', 'G5:8 D5:4 B4:4', 'Eb5:4 Ab5:4 C6:8', 'B5:8 G5:4 D5:4',
        'C6:4 Ab5:4 Eb5:4 C5:4', 'D5:4 F5:4 Bb5:8', 'B5:4 Ab5:4 F5:4 D5:4', 'G5:4 F5:4 D5:4 B4:4',
      ]),
    },
    {
      inst: 'arp', vol: 0.7, gate: 0.6,
      notes: bars(K_PROG.map((c) => {
        const n = KC[c][1].split('+').length;
        return arp(KC[c][1], n === 4 ? times([0, 1, 2, 3], 4).flat() : times([0, 1, 2, 1], 4).flat(), 1);
      })),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: bars(K_PROG.map((c) => KC[c][0] + ':16')) },
    {
      inst: 'sbass', vol: 1.8, gate: 0.7,
      notes: bars(K_PROG.map((c) => { const [, , r, o] = KC[c]; return `${r}:2 ${r}:2 ${o}:2 ${r}:2 ${r}:2 ${o}:2 ${r}:2 ${o}:2`; })),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(K_PROG.map((c, i) => ([3, 11, 19, 27, 31].includes(i) ? K_FILL : [0, 4, 12, 20, 28].includes(i) ? K_CRASH : K_DRUM))),
    },
  ],
};

// =====================================================================
// victory：F 大调，150 bpm，3 小节（4.8 秒 + 余音），不循环
// | F | Bb C7 | F |   旋律上行琶音 -> 下行级进 -> 导音 E 解决到主音 F
// =====================================================================
const victory = {
  bpm: 150,
  loop: false,
  master: 1.0,
  channels: [
    { inst: 'lead', vol: 0.9, gate: 0.9, notes: 'C5:2 F5:2 A5:3 G5:1 A5:2 C6:6 | Bb5:3 A5:1 G5:2 F5:2 G5:2 Bb5:2 G5:2 E5:2 | F5:12 R:4' },
    { inst: 'lead2', vol: 0.8, gate: 0.9, notes: 'A4:2 C5:2 F5:3 E5:1 F5:2 A5:6 | F5:3 F5:1 D5:2 D5:2 E5:2 G5:2 E5:2 C5:2 | C5:12 R:4' },
    { inst: 'pad', vol: 1.0, notes: 'F3+A3+C4:16 | F3+Bb3+D4:8 G3+Bb3+C4+E4:8 | F3+A3+C4:12 R:4' },
    { inst: 'bass', vol: 0.8, notes: 'F2:6 F2:2 C2:4 F2:4 | Bb1:6 Bb1:2 C2:6 C2:2 | F2:12 R:4' },
    { inst: 'drums', vol: 0.5, notes: 'K+C:4 S:4 K:4 S:2 S:2 | K:4 S:4 K:2 S:2 S:1 S:1 S:1 S:1 | K+C:12 R:4' },
  ],
};

// =====================================================================
// tension（灰冕登场）：A 小调，66 bpm，4/4，8 小节（约 29 秒）
// | Am | Bb/A | Am | D#°/A | F | Dm | E | E7 |
// A 持续低音上的半音（Bb）与三全音（D#）制造阴冷感；拨弦像钟摆一样滴答。
// =====================================================================
const tension = {
  bpm: 66,
  loop: true,
  master: 0.9,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.95,
      notes: bars([
        'E4:4 F4:4 E4:8', 'Bb4:8 A4:4 F4:4', 'E4:4 F4:4 E4:4 A4:4', 'A4:4 D#5:12',
        'C5:6 B4:2 A4:8', 'D5:4 C5:4 A4:8', 'G#4:8 B4:4 E5:4', 'D5:4 B4:4 G#4:8',
      ]),
    },
    {
      inst: 'pluck', vol: 0.7,
      notes: bars([
        'A4:4 E5:4 A4:4 E5:4', 'A4:4 F5:4 A4:4 F5:4', 'A4:4 E5:4 A4:4 E5:4', 'A4:4 F#5:4 A4:4 F#5:4',
        'A4:4 F5:4 A4:4 F5:4', 'A4:4 D5:4 A4:4 F5:4', 'G#4:4 E5:4 B4:4 E5:4', 'G#4:4 D5:4 B4:4 D5:4',
      ]),
    },
    {
      inst: 'strings', vol: 1.1, gate: 0.98,
      notes: bars(['A3+C4+E4', 'Bb3+D4+F4', 'A3+C4+E4', 'A3+D#4+F#4', 'A3+C4+F4', 'A3+D4+F4', 'G#3+B3+E4', 'G#3+B3+D4'].map((c) => c + ':16')),
    },
    { inst: 'bass', vol: 0.75, gate: 0.98, notes: bars([...times('A1:16', 4), 'F1:16', 'D2:16', 'E2:16', 'E2:8 E1:8']) },
    { inst: 'drums', vol: 0.4, notes: bars(times('T:4 R:8 T:2 T:2', 8)) },
  ],
};

// =====================================================================
// ending（星灯重燃）：Eb 大调，88 bpm，4/4，16 小节（约 43.6 秒）
// | Eb | Bb/D | Cm | Ab | Eb/G | Ab | Fm7 | Bbsus4 Bb |
// | Ab | Bb   | Gm | Cm | Fm7  | Bb | Ab  | Ab/Bb Bb7 |
// 低音从 Eb 级进下行（Eb-D-C-Ab-G-Ab-F-Bb），钟琴琶音 = 重新亮起的星灯。
// =====================================================================
const EC = [
  // [弦乐, 钟琴琶音(半小节可用 ; 分开), 贝斯 根, 贝斯 五]
  ['G3+Bb3+Eb4', 'Eb4+G4+Bb4+Eb5', 'Eb2', 'Bb1'],
  ['F3+Bb3+D4', 'D4+F4+Bb4+D5', 'D2', 'F2'],
  ['G3+C4+Eb4', 'C4+Eb4+G4+C5', 'C2', 'G2'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['G3+Bb3+Eb4', 'Eb4+G4+Bb4+Eb5', 'G1', 'Bb1'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['F3+Ab3+C4+Eb4', 'C4+Eb4+F4+Ab4', 'F1', 'C2'],
  ['F3+Bb3+Eb4:8 F3+Bb3+D4:8', 'Bb3+Eb4+F4+Bb4;Bb3+D4+F4+Bb4', 'Bb1', 'F2'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['F3+Bb3+D4', 'D4+F4+Bb4+D5', 'Bb1', 'F2'],
  ['G3+Bb3+D4', 'D4+G4+Bb4+D5', 'G1', 'D2'],
  ['G3+C4+Eb4', 'C4+Eb4+G4+C5', 'C2', 'G2'],
  ['F3+Ab3+C4+Eb4', 'C4+Eb4+F4+Ab4', 'F1', 'C2'],
  ['F3+Bb3+D4', 'D4+F4+Bb4+D5', 'Bb1', 'F2'],
  ['Ab3+C4+Eb4', 'C4+Eb4+Ab4+C5', 'Ab1', 'Eb2'],
  ['Ab3+C4+Eb4:8 F3+Ab3+D4:8', 'C4+Eb4+Ab4+C5;D4+F4+Ab4+Bb4', 'Bb1', 'F2'],
];
const ending = {
  bpm: 88,
  loop: true,
  master: 0.9,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.95,
      notes: bars([
        'G5:6 F5:2 Eb5:4 Bb4:4', 'F5:6 Eb5:2 D5:8', 'Eb5:4 G5:4 C6:6 Bb5:2', 'Ab5:8 C5:4 Eb5:4',
        'G5:6 F5:2 Eb5:4 G5:4', 'Ab5:6 Bb5:2 C6:8', 'C6:6 Ab5:2 F5:4 Eb5:4', 'F5:8 D5:8',
        'C5:4 Eb5:4 Ab5:6 G5:2', 'F5:6 G5:2 Bb5:8', 'Bb5:6 Ab5:2 G5:8', 'Eb5:6 F5:2 G5:8',
        'Ab5:6 G5:2 F5:4 C5:4', 'D5:4 F5:4 Bb5:8', 'C6:8 Ab5:4 Eb5:4', 'Eb5:8 D5:4 F5:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.5,
      notes: bars(EC.map((c) => {
        const h = c[1].split(';');
        return h.length > 1 ? arp(h[0], [0, 1, 2, 3], 2) + ' ' + arp(h[1], [0, 1, 2, 3], 2) : arp(h[0], [0, 1, 2, 3, 2, 1, 2, 1], 2);
      })),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: bars(EC.map((c) => (c[0].includes(':') ? c[0] : c[0] + ':16'))) },
    { inst: 'bass', vol: 0.8, gate: 0.85, notes: bars(EC.map((c) => `${c[2]}:6 ${c[2]}:2 ${c[3]}:4 ${c[2]}:4`)) },
    { inst: 'drums', vol: 0.3, notes: bars(EC.map((c, i) => (i === 15 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:4 H:4 S:4 H:4'))) },
  ],
};

// #####################################################################
//  第 2~5 章新增曲目（STORY 12.8）
//  贯穿动机：
//   · 星灯动机 = title 第 1 小节「5-1-3-2-3」（D 大调 A-D-F#-E-F#），出现在 world / mystery / boss2 C 段 /
//     final_boss 中段 / finale / credits
//   · 洛温动机 = 星灯动机在和声小调里的倒影「5-2-#7-1」（D 小调 A-E-C#-D），落在小调大七和弦（DmM7）上，
//     出现在 greycrown / sorrow / abyss
//   · ending 结尾四小节在 finale 中原样回归；credits 串烧 port、oasis、frostbell、village 的开头乐句
// #####################################################################

// ---------- 新曲共用工具 ----------
const NOTE_I = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (n) => {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  return (Number(m[3]) + 1) * 12 + NOTE_I[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
// 把字符串里所有音符移 n 个八度：oct('C4+E4', 1) -> 'C5+E5'
const oct = (s, n) => s.replace(/([A-G][#b]?)(-?\d)/g, (m, p, o) => p + (Number(o) + n));
// 贝斯八度音：优先上八度，超出 E1~D3 就取下八度，都不行则原音
const oct8 = (r) => {
  const m = midiOf(r);
  if (m + 12 <= 50) return oct(r, 1);
  if (m - 12 >= 28) return oct(r, -1);
  return r;
};
// 和弦表条目：p = 铺底和弦，a = 琶音/拨弦音组（或单音），r = 贝斯根音，f = 贝斯五音
const C = (p, a, r, f) => ({ p, a, r, f });
// 按和弦进行生成伴奏声部；进行里 'X,Y' 表示半小节各一个和弦。fn(和弦, step 数, 小节号, 半小节号)
const prog = (tab, list, barLen, fn) => bars(list.map((spec, i) => {
  const parts = spec.split(',');
  const L = barLen / parts.length;
  return parts.map((n, j) => {
    if (!tab[n]) throw new Error('unknown chord ' + n);
    return fn(tab[n], L, i, j);
  }).join(' ');
}));
// 上下往返琶音：updown('C4+E4+G4', 6, 2) -> C4 E4 G4 E4 C4 E4（各 2 step）
const updown = (chord, n, len) => {
  const t = chord.split('+');
  const idx = t.map((_, i) => i);
  for (let i = t.length - 2; i > 0; i--) idx.push(i);
  const out = [];
  for (let k = 0; k < n; k++) out.push(t[idx[k % idx.length]] + ':' + len);
  return out.join(' ');
};
const hold = (c, L) => c.p + ':' + L;
const nth = (c, k) => c.a.split('+')[k];

// =====================================================================
// world（大地图）：D 大调，112 bpm，4/4，24 小节（约 51.4 秒）
// 进行曲。主旋律直接用 title 的星灯动机 A-D-F#-E，改成附点进行曲节奏。
// A : | D | G | D | A | Bm | G | Em | A |
// A': | D | G | D | F#m | G | D | Em A | D |
// B : | Bm | G | D | A | Bm | G | C | A |    （C = bVII，开阔的英雄感）
// =====================================================================
const WD = {
  D: C('F#3+A3+D4', 'D4+F#4+A4', 'D2', 'A1'),
  G: C('G3+B3+D4', 'D4+G4+B4', 'G1', 'D2'),
  A: C('E3+A3+C#4', 'C#4+E4+A4', 'A1', 'E2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
  Em: C('E3+G3+B3', 'B3+E4+G4', 'E2', 'B1'),
  'F#m': C('F#3+A3+C#4', 'C#4+F#4+A4', 'F#1', 'C#2'),
  C: C('E3+G3+C4', 'C4+E4+G4', 'C2', 'G1'),
};
const WD_P = [
  'D', 'G', 'D', 'A', 'Bm', 'G', 'Em', 'A',
  'D', 'G', 'D', 'F#m', 'G', 'D', 'Em,A', 'D',
  'Bm', 'G', 'D', 'A', 'Bm', 'G', 'C', 'A',
];
const world = {
  bpm: 112,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'lead', vol: 0.85, gate: 0.88,
      notes: bars([
        'A4:3 A4:1 D5:4 F#5:6 E5:2', 'D5:8 B4:4 G4:4', 'A4:3 A4:1 D5:4 F#5:4 A5:4', 'E5:12 C#5:2 E5:2',
        'F#5:3 F#5:1 D5:4 B4:4 D5:4', 'G5:6 F#5:2 D5:4 B4:4', 'E5:3 F#5:1 G5:4 B5:4 G5:4', 'A5:8 E5:4 C#5:4',
        'A4:3 A4:1 D5:4 F#5:6 E5:2', 'B5:8 G5:4 D5:4', 'A5:3 A5:1 F#5:4 D5:4 F#5:4', 'C#6:8 A5:4 F#5:4',
        'B5:6 A5:2 G5:4 D5:4', 'F#5:6 E5:2 D5:4 A4:4', 'G5:4 E5:4 E5:4 C#5:4', 'D5:10 R:2 A4:2 C#5:2',
        'D5:6 C#5:2 B4:8', 'B4:4 D5:4 G5:8', 'F#5:6 E5:2 D5:4 F#5:4', 'E5:8 C#5:4 A4:4',
        'D5:4 F#5:4 B5:6 A5:2', 'B5:6 A5:2 G5:4 D5:4', 'G5:6 E5:2 C5:4 E5:4', 'E5:8 A4:4 C#5:4',
      ]),
    },
    { inst: 'strings', vol: 0.9, gate: 0.98, notes: prog(WD, WD_P, 16, hold) },
    { inst: 'arp', vol: 0.65, gate: 0.7, notes: prog(WD, WD_P, 16, (c, L) => updown(c.a, L / 2, 2)) },
    {
      inst: 'bass', vol: 0.8, gate: 0.8,
      notes: prog(WD, WD_P, 16, (c, L) => (L === 16 ? `${c.r}:4 ${c.r}:2 ${c.f}:2 ${oct8(c.r)}:4 ${c.f}:4` : `${c.r}:4 ${c.f}:4`)),
    },
    {
      inst: 'drums', vol: 0.45,
      notes: bars(WD_P.map((_, i) => (i % 8 === 7 ? 'K:2 S:2 S:2 S:2 S:1 S:1 S:1 S:1 S:2 S:2'
        : i % 8 === 0 ? 'K+C:4 S:3 S:1 K:4 S:2 H:2' : 'K:4 S:3 S:1 K:4 S:2 H:2'))),
    },
  ],
};

// =====================================================================
// sail（航海）：G 大调，132 bpm，3/4 记谱的 6/8 律动，32 小节（约 43.6 秒）
// 每小节分成两组附点四分（6+6 step），长笛「长-短」摇摆，拨弦在每组后两个八分音上。
// A : | G | G | C | G | Em | C | D | D |
// A': | G | G | C | G | Em | Am | D | G |
// B : | C | D | Bm | Em | C | Am | D | D7 |
// A': 同上（最后一小节用 B-C-C# 半音爬回开头的 D）
// =====================================================================
const SL = {
  G: C('G3+B3+D4', 'B3+D4+G4', 'G2', 'D2'),
  C: C('G3+C4+E4', 'C4+E4+G4', 'C2', 'G1'),
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  Em: C('G3+B3+E4', 'B3+E4+G4', 'E2', 'B1'),
  Am: C('A3+C4+E4', 'A3+C4+E4', 'A1', 'E2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
  D7: C('F#3+A3+C4', 'A3+C4+F#4', 'D2', 'A1'),
};
const SL_A2 = ['G', 'G', 'C', 'G', 'Em', 'Am', 'D', 'G'];
const SL_P = ['G', 'G', 'C', 'G', 'Em', 'C', 'D', 'D', ...SL_A2, 'C', 'D', 'Bm', 'Em', 'C', 'Am', 'D', 'D7', ...SL_A2];
const SL_MEL_A2 = [
  'D5:4 G5:2 B5:4 A5:2', 'B5:4 D6:2 B5:4 G5:2', 'C6:4 B5:2 A5:4 G5:2', 'G5:4 B5:2 D6:6',
  'E5:4 G5:2 B5:4 G5:2', 'C6:4 B5:2 A5:4 E5:2', 'F#5:4 A5:2 D5:4 E5:2',
];
const sail = {
  bpm: 132,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.9,
      notes: bars([
        'D5:4 G5:2 B5:4 A5:2', 'B5:6 G5:4 D5:2', 'E5:4 G5:2 C6:4 B5:2', 'B5:4 A5:2 G5:6',
        'G5:4 E5:2 B4:4 E5:2', 'G5:4 E5:2 C5:4 E5:2', 'F#5:4 E5:2 D5:4 E5:2', 'A5:6 F#5:4 E5:2',
        ...SL_MEL_A2, 'G5:6 R:2 B4:2 D5:2',
        'E5:6 G5:6', 'F#5:6 A5:4 F#5:2', 'D5:6 F#5:4 B5:2', 'B5:12',
        'C6:4 B5:2 A5:4 G5:2', 'A5:4 G5:2 E5:4 C5:2', 'D5:4 E5:2 F#5:4 A5:2', 'C6:6 A5:4 F#5:2',
        ...SL_MEL_A2, 'G5:6 B4:2 C5:2 C#5:2',
      ]),
    },
    { inst: 'pluck', vol: 0.85, notes: prog(SL, SL_P, 12, (c) => `R:2 ${c.a}:2 ${c.a}:2 R:2 ${c.a}:2 ${c.a}:2`) },
    { inst: 'pad', vol: 0.6, gate: 0.98, notes: prog(SL, SL_P, 12, hold) },
    { inst: 'bass', vol: 0.8, gate: 0.8, notes: prog(SL, SL_P, 12, (c) => `${c.r}:6 ${c.f}:6`) },
    { inst: 'drums', vol: 0.3, notes: bars(SL_P.map((_, i) => (i % 8 === 7 ? 'K:2 H:2 H:2 S:2 S:2 S:2' : 'K:2 H:2 H:2 S:2 H:2 H:2'))) },
  ],
};

// =====================================================================
// port（潮鸣港）：D 混合利底亚（还原 C），100 bpm，4/4，20 小节（48 秒）
// 拨弦在反拍上「嘭-恰」模仿手风琴；pad 铺一层雾。最后四小节转到 Bm/Am/Em，雾里的忧郁。
// A : | D | C | G | D | Em | Am | C | D |
// A': | D | C | G | D | Em | Am | C D | D |
// B : | Bm | Am | Em | C |
// =====================================================================
const PT = {
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  C: C('E3+G3+C4', 'G3+C4+E4', 'C2', 'G1'),
  G: C('D3+G3+B3', 'G3+B3+D4', 'G1', 'D2'),
  Em: C('E3+G3+B3', 'G3+B3+E4', 'E2', 'B1'),
  Am: C('E3+A3+C4', 'A3+C4+E4', 'A1', 'E2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
};
const PT_P = [
  'D', 'C', 'G', 'D', 'Em', 'Am', 'C', 'D',
  'D', 'C', 'G', 'D', 'Em', 'Am', 'C,D', 'D',
  'Bm', 'Am', 'Em', 'C',
];
const PORT_MEL = [
  'A4:4 D5:2 E5:2 F#5:4 E5:2 D5:2', 'E5:6 D5:2 C5:4 G4:4', 'B4:4 D5:2 G5:2 G5:4 F#5:2 E5:2', 'F#5:6 E5:2 D5:8',
  'B4:4 E5:2 F#5:2 G5:4 F#5:2 E5:2', 'C5:4 E5:2 A5:2 A5:4 G5:2 E5:2', 'G5:6 E5:2 C5:4 D5:4', 'D5:12 R:4',
  'A4:4 D5:2 E5:2 F#5:4 A5:4', 'G5:6 E5:2 C5:4 E5:4', 'D5:4 B4:2 D5:2 G5:4 A5:2 B5:2', 'A5:6 F#5:2 D5:8',
  'E5:4 G5:2 B5:2 B5:4 A5:2 G5:2', 'A5:6 G5:2 E5:4 C5:4', 'E5:4 G5:4 F#5:4 A5:4', 'D5:8 A4:4 C5:4',
  'B4:8 D5:4 F#5:4', 'E5:8 C5:4 A4:4', 'B4:6 G4:2 E4:8', 'G4:8 C5:4 E5:4',
];
const port = {
  bpm: 100,
  loop: true,
  master: 1.0,
  channels: [
    { inst: 'lead', vol: 0.8, gate: 0.85, notes: bars(PORT_MEL) },
    { inst: 'pluck', vol: 0.9, notes: prog(PT, PT_P, 16, (c, L) => times(`R:2 ${c.a}:2`, L / 4).join(' ')) },
    { inst: 'pad', vol: 0.8, gate: 0.98, notes: prog(PT, PT_P, 16, hold) },
    { inst: 'bass', vol: 0.8, gate: 0.7, notes: prog(PT, PT_P, 16, (c, L) => times(`${c.r}:4 ${c.f}:4`, L / 8).join(' ')) },
    { inst: 'drums', vol: 0.25, notes: bars(times('K:4 H:4 K:4 H:2 H:2', 20)) },
  ],
};

// =====================================================================
// academy（群星书院）：F 大调，90 bpm，3/4，24 小节（48 秒）
// 巴洛克二声部：长笛唱四分音符的主题，钟琴以八分音符走反向的对题；拨弦当羽管键琴，贝斯走步。
// | F | C | Dm | Bb | Gm | C | F | C |
// | F | Bb | Gm | C | Am | Dm | Gm C | F |
// | Dm | Gm | C | F | Bb | Gm | C | C7 |   （五度圈下行）
// =====================================================================
const AC = {
  F: C('F3+A3+C4', 'A3+C4+F4', 'F2', 'C2'),
  C: C('E3+G3+C4', 'G3+C4+E4', 'C2', 'G1'),
  Dm: C('F3+A3+D4', 'A3+D4+F4', 'D2', 'A1'),
  Bb: C('F3+Bb3+D4', 'Bb3+D4+F4', 'Bb1', 'F2'),
  Gm: C('G3+Bb3+D4', 'Bb3+D4+G4', 'G1', 'D2'),
  Am: C('E3+A3+C4', 'A3+C4+E4', 'A1', 'E2'),
  C7: C('E3+G3+Bb3', 'G3+Bb3+E4', 'C2', 'G1'),
};
const AC_P = [
  'F', 'C', 'Dm', 'Bb', 'Gm', 'C', 'F', 'C',
  'F', 'Bb', 'Gm', 'C', 'Am', 'Dm', 'Gm,C', 'F',
  'Dm', 'Gm', 'C', 'F', 'Bb', 'Gm', 'C', 'C7',
];
const academy = {
  bpm: 90,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.9,
      notes: bars([
        'C5:4 F5:4 A5:4', 'G5:4 E5:2 F5:2 G5:4', 'F5:4 D5:4 A5:4', 'F5:6 D5:2 Bb4:4',
        'Bb5:4 A5:2 G5:2 D5:4', 'E5:4 G5:4 C6:4', 'A5:6 G5:2 F5:4', 'G5:8 E5:4',
        'F5:4 A5:4 C6:4', 'D6:6 C6:2 Bb5:4', 'Bb5:4 G5:4 D5:4', 'C6:6 Bb5:2 G5:4',
        'A5:4 E5:4 C5:4', 'D5:4 F5:4 A5:4', 'Bb5:4 A5:2 G5:4 E5:2', 'F5:8 C5:4',
        'A5:4 F5:2 E5:2 D5:4', 'D5:4 G5:2 A5:2 Bb5:4', 'C6:4 G5:4 E5:4', 'A5:4 F5:2 G5:2 A5:4',
        'F5:4 Bb5:4 D6:4', 'D6:4 Bb5:2 A5:2 G5:4', 'G5:4 E5:4 C5:4', 'G5:4 E5:4 Bb4:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.55,
      notes: bars([
        'A4:2 G4:2 F4:2 G4:2 A4:2 F4:2', 'G4:2 A4:2 G4:2 F4:2 E4:2 C4:2', 'D4:2 E4:2 F4:2 E4:2 D4:2 F4:2', 'Bb4:2 A4:2 G4:2 F4:2 D4:2 F4:2',
        'G4:2 A4:2 Bb4:2 A4:2 G4:2 Bb4:2', 'C5:2 Bb4:2 G4:2 Bb4:2 C5:2 E5:2', 'F4:2 A4:2 C5:2 A4:2 F4:2 A4:2', 'C5:2 D5:2 E5:2 C5:2 G4:2 Bb4:2',
        'A4:2 C5:2 A4:2 F4:2 A4:2 C5:2', 'Bb4:2 A4:2 Bb4:2 D5:2 F5:2 D5:2', 'G4:2 Bb4:2 D5:2 Bb4:2 G4:2 F4:2', 'E4:2 G4:2 C5:2 G4:2 E4:2 G4:2',
        'C5:2 B4:2 A4:2 G4:2 A4:2 E4:2', 'F4:2 E4:2 D4:2 F4:2 A4:2 D5:2', 'D5:2 C5:2 Bb4:2 C5:2 E5:2 G4:2', 'A4:2 C5:2 F5:2 C5:2 A4:2 G4:2',
        'F4:2 A4:2 D5:2 A4:2 F4:2 D4:2', 'Bb4:2 A4:2 G4:2 D4:2 G4:2 Bb4:2', 'E4:2 G4:2 C5:2 E5:2 C5:2 G4:2', 'F4:2 C5:2 A4:2 C5:2 F5:2 C5:2',
        'D5:2 C5:2 Bb4:2 A4:2 Bb4:2 F4:2', 'G4:2 F4:2 G4:2 A4:2 Bb4:2 G4:2', 'E4:2 G4:2 C4:2 G4:2 E4:2 G4:2', 'Bb4:2 C5:2 Bb4:2 G4:2 E4:2 G4:2',
      ]),
    },
    { inst: 'pluck', vol: 0.8, notes: prog(AC, AC_P, 12, (c, L) => times(`${c.a}:6`, L / 6).join(' ')) },
    {
      inst: 'bass', vol: 0.8, gate: 0.75,
      notes: prog(AC, AC_P, 12, (c, L) => (L === 12 ? `${c.r}:4 ${c.f}:4 ${oct8(c.r)}:4` : `${c.r}:4 ${c.f}:2`)),
    },
  ],
};

// =====================================================================
// marsh（雾沼、沉书塔）：G 小调，76 bpm，4/4，16 小节（约 50.5 秒）
// pad 铺长音，贝斯「咚咚-嗒」的固定音型反复；拨弦零星滴水；长笛低声游走。
// | Gm | Gm | Eb | Eb | Cm | Cm | D | D |
// | Gm | Gm | Eb | Cm | Ab | Ab | D | D7 |   （Ab = 那不勒斯 bII，迷雾加深）
// =====================================================================
const MS = {
  Gm: C('G3+Bb3+D4', 'D5+G5+Bb5', 'G1', 'D2'),
  Eb: C('G3+Bb3+Eb4', 'Eb5+G5+Bb5', 'Eb2', 'Bb1'),
  Cm: C('G3+C4+Eb4', 'C5+Eb5+G5', 'C2', 'G1'),
  D: C('F#3+A3+D4', 'D5+F#5+A5', 'D2', 'A1'),
  Ab: C('Ab3+C4+Eb4', 'C5+Eb5+Ab5', 'Ab1', 'Eb2'),
  D7: C('F#3+A3+C4', 'A4+C5+F#5', 'D2', 'A1'),
};
const MS_P = ['Gm', 'Gm', 'Eb', 'Eb', 'Cm', 'Cm', 'D', 'D', 'Gm', 'Gm', 'Eb', 'Cm', 'Ab', 'Ab', 'D', 'D7'];
const marsh = {
  bpm: 76,
  loop: true,
  master: 0.9,
  channels: [
    {
      inst: 'flute', vol: 0.9, gate: 0.95,
      notes: bars([
        'D5:12 R:4', 'R:4 A4:4 Bb4:4 D5:4', 'Eb5:12 D5:4', 'Bb4:16',
        'C5:8 Eb5:4 D5:4', 'G5:12 R:4', 'F#5:6 E5:2 D5:8', 'A4:12 R:4',
        'G5:6 F5:2 D5:8', 'Bb4:6 A4:2 G4:8', 'G5:6 F5:2 Eb5:8', 'Eb5:6 D5:2 C5:8',
        'C5:8 Eb5:4 Ab5:4', 'Ab5:12 G5:4', 'F#5:8 A5:4 F#5:4', 'C5:8 A4:4 F#4:4',
      ]),
    },
    {
      inst: 'pluck', vol: 0.6,
      notes: prog(MS, MS_P, 16, (c, L, i) => (i % 2 === 0 ? `R:6 ${nth(c, 2)}:2 R:6 ${nth(c, 1)}:2` : `R:2 ${nth(c, 0)}:2 R:10 ${nth(c, 2)}:2`)),
    },
    { inst: 'pad', vol: 1.1, gate: 0.98, notes: prog(MS, MS_P, 16, hold) },
    { inst: 'bass', vol: 0.85, gate: 0.85, notes: prog(MS, MS_P, 16, (c) => `${c.r}:3 ${c.r}:1 ${c.f}:4 ${c.r}:3 ${c.r}:1 ${oct8(c.r)}:4`) },
    { inst: 'drums', vol: 0.3, notes: bars(times('K:4 R:4 R:2 H:2 H:2 R:2', 16)) },
  ],
};

// =====================================================================
// eileen（艾琳主题 / 海灯重燃）：A 大调，84 bpm，4/4，16 小节（约 45.7 秒）
// 钟琴唱旋律：上行六度的跳进和同音反复（「A-A-」「B-B-」）是她的倔强，落点总在和弦音上。
// | A | E | F#m | D | A | E | D | E |
// | F#m | C#m | D | A | Bm | C#m | D | E |   （停在属和弦，接回开头）
// =====================================================================
const EL = {
  A: C('E3+A3+C#4', 'A3+C#4+E4', 'A1', 'E2'),
  E: C('E3+G#3+B3', 'G#3+B3+E4', 'E2', 'B1'),
  'F#m': C('F#3+A3+C#4', 'A3+C#4+F#4', 'F#1', 'C#2'),
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  'C#m': C('E3+G#3+C#4', 'G#3+C#4+E4', 'C#2', 'G#1'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
};
const EL_P = ['A', 'E', 'F#m', 'D', 'A', 'E', 'D', 'E', 'F#m', 'C#m', 'D', 'A', 'Bm', 'C#m', 'D', 'E'];
const eileen = {
  bpm: 84,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'bell', vol: 1.0,
      notes: bars([
        'E5:4 A5:4 C#6:6 B5:2', 'B5:6 G#5:2 E5:8', 'C#5:4 F#5:4 A5:6 G#5:2', 'A5:6 F#5:2 D5:4 F#5:4',
        'E5:4 A5:4 C#6:6 D6:2', 'B5:6 C#6:2 B5:4 G#5:4', 'A5:4 F#5:4 D5:6 E5:2', 'E5:12 R:4',
        'A5:3 A5:1 G#5:4 F#5:4 C#5:4', 'E5:3 E5:1 G#5:4 C#6:8', 'D6:6 C#6:2 A5:4 F#5:4', 'C#6:6 B5:2 A5:8',
        'B5:3 B5:1 D6:4 F#5:4 B5:4', 'G#5:6 E5:2 C#5:4 E5:4', 'F#5:4 A5:4 D6:4 C#6:2 B5:2', 'B5:4 E5:2 G#5:2 B5:8',
      ]),
    },
    { inst: 'pluck', vol: 0.7, notes: prog(EL, EL_P, 16, (c, L) => updown(c.a, L / 2, 2)) },
    { inst: 'strings', vol: 0.9, gate: 0.98, notes: prog(EL, EL_P, 16, hold) },
    { inst: 'bass', vol: 0.75, gate: 0.85, notes: prog(EL, EL_P, 16, (c) => `${c.r}:6 ${c.r}:2 ${c.f}:8`) },
    { inst: 'drums', vol: 0.22, notes: bars(EL_P.map((_, i) => (i % 8 === 7 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:6 H:2 S:4 H:4'))) },
  ],
};

// =====================================================================
// oasis（萨鲁姆绿洲）：E 弗里几亚（F 还原），104 bpm，4/4，20 小节（约 46.2 秒）
// lead2 带装饰音的旋律；拨弦像乌德琴、贝斯与之同走 3+3+2 节奏；鼓组模仿手鼓「咚-嗒嗒-咚」。
// A : | Em | F | Em | F | Dm | C | F | Em |
// A': | Em | F | Em | G | Am | Dm | F | Em |
// B : | Am | G | F | Em |    （弗里几亚终止 F -> Em）
// =====================================================================
const OA = {
  Em: C('E3+G3+B3', 'E4+G4+B4', 'E2', 'B1'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
  Dm: C('D3+F3+A3', 'D4+F4+A4', 'D2', 'A1'),
  C: C('E3+G3+C4', 'C4+E4+G4', 'C2', 'G1'),
  G: C('D3+G3+B3', 'G3+B3+D4', 'G1', 'D2'),
  Am: C('E3+A3+C4', 'A3+C4+E4', 'A1', 'E2'),
};
const OA_P = [
  'Em', 'F', 'Em', 'F', 'Dm', 'C', 'F', 'Em',
  'Em', 'F', 'Em', 'G', 'Am', 'Dm', 'F', 'Em',
  'Am', 'G', 'F', 'Em',
];
const OASIS_MEL = [
  'E5:4 F5:2 E5:2 B4:4 E5:4', 'F5:4 G5:2 F5:2 C5:4 A4:4', 'G5:3 F5:1 E5:4 B4:4 G4:4', 'A4:4 C5:4 F5:6 E5:2',
  'D5:4 F5:2 A5:2 A5:4 G5:2 F5:2', 'E5:4 G5:2 E5:2 C5:8', 'F5:4 A5:2 G5:2 F5:4 E5:2 F5:2', 'E5:12 R:4',
  'B5:4 A5:2 G5:2 E5:4 G5:4', 'A5:4 G5:2 F5:2 C5:4 F5:4', 'G5:4 F5:2 E5:2 E5:4 F5:2 G5:2', 'B5:6 A5:2 G5:4 D5:4',
  'C6:4 B5:2 A5:2 E5:4 A5:4', 'F5:6 E5:2 D5:4 A4:4', 'C5:4 F5:4 A5:4 G5:2 F5:2', 'E5:6 F5:2 E5:8',
  'A4:4 C5:4 E5:4 A5:4', 'G5:6 A5:2 B5:4 D6:4', 'C6:6 B5:2 A5:4 F5:4', 'G5:4 F5:4 E5:8',
];
const OA_DRUM = 'K:2 H:1 H:1 T:2 H:2 K:2 T:1 T:1 S:2 H:2';
const OA_FILL = 'K:2 H:1 H:1 T:2 H:2 T:1 T:1 T:1 T:1 S:2 S:2';
const oasis = {
  bpm: 104,
  loop: true,
  master: 1.0,
  channels: [
    { inst: 'lead2', vol: 1.0, gate: 0.88, notes: bars(OASIS_MEL) },
    { inst: 'pluck', vol: 0.85, notes: prog(OA, OA_P, 16, (c) => `${nth(c, 0)}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2 ${nth(c, 0)}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2`) },
    { inst: 'pad', vol: 0.6, gate: 0.98, notes: prog(OA, OA_P, 16, hold) },
    { inst: 'bass', vol: 0.8, gate: 0.75, notes: prog(OA, OA_P, 16, (c) => `${c.r}:3 ${c.r}:3 ${c.f}:2 ${c.r}:3 ${c.r}:3 ${oct8(c.r)}:2`) },
    { inst: 'drums', vol: 0.45, notes: bars(OA_P.map((_, i) => (i % 4 === 3 ? OA_FILL : OA_DRUM))) },
  ],
};

// =====================================================================
// ruins（赤砂荒原、沙眠神殿）：A 弗里几亚（Bb 还原），88 bpm，4/4，16 小节（约 43.6 秒）
// 贝斯和 pad 只铺长音，lead 带颤音的长音像热风；拨弦零星两三下，鼓只剩一点干涩的底鼓和镲。
// | Am | Am | Bb | Am | Gm | Bb | Am | Am |
// | Dm | C | Bb | Am | F | Gm | Bb | Am |
// =====================================================================
const RU = {
  Am: C('E3+A3+C4', 'A4+C5+E5', 'A1', 'E2'),
  Bb: C('F3+Bb3+D4', 'Bb4+D5+F5', 'Bb1', 'F2'),
  Gm: C('G3+Bb3+D4', 'G4+Bb4+D5', 'G1', 'D2'),
  Dm: C('F3+A3+D4', 'D5+F5+A5', 'D2', 'A1'),
  C: C('E3+G3+C4', 'C5+E5+G5', 'C2', 'G1'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
};
const RU_P = ['Am', 'Am', 'Bb', 'Am', 'Gm', 'Bb', 'Am', 'Am', 'Dm', 'C', 'Bb', 'Am', 'F', 'Gm', 'Bb', 'Am'];
const ruins = {
  bpm: 88,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.8, gate: 0.95,
      notes: bars([
        'E5:12 D5:2 C5:2', 'C5:6 Bb4:2 A4:8', 'D5:8 F5:4 E5:2 D5:2', 'E5:16',
        'D5:8 Bb4:4 C5:2 D5:2', 'F5:12 E5:2 D5:2', 'E5:6 D5:2 C5:8', 'A4:12 R:4',
        'A5:6 G5:2 F5:8', 'E5:6 F5:2 G5:8', 'F5:6 E5:2 D5:8', 'E5:12 R:4',
        'C6:8 A5:4 F5:4', 'Bb5:6 A5:2 G5:8', 'F5:6 G5:2 D5:4 Bb4:4', 'A4:12 R:4',
      ]),
    },
    {
      inst: 'pluck', vol: 0.7,
      notes: prog(RU, RU_P, 16, (c, L, i) => (i % 2 === 0 ? `R:4 ${nth(c, 0)}:2 R:2 ${nth(c, 1)}:2 R:6` : `R:10 ${nth(c, 2)}:2 R:4`)),
    },
    { inst: 'pad', vol: 1.1, gate: 0.98, notes: prog(RU, RU_P, 16, hold) },
    { inst: 'bass', vol: 0.85, gate: 0.97, notes: prog(RU, RU_P, 16, (c) => `${c.r}:16`) },
    { inst: 'drums', vol: 0.28, notes: bars(times('K:6 H:2 R:4 H:2 H:2', 16)) },
  ],
};

// =====================================================================
// mystery（壁画、档案揭秘）：C 小调色彩，60 bpm（每小节 4 秒，听感接近自由速度），12 小节（48 秒），无鼓
// pad 与弦乐铺大七/九和弦，钟琴零星落下；第 5~6 小节钟琴完整奏出一次小调化的星灯动机 G-C-Eb-D-Eb。
// | Cm9 | Abmaj7 | Fm | Gsus4 G | Cm | Ebmaj7 | Dbmaj7 | Gsus4 G |
// | Ab | Fm | Db | G |
// =====================================================================
const MY = {
  Cm9: C('C3+G3+D4+Eb4', '', 'C2', 'G1'),
  Abmaj7: C('Ab3+C4+Eb4+G4', '', 'Ab1', 'Eb2'),
  Fm: C('F3+Ab3+C4', '', 'F1', 'C2'),
  Gsus: C('G3+C4+D4', '', 'G1', 'D2'),
  G: C('G3+B3+D4', '', 'G1', 'D2'),
  Cm: C('G3+C4+Eb4', '', 'C2', 'G1'),
  Ebmaj7: C('Eb3+G3+Bb3+D4', '', 'Eb2', 'Bb1'),
  Dbmaj7: C('Db3+F3+Ab3+C4', '', 'Db2', 'Ab1'),
  Ab: C('Ab3+C4+Eb4', '', 'Ab1', 'Eb2'),
  Db: C('Db3+F3+Ab3', '', 'Db2', 'Ab1'),
};
const MY_P = ['Cm9', 'Abmaj7', 'Fm', 'Gsus,G', 'Cm', 'Ebmaj7', 'Dbmaj7', 'Gsus,G', 'Ab', 'Fm', 'Db', 'G'];
const mystery = {
  bpm: 60,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'bell', vol: 0.9,
      notes: bars([
        'R:4 G5:2 R:2 C6:4 R:4', 'R:4 Eb5:2 R:6 D5:2 R:2', 'R:2 Eb5:2 R:4 C5:2 R:2 Ab4:2 R:2', 'R:4 D5:2 R:6 B4:4',
        'G4:4 C5:4 Eb5:6 D5:2', 'Eb5:8 R:4 Bb4:4', 'R:4 F5:2 R:2 Ab5:4 C6:4', 'R:8 B5:2 R:2 D6:2 R:2',
        'C6:4 R:4 Eb5:2 R:6', 'R:6 Ab5:2 R:8', 'F5:2 R:6 Db5:2 R:6', 'R:4 D5:2 R:2 G4:4 B4:4',
      ]),
    },
    { inst: 'pad', vol: 1.3, gate: 0.99, notes: prog(MY, MY_P, 16, hold) },
    { inst: 'strings', vol: 0.7, gate: 0.99, notes: prog(MY, MY_P, 16, (c, L) => oct(c.p, 1) + ':' + L) },
    { inst: 'bass', vol: 0.8, gate: 0.97, notes: prog(MY, MY_P, 16, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// frostbell（霜钟镇）：B 小调，72 bpm，3/4，20 小节（50 秒），无鼓
// 钟琴在每小节第一拍敲一次低音「大钟」（和弦根音叠八度）；长笛孤零零地唱，拨弦偶尔落下一粒雪。
// | Bm | Bm | G | G | Em | Em | F#sus4 F# | F# |
// | Bm | Bm | G | D | Em | G | F# | F# |
// | G | A | D | F# |
// =====================================================================
const FB = {
  Bm: C('F#3+B3+D4', 'B3', 'B1', 'F#2'),
  G: C('G3+B3+D4', 'G3', 'G1', 'D2'),
  Em: C('G3+B3+E4', 'E3', 'E2', 'B1'),
  'F#sus': C('F#3+B3+C#4', 'F#3', 'F#1', 'C#2'),
  'F#': C('F#3+A#3+C#4', 'F#3', 'F#1', 'C#2'),
  D: C('F#3+A3+D4', 'D4', 'D2', 'A1'),
  A: C('E3+A3+C#4', 'A3', 'A1', 'E2'),
};
const FB_P = [
  'Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'F#sus,F#', 'F#',
  'Bm', 'Bm', 'G', 'D', 'Em', 'G', 'F#', 'F#',
  'G', 'A', 'D', 'F#',
];
const FROST_MEL = [
  'F#5:8 D5:4', 'B4:8 C#5:2 D5:2', 'G5:8 F#5:2 E5:2', 'D5:12',
  'E5:4 G5:4 B5:4', 'G5:6 F#5:2 E5:4', 'B4:6 A#4:6', 'C#5:12',
  'F#5:8 D5:2 E5:2', 'F#5:4 B5:4 A5:4', 'B5:8 A5:2 G5:2', 'F#5:8 E5:2 D5:2',
  'E5:6 F#5:2 G5:4', 'D5:6 E5:2 G5:4', 'F#5:8 E5:4', 'A#4:12',
  'B4:4 D5:4 G5:4', 'A5:8 E5:4', 'F#5:6 E5:2 D5:4', 'C#5:8 A#4:4',
];
const frostbell = {
  bpm: 72,
  loop: true,
  master: 1.0,
  channels: [
    { inst: 'flute', vol: 1.0, gate: 0.95, notes: bars(FROST_MEL) },
    { inst: 'bell', vol: 0.9, notes: prog(FB, FB_P, 12, (c, L, i, j) => (j === 0 ? `${c.a}+${oct(c.a, 1)}:${L}` : `R:${L}`)) },
    { inst: 'pluck', vol: 0.5, notes: prog(FB, FB_P, 12, (c, L, i) => (L === 12 && i % 2 === 1 ? `R:6 ${oct(c.a, 2)}:2 R:4` : `R:${L}`)) },
    { inst: 'pad', vol: 1.1, gate: 0.98, notes: prog(FB, FB_P, 12, hold) },
    { inst: 'bass', vol: 0.75, gate: 0.97, notes: prog(FB, FB_P, 12, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// monastery（白棘雪原、霜冠修院）：升 C 小调，80 bpm，4/4，16 小节（48 秒）
// 弦乐长音 + 低音空五度，长笛在高音区冷冷地唱；钟琴偶尔一粒冰晶。G# 大三和弦（B# 导音）带来一丝刺骨。
// | C#m | A | F#m | G#sus4 G# | C#m | E | A | B |
// | A | E | F#m | C#m | A | F#m | G# | G# |
// =====================================================================
const MO = {
  'C#m': C('E3+G#3+C#4', 'G#5', 'C#2', 'G#1'),
  A: C('E3+A3+C#4', 'E6', 'A1', 'E2'),
  'F#m': C('F#3+A3+C#4', 'C#6', 'F#1', 'C#2'),
  'G#sus': C('G#3+C#4+D#4', 'D#6', 'G#1', 'D#2'),
  'G#': C('G#3+B#3+D#4', 'B#5', 'G#1', 'D#2'),
  E: C('E3+G#3+B3', 'B5', 'E2', 'B1'),
  B: C('F#3+B3+D#4', 'D#6', 'B1', 'F#2'),
};
const MO_P = ['C#m', 'A', 'F#m', 'G#sus,G#', 'C#m', 'E', 'A', 'B', 'A', 'E', 'F#m', 'C#m', 'A', 'F#m', 'G#', 'G#'];
const monastery = {
  bpm: 80,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 0.95, gate: 0.96,
      notes: bars([
        'G#5:8 E5:4 C#5:4', 'E5:6 D#5:2 C#5:8', 'C#6:6 B5:2 A5:8', 'C#6:8 B#5:8',
        'C#6:4 G#5:4 E5:8', 'B5:8 G#5:4 E5:4', 'C#6:6 B5:2 A5:4 E5:4', 'F#5:12 D#5:4',
        'E5:8 C#5:4 E5:4', 'G#5:8 B5:8', 'A5:6 G#5:2 F#5:8', 'E5:12 R:4',
        'E5:4 A5:4 C#6:8', 'C#6:6 B5:2 A5:4 F#5:4', 'B#5:8 G#5:4 D#5:4', 'G#5:12 R:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.4,
      notes: prog(MO, MO_P, 16, (c, L, i) => (L < 16 ? `R:4 ${c.a}:2 R:${L - 6}` : i % 2 === 0 ? `R:10 ${c.a}:2 R:4` : `R:6 ${c.a}:2 R:8`)),
    },
    { inst: 'strings', vol: 1.1, gate: 0.98, notes: prog(MO, MO_P, 16, hold) },
    { inst: 'pad', vol: 0.9, gate: 0.98, notes: prog(MO, MO_P, 16, (c, L) => `${oct(c.r, 1)}+${oct(c.f, 1)}:${L}`) },
    { inst: 'bass', vol: 0.7, gate: 0.97, notes: prog(MO, MO_P, 16, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// greycrown（灰冕主题：对峙、揭面、堕星战）：D 和声小调，96 bpm，4/4，20 小节（50 秒）
// 旋律开头就是洛温动机 A-E-C#-D：title 星灯动机 A-D-F#-E 的小调倒影（节奏 4-4-6-2 也和 title 一样），
// 落在 DmM7（D-F-A-C#）上——和 title 同主音、却是小调，像同一颗星的背面。
// A : | DmM7 | Bb | Gm | A | DmM7 | F | Gm | A |
// B : | Bb | C | Am | Dm | Gm | Dm/F | Bb | A |    （逐级上扬，高潮在 C#6）
// 尾 : | DmM7 | Bb | E° | A |
// 贝斯八分音符推进、军鼓带进行曲感，可兼作堕星灰冕的战斗曲。
// =====================================================================
const GC = {
  DmM7: C('D3+F3+A3+C#4', 'D4+F4+A4+C#5', 'D2', 'A1'),
  Dm: C('D3+F3+A3', 'D4+F4+A4', 'D2', 'A1'),
  'Dm/F': C('D3+F3+A3', 'D4+F4+A4', 'F1', 'A1'),
  Bb: C('D3+F3+Bb3', 'D4+F4+Bb4', 'Bb1', 'F2'),
  Gm: C('D3+G3+Bb3', 'D4+G4+Bb4', 'G1', 'D2'),
  A: C('E3+A3+C#4', 'C#4+E4+A4', 'A1', 'E2'),
  F: C('F3+A3+C4', 'C4+F4+A4', 'F1', 'C2'),
  C: C('E3+G3+C4', 'C4+E4+G4', 'C2', 'G1'),
  Am: C('E3+A3+C4', 'C4+E4+A4', 'A1', 'E2'),
  Edim: C('E3+G3+Bb3', 'E4+G4+Bb4', 'E2', 'Bb1'),
};
const GC_P = [
  'DmM7', 'Bb', 'Gm', 'A', 'DmM7', 'F', 'Gm', 'A',
  'Bb', 'C', 'Am', 'Dm', 'Gm', 'Dm/F', 'Bb', 'A',
  'DmM7', 'Bb', 'Edim', 'A',
];
const greycrown = {
  bpm: 96,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.85, gate: 0.9,
      notes: bars([
        'A5:4 E5:4 C#5:6 D5:2', 'D5:8 F5:4 Bb5:4', 'Bb5:6 A5:2 G5:4 D5:4', 'C#5:6 D5:2 E5:8',
        'A5:4 E5:4 C#5:6 D5:2', 'C6:8 A5:4 F5:4', 'Bb5:6 A5:2 G5:4 F5:4', 'E5:12 R:4',
        'F5:4 Bb5:4 D6:6 C6:2', 'C6:8 G5:4 E5:4', 'A5:6 G5:2 E5:4 C5:4', 'D5:4 F5:4 A5:8',
        'Bb5:6 A5:2 G5:4 Bb5:4', 'A5:6 G5:2 F5:4 D5:4', 'D6:6 C6:2 Bb5:4 F5:4', 'C#6:8 A5:4 E5:4',
        'D6:8 C#6:4 A5:4', 'Bb5:6 A5:2 F5:8', 'G5:6 F5:2 E5:4 D5:4', 'A4:8 C#5:4 E5:4',
      ]),
    },
    { inst: 'arp', vol: 0.55, gate: 0.6, notes: prog(GC, GC_P, 16, (c, L) => updown(c.a, L, 1)) },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: prog(GC, GC_P, 16, hold) },
    {
      inst: 'bass', vol: 0.8, gate: 0.7,
      notes: prog(GC, GC_P, 16, (c) => { const o = oct8(c.r); return `${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${c.r}:2 ${o}:2 ${c.f}:2 ${c.r}:2`; }),
    },
    {
      inst: 'drums', vol: 0.45,
      notes: bars(GC_P.map((_, i) => ([7, 15, 19].includes(i) ? 'K:2 T:2 T:2 T:2 S:2 S:2 T:1 T:1 S:2'
        : [0, 8, 16].includes(i) ? 'K+C:4 H:2 S:2 K:2 K:2 S:4' : 'K:4 H:2 S:2 K:2 K:2 S:4'))),
    },
  ],
};

// =====================================================================
// sorrow（揭秘之后、洛温之死）：G 小调，66 bpm，4/4，12 小节（约 43.6 秒）
// 长笛独奏 + pad。开头是洛温动机（D-A-F#-G，GmM7 上），中段经 Ab（bII）沉到最低，
// 第 9~10 小节 Eb -> Bb 向上打开，是悲伤里透出的一点暖光。
// | GmM7 | Eb | Cm | D | GmM7 | Eb | Ab | D |
// | Eb | Bb | Cm | D |
// =====================================================================
const SR = {
  GmM7: C('G3+Bb3+D4+F#4', '', 'G1', 'D2'),
  Eb: C('G3+Bb3+Eb4', '', 'Eb2', 'Bb1'),
  Cm: C('G3+C4+Eb4', '', 'C2', 'G1'),
  D: C('F#3+A3+D4', '', 'D2', 'A1'),
  Ab: C('Ab3+C4+Eb4', '', 'Ab1', 'Eb2'),
  Bb: C('F3+Bb3+D4', '', 'Bb1', 'F2'),
};
const SR_P = ['GmM7', 'Eb', 'Cm', 'D', 'GmM7', 'Eb', 'Ab', 'D', 'Eb', 'Bb', 'Cm', 'D'];
const sorrow = {
  bpm: 66,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.97,
      notes: bars([
        'D5:4 A4:4 F#4:6 G4:2', 'G4:8 Bb4:4 Eb5:4', 'Eb5:6 D5:2 C5:4 G4:4', 'F#4:4 A4:4 D5:8',
        'G5:4 D5:4 Bb4:6 A4:2', 'Bb4:6 C5:2 Eb5:8', 'C5:6 Bb4:2 Ab4:8', 'D5:6 C5:2 A4:8',
        'G5:6 F5:2 Eb5:8', 'D5:4 F5:4 Bb5:8', 'G5:6 F5:2 Eb5:4 C5:4', 'F#5:6 E5:2 D5:8',
      ]),
    },
    { inst: 'pad', vol: 1.2, gate: 0.98, notes: prog(SR, SR_P, 16, hold) },
    { inst: 'bass', vol: 0.65, gate: 0.95, notes: prog(SR, SR_P, 16, (c) => `${c.r}:8 ${c.f}:8`) },
  ],
};

// =====================================================================
// boss2（第 3~5 章 Boss 战）：F 小调，172 bpm，4/4，32 小节（约 44.7 秒）
// 比 boss 更厚：弦乐用四音和弦、sbass 八分音符推进、鼓加密。C 段转到 Ab 大调，
// 以星灯动机 Eb-Ab-C-Bb 打开一段反击的光，再被 Db-Eb-Gb-C 拉回 F 小调。
// 前奏: | Fm | Fm | Gb | C |                       （Gb = 那不勒斯 bII）
// A : | Fm | Db | Bbm | C | Fm | Db | Eb | C |
// B : | Db | Eb | Cm | Fm | Db | Eb | E°7 | C |
// C : | Ab | Fm | Db | Eb | Bbm | Eb | C | C7 |
// 尾 : | Db | Eb | Gb | C |
// =====================================================================
const B2 = {
  Fm: C('F3+Ab3+C4', 'F4+Ab4+C5', 'F1', 'C2'),
  Gb: C('Gb3+Bb3+Db4', 'Gb4+Bb4+Db5', 'Gb1', 'Db2'),
  C: C('E3+G3+C4', 'E4+G4+C5', 'C2', 'G1'),
  Db: C('F3+Ab3+Db4', 'F4+Ab4+Db5', 'Db2', 'Ab1'),
  Bbm: C('F3+Bb3+Db4', 'F4+Bb4+Db5', 'Bb1', 'F2'),
  Eb: C('G3+Bb3+Eb4', 'G4+Bb4+Eb5', 'Eb2', 'Bb1'),
  Cm: C('G3+C4+Eb4', 'G4+C5+Eb5', 'C2', 'G1'),
  Edim7: C('E3+G3+Bb3+Db4', 'E4+G4+Bb4+Db5', 'E2', 'Bb1'),
  Ab: C('Ab3+C4+Eb4', 'Ab4+C5+Eb5', 'Ab1', 'Eb2'),
  C7: C('E3+G3+Bb3+C4', 'E4+G4+Bb4+C5', 'C2', 'G1'),
};
const B2_P = [
  'Fm', 'Fm', 'Gb', 'C',
  'Fm', 'Db', 'Bbm', 'C', 'Fm', 'Db', 'Eb', 'C',
  'Db', 'Eb', 'Cm', 'Fm', 'Db', 'Eb', 'Edim7', 'C',
  'Ab', 'Fm', 'Db', 'Eb', 'Bbm', 'Eb', 'C', 'C7',
  'Db', 'Eb', 'Gb', 'C',
];
const B2_DRUM = 'K:2 H:2 S:2 K:1 K:1 K:2 H:2 S:2 H:1 H:1';
const B2_CRASH = 'K+C:2 H:2 S:2 K:1 K:1 K:2 H:2 S:2 H:1 H:1';
const B2_FILL = 'K:2 T:2 S:2 T:2 S:1 S:1 T:1 T:1 S:1 S:1 S:2';
const boss2 = {
  bpm: 172,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.85,
      notes: bars([
        'F4:2 C5:2 F5:2 G5:2 Ab5:4 G5:2 F5:2', 'C5:2 F5:2 Ab5:2 Bb5:2 C6:8', 'Db6:4 Bb5:4 Gb5:4 Db5:4', 'C6:4 G5:2 E5:2 C5:4 E5:4',
        'F5:6 G5:2 Ab5:4 C6:4', 'Db6:6 C6:2 Ab5:4 F5:4', 'Bb5:6 Ab5:2 F5:4 Db5:4', 'E5:4 G5:4 C6:6 Bb5:2',
        'Ab5:6 G5:2 F5:4 C5:4', 'F5:4 Ab5:4 Db6:8', 'Bb5:6 G5:2 Eb5:4 G5:4', 'E5:8 G5:4 Bb5:4',
        'F5:3 F5:1 Ab5:4 Db6:4 C6:4', 'Bb5:3 Bb5:1 G5:4 Eb5:4 G5:4', 'C6:3 C6:1 G5:4 Eb5:4 G5:4', 'Ab5:8 F5:4 C5:4',
        'Db5:2 F5:2 Ab5:2 C6:2 Db6:4 Ab5:4', 'Eb5:2 G5:2 Bb5:2 D6:2 Bb5:4 G5:4', 'Db6:4 Bb5:4 G5:4 E5:4', 'C6:8 G5:4 E5:4',
        'Eb5:4 Ab5:4 C6:6 Bb5:2', 'C6:8 Ab5:4 F5:4', 'F5:6 G5:2 Ab5:4 C6:4', 'Bb5:8 G5:4 Eb5:4',
        'Db6:6 C6:2 Bb5:4 F5:4', 'G5:6 Ab5:2 Bb5:4 Eb5:4', 'C6:6 Bb5:2 G5:4 E5:4', 'E5:4 G5:4 Bb5:4 C6:4',
        'Ab5:4 F5:4 Db5:4 F5:4', 'G5:4 Eb5:4 Bb4:4 Eb5:4', 'Bb5:4 Gb5:4 Db5:4 Gb5:4', 'C6:4 G5:4 E5:4 C5:4',
      ]),
    },
    { inst: 'arp', vol: 0.65, gate: 0.6, notes: prog(B2, B2_P, 16, (c, L) => updown(c.a, L, 1)) },
    { inst: 'strings', vol: 1.1, gate: 0.98, notes: prog(B2, B2_P, 16, hold) },
    {
      inst: 'sbass', vol: 1.8, gate: 0.7,
      notes: prog(B2, B2_P, 16, (c) => { const o = oct8(c.r); return `${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${o}:2`; }),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(B2_P.map((_, i) => ([3, 11, 19, 27, 31].includes(i) ? B2_FILL : [0, 4, 12, 20, 28].includes(i) ? B2_CRASH : B2_DRUM))),
    },
  ],
};

// =====================================================================
// capital（星冠城·废都）：A 小调，70 bpm，4/4，14 小节（48 秒），无鼓
// 长笛用二分、四分音符唱一首庄严的「灯冠院圣咏」，和声却全部换成小调与大七、九和弦，
// 圣咏还在、殿堂已塌；钟琴在弱拍上不规则地敲响，像无人照看的钟。
// | Am | Fmaj7 | Em7 | Am | Dm9 | Dm | Am | Em |
// | Em | Am | Dm | Am | Em7 | Am |
// =====================================================================
const CP = {
  Am: C('A3+C4+E4', 'A2+E3', 'A1', 'E2'),
  Fmaj7: C('F3+A3+C4+E4', 'F2+C3', 'F1', 'C2'),
  Em7: C('E3+G3+B3+D4', 'E2+B2', 'E2', 'B1'),
  Dm9: C('F3+C4+E4', 'D2+A2', 'D2', 'A1'),
  Dm: C('D3+F3+A3', 'D2+A2', 'D2', 'A1'),
  Em: C('E3+G3+B3', 'E2+B2', 'E2', 'B1'),
};
const CP_P = ['Am', 'Fmaj7', 'Em7', 'Am', 'Dm9', 'Dm', 'Am', 'Em', 'Em', 'Am', 'Dm', 'Am', 'Em7', 'Am'];
const capital = {
  bpm: 70,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.97,
      notes: bars([
        'A4:8 C5:4 B4:4', 'E5:6 D5:2 C5:8', 'D5:4 C5:4 B4:8', 'A4:16',
        'C5:8 D5:4 E5:4', 'F5:6 E5:2 D5:8', 'E5:4 D5:4 C5:4 B4:4', 'B4:16',
        'G5:8 E5:4 D5:4', 'C5:6 D5:2 E5:8', 'F5:8 D5:4 C5:4', 'E5:8 C5:4 B4:4',
        'D5:6 C5:2 B4:8', 'A4:12 R:4',
      ]),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: prog(CP, CP_P, 16, hold) },
    { inst: 'pad', vol: 1.0, gate: 0.98, notes: prog(CP, CP_P, 16, (c, L) => `${c.a}:${L}`) },
    { inst: 'bass', vol: 0.7, gate: 0.97, notes: prog(CP, CP_P, 16, (c, L) => `${c.r}:${L}`) },
    {
      inst: 'bell', vol: 0.6,
      notes: prog(CP, CP_P, 16, (c, L, i) => (i % 3 === 1 ? `R:4 ${oct(c.r, 2)}:12` : i % 3 === 2 ? `R:12 ${oct(c.f, 2)}:4` : `R:${L}`)),
    },
  ],
};

// =====================================================================
// tower（灯冠塔）：E 小调，92 bpm，4/4，16 小节（约 41.7 秒），无鼓
// 管风琴感：pad 与弦乐同一和弦叠八度，琶音十六分音符不停地翻滚，lead 只唱二分音符，贝斯踩踏板长音。
// | Em | Em | C | C | Am | B7 | Em | B |
// | Em | Em | F | F | Am | D#°7 | B | B7 |   （F = 那不勒斯，压迫感最重的地方）
// =====================================================================
const TW = {
  Em: C('E3+G3+B3', 'E4+G4+B4', 'E2', 'B1'),
  C: C('C3+E3+G3', 'C4+E4+G4', 'C2', 'G1'),
  Am: C('A2+C3+E3', 'A3+C4+E4', 'A1', 'E2'),
  B7: C('B2+D#3+F#3+A3', 'B3+D#4+F#4+A4', 'B1', 'F#2'),
  B: C('B2+D#3+F#3', 'B3+D#4+F#4', 'B1', 'F#2'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
  'D#dim7': C('D#3+F#3+A3+C4', 'D#4+F#4+A4+C5', 'D#2', 'A1'),
};
const TW_P = ['Em', 'Em', 'C', 'C', 'Am', 'B7', 'Em', 'B', 'Em', 'Em', 'F', 'F', 'Am', 'D#dim7', 'B', 'B7'];
const tower = {
  bpm: 92,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'lead', vol: 0.8, gate: 0.96,
      notes: bars([
        'B4:8 E5:8', 'G5:12 F#5:4', 'E5:8 G5:8', 'C6:12 B5:4',
        'A5:8 E5:8', 'D#5:8 F#5:4 A5:4', 'G5:8 E5:8', 'F#5:16',
        'E5:8 G5:8', 'B5:12 A5:4', 'C6:8 A5:8', 'F5:12 E5:4',
        'E5:8 C5:8', 'C5:8 A4:8', 'B4:8 D#5:8', 'F#5:8 A5:4 D#5:4',
      ]),
    },
    { inst: 'arp', vol: 0.6, gate: 0.7, notes: prog(TW, TW_P, 16, (c, L) => updown(c.a, L, 1)) },
    { inst: 'pad', vol: 1.1, gate: 0.99, notes: prog(TW, TW_P, 16, hold) },
    { inst: 'strings', vol: 0.9, gate: 0.99, notes: prog(TW, TW_P, 16, (c, L) => oct(c.p, 1) + ':' + L) },
    { inst: 'bass', vol: 0.9, gate: 0.98, notes: prog(TW, TW_P, 16, (c, L) => `${c.r}:${L}`) },
  ],
};

// =====================================================================
// abyss（渊喉）：降 B 小调，84 bpm，4/4，16 小节（约 45.7 秒）
// 贝斯每小节半音下行 Bb-A-Ab-G-Gb-F-E-F（哀歌低音），上方和弦几乎不动，只靠低音改变颜色。
// lead2 很少出声；第 9 小节浮出洛温动机 F-C-A-Bb（BbmM7 上），像被吞没的人在深处回响。
// 鼓只剩零星的底鼓、嗵鼓和开镲噪声。
// | Bbm | F/A | Bbm/Ab | Gø7 | Gb | F | E°7 | F |  ×2（第二遍首小节换成 BbmM7）
// =====================================================================
const AB = {
  Bbm: C('Db3+F3+Bb3', '', 'Bb1', 'F2'),
  BbmM7: C('Db3+F3+A3+Bb3', '', 'Bb1', 'F2'),
  'F/A': C('C3+F3+A3', '', 'A1', 'E2'),
  'Bbm/Ab': C('Db3+F3+Bb3', '', 'Ab1', 'Eb2'),
  Gm7b5: C('Db3+F3+Bb3', '', 'G1', 'Db2'),
  Gb: C('Db3+Gb3+Bb3', '', 'Gb1', 'Db2'),
  F: C('C3+F3+A3', '', 'F1', 'C2'),
  Edim7: C('Db3+G3+Bb3', '', 'E1', 'Bb1'),
};
const AB_P = [
  'Bbm', 'F/A', 'Bbm/Ab', 'Gm7b5', 'Gb', 'F', 'Edim7', 'F',
  'BbmM7', 'F/A', 'Bbm/Ab', 'Gm7b5', 'Gb', 'F', 'Edim7', 'F',
];
const AB_DRUMS = ['K:12 O:4', 'R:6 H:2 R:4 T:4', 'K:8 R:8', 'R:4 O:4 T:2 T:2 R:4'];
const abyss = {
  bpm: 84,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead2', vol: 0.9, gate: 0.95,
      notes: bars([
        'R:16', 'R:8 C5:8', 'R:16', 'R:4 Db5:4 Bb4:8',
        'R:16', 'R:16', 'R:8 G4:8', 'A4:16',
        'F5:4 C5:4 A4:6 Bb4:2', 'C5:12 R:4', 'R:16', 'R:8 Db5:6 C5:2',
        'Bb4:16', 'R:16', 'R:16', 'R:8 A4:4 C5:4',
      ]),
    },
    { inst: 'pad', vol: 1.3, gate: 0.99, notes: prog(AB, AB_P, 16, hold) },
    { inst: 'strings', vol: 0.7, gate: 0.99, notes: prog(AB, AB_P, 16, (c, L) => oct(c.p, 1) + ':' + L) },
    { inst: 'bass', vol: 1.0, gate: 0.95, notes: prog(AB, AB_P, 16, (c) => `${c.r}:10 ${c.r}:2 ${c.r}:4`) },
    { inst: 'drums', vol: 0.35, notes: bars(AB_P.map((_, i) => AB_DRUMS[i % 4])) },
  ],
};

// =====================================================================
// final_boss（渊喉之主）：B 小调 -> D 大调 -> B 小调，180 bpm，4/4，40 小节（约 53.3 秒）
// 五声部全开（lead / arp / strings / sbass / drums）。
// 前奏: | Bm | Bm | C | F# |                         （C = 那不勒斯 bII）
// A : | Bm | G | Em | F# | Bm | G | C | F# |
// B : | G | A | F#m | Bm | Em | C | F# | F#7 |
// C（万灯）: | D | Gmaj7 | Bm | A | D | Gmaj7 | Em | A7 | G | A | Bm | D |
//   —— 转到关系大调 D（= title 的调），lead 原样唱出 title 的星灯动机 A-D-F#-E | F#-D-B，
//      琶音放慢升高八度、鼓改成开阔的半拍，象征万盏灯一起亮起；最后停在 D6 长音。
// D : | Bm | G | Em | F# | G | A | C | F# |         （回到决战，接回前奏）
// =====================================================================
const FX = {
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
  C: C('G3+C4+E4', 'C4+E4+G4', 'C2', 'G1'),
  'F#': C('F#3+A#3+C#4', 'A#3+C#4+F#4', 'F#1', 'C#2'),
  G: C('G3+B3+D4', 'B3+D4+G4', 'G1', 'D2'),
  Em: C('G3+B3+E4', 'B3+E4+G4', 'E2', 'B1'),
  A: C('A3+C#4+E4', 'C#4+E4+A4', 'A1', 'E2'),
  'F#m': C('F#3+A3+C#4', 'A3+C#4+F#4', 'F#1', 'C#2'),
  'F#7': C('F#3+A#3+C#4+E4', 'A#3+C#4+E4+F#4', 'F#1', 'C#2'),
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  Gmaj7: C('F#3+G3+B3+D4', 'B3+D4+F#4+G4', 'G1', 'D2'),
  A7: C('G3+A3+C#4+E4', 'C#4+E4+G4+A4', 'A1', 'E2'),
};
const FX_P = [
  'Bm', 'Bm', 'C', 'F#',
  'Bm', 'G', 'Em', 'F#', 'Bm', 'G', 'C', 'F#',
  'G', 'A', 'F#m', 'Bm', 'Em', 'C', 'F#', 'F#7',
  'D', 'Gmaj7', 'Bm', 'A', 'D', 'Gmaj7', 'Em', 'A7', 'G', 'A', 'Bm', 'D',
  'Bm', 'G', 'Em', 'F#', 'G', 'A', 'C', 'F#',
];
const FX_LIGHT = (i) => i >= 20 && i < 32; // 万灯段
const final_boss = {
  bpm: 180,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.9, gate: 0.86,
      notes: bars([
        'B4:2 F#5:2 B5:2 F#5:2 D6:4 C#6:2 B5:2', 'F#5:2 B5:2 F#5:2 D5:2 B4:8', 'C6:4 G5:4 E5:4 C5:4', 'C#6:4 A#5:4 F#5:4 C#5:4',
        'B5:6 A5:2 F#5:4 D5:4', 'G5:6 F#5:2 D5:4 B4:4', 'E5:4 G5:4 B5:6 A5:2', 'A#5:8 C#6:4 F#5:4',
        'D6:6 C#6:2 B5:4 F#5:4', 'B5:6 A5:2 G5:4 D5:4', 'C6:6 B5:2 G5:4 E5:4', 'F#5:4 A#5:4 C#6:8',
        'B5:3 B5:1 D6:4 B5:4 G5:4', 'A5:3 A5:1 C#6:4 A5:4 E5:4', 'F#5:3 F#5:1 A5:4 C#6:4 A5:4', 'B5:8 F#5:4 D5:4',
        'G5:6 F#5:2 E5:4 B4:4', 'E5:6 D5:2 C5:4 G5:4', 'F#5:4 C#6:4 A#5:4 F#5:4', 'E5:4 C#5:4 A#4:4 C#5:4',
        'A4:4 D5:4 F#5:6 E5:2', 'F#5:8 D5:4 B4:4', 'D5:6 E5:2 F#5:4 A5:4', 'E5:8 A5:4 C#6:4',
        'F#5:4 A5:4 D6:6 C#6:2', 'B5:8 G5:4 F#5:4', 'E5:6 G5:2 B5:4 A5:4', 'A5:8 G5:4 E5:4',
        'B5:6 A5:2 G5:4 D5:4', 'C#6:6 B5:2 A5:4 E5:4', 'B5:4 D6:4 F#5:4 B5:4', 'D6:16',
        'B4:2 F#5:2 B5:2 F#5:2 D6:4 C#6:2 B5:2', 'G5:2 D5:2 G5:2 B5:2 D6:4 B5:2 G5:2', 'E5:2 B4:2 E5:2 G5:2 B5:4 G5:2 E5:2', 'F#5:2 C#5:2 F#5:2 A#5:2 C#6:8',
        'D6:6 B5:2 G5:4 D5:4', 'C#6:6 A5:2 E5:4 A5:4', 'C6:4 G5:4 E5:4 G5:4', 'F#5:4 A#5:4 C#6:4 A#5:4',
      ]),
    },
    {
      inst: 'arp', vol: 0.6, gate: 0.6,
      notes: prog(FX, FX_P, 16, (c, L, i) => (FX_LIGHT(i) ? updown(oct(c.a, 1), L / 2, 2) : updown(c.a, L, 1))),
    },
    { inst: 'strings', vol: 1.1, gate: 0.98, notes: prog(FX, FX_P, 16, hold) },
    {
      inst: 'sbass', vol: 1.8, gate: 0.7,
      notes: prog(FX, FX_P, 16, (c, L, i) => {
        const o = oct8(c.r);
        return FX_LIGHT(i) ? `${c.r}:4 ${c.f}:4 ${o}:4 ${c.f}:4` : `${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${c.r}:2 ${o}:2 ${c.r}:2 ${o}:2`;
      }),
    },
    {
      inst: 'drums', vol: 0.55,
      notes: bars(FX_P.map((_, i) => {
        if ([3, 11, 19, 39].includes(i)) return 'K:2 T:2 S:2 T:2 S:1 S:1 T:1 T:1 S:1 S:1 S:2';
        if (i === 31) return 'K+C:4 S:4 T:2 T:2 S:1 S:1 S:1 S:1';
        if (FX_LIGHT(i)) return i % 4 === 0 ? 'K+C:4 H:4 S:4 H:2 K:2' : 'K:4 H:4 S:4 H:2 K:2';
        return [0, 4, 12, 32].includes(i) ? 'K+C:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2' : 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2';
      })),
    },
  ],
};

// =====================================================================
// finale（万灯仪式、尾声）：降 E 大调，80 bpm，4/4，16 小节（48 秒）
// ending 的变奏，和声走向与 ending 相同（EC 表），声部逐段加入：
//   1~4 小节 钟琴琶音 + 弦乐（灯一盏盏亮起）
//   5~8 小节 长笛进入，以星灯动机 Bb-Eb-G-F 开口
//   9~12 小节 贝斯进入
//   13~16 小节 鼓进入，全奏；长笛原样唱出 ending 的最后四小节
// =====================================================================
const finale = {
  bpm: 80,
  loop: true,
  master: 0.95,
  channels: [
    {
      inst: 'flute', vol: 1.0, gate: 0.95,
      notes: bars([
        'R:16', 'R:16', 'R:16', 'R:16',
        'Bb4:4 Eb5:4 G5:6 F5:2', 'Ab5:8 Eb5:4 C5:4', 'C5:6 Eb5:2 F5:4 Ab5:4', 'F5:8 D5:8',
        'Eb5:4 Ab5:4 C6:6 Bb5:2', 'Bb5:8 F5:4 D5:4', 'D6:6 C6:2 Bb5:4 G5:4', 'C6:8 G5:4 Eb5:4',
        'Ab5:6 G5:2 F5:4 C5:4', 'D5:4 F5:4 Bb5:8', 'C6:8 Ab5:4 Eb5:4', 'Eb5:8 D5:4 F5:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.55,
      notes: bars(EC.map((c) => {
        const h = c[1].split(';');
        return h.length > 1 ? arp(h[0], [0, 1, 2, 3], 2) + ' ' + arp(h[1], [0, 1, 2, 3], 2) : arp(h[0], [0, 1, 2, 3, 2, 1, 2, 1], 2);
      })),
    },
    { inst: 'strings', vol: 1.0, gate: 0.98, notes: bars(EC.map((c) => (c[0].includes(':') ? c[0] : c[0] + ':16'))) },
    {
      inst: 'bass', vol: 0.8, gate: 0.85,
      notes: bars(EC.map((c, i) => (i < 4 ? 'R:16' : i < 8 ? `${c[2]}:16` : `${c[2]}:6 ${c[2]}:2 ${c[3]}:4 ${c[2]}:4`))),
    },
    {
      inst: 'drums', vol: 0.35,
      notes: bars(EC.map((c, i) => (i < 12 ? 'R:16' : i === 12 ? 'K+C:4 H:4 S:4 H:4' : i === 15 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:4 H:4 S:4 H:4'))),
    },
  ],
};

// =====================================================================
// credits（制作人员表）：96 bpm，4/4，20 小节（50 秒），循环
// 串烧：前奏（title 星灯动机，D）-> port 开头 4 小节（D 混合利底亚）-> oasis 开头 4 小节（E 弗里几亚）
//      -> frostbell 开头 4 小节（B 小调，改成 4/4，钟琴接旋律）-> village 开头 4 小节（G 大调，改成 4/4）
//      -> 尾声 G-A 转回 D，接回前奏。
// （STORY 建议约 90 秒，这里按「每首 60 秒以内」的实时合成限制压到 50 秒循环。）
// =====================================================================
const CR = {
  D: C('F#3+A3+D4', 'A3+D4+F#4', 'D2', 'A1'),
  A: C('E3+A3+C#4', 'A3+C#4+E4', 'A1', 'E2'),
  C: C('E3+G3+C4', 'G3+C4+E4', 'C2', 'G1'),
  G: C('D3+G3+B3', 'G3+B3+D4', 'G1', 'D2'),
  Em: C('E3+G3+B3', 'E4+G4+B4', 'E2', 'B1'),
  F: C('F3+A3+C4', 'F4+A4+C5', 'F1', 'C2'),
  Bm: C('F#3+B3+D4', 'B3+D4+F#4', 'B1', 'F#2'),
};
const CR_P = ['D', 'A', 'D', 'C', 'G', 'D', 'Em', 'F', 'Em', 'F', 'Bm', 'Bm', 'G', 'G', 'G', 'G', 'C', 'G', 'G', 'A'];
const CR_SEC = (i) => (i < 2 ? 'intro' : i < 6 ? 'port' : i < 10 ? 'oasis' : i < 14 ? 'frost' : i < 18 ? 'village' : 'outro');
const credits = {
  bpm: 96,
  loop: true,
  master: 1.0,
  channels: [
    {
      inst: 'lead', vol: 0.85, gate: 0.88,
      notes: bars([
        'A4:4 D5:4 F#5:6 E5:2', 'E5:12 R:4',
        ...PORT_MEL.slice(0, 4),
        ...OASIS_MEL.slice(0, 4),
        'R:16', 'R:16', 'R:16', 'R:16',
        'D5:12 B4:2 C5:2', 'D5:4 G4:4 B4:8', 'E5:12 D5:2 C5:2', 'D5:8 B4:8',
        'B4:4 D5:4 G5:6 F#5:2', 'E5:8 C#5:4 A4:4',
      ]),
    },
    {
      inst: 'bell', vol: 0.8,
      notes: prog(CR, CR_P, 16, (c, L, i) => {
        if (CR_SEC(i) === 'frost') return ['F#5:12 D5:4', 'B4:12 C#5:2 D5:2', 'G5:12 F#5:2 E5:2', 'D5:16'][i - 10];
        const t = c.a.split('+').map((n) => oct(n, 1));
        return `R:4 ${t[2]}:2 R:6 ${t[1]}:2 R:2`;
      }),
    },
    {
      inst: 'pluck', vol: 0.85,
      notes: prog(CR, CR_P, 16, (c, L, i) => {
        const s = CR_SEC(i);
        if (s === 'oasis') return `${c.a}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2 ${nth(c, 0)}:3 ${nth(c, 2)}:3 ${nth(c, 1)}:2`;
        if (s === 'frost') return `${c.a}:4 R:12`;
        if (s === 'village') return `R:4 ${c.a}:4 R:4 ${c.a}:4`;
        return times(`R:2 ${c.a}:2`, 4).join(' ');
      }),
    },
    {
      inst: 'bass', vol: 0.8, gate: 0.8,
      notes: prog(CR, CR_P, 16, (c, L, i) => {
        const s = CR_SEC(i);
        if (s === 'oasis') return `${c.r}:3 ${c.r}:3 ${c.f}:2 ${c.r}:3 ${c.r}:3 ${oct8(c.r)}:2`;
        if (s === 'frost') return `${c.r}:16`;
        return `${c.r}:4 ${c.f}:4 ${c.r}:4 ${c.f}:4`;
      }),
    },
    {
      inst: 'drums', vol: 0.35,
      notes: bars(CR_P.map((_, i) => {
        const s = CR_SEC(i);
        if (s === 'oasis') return i === 9 ? OA_FILL : OA_DRUM;
        if (s === 'frost') return 'R:16';
        if (s === 'port') return 'K:4 H:4 K:4 H:2 H:2';
        return i === 19 ? 'K:4 H:4 S:4 S:2 S:2' : 'K:4 H:4 S:4 H:4';
      })),
    },
  ],
};

module.exports = {
  title, village, field, cave, battle, boss, victory, tension, ending,
  world, sail, port, academy, marsh, eileen,
  oasis, ruins, mystery, frostbell, monastery, greycrown, sorrow,
  boss2, capital, tower, abyss, final_boss, finale, credits,
};

// ---- 开箱抽奖：欢快、跳跃、带期待感（Leader 追加，原创） ----
module.exports.lottery = {
  bpm: 150,
  loop: true,
  master: 0.9,
  channels: [
    { inst: 'lead', notes: 'C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:2 G5:2 | A5:2 F5:2 A5:2 C6:2 B5:2 A5:2 G5:4 | F5:2 A5:2 C6:2 F6:2 E6:2 C6:2 A5:2 C6:2 | D6:2 B5:2 G5:2 B5:2 D6:4 G5:4 | C5:2 E5:2 G5:2 C6:2 B5:2 G5:2 E5:2 G5:2 | A5:2 F5:2 A5:2 C6:2 B5:2 A5:2 G5:4 | F5:2 A5:2 C6:2 F6:2 E6:2 C6:2 A5:2 C6:2 | D6:2 E6:2 D6:2 B5:2 C6:8', vol: 0.9, gate: 0.7 },
    { inst: 'sbass', notes: 'C3:2 C4:2 G2:2 C4:2 C3:2 C4:2 G2:2 C4:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | G2:2 G3:2 D3:2 G3:2 G2:2 G3:2 D3:2 G3:2 | C3:2 C4:2 G2:2 C4:2 C3:2 C4:2 G2:2 C4:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | F2:2 F3:2 C3:2 F3:2 F2:2 F3:2 C3:2 F3:2 | G2:2 G3:2 D3:2 G3:2 C3:4 G2:4', vol: 1.1 },
    { inst: 'pad', notes: 'C4+E4+G4:16 | F4+A4+C5:16 | F4+A4+C5:16 | G4+B4+D5:16 | C4+E4+G4:16 | F4+A4+C5:16 | F4+A4+C5:16 | G4+B4+D5:8 C4+E4+G4:8', vol: 0.8 },
    { inst: 'drums', notes: 'K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 S:1 S:1 S:2 S:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K:2 H:2 S:2 H:2 K:2 K:2 S:2 H:2 | K+C:2 H:2 S:2 H:2 S:1 S:1 S:1 S:1 S:2 S:2', vol: 0.8 },
  ],
};
