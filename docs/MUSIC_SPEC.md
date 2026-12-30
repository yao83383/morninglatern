# 音乐数据规范 js/data/music.js

```js
module.exports = {
  title: {
    bpm: 84,          // 每分钟拍数；1 拍 = 4 step（16 分音符为 1 step）
    loop: true,       // 循环播放（BGM）；短曲（胜利号角）为 false
    master: 1.0,      // 可选，总音量
    channels: [
      { inst: 'lead',  notes: 'E5:4 G5:2 A5:2 | B5:8 R:8 | ...', vol: 1.0, gate: 0.92 },
      { inst: 'bass',  notes: 'A2:8 E3:8 | ...' },
      { inst: 'pad',   notes: 'A3+C4+E4:16 | ...' },   // 和弦用 +
      { inst: 'drums', notes: 'K:2 H:2 S:2 H:2 | ...' }, // K 底鼓 S 军鼓 H 闭镲 O 开镲 T 嗵鼓 C 镲片，可用 + 组合 K+H
    ],
  },
};
```
- 记号：`音名[#|b]八度:step数`，例如 `C#5:2`、`Bb3:4`；`R:4` 是休止符；`|` 是小节线，只起阅读作用，会被忽略。
- 4/4 拍一小节等于 16 step，3/4 拍一小节等于 12 step。
- **同一首曲子里，每个声部的 step 总数必须相等**，播完后从头循环，所以结尾要能自然接回开头。
- `gate`：音符实际发声时长占记谱时长的比例，默认 0.92；断奏可以用 0.5。
- `opts`：可覆盖乐器参数，例如 `{ duty: 0.25 }`。

乐器：lead（方波 50%，带颤音）、lead2（方波 25%）、pluck（细方波拨弦）、arp（琶音用）、bell（钟琴）、flute（正弦长笛）、pad（三角波铺底）、strings（柔和锯齿）、bass（三角波贝斯）、sbass（方波贝斯）、drums（噪声鼓组）。

同时发声的声部最多 5 个；时长建议 30~60 秒。
