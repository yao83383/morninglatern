# 备选图标：企鹅高举星灯 + 晨羽鸟探头 + 放射朝阳（全部使用游戏内像素素材）
# 先运行：node -e 导出 _spr.json（见 docs 或重新生成脚本）；素材来自 js/data/sprites_mascot.js 和 sprites.js
import json, math, random, os
from PIL import Image, ImageDraw, ImageFilter
D = os.path.dirname(os.path.abspath(__file__))
N, R = 1024, 128
random.seed(3)
sp = json.load(open(os.path.join(D, '_spr.json'), encoding='utf-8'))
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def lerp(a, b, k): return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
def sprite(s, flip=False):
    w, h = len(s['px'][0]), len(s['px'])
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); p = im.load()
    for y, row in enumerate(s['px']):
        for x, ch in enumerate(row):
            if ch != '.' and ch in s['pal']: p[x, y] = hexc(s['pal'][ch]) + (255,)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
def outline(im, col, t=1):
    a = im.split()[3]
    o = Image.new('RGBA', (im.width + 2 * t, im.height + 2 * t), (0, 0, 0, 0))
    m = Image.new('L', o.size, 0)
    for dx in range(-t, t + 1):
        for dy in range(-t, t + 1):
            if dx or dy: m.paste(a, (t + dx, t + dy), a)
    o.paste(Image.new('RGBA', o.size, col + (255,)), (0, 0), m)
    o.alpha_composite(im, (t, t)); return o

bg = Image.new('RGB', (R, R)); p = bg.load()
cx, cy = 56, 30  # 光源（企鹅帽顶星灯）位置
stops = [(0, hexc('#14123a')), (0.45, hexc('#5a2f78')), (0.72, hexc('#e0607a')), (1, hexc('#ffb36a'))]
for y in range(R):
    t = y / R
    for i in range(3):
        if stops[i][0] <= t <= stops[i + 1][0]:
            c = lerp(stops[i][1], stops[i + 1][1], (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]))
    for x in range(R):
        a = math.atan2(y - cy, x - cx); d = math.hypot(x - cx, y - cy)
        ray = 1 if int((a + math.pi) / (math.pi / 8)) % 2 == 0 else 0
        k = ray * max(0, 1 - d / 90) * 0.28 + max(0, 1 - d / 40) ** 2 * 0.75
        p[x, y] = lerp(c, (255, 232, 170), min(1, k))
for _ in range(26):
    x, y = random.randrange(R), random.randrange(40)
    if math.hypot(x - cx, y - cy) > 30: p[x, y] = (255, 250, 220)
img = bg.convert('RGBA')
dr = ImageDraw.Draw(img)
# 山丘
for x in range(R):
    h = int(108 + math.sin(x / 11) * 3 + math.sin(x / 5) * 1.2)
    dr.line([(x, h), (x, R)], fill=(34, 20, 52)); dr.point((x, h), fill=(255, 170, 120))
# 企鹅（欢呼姿势，大，略偏左）；帽顶星灯就是画面的光源
peng = outline(sprite(sp['peng']), (255, 236, 190))
S = 3
pw, ph = peng.width * S, peng.height * S
px0, py0 = cx - pw // 2 - 10, R - ph + 4
# 晨羽鸟（右侧探头，面朝企鹅），先画在企鹅后面
bird = outline(sprite(sp['bird'], flip=True), (255, 240, 200))
bird = bird.resize((bird.width * 2, bird.height * 2), Image.NEAREST)
img.alpha_composite(bird, (R - bird.width // 2 - 6, R - bird.height + 10))
# 帽顶灯的光晕（在企鹅后面）
lamp_x, lamp_y = px0 + int(pw * 0.53), py0 + 6
glow = Image.new('RGBA', (R, R), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
for r in range(36, 0, -2):
    gd.ellipse([lamp_x - r, lamp_y - r, lamp_x + r, lamp_y + r], fill=(255, 226, 150, int(120 * (1 - r / 36) ** 1.5)))
img.alpha_composite(glow)
img.alpha_composite(peng.resize((pw, ph), Image.NEAREST), (px0, py0))
dr = ImageDraw.Draw(img)
# 闪光
for (x, y, r) in [(cx - 30, cy - 6, 3), (cx + 30, cy - 2, 2), (cx + 18, cy - 20, 2), (cx - 18, cy - 22, 2)]:
    dr.line([(x - r, y), (x + r, y)], fill=(255, 255, 230)); dr.line([(x, y - r), (x, y + r)], fill=(255, 255, 230))
out = img.convert('RGB').resize((N, N), Image.NEAREST)
out.save(os.path.join(D, 'icon2_1024.png'))
out.resize((144, 144), Image.LANCZOS).save(os.path.join(D, 'icon2_144.png'))
print('ok')
