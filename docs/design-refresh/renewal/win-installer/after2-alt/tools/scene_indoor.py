# 설치 그림 시안(after2) 가안 · 사무실 안 — 2.0 앱 그림(PixelLab 직원·사무실 가구·벽지·바닥)으로 따뜻한 사무실 한 구석 (320×168)
# 원본 png는 읽기만 하고 1배 그대로 찍는다(확대·축소·회전·필터 없음). 반전은 pixelLabSprite.ts 규칙(빈 대각선)만.
# 직원 합성·색 입히기는 app/src/renderer/map/iso/pixelLabSprite.ts · app/src/shared/pixelLabLook.ts 를 그대로 옮겼다.
# 벽·바닥은 officeSurface.ts 방식(벽 모서리 그림의 한 칸 띠를 되풀이·바닥 마름모를 칸마다 찍기)을 따른다.
# 책상은 앱이 자리 책상(desk-*)을 그릴 때 쓰는 뒷면 그림(desk-pastel-back, officeSprite.ts officeKeyOf)이라 앉은 직원이 화면을 본다.
import json
import math
import sys
from functools import lru_cache
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from common import HOLD_FROM, ISO, SCENE_H, W  # noqa: E402

PL = ISO / 'pixellab'
OFFICE = ISO / 'office'

# 아래 32px 칸 — 크림 벽·나무 바닥과 이어지는 따뜻한 갈색
PANEL = {
    'bg': (62, 44, 36),
    'text': (250, 232, 204),
    'track': (40, 28, 24),
    'fill': (232, 150, 72),
    'edge': (28, 19, 16),
    'shine': (255, 214, 150),
}

BG = (46, 33, 30)  # 벽 위 빈 곳 (천장 쪽 어둠, 따뜻한 갈색)
TITLE = (250, 232, 204)

# 왼쪽 위 작은 'AI Office' — 5×7 도트 글자 (중간색 없음)
GLYPHS = {
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['111', '010', '010', '010', '010', '010', '111'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'f': ['0011', '0100', '1110', '0100', '0100', '0100', '0100'],
    'i': ['1', '0', '1', '1', '1', '1', '1'],
    'c': ['0000', '0000', '0111', '1000', '1000', '1000', '0111'],
    'e': ['0000', '0000', '0110', '1001', '1111', '1000', '0111'],
    ' ': ['00', '00', '00', '00', '00', '00', '00'],
}


def _text(cv, x, y, s, color):
    for ch in s:
        g = GLYPHS[ch]
        for r, row in enumerate(g):
            for c, bit in enumerate(row):
                if bit == '1':
                    cv.putpixel((x + c, y + r), color + (255,))
        x += len(g[0]) + 1

# ── 직원 (pixelLabSprite.ts) ──────────────────────────────────────────
PL_SIZE = 72
PL_FOOT_ROW = 58
SIT_LOOP = (4, 5, 6, 5)
MIRROR = {'SE': 'SW', 'SW': 'SE', 'NE': 'NW', 'NW': 'NE'}
SLOT_ORDER = ('shoes', 'bottoms', 'top', 'hair', 'head')
CLOTH_SLOTS = ('top', 'bottoms', 'shoes', 'head')
OUTLINE_LUM = 25
CLOTH_DARK = 18
SIT_HIP_ROW = {'female': {'S': 47, 'N': 50}, 'male': {'S': 46, 'N': 48}}

MANIFEST = json.loads((PL / 'manifest.json').read_text())

# 두 직원 생김새 (pixelLabLook.ts PlLook 꼴 — 파츠 id와 look.ts의 색)
# 여: 낮은 포니테일(hair-2) 갈색 머리 · 카디건/니트(top-9, 옷 색 빨강 #c4443a) · 하의 bottoms-8 · 신발 shoes-16
# 남: 머리 hair-2 짙은 머리 · 후드티(top-9) · 하의 bottoms-10 · 신발 shoes-17
LOOKS = {
    'sitter': {
        'gender': 'female',
        'parts': {'shoes': 'shoes-16', 'bottoms': 'bottoms-8', 'top': 'top-9', 'hair': 'hair-2', 'head': None},
        'colors': {'hair': '#8a4b2a', 'skin': '#f6d2b0', 'top': '#c4443a', 'bottoms': None, 'shoes': None, 'head': None},
    },
    'walker': {
        'gender': 'male',
        'parts': {'shoes': 'shoes-17', 'bottoms': 'bottoms-10', 'top': 'top-9', 'hair': 'hair-2', 'head': None},
        'colors': {'hair': '#1e1e26', 'skin': '#f0c49c', 'top': None, 'bottoms': None, 'shoes': None, 'head': None},
    },
}


def _lum(p):
    return 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]


