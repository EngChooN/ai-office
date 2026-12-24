# 확인용 모음: 앱 r0 화면처럼(앱이 반전하는 품목은 반전) 그림을 차지 칸 마름모 위에 올린다 — officeSprite.ts officePixels·floorApexY와 같은 규칙
import json, os
from PIL import Image, ImageDraw, ImageOps
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = os.path.join(R, 'redo-all')
items = json.load(open(os.path.join(D, 'items.json'))); man = json.load(open(os.path.join(R, 'assets/manifest.json')))
HW, HH, sc = 16, 8, 3
def apex(im, vx):
    a = im.getchannel('A').load(); best = -1e9
    for x in range(im.size[0]):
        for y in range(im.size[1] - 1, -1, -1):
            if a[x, y]: best = max(best, y + 1 + abs(x + 0.5 - vx) * HH / HW); break
    return best
cw, ch, cols = 124 * sc // 1, 100 * sc, 10
out = Image.new('RGBA', (cols * cw // 1 // 1 * 1 // 1 // 3 * 3 // 3 if False else cols * 124 * sc // 3 * 1, 1), 0)
cw = 120 * sc // 2; ch = 110 * sc // 2
rows = (len(items) + cols - 1) // cols
out = Image.new('RGBA', (cols * cw, rows * ch), (238, 238, 238, 255)); dr = ImageDraw.Draw(out)
for k, it in enumerate(sorted(items, key=lambda i: ((i['w'] + i['d']), i['id']))):
    e = man[it['id']]; im = Image.open(os.path.join(R, 'assets', e['file'])).convert('RGBA'); w, d = it['w'], it['d']
    flip = it['face'] == 'SE'
    ax = e['anchor'][0]; vx = ax + (-1 if flip else 1) * (w - d) * HW / 2
    fy = apex(im, vx)
    if flip: im = ImageOps.mirror(im); ax = im.size[0] - 1 - ax
    s = sc // 2 + 0.5  # 1.5배
    gx, gy = (k % cols) * cw, (k // cols) * ch
    fx = gx + cw / 2 + (w - d) * HW / 2 * s; fyy = gy + ch - 14   # 앞 꼭짓점 화면 위치
    ox = fx - ((w - d) * HW / 2) * s - ax * s; oy = fyy - fy * s
    P = lambda cx, cy: (fx + (cx * HW - cy * HW - (w * HW - d * HW)) * s, fyy + (cx * HH + cy * HH - (w + d) * HH) * s)
    dr.polygon([P(0, 0), P(w, 0), P(w, d), P(0, d)], fill=(205, 210, 220, 255), outline=(150, 150, 170, 255))
    big = im.resize((int(im.size[0] * s), int(im.size[1] * s)), Image.NEAREST)
    out.alpha_composite(big, (int(ox), int(oy)))
    dr.text((gx + 3, gy + 2), f"{it['id']} {w}x{d}", fill=(0, 0, 0, 255))
out.save(os.path.join(D, 'sheet-all.png')); print(out.size)
