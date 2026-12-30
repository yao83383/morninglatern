# 处理 Gemini 立绘：压缩全身立绘（768x1152，8 位调色板 PNG）并裁出对话头像（256x256）
# 原图备份在 art_src/standing/（不打包进游戏）
# 用法：python tools/process_art.py [id ...]
import os, sys, shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art_src', 'standing')
OUT_ST = os.path.join(ROOT, 'images', 'standing')
OUT_PT = os.path.join(ROOT, 'images', 'portraits')
# 头像裁剪框：相对原图宽度的比例 (x, y, 边长)
FACE = {
    'silas': (0.35, 0.10, 0.27),
    'mira': (0.33, 0.15, 0.28),
    'bran': (0.38, 0.27, 0.30),
    'eileen': (0.40, 0.17, 0.27),
}

def remove_white_bg(im, thr=236):
    # 从四周边缘泛洪，去掉与边缘相连的近白色背景，并对边缘做 1px 羽化
    from collections import deque
    im = im.convert('RGBA')
    W, H = im.size
    px = im.load()
    def bg(x, y):
        r, g, b, a = px[x, y]
        return a > 0 and min(r, g, b) >= thr and max(r, g, b) - min(r, g, b) < 24
    seen = bytearray(W * H)
    q = deque()
    for x in range(W):
        q.append((x, 0)); q.append((x, H - 1))
    for y in range(H):
        q.append((0, y)); q.append((W - 1, y))
    while q:
        x, y = q.popleft()
        i = y * W + x
        if seen[i] or not bg(x, y):
            continue
        seen[i] = 1
        if x > 0: q.append((x - 1, y))
        if x < W - 1: q.append((x + 1, y))
        if y > 0: q.append((x, y - 1))
        if y < H - 1: q.append((x, y + 1))
    for y in range(H):
        for x in range(W):
            if seen[y * W + x]:
                px[x, y] = (255, 255, 255, 0)
    # 羽化：与背景相邻的浅色像素半透明
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            if seen[y * W + x]:
                continue
            n = seen[y * W + x - 1] + seen[y * W + x + 1] + seen[(y - 1) * W + x] + seen[(y + 1) * W + x]
            if n:
                r, g, b, a = px[x, y]
                light = min(r, g, b) / 255
                px[x, y] = (r, g, b, int(a * (1 - 0.6 * light * n / 4)))
    return im

def remove_green_bg(im):
    # 绿幕抠图 + 去绿色溢色
    im = im.convert('RGBA')
    px = im.load()
    W, H = im.size
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            d = g - max(r, b)
            if d > 25:
                al = max(0.0, min(1.0, 1 - (d - 25) / 70))
                g2 = min(g, max(r, b) + 8)
                px[x, y] = (r, g2, b, int(255 * al))
    return im

def is_green_bg(im):
    rgb = im.convert('RGB')
    W, H = rgb.size
    c = [rgb.getpixel(p) for p in [(2, 2), (W - 3, 2), (2, H - 3), (W - 3, H - 3)]]
    return all(g > 120 and g - max(r, b) > 60 for r, g, b in c)

def quant(img):
    # 保留透明度的 256 色量化
    return img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)

def process(pid):
    os.makedirs(SRC, exist_ok=True)
    src = os.path.join(SRC, pid + '.png')
    cur = os.path.join(OUT_ST, pid + '.png')
    if not os.path.exists(src):
        if not os.path.exists(cur):
            print('skip', pid); return
        shutil.copy(cur, src)
    im = Image.open(src)
    if im.mode != 'RGBA' or im.getextrema()[3][0] == 255:
        im = remove_green_bg(im) if is_green_bg(im) else remove_white_bg(im)
        im.save(src)  # 保存去底后的源图
    im = im.convert('RGBA')
    W, H = im.size
    # 全身立绘
    st = im.resize((768, int(768 * H / W)), Image.LANCZOS)
    quant(st).save(cur, optimize=True)
    # 头像
    fx, fy, fs = FACE.get(pid, (0.33, 0.06, 0.3))
    box = (int(fx * W), int(fy * W), int((fx + fs) * W), int((fy + fs) * W))
    face = im.crop(box).resize((256, 256), Image.LANCZOS)
    os.makedirs(OUT_PT, exist_ok=True)
    quant(face).save(os.path.join(OUT_PT, pid + '.png'), optimize=True)
    print(pid, 'standing', os.path.getsize(cur) // 1024, 'KB', 'portrait', os.path.getsize(os.path.join(OUT_PT, pid + '.png')) // 1024, 'KB')

ids = sys.argv[1:] or list(FACE)
for i in ids:
    process(i)
# 预览：所有头像拼一张
faces = [os.path.join(OUT_PT, i + '.png') for i in FACE if os.path.exists(os.path.join(OUT_PT, i + '.png'))]
if faces:
    sheet = Image.new('RGBA', (256 * len(faces), 256), (42, 51, 80, 255))
    for k, f in enumerate(faces):
        im = Image.open(f).convert('RGBA')
        sheet.alpha_composite(im, (256 * k, 0))
    os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    sheet.save(os.path.join(ROOT, 'out', 'faces.png'))
# 更新已有图片清单
import subprocess
subprocess.run(['node', os.path.join(ROOT, 'tools', 'gen_art_manifest.js')], check=False)