def _chroma(r, g, b):
    s = r + g + b or 1
    return r / s, g / s


def _pick(kind, p, main=None):
    l = _lum(p)
    if kind == 'hair':
        return l >= OUTLINE_LUM
    if kind == 'skin':
        r, g, b = p[0], p[1], p[2]
        return r > 110 and r >= g and g >= b and r - b > 50 and l >= OUTLINE_LUM
    # cloth
    if l < CLOTH_DARK:
        return False
    if main is None:
        return True
    ml = _lum(main)
    if l < ml * 0.3 or l > ml * 2.2 + 20:
        return False
    a, b = _chroma(*p[:3])
    c, d = _chroma(*main)
    return abs(a - c) + abs(b - d) < 0.09


def _clamp(v):
    # Uint8ClampedArray: 0~255로 자르고 가장 가까운 정수(반은 짝수 쪽)
    return 0 if v < 0 else 255 if v > 255 else int(round(v))


@lru_cache(maxsize=None)
def _sheet(file):
    return Image.open(PL / file).convert('RGBA')


@lru_cache(maxsize=None)
def _sheet_px(file):
    return list(_sheet(file).getdata())


@lru_cache(maxsize=None)
def _main_color(file, kind):
    count = {}
    order = []
    for p in _sheet_px(file):
        if not p[3] or not _pick(kind, p):
            continue
        k = p[:3]
        if k not in count:
            count[k] = 0
            order.append(k)
        count[k] += 1
    best, most = None, 0
    for k in order:  # Map 순회 = 처음 나온 순서, 같은 수면 먼저 나온 색
        if count[k] > most:
            best, most = k, count[k]
    return best or (128, 128, 128)


def _hex(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def _recolor(cell, kind, ref, hexc, main=None):
    t = _hex(hexc)
    out = []
    for p in cell:
        if not p[3] or not _pick(kind, p, main):
            out.append(p)
            continue
        l = _lum(p)
        out.append(tuple(_clamp(t[c] * l / ref if l <= ref else t[c] + (l - ref) * 0.8) for c in range(3)) + (p[3],))
    return out


def _cut(file, row, frame, flip):
    im = _sheet(file).crop((frame * PL_SIZE, row * PL_SIZE, frame * PL_SIZE + PL_SIZE, row * PL_SIZE + PL_SIZE))
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)  # 가운데 기준 좌우 반전 (cutFrame과 같음)
    return list(im.getdata())


def _layer_ids(look):
    return ['base'] + [look['parts'][s] for s in SLOT_ORDER if look['parts'][s]]


@lru_cache(maxsize=None)
def person(who, anim, frame, dir_):
    """composeFrame 그대로 — 72×72 RGBA 한 칸"""
    look = LOOKS[who]
    g = MANIFEST['genders'][look['gender']]
    ids = _layer_ids(look)
    metas = [g['layers'][i] for i in ids]
    has = lambda d: all(f'{anim}-{d}' in m['rows'] for m in metas)  # noqa: E731
    if has(dir_):
        src, flip = dir_, False
    elif has(MIRROR[dir_]):
        src, flip = MIRROR[dir_], True
    else:
        raise ValueError(f'{who} {anim} {dir_} 그림 없음')
    key = f'{anim}-{src}'
    out = [(0, 0, 0, 0)] * (PL_SIZE * PL_SIZE)
    for i, m in enumerate(metas):
        f = m['file']
        cell = _cut(f, m['rows'][key], min(frame, m['frames'][key] - 1), flip)
        if i == 0:
            cell = _recolor(cell, 'skin', _lum(_main_color(f, 'skin')), look['colors']['skin'])
        if ids[i] == look['parts']['hair']:
            cell = _recolor(cell, 'hair', _lum(_main_color(f, 'hair')), look['colors']['hair'])
        for slot in CLOTH_SLOTS:
            hx = look['colors'][slot]
            if hx and ids[i] == look['parts'][slot]:
                mc = _main_color(f, 'cloth')
                cell = _recolor(cell, 'cloth', _lum(mc), hx, mc)
        out = [c if c[3] else o for o, c in zip(out, cell)]
    im = Image.new('RGBA', (PL_SIZE, PL_SIZE))
    im.putdata(out)
    return im


