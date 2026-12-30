# 温馨版图标：企鹅与晨羽鸟依偎在山丘上，暖色朝阳光环、漂浮的暖光与小爱心
# 素材：js/data/sprites_mascot.js（先导出 _spr3.json）
import json, math, random, os
from PIL import Image, ImageDraw
D = os.path.dirname(os.path.abspath(__file__))
N, R = 1024, 128
random.seed(11)
sp = json.load(open(os.path.join(D, '_spr3.json'), encoding='utf-8'))
def hexc(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
def lerp(a, b, k): return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
def sprite(s, flip=False):
    w, h = len(s['px'][0]), len(s['px'])
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); p = im.load()
    for y, row in enumerate(s['px']):
        for x, ch in enumerate(row):
            if ch != '.' and ch in s['pal']: p[x, y] = hexc(s['pal'][ch]) + (255,)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
def outline(im, col):
    a = im.split()[3]; o = Image.new('RGBA', (im.width + 2, im.height + 2), (0, 0, 0, 0)); m = Image.new('L', o.size, 0)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            if dx or dy: m.paste(a, (1 + dx, 1 + dy), a)
    o.paste(Image.new('RGBA', o.size, col + (255,)), (0, 0), m); o.alpha_composite(im, (1, 1)); return o

# 暖色天空：桃粉 -> 琥珀 -> 暖金
bg = Image.new('RGB', (R, R)); p = bg.load()
sx, sy = 64, 70
top, mid, low = hexc('#f4a3a0'), hexc('#ffc58a'), hexc('#ffe7b0')
for y in range(R):
    t = y / R
    c = lerp(top, mid, t / 0.55) if t < 0.55 else lerp(mid, low, (t - 0.55) / 0.45)
    for x in range(R):
        d = math.hypot(x - sx, y - sy)
        k = max(0, 1 - d / 62) ** 1.6
        p[x, y] = lerp(c, (255, 246, 214), k * 0.9)
img = bg.convert('RGBA'); dr = ImageDraw.Draw(img)
# 大太阳光环
for r, col in [(40, (255, 222, 160)), (34, (255, 234, 186)), (28, (255, 244, 214))]:
    dr.ellipse([sx - r, sy - r, sx + r, sy + r], fill=col)
# 漂浮暖光点
for _ in range(22):
    x, y = random.randrange(R), random.randrange(84)
    if math.hypot(x - sx, y - sy) < 36: continue
    r = random.choice([1, 1, 2])
    dr.ellipse([x - r, y - r, x + r, y + r], fill=(255, 250, 225))
# 小爱心
def heart(x, y, col):
    for (dx, dy) in [(-2,0),(-1,0),(1,0),(2,0),(-2,1),(-1,1),(0,1),(1,1),(2,1),(-1,2),(0,2),(1,2),(0,3),(-1,-1),(1,-1)]:
        dr.point((x + dx, y + dy), fill=col)
for (x, y) in [(20, 22), (104, 18), (112, 46), (14, 52)]:
    heart(x, y, (255, 110, 140))
# 山丘（暖绿）
for x in range(R):
    h = int(102 + math.sin((x - 64) / 22) * -6 + math.sin(x / 7) * 1)
    dr.line([(x, h), (x, R)], fill=(122, 168, 96))
    dr.line([(x, h + 3), (x, R)], fill=(96, 140, 80))
    dr.point((x, h), fill=(200, 230, 150))
    if x % 9 == 3: dr.point((x, h - 1), fill=(255, 220, 230))  # 小花
# 晨羽鸟（右，面朝左，偏大）在后
bird = outline(sprite(sp['bird'], flip=True), (255, 246, 220))
bird = bird.resize((bird.width * 2, bird.height * 2), Image.NEAREST)
img.alpha_composite(bird, (R - bird.width + 6, R - bird.height - 14))
# 企鹅（左，送飞吻，面朝右）靠在鸟身上
peng = outline(sprite(sp['peng']), (255, 246, 220))
peng = peng.resize((peng.width * 2, peng.height * 2), Image.NEAREST)
img.alpha_composite(peng, (8, R - peng.height - 16))
# 共围的一条琥珀围巾：从企鹅脖子连到鸟的脖子
sc = (232, 150, 60); sd = (180, 100, 40)
for x in range(48, 74):
    y = int(86 + math.sin((x - 48) / 26 * math.pi) * 4)
    dr.line([(x, y), (x, y + 3)], fill=sc); dr.point((x, y + 3), fill=sd)
for i in range(4):
    dr.line([(60 + i, 90), (58 + i, 98)], fill=sc)
out = img.convert('RGB').resize((N, N), Image.NEAREST)
out.save(os.path.join(D, 'icon3_1024.png'))
out.resize((144, 144), Image.LANCZOS).save(os.path.join(D, 'icon3_144.png'))
print('ok')
