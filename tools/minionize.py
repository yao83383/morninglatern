# 把原始语音变成“小黄人”风格：加速升调 + 轻微颤音抖动
# 用法：python tools/minionize.py [来源目录] [模糊度0~1]   （默认 art_src/voice_ja，输出 audio/voice）
import wave, array, math, os, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else 'art_src/voice_ja'; OUT = 'audio/voice'
BLUR = float(sys.argv[2]) if len(sys.argv) > 2 else 0.45
# 各角色的升调倍数：越大越尖、越快
RATE = {'silas': 1.6, 'mira': 1.55, 'bran': 1.45, 'eileen': 1.6}
for f in sorted(os.listdir(SRC)):
    if not f.endswith('.wav'):
        continue
    who = f.split('_')[0]
    w = wave.open(os.path.join(SRC, f)); sr = w.getframerate(); n = w.getnframes(); ch = w.getnchannels(); sw = w.getsampwidth()
    raw = w.readframes(n); w.close()
    if sw != 2:
        print('skip (not 16-bit)', f); continue
    a = array.array('h', raw)
    if ch == 2:
        a = array.array('h', [(a[i] + a[i + 1]) // 2 for i in range(0, len(a) - 1, 2)])
    # 模糊：单极点低通，磨圆辅音
    if BLUR > 0:
        k = 1 - BLUR * 0.8
        y = 0.0
        for i in range(len(a)):
            y += (a[i] - y) * k
            a[i] = int(y)
    base = RATE.get(who, 1.55)
    out = array.array('h')
    pos, t = 0.0, 0
    while pos < len(a) - 2:
        i = int(pos); fr = pos - i
        v = a[i] * (1 - fr) + a[i + 1] * fr
        # 颤音：读取速度做 7Hz 的轻微摆动；振幅做 11Hz 的轻微抖动
        out.append(int(max(-32767, min(32767, v * (0.92 + 0.08 * math.sin(t / sr * 2 * math.pi * 11))))))
        pos += base * (1 + 0.045 * math.sin(t / sr * 2 * math.pi * 7))
        t += 1
    o = wave.open(os.path.join(OUT, f), 'wb'); o.setnchannels(1); o.setsampwidth(2); o.setframerate(sr)
    o.writeframes(out.tobytes()); o.close()
    print(f, round(len(a) / sr, 2), '->', round(len(out) / sr, 2), 's')
