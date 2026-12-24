# PixelLab 견본 조각으로 사무실 장면 시안 조립 (시안 전용, 앱 코드 아님)
# 칸 (gx,gy) 윗꼭짓점 화면 좌표 = ((gx-gy)*16, (gx+gy)*8). 벽·바닥 조각은 52x74 캔버스, 바닥 마름모 윗꼭짓점이 (26,53)
import sys, json
from PIL import Image
sys.path.insert(0, sys.argv[0].rsplit('/', 1)[0])
from style_ref import person, pal  # noqa: E402

D = sys.argv[1]  # pilot 폴더
W, H = 10, 8
OX, OY = 8 * 16 + 60, 90
kit = lambda i: Image.open(f'{D}/kit/tile_{i}.png').convert('RGBA')
furn = lambda i: Image.open(f'{D}/furn/tile_{i}.png').convert('RGBA')
wall = lambda i: Image.open(f'{D}/wall/tile_{i}.png').convert('RGBA')

def top(gx, gy):
    return OX + (gx - gy) * 16, OY + (gx + gy) * 8

draw = []  # (정렬 키, 그림, x, y)

def put(key, img, x, y):
    draw.append((key, img, x, y))

def stamp(i, gx, gy, key):
    sx, sy = top(gx, gy)
    put(key, kit(i), sx - 26, sy - 53)

def obj(img, gx, gy, key=None, dx=0, dy=0):
    """그림의 아래 가운데를 칸 가운데에 맞춤"""
    b = img.getbbox()
    sx, sy = top(gx, gy)
    cx, cy = sx, sy + 8
    put(key if key is not None else gx + gy + 0.5, img, cx - (b[0] + b[2]) // 2 + dx, cy - b[3] + dy)

def build(items, out, scale=3, bg=(26, 29, 40, 255)):
    for gy in range(H):
        for gx in range(W):
            stamp(0, gx, gy, -100)
    for gx in range(W):
        stamp(1, gx, 0, -50 + gx)
    for gy in range(H):
        stamp(4, 0, gy, -50 + gy)
    stamp(8, 0, 0, -49.5)
    for it in items:
        it()
    cv = Image.new('RGBA', (OX + W * 16 + 60, OY + (W + H) * 8 + 40), bg)
    for _, img, x, y in sorted(draw, key=lambda d: d[0]):
        cv.alpha_composite(img, (x, y))
    cv.save(out.replace('.png', '-x1.png'))
    cv.resize((cv.width * scale, cv.height * scale), Image.NEAREST).save(out)
