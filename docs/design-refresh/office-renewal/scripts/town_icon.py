# 앱 아이콘 — 최고 레벨 사무실 외관과 둘레 동네를 앱 화면처럼 조립해 잘라 씀 (12-09 대표: "배경색 말고 외관 주변을 캡처해서")
# 배치는 app/src/renderer/map/exteriorBlocks.ts blockLayout 그대로 옮김 (낮, 사람·차 없음). 시안 전용, 앱 코드 아님
import sys, os
from PIL import Image, ImageDraw, ImageFilter
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../app/src/renderer/map/iso/office')
STEP_X, STEP_Y = 64, 32
ROAD_V, ROAD = 'city-road-straight', '~city-road-straight'
GRID = [
    ['city-apartment', ROAD_V, 'city-park', 'city-office-tower', 'city-houses', 'city-apartment'],
    ['city-cafe', ROAD_V, 'HQ', 'city-convenience-store', 'city-bookstore-bakery', 'city-bus-stop'],
    [ROAD, 'city-road-cross', ROAD, ROAD, ROAD, ROAD],
    ['city-parking', ROAD_V, 'city-river-bridge', 'city-park', 'city-houses', 'city-office-tower'],
]

def sheet(key):
    d = 'exterior-hq' if key.startswith('hq-') else 'exterior-city'
    return Image.open(f'{R}/{d}/{key}.png').convert('RGBA')

def grass_edge_y(im, x=8):
    """exteriorBlocks grassEdgeY — 왼쪽 가장자리 세로줄을 아래에서 올라가며 처음 만나는 풀색 픽셀"""
    p = im.load(); y = im.height - 1
    while y > 0 and p[x, y][3] == 0: y -= 1
    while y > 0:
        r, g, b, a = p[x, y]
        if a and g > r + 10 and g > b + 10: return y
        y -= 1
    return round(im.height * 0.55)

def town(hq_key='hq-E7-1'):
    placed = []
    for j, row in enumerate(GRID):
        for i, key in enumerate(row):
            im = sheet(hq_key if key == 'HQ' else key.lstrip('~'))
            if key.startswith('~'): im = im.transpose(Image.FLIP_LEFT_RIGHT)
            placed.append((im, (i - j) * STEP_X - im.width // 2, (i + j) * STEP_Y - grass_edge_y(im), i, j, key == 'HQ'))
    x0 = min(p[1] for p in placed); y0 = min(p[2] for p in placed)
    W = max(p[1] + p[0].width for p in placed) - x0; H = max(p[2] + p[0].height for p in placed) - y0
    cv = Image.new('RGBA', (W, H))
    for im, x, y, i, j, _ in sorted(placed, key=lambda p: (p[3] + p[4], p[3])):
        cv.alpha_composite(im, (x - x0, y - y0))
    me = next(p for p in placed if p[5])
    return cv, (me[1] - x0, me[2] - y0, me[0])

def icon_from(cv, cx, cy, crop, size=1024):
    """(cx, cy)를 가운데로 crop px 정사각형을 잘라 824 둥근 틀을 꽉 채움 (정수배 확대 후 가운데 824)"""
    k = -(-824 // crop); c = -(-824 // k)
    a = cv.crop((cx - c // 2, cy - c // 2, cx - c // 2 + c, cy - c // 2 + c)).resize((c * k, c * k), Image.NEAREST)
    o = (a.width - 824) // 2; a = a.crop((o, o, o + 824, o + 824))
    out = Image.new('RGBA', (size, size))
    m = Image.new('L', (size, size)); ImageDraw.Draw(m).rounded_rectangle((100, 100, 924, 924), 185, fill=255)
    sh = Image.new('RGBA', (size, size), (0, 0, 0, 0)); sh.putalpha(m.filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 0.35))
    out.alpha_composite(sh, (0, 10))
    full = Image.new('RGBA', (size, size)); full.paste(a, (100, 100))
    out.paste(full, (0, 0), m)
    return out

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    cv, (bx, by, hq) = town()
    cv.save(f'{out}/town.png')
    # 건물 블록 가운데(가로)·건물 몸통 가운데쯤(세로)을 아이콘 가운데로. 자르는 크기별로 비교
    bb = hq.getbbox(); cx = bx + hq.width // 2; cy = by + (bb[1] + bb[3]) // 2
    for n, crop in [('a', 140), ('b', 180), ('c', 220)]:
        icon_from(cv, cx, cy, crop).save(f'{out}/town-{n}.png')
