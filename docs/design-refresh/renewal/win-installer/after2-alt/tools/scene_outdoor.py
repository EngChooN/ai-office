# 설치 그림 시안(after2) 나안 · 사무실 밖 — 해 질 녘 동네, 가운데 사무실 건물 창에 불이 하나씩 켜진다.
# 재료: 앱 그림 iso/office/exterior-city(블록 12종 중 일부) · iso/street(차·행인). 1배 그대로, 좌우 뒤집기만(앱과 같은 규칙).
# 배치는 앱 exteriorBlocks.ts(블록 64·32 간격, 윗면 풀 테두리 줄 맞추기) · exteriorTraffic.ts(차선·인도 자리, 뒤집기) 그대로 따른다.
# 저녁 색은 픽셀마다 색 섞기·곱하기만(모양 그대로). 창 불빛은 건물 그림의 유리 픽셀 색만 따뜻한 노랑으로 바꾼다.
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from common import HOLD_FROM, ISO, SCENE_H, W, progress  # noqa: E402

CITY = ISO / 'office/exterior-city'
STREET = ISO / 'street'

PANEL = {
    'bg': (34, 30, 58),        # 저녁 하늘 위쪽 남보라
    'text': (255, 226, 170),   # 창 불빛 크림
    'track': (22, 19, 40),
    'fill': (240, 172, 84),    # 창 불빛 주황 노랑
    'edge': (74, 58, 104),
    'shine': (255, 232, 160),
}

# ── 블록 배치 (exteriorBlocks.ts GRID와 같은 짜임: 큰길 j=2 줄, 세로 길 i=2 줄, 교차로가 건물 앞 모서리) ──
ROAD_V = 'city-road-straight'
ROAD = '~city-road-straight'      # 큰길(↘)은 좌우 뒤집기
CROSS = 'city-road-cross'
GRID = [  # None = 빈 하늘 (떠 있는 땅 덩이 둘레가 보이게 건물 둘레만 남긴다)
    [None, 'city-houses', ROAD_V, None],
    ['city-cafe', 'city-office-tower', ROAD_V, 'city-convenience-store'],
    [ROAD, ROAD, CROSS, ROAD],
    [None, 'city-park', ROAD_V, None],
]
TOWER = (1, 1)
STEP_X, STEP_Y = 64, 32
TOP_TO_EDGE = -40
HW, HH = 16, 8                    # 칸 마름모 반폭·반높이 (shared/iso/grid.ts)
BLOCK = 4
LANE = [1.07, 2.11]
WALK = [0.68, 3.36]
CAR_LEN = 1.4

# ── 저녁 색 ──
SKY = [  # 위 → 아래 띠 (점 그림답게 계단)
    (26, 24, 56), (34, 30, 66), (46, 36, 78), (62, 44, 90), (84, 52, 98),
    (112, 62, 104), (146, 76, 104), (184, 96, 100), (216, 124, 96), (238, 156, 102),
]
DUSK_MIX = ((255, 159, 107), 0.20)   # 앱 eveningTint 노을빛(#ff9f6b)
DUSK_MUL = (0.64, 0.60, 0.80)        # 해 진 뒤 푸르스름하게 어둡게

# 유리 색 → 불 켜진 색 (밝은 면·어두운 면 차이를 그대로 남긴다)
GLASS = {
    (101, 151, 180): (255, 218, 132),   # 왼쪽 면 유리
    (75, 125, 164): (236, 184, 98),     # 왼쪽 면 유리 그늘
    (63, 102, 134): (242, 192, 104),    # 오른쪽 면 유리
    (57, 82, 108): (206, 146, 72),      # 유리 가장 어두운 줄
}


def _load(p):
    return Image.open(p).convert('RGBA')


def _flip(im):
    return im.transpose(Image.FLIP_LEFT_RIGHT)  # 좌우 뒤집기(앱 flipped와 같음, 확대·변형 아님)


def grass_edge_y(im, x=8):
    """exteriorBlocks.ts grassEdgeY와 같은 방법: 왼쪽 가장자리 세로줄을 아래에서 올라가며 처음 만나는 풀색."""
    px = im.load()
    y = im.height - 1
    while y > 0 and px[x, y][3] == 0:
        y -= 1
    while y > 0:
        r, g, b, a = px[x, y]
        if a and g > r + 10 and g > b + 10:
            return y
        y -= 1
    return round(im.height * 0.55)


