# 책상 세트 네 방향을 앱 배치 식(officePixels·seatNudgeOf) 그대로 합성한다. argv: 책상키 의자키 출력 [책상-ne 대체 파일]
import sys, json
from PIL import Image, ImageDraw
OFF = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
M = json.load(open(OFF + 'manifest.json'))
HW, HH = 16, 8
desk, chair, out = sys.argv[1:4]
alt = sys.argv[4] if len(sys.argv) > 4 else None
def sheet(key, back, override=None):
    f = M[key]['file'].split('/')[-1]
    if back: f = f.replace('.png', '-ne.png')
    return Image.open(override or OFF + f).convert('RGBA')
def apex(im, vx):
    a = -1e9; px = im.load()
    for x in range(im.width):
        for y in range(im.height - 1, -1, -1):
            if px[x, y][3] >= 128:
                a = max(a, y + 1 + abs(x + 0.5 - vx) * HH / HW); break
    return round(a)
def place(key, im, gx, gy, w, d, flip):
    ax0 = M[key]['anchor'][0]
    ax = im.width - 1 - ax0 if flip else ax0
    vx = ax0 + (-1 if flip else 1) * (w - d) * HW / 2
    o = (ax - (w - d) * HW / 2, apex(im, vx) - (w + d) * HH)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    sx, sy = (gx - gy) * HW, (gx + gy) * HH
    return im, (round(sx - o[0]), round(sy - o[1]))
# 회전별: 책상 (gx,gy,w,d), 의자 (gx,gy)+nudge, 의자 앞(카메라 쪽)인가
R = {0: ((9, 12, 2, 1), (9.375, 11), False), 1: ((9, 11, 1, 2), (10, 12.125), True),
     2: ((9, 11, 2, 1), (10.125, 12), True), 3: ((10, 11, 1, 2), (9, 11.375), False)}
S = 4; tiles = []
for r in [0, 1, 2, 3]:
    (dx, dy, w, d), (cx, cy), front = R[r]
    back = r in (1, 2); flip = r in (0, 2)
    dk = desk
    dimg, dpos = place(dk, sheet(dk, back, alt if back else None), dx, dy, w, d, flip)
    cimg, cpos = place(chair, sheet(chair, back), cx, cy, 1, 1, flip)
    ox, oy = -((9 - 12) * HW) + 60, -(21 * HH) + 70
    can = Image.new('RGBA', (180, 130), (236, 220, 190, 255)); dr = ImageDraw.Draw(can)
    def P(gx, gy): return ((gx - gy) * HW + ox, (gx + gy) * HH + oy)
    for gx in range(7, 13):
        for gy in range(9, 15):
            dr.polygon([P(gx, gy), P(gx + 1, gy), P(gx + 1, gy + 1), P(gx, gy + 1)], outline=(205, 185, 150, 255))
    for c in [(dx + i, dy + j) for i in range(w) for j in range(d)]:
        dr.polygon([P(*c), P(c[0] + 1, c[1]), P(c[0] + 1, c[1] + 1), P(c[0], c[1] + 1)], outline=(60, 110, 220, 255))
    seq = [(dimg, dpos), (cimg, cpos)] if front else [(cimg, cpos), (dimg, dpos)]
    for im, (x, y) in seq: can.alpha_composite(im, (x + ox, y + oy))
    tiles.append(can.resize((can.width * S, can.height * S), Image.NEAREST))
W = sum(t.width for t in tiles) + 30
o = Image.new('RGB', (W, tiles[0].height), 'white')
x = 0
for t in tiles: o.paste(t, (x, 0)); x += t.width + 10
o.save(out)