def sit_raise(who, dir_):
    return PL_FOOT_ROW - SIT_HIP_ROW[LOOKS[who]['gender']][dir_[0]]


def place_person(canvas, who, anim, frame, dir_, X, Y, sit=False, shadow=True):
    """IsoPrototypeScene drawStaff — 발끝 줄(58)이 칸 점 아래 1px, 가운데 x 36. 앉으면 좌석 높이에 엉덩이 줄을 맞춘다"""
    if shadow and not sit:
        for y in range(-2, 3):
            for x in range(-6, 7):
                if x * x / 36 + y * y / 4 <= 1:
                    _blend(canvas, X + x, Y + y, SHADOW)
    sit_y = (SIT_Z + DESK_SIT_LIFT - sit_raise(who, dir_)) if sit else 0
    im = person(who, anim, frame, dir_)
    canvas.alpha_composite(im, (X - PL_SIZE // 2, Y + 1 - PL_FOOT_ROW - sit_y))


SIT_Z = 9          # IsoPrototypeScene SIT_Z
DESK_SIT_LIFT = 4  # officeSprite renewalSitLift
SHADOW = (72, 46, 52, 48)  # isoArt S.floorShadow


def _blend(canvas, x, y, c):
    if not (0 <= x < canvas.width and 0 <= y < canvas.height):
        return
    p = canvas.getpixel((x, y))
    t = c[3] / 255
    canvas.putpixel((x, y), tuple(int(math.floor(p[i] + (c[i] - p[i]) * t + 0.5)) for i in range(3)) + (p[3],))


# ── 방 (officeSurface.ts) ─────────────────────────────────────────────
HW, HH = 16, 8
CX, FY = 120, 80   # 방 안쪽 모서리 바닥 점 (화면 px)
WALL_H = 64        # 벽 높이 (앱 48 — 설치 창은 위가 덜 비게 높이고, 가운데 띠를 더 되풀이)
CAP = 8
FACE_ROWS = 46
KEEP = 18
CORNER_X = 48
WALL_ART = 'wallpaper-corner/wall-cream.png'
FLOOR_ART = 'floor/floor-base-wood.png'

OMAN = json.loads((OFFICE / 'manifest.json').read_text())


@lru_cache(maxsize=None)
def office(name):
    """manifest 이름 → 그림 (가구는 office/ 바로 아래, 나머지는 종류별 하위 폴더 — officeSprite.ts와 같다)"""
    e = OMAN.get(name)
    f = e['file'] if e else f'furniture/{name}.png'
    rel = f.split('/', 1)[1] if f.startswith('furniture/') else f
    return Image.open(OFFICE / rel).convert('RGBA')


def iso(gx, gy):
    return CX + (gx - gy) * HW, FY + (gx + gy) * HH


def _cap_top(im, x):
    y = 0
    while y < im.height - 1 and im.getpixel((x, y))[3] == 0:
        y += 1
    return y


def _wall_row(t):
    """벽면 줄 t(위 0) → 그림 줄. 위 KEEP줄·아래 줄(걸레받이까지)은 그대로, 가운데 6줄 띠를 되풀이 (renewalWallPx를 높이 WALL_H로 넓힘).
    앱은 걸레받이를 따로 그려 면을 42줄만 쓰지만, 여기서는 그림의 걸레받이(면 43~45줄)까지 46줄을 옮긴다"""
    bottom = 24
    if t < KEEP:
        return t
    if t >= WALL_H - (FACE_ROWS - bottom):
        return bottom + t - (WALL_H - (FACE_ROWS - bottom))
    return KEEP + (t - KEEP) % 6


def _floor_px(im, x, y):
    """renewalFloorPx — 칸 안 소수 좌표를 32×16 마름모 위 픽셀로. 비면 가운데 쪽으로 한 칸씩"""
    u = (x + 0.5 - CX) / (2 * HW) + (y + 0.5 - FY) / (2 * HH)
    v = (y + 0.5 - FY) / (2 * HH) - (x + 0.5 - CX) / (2 * HW)
    u -= math.floor(u)
    v -= math.floor(v)
    px, py = math.floor(HW + (u - v) * HW), math.floor(8 + (u + v) * 8)
    for _ in range(8):
        qx, qy = max(0, min(im.width - 1, px)), max(0, min(im.height - 1, py))
        p = im.getpixel((qx, qy))
        if p[3]:
            return p
        px += (HW > px) - (HW < px)
        py += (16 > py) - (16 < py)
    return None


@lru_cache(maxsize=1)
def room():
    """벽 두 면 + 나무 바닥. 벽은 모서리 그림의 가운데 기둥(±8px)과 양쪽 한 칸 띠를 화면 열마다 그대로 옮긴다(윗면 띠·외곽선 포함)"""
    cv = Image.new('RGBA', (W, SCENE_H), BG + (255,))
    wall = office('wall-cream')
    floor = office('floor-base-wood')
    c0 = _cap_top(wall, CORNER_X)
    top_corner = FY - WALL_H - CAP  # 모서리 열의 윗면 띠 맨 위
    floor_top = [SCENE_H] * W
    for x in range(W):
        dx = x - CX
        if -8 <= dx < 8:
            ix, k = CORNER_X + dx, 0
        elif dx >= 8:
            ix, k = CORNER_X + 8 + (dx - 8) % 16, (dx - 8) // 16
        else:
            ix, k = CORNER_X - 9 - (-dx - 9) % 16, (-dx - 9) // 16
        if -8 <= dx < 8:
            off = _cap_top(wall, ix) - c0
        elif dx >= 8:
            off = _cap_top(wall, ix) - c0 + 8 * k
        else:
            off = _cap_top(wall, ix) - c0 + 8 * k
        top = top_corner + off
        ct = _cap_top(wall, ix)
        for r in range(CAP):
            y = top + r
            if 0 <= y < SCENE_H:
                p = wall.getpixel((ix, ct + r))
                if p[3]:
                    cv.putpixel((x, y), p)
        for t in range(WALL_H):
            y = top + CAP + t
            if 0 <= y < SCENE_H:
                p = wall.getpixel((ix, ct + CAP + _wall_row(t)))
                if p[3]:
                    cv.putpixel((x, y), p)
        floor_top[x] = top + CAP + WALL_H
    for x in range(W):
        for y in range(max(0, floor_top[x]), SCENE_H):
            p = _floor_px(floor, x, y)
            if p:
                cv.putpixel((x, y), p)
    return cv


# ── 가구 (officeSprite.ts officePixels) ───────────────────────────────
def floor_apex_y(im, vx):
    """앞 꼭짓점 높이 — 각 열 맨 아래 불투명 픽셀을 칸 마름모 아래 두 변으로 감싼 V의 꼭짓점"""
    apex = -1e9
    a = im.getchannel('A').load()
    for x in range(im.width):
        for y in range(im.height - 1, -1, -1):
            if a[x, y] >= 128:
                apex = max(apex, y + 1 + abs(x + 0.5 - vx) * HH / HW)
                break
    return int(math.floor(apex + 0.5))


def place_item(canvas, name, gx, gy, w, d):
    """그림 기준점(anchor)을 차지 칸 가운데 가로·앞 꼭짓점 높이에 맞춰 1배 그대로 찍는다 (반전 없음)"""
    im = office(name)
    ax = OMAN[name]['anchor'][0]
    sx = CX + ((gx + w / 2) - (gy + d / 2)) * HW
    sy = FY + (gx + w + gy + d) * HH
    apex = floor_apex_y(im, ax + (w - d) * HW / 2)
    canvas.alpha_composite(im, (int(round(sx - ax)), int(round(sy - apex))))


def place_wall(canvas, name, a, lift):
    """벽 소품 — 그림 영역 가운데를 벽 밑변의 a칸 자리에서 lift만큼 위에. -R은 오른쪽 벽(gy 0), -L은 왼쪽 벽(gx 0)"""
    im = office(name)
    x0, y0, x1, y1 = OMAN[name]['bbox']
    sx, sy = iso(a, 0) if name.endswith('-R') else iso(0, a)
    canvas.alpha_composite(im, (int(round(sx - (x0 + x1) / 2)), int(round(sy - lift - (y0 + y1) / 2))))


# ── 장면 배치 (칸 좌표: gx = 오른쪽 벽을 따라 ↘, gy = 왼쪽 벽을 따라 ↙) ──
# 책장(긴 변 ↗, 앞면 ↘)은 왼쪽 벽에, 고사리는 안쪽 모서리, 스탠드는 오른쪽 벽 끝.
# 자리 책상은 앱처럼 뒷면 그림(모니터 뒤가 보임) — 의자에 앉은 직원이 ↘(화면 쪽)를 보고 타자를 친다.
FURNITURE = [
    # (이름, gx, gy, w, d)
    ('rug-persian', 4, 1.4, 2, 3),
    ('fern', 0, 0, 1, 1),
    ('bookshelf', 0, 1, 1, 2),
    ('floor-lamp', 7.2, 0, 1, 1),
    ('chair-wood', 1, 3.5, 1, 1),
    ('desk-pastel-back', 2, 3, 1, 2),
]
SEAT = (1.5, 4.0)        # 앉은 직원 (의자 가운데)
A = (5.0, 1.2)           # 서 있는 직원 처음·끝 자리 (창 앞)
B = (5.0, 4.0)           # 책상 옆까지 걸어와 서는 자리
LOOP_S = 0.16            # IsoPrototypeScene PL_LOOP_FRAME_S
WALK_FRAME_S = 0.1       # 걷기 한 장 (앱 0.065·2.4칸/초를 천천히: 한 바퀴 8장 = 1.25칸)
WALK_SPEED = 1.25 / (8 * WALK_FRAME_S)
T_GO = 1.5
T_BACK = 8.5


def _walker(t):
    """서 있는 직원 (칸 좌표, 동작, 프레임, 방향). 0~12초: 창 앞 → 책상 옆 → 다시 창 앞. 12초 뒤: 창 앞 숨쉬기(2초 주기)"""
    dist = B[1] - A[1]
    dur = dist / WALK_SPEED
    if t >= HOLD_FROM:
        return A, 'idle', int(((t - HOLD_FROM) % 2.0) / 0.25) % 8, 'SW'
    if t < T_GO:
        return A, 'idle', int(t / LOOP_S) % 8, 'SW'
    if t < T_GO + dur:
        s = (t - T_GO) * WALK_SPEED
        return (A[0], A[1] + s), 'walk', int((t - T_GO) / WALK_FRAME_S) % 8, 'SW'
    if t < T_BACK:
        return B, 'idle', int(t / LOOP_S) % 8, 'SW'
    if t < T_BACK + dur:
        s = (t - T_BACK) * WALK_SPEED
        return (B[0], B[1] - s), 'walk', int((t - T_BACK) / WALK_FRAME_S) % 8, 'NE'
    return A, 'idle', int(t / LOOP_S) % 8, 'SW'


def _typing(t):
    """앉은 직원 sit 프레임 — 0~12초 앱 빠르기(0.16초)로 SIT_LOOP, 12초 뒤 2초에 한 바퀴"""
    if t >= HOLD_FROM:
        return SIT_LOOP[int(((t - HOLD_FROM) % 2.0) / 0.5) % 4]
    return SIT_LOOP[int(t / LOOP_S) % 4]


@lru_cache(maxsize=1)
def _static_back():
    cv = room().copy()
    place_wall(cv, 'window-R', 3.2, 36)
    place_wall(cv, 'hanging-frame-R', 9.6, 36)
    place_wall(cv, 'wall-shelf-L', 5.4, 40)
    _text(cv, 8, 7, 'AI Office', TITLE)
    return cv


def frame(t: float) -> Image.Image:
    cv = _static_back().copy()
    (wx, wy), anim, fr, d = _walker(t)
    draws = []
    for name, gx, gy, w, dd in FURNITURE:
        draws.append((-1 if name.startswith('rug') else gx + w + gy + dd, lambda c, a=(name, gx, gy, w, dd): place_item(c, *a)))
    sx, sy = iso(*SEAT)
    draws.append((SEAT[0] + SEAT[1] + 0.36 + 1.0, lambda c: place_person(c, 'sitter', 'sit', _typing(t), 'SE', int(round(sx)), int(round(sy)), sit=True)))
    px, py = iso(wx, wy)
    draws.append((wx + wy + 0.36, lambda c: place_person(c, 'walker', anim, fr, d, int(round(px)), int(round(py)))))
    for _, fn in sorted(draws, key=lambda e: e[0]):
        fn(cv)
    return cv.convert('RGB')