def _dusk(c):
    (mr, mg, mb), k = DUSK_MIX
    r = c[0] + (mr - c[0]) * k
    g = c[1] + (mg - c[1]) * k
    b = c[2] + (mb - c[2]) * k
    return (round(r * DUSK_MUL[0]), round(g * DUSK_MUL[1]), round(b * DUSK_MUL[2]))


def dusk(im):
    """불투명 픽셀 색만 저녁빛으로. 반투명 픽셀은 없애지 않고 그대로 두되 붙일 때 알파 128 기준으로 1비트 처리."""
    out = im.copy()
    px = out.load()
    cache = {}
    for y in range(out.height):
        for x in range(out.width):
            c = px[x, y]
            if c[3] == 0:
                continue
            k = c[:3]
            if k not in cache:
                cache[k] = _dusk(k)
            px[x, y] = cache[k] + (c[3],)
    return out


def paste_hard(dst, src, x, y):
    """안티앨리어싱 섞임 없이 붙인다: 알파 128 이상은 그대로, 아래는 버림."""
    mask = src.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    dst.paste(src.convert('RGB'), (x, y), mask)


# ── 창 찾기: 건물 그림에서 유리 색 픽셀을 4방향으로 이은 덩어리 = 창 하나 ──
def find_windows(im):
    px = im.load()
    w, h = im.size
    top = 18  # 지붕 테두리(같은 색이 지붕 끝에도 있음)는 뺀다

    def is_glass(x, y):
        c = px[x, y]
        return c[3] == 255 and c[:3] in GLASS

    seen, comps = set(), []
    for y in range(top, h):
        for x in range(w):
            if (x, y) in seen or not is_glass(x, y):
                continue
            st, comp = [(x, y)], []
            seen.add((x, y))
            while st:
                a, b = st.pop()
                comp.append((a, b))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = (a + dx, b + dy)
                    if 0 <= n[0] < w and top <= n[1] < h and n not in seen and is_glass(*n):
                        seen.add(n)
                        st.append(n)
            comps.append(comp)
    big = [c for c in comps if len(c) >= 6]
    small = [c for c in comps if len(c) < 6]
    # 1~5픽셀 조각은 바로 옆(8방향) 창에 붙이고, 붙일 데 없으면 버린다(불 안 켬)
    for s in small:
        for c in big:
            cs = set(c)
            if any((a + dx, b + dy) in cs for a, b in s for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                c.extend(s)
                break
    # 1층(로비) 유리는 위층 창과 따로: 위층 창 줄 맨 아래(y 71)보다 아래에서 시작하면 로비
    floors = [c for c in big if min(v for _, v in c) < 67]
    lobby = [p for c in big if min(v for _, v in c) >= 67 for p in c]
    floors.sort(key=lambda c: (min(v for _, v in c), min(u for u, _ in c)))
    return floors, lobby


# ── 한 번만 만들어 두는 재료 ──
def _build():
    blocks = {}
    for row in GRID:
        for key in row:
            if key and key not in blocks:
                im = _load(CITY / f'{key.lstrip("~")}.png')
                blocks[key] = _flip(im) if key.startswith('~') else im
    tower_raw = blocks['city-office-tower']
    windows, lobby = find_windows(tower_raw)

    placed = []
    for j, row in enumerate(GRID):
        for i, key in enumerate(row):
            if not key:
                continue
            im = blocks[key]
            placed.append({'key': key, 'i': i, 'j': j, 'x': (i - j) * STEP_X - im.width // 2, 'y': (i + j) * STEP_Y - grass_edge_y(im)})
    placed.sort(key=lambda p: (p['i'] + p['j'], p['i']))

    # 화면 자리: 건물 가운데 세로줄을 x 160에, 건물 꼭대기를 y 10에
    tp = next(p for p in placed if (p['i'], p['j']) == TOWER)
    tw = blocks['city-office-tower']
    top = next(y for y in range(tw.height) if tw.getpixel((tw.width // 2, y))[3] > 0)
    ox = W // 2 - (tp['x'] + tw.width // 2)
    oy = 14 - (tp['y'] + top)

    # 하늘 + 블록(건물 빼고) 바탕 한 장
    base = Image.new('RGB', (W, SCENE_H))
    band = math.ceil(SCENE_H / len(SKY))
    for k, c in enumerate(SKY):
        base.paste(c, (0, k * band, W, min(SCENE_H, (k + 1) * band)))
    stars = [(22, 6), (58, 15), (97, 4), (231, 9), (268, 17), (301, 5), (14, 27), (289, 31), (205, 3), (124, 21)]
    for x, y in stars:
        base.putpixel((x, y), (214, 208, 236))

    layers = []  # (블록 순서, 그림, x, y)  — 건물 블록은 불빛 때문에 따로
    for n, p in enumerate(placed):
        im = blocks[p['key']]
        layers.append((n, p, im if p['key'] == 'city-office-tower' else dusk(im), p['x'] + ox, p['y'] + oy))
    return {
        'layers': layers,
        'base': base,
        'stars': stars,
        'tower': tw,
        'windows': windows,
        'lobby': lobby,
        'O': (ox - 0, oy + TOP_TO_EDGE),   # 칸 (0, 0) 꼭짓점 (블록 x·y 계산의 원점과 같음)
        'order': {(p['i'], p['j']): n for n, p in enumerate(placed)},
    }


_S = _build()
# 불 켜지는 순서 — 고정 시드로 섞되, 아래층부터 조금 더 먼저 켜지게
_rng = random.Random(20261213)
_ORDER = sorted(range(len(_S['windows'])), key=lambda k: _rng.random() + 0.012 * min(v for _, v in _S['windows'][k]) * -1)
# 대기 중 깜박이는 창 두 개: 끝까지 꺼져 있는 창 하나(잠깐 켜짐), 켜진 창 하나(잠깐 꺼짐)
LIT_MAX = 0.93


def P(gx, gy):
    O = _S['O']
    return (O[0] + (gx - gy) * HW, O[1] + (gx + gy) * HH)


def lit_count(t):
    return round(len(_S['windows']) * LIT_MAX * progress(t) / 0.9)


_N = len(_S['windows'])
_LAST_ON = _ORDER[lit_count(HOLD_FROM) - 1]      # 마지막으로 켜진 창 → 대기 중 잠깐 꺼짐
_FIRST_OFF = _ORDER[lit_count(HOLD_FROM)]         # 끝까지 꺼진 창 → 대기 중 잠깐 켜짐


def tower_image(t):
    im = _S['tower']
    lit = set(_ORDER[: lit_count(t)])
    if t >= HOLD_FROM:
        ph = (t - HOLD_FROM) % 2.0        # 2초 주기, t=20(ph 0)은 평소 모습
        if 0.9 <= ph < 1.5:
            lit.add(_FIRST_OFF)
        if 1.2 <= ph < 1.7:
            lit.discard(_LAST_ON)
    out = dusk(im)
    px, src = out.load(), im.load()
    for k in lit:
        for x, y in _S['windows'][k]:
            c = src[x, y]
            px[x, y] = GLASS[c[:3]] + (c[3],)
    if t >= 0.6:   # 로비는 맨 먼저 켜 둔다
        for x, y in _S['lobby']:
            c = src[x, y]
            px[x, y] = GLASS[c[:3]] + (c[3],)
    return out


# ── 차·행인 (exteriorTraffic.ts 자리 규칙) ──
_street = json.loads((STREET / 'manifest.json').read_text())
_sprites = {}


def sprite(name):
    if name not in _sprites:
        _sprites[name] = dusk(_load(STREET / name))
    return _sprites[name]


MAIN_FROM = 2 * BLOCK       # 큰길 gy 8~12
SIDE_FROM = 2 * BLOCK       # 세로 길 gx 8~12


def car_at(color, is_main, dir_, s):
    """s = 길을 따라간 차 뒤끝 칸 좌표. 반환 (그림, 화면 x, y, 깊이 키)"""
    side = 'front' if dir_ == 1 else 'rear'
    name = f'car-{color}-{side}.png'
    ax, ay = _street['cars'][name]['anchor']
    lane = MAIN_FROM + LANE[1 if is_main else 0] if dir_ == 1 else MAIN_FROM + LANE[0 if is_main else 1]
    along = s + CAR_LEN / 2
    gx, gy = (along, lane + 0.5) if is_main else (lane + 0.5, along)
    x, y = P(gx, gy)
    im = sprite(name)
    if is_main:
        im = _flip(im)
        ax = im.width - 1 - ax
    return im, round(x) - ax, round(y) - ay, (gx, gy)


def walker_at(n, is_main, dir_, line, s, t, still):
    look = list(_street['walkers'])[n]
    face = 'se' if dir_ == 1 else 'ne'
    pose = 'stand' if still else int(t / 0.24) % 4
    im = sprite(f'{look}-{face}-{pose}.png')
    ax, ay = _street['walkers'][look]['anchor']
    walk = (MAIN_FROM if is_main else SIDE_FROM) + WALK[line]
    gx, gy = (s, walk) if is_main else (walk, s)
    x, y = P(gx, gy)
    if is_main != (dir_ == 1):
        im = _flip(im)
        ax = im.width - 1 - ax
    return im, round(x) - ax, round(y) - ay, (gx, gy)


def movers(t):
    out = []
    tm = min(t, HOLD_FROM)
    # 차 두 대: 큰길 ↖(뒤 차선), 세로 길 ↙ — 12초 전에 화면 밖으로 나간다
    if t < HOLD_FROM:
        out.append(car_at('red', True, -1, 15.5 - 1.7 * tm))
        s2 = -3.0 + 1.8 * (tm - 1.5)
        if tm >= 1.5:
            out.append(car_at('mint', False, 1, s2))
    # 행인 둘: 12초에 건물 앞에 멈춰 선다 (마지막 장면에 서 있는 모습)
    s_a = 1.0 + 4.2 * min(1.0, tm / HOLD_FROM)            # 큰길 뒤 인도 ↘ → 건물 입구 앞
    out.append(walker_at(1, True, 1, 0, s_a, tm, t >= HOLD_FROM))
    s_b = 16.0 - 9.6 * min(1.0, tm / HOLD_FROM)           # 세로 길 건물 쪽 인도 ↗ → 건물 오른쪽 옆 (건널목에 서지 않게)
    out.append(walker_at(3, False, -1, 0, s_b, tm, t >= HOLD_FROM))
    return out


def _block_of(g):
    i = max(0, min(len(GRID[0]) - 1, int(g[0] // BLOCK)))
    j = max(0, min(len(GRID) - 1, int(g[1] // BLOCK)))
    return _S['order'].get((i, j), 0)


def frame(t: float) -> Image.Image:
    im = _S['base'].copy()
    # 대기 중 별 하나가 2초마다 잠깐 흐려진다 (t=20은 평소)
    if t >= HOLD_FROM and 0.4 <= (t - HOLD_FROM) % 2.0 < 0.9:
        x, y = _S['stars'][4]
        im.putpixel((x, y), SKY[0] if y < 17 else SKY[1])
    ms = sorted(movers(t), key=lambda m: m[3][0] + m[3][1])
    by_block = {}
    for m in ms:
        by_block.setdefault(_block_of(m[3]), []).append(m)
    for n, p, layer, x, y in _S['layers']:
        if p['key'] == 'city-office-tower':
            layer = tower_image(t)
        paste_hard(im, layer, x, y)
        for spr, sx, sy, _ in by_block.get(n, []):
            paste_hard(im, spr, sx, sy)
    return im


if __name__ == '__main__':
    print('windows', len(_S['windows']), 'lobby px', len(_S['lobby']))
    out = Image.new('RGB', (W * 4 + 8, SCENE_H * 4 + 8), (255, 255, 255))
    for k, t in enumerate((0, 5, 10, 20)):
        f = frame(t)
        assert f.size == (W, SCENE_H) and f.mode == 'RGB'
        out.paste(f.resize((W * 2, SCENE_H * 2), Image.NEAREST), ((k % 2) * (W * 2 + 8), (k // 2) * (SCENE_H * 2 + 8)))
    out.save(Path(__file__).parent / 'outdoor-check.png')
