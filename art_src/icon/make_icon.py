# 用游戏内的星灯像素图合成应用图标（黎明天空 + 半轮朝阳 + 星星 + 山丘）
import json, math, random, os
from PIL import Image, ImageDraw, ImageFilter
D = os.path.dirname(os.path.abspath(__file__))
N = 1024
P = 8  # 像素块大小：整体按 128x128 像素画，再放大 8 倍，保持像素风
R = N // P
random.seed(7)
lamp = json.load(open(os.path.join(D, '_lamp.json'), encoding='utf-8'))

def lerp(a, b, k): return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

img = Image.new('RGB', (R, R))
px = img.load()
stops = [(0.0, hexc('#0b0d2a')), (0.35, hexc('#2e2660')), (0.62, hexc('#9a4f7e')), (0.8, hexc('#f0906a')), (1.0, hexc('#ffd59a'))]
horizon = int(R * 0.80)
sx, sy = R // 2, horizon
for y in range(R):
    t = min(1, y / horizon)
    for i in range(len(stops) - 1):
        if stops[i][0] <= t <= stops[i + 1][0]:
            k = (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]); c = lerp(stops[i][1], stops[i + 1][1], k); break
    for x in range(R):
        # 朝阳光晕
        d = math.hypot(x - sx, (y - sy) * 1.2)
        g = max(0, 1 - d / 60) ** 2
        px[x, y] = lerp(c, (255, 236, 190), g * 0.85)
# 星星
for _ in range(38):
    x, y = random.randrange(R), random.randrange(int(R * 0.42))
    b = random.choice([200, 230, 255])
    px[x, y] = (b, b, min(255, b - 10 + 20))
    if random.random() < 0.25:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if 0 <= x + dx < R and 0 <= y + dy < R: px[x + dx, y + dy] = lerp(px[x + dx, y + dy], (255, 250, 220), 0.6)
dr = ImageDraw.Draw(img)
# 半轮朝阳
dr.ellipse([sx - 14, sy - 14, sx + 14, sy + 14], fill=(255, 236, 176))
dr.ellipse([sx - 10, sy - 10, sx + 10, sy + 10], fill=(255, 251, 232))
# 山丘
for x in range(R):
    h1 = horizon + 2 + int(math.sin(x / 9) * 3 + math.sin(x / 4 + 1) * 1.2)
    for y in range(h1, R): px[x, y] = (40, 26, 60)
    px[x, h1] = (230, 150, 120)
    h2 = int(R * 0.88 + math.sin(x / 14 + 2) * 3)
    for y in range(h2, R): px[x, y] = (20, 12, 34)
    px[x, h2] = (255, 178, 122)
# 星灯光晕
lw, lh = len(lamp['px'][0]), len(lamp['px'])
scale = 4  # 灯在 128 画布上放大 4 倍（24x48 -> 96x192 太高，裁到画面）
scale = max(1, int((R * 0.78) / lh))
lx = R // 2 - lw * scale // 2
ly = int(R * 0.88) - lh * scale + 2
glow = Image.new('RGBA', (R, R), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
cy = ly + int(lh * scale * 0.22)
for r in range(44, 0, -2):
    a = int(110 * (1 - r / 44) ** 1.6)
    gd.ellipse([R // 2 - r, cy - r, R // 2 + r, cy + r], fill=(255, 230, 160, a))
img = Image.alpha_composite(img.convert('RGBA'), glow)
# 星灯像素图
L = Image.new('RGBA', (lw, lh), (0, 0, 0, 0))
lp = L.load()
for y, row in enumerate(lamp['px']):
    for x, ch in enumerate(row):
        if ch != '.' and ch in lamp['pal']:
            lp[x, y] = hexc(lamp['pal'][ch]) + (255,)
img.alpha_composite(L.resize((lw * scale, lh * scale), Image.NEAREST), (lx, ly))
big = img.convert('RGB').resize((N, N), Image.NEAREST)
big.save(os.path.join(D, 'icon_1024.png'))
big.resize((144, 144), Image.LANCZOS).save(os.path.join(D, 'icon_144.png'))
print('ok', lw, lh, 'scale', scale)
