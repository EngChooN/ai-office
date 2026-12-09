# back71 batch6 — 뒷모습(-ne) 10종. 앞모습 점에서 직접 만든다 (180° 돌린 모습, 같은 그림판·바닥 기준점·그림자)
# 실행: python3 back71_batch6.py [이름 ...]
import sys, os, importlib.util
from PIL import Image, ImageDraw

OFF = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back71/batch6/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
spec = importlib.util.spec_from_file_location('ao', '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py')
ao = importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)

T = (0, 0, 0, 0)
def H(s, a=255):
    s = s.lstrip('#'); return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)
def L(c): return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000
def load(n): return Image.open(OFF + n + '.png').convert('RGBA')

class Canvas:
    def __init__(s, im):
        s.im = im; s.p = im.load(); s.w, s.h = im.size
    def get(s, x, y):
        return s.p[x, y] if 0 <= x < s.w and 0 <= y < s.h else T
    def put(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h: s.p[x, y] = c
    def rows(s, pts, c):
        for (x, y) in pts: s.put(x, y, c)
    def hline(s, x0, x1, y, c):
        for x in range(x0, x1 + 1): s.put(x, y, c)
    def vline(s, x, y0, y1, c):
        for y in range(y0, y1 + 1): s.put(x, y, c)

def is_outline(c): return c[3] == 255 and L(c) < 14

# ── 작은 상자 레이캐스터: 화면 x = X0 + 2u - 2v, y = Y0 - u - v - z. 카메라 쪽 방향 (-1,-1,+2)
def raycast(boxes, w, h, X0, Y0):
    """boxes: [(id, u0,u1, v0,v1, z0,z1)] → {(x,y): (id, face, u, v, z)}  face: 'top' | 'sw'(u=u0 면) | 'se'(v=v0 면)"""
    out = {}
    for sy in range(h):
        for sx in range(w):
            X = sx + 0.5 - X0; Y = sy + 0.5 - Y0
            u0 = (X / 2 - Y) / 2; v0 = (-Y - X / 2) / 2
            best = None
            for (bid, a0, a1, b0, b1, c0, c1) in boxes:
                # u(t)=u0-t, v(t)=v0-t, z(t)=2t
                tu = sorted(((u0 - a1), (u0 - a0)))
                tv = sorted(((v0 - b1), (v0 - b0)))
                tz = (c0 / 2, c1 / 2)
                tin = max(tu[0], tv[0], tz[0]); tout = min(tu[1], tv[1], tz[1])
                if tin <= tout and (best is None or tout >= best[0] - 1e-9):
                    face = 'sw' if tout == tu[1] else ('se' if tout == tv[1] else 'top')
                    best = (tout, bid, face, u0 - tout, v0 - tout, 2 * tout)
            if best: out[(sx, sy)] = best[1:]
    return out

# ───────────────────────── wine-cellar ─────────────────────────
def boundary(C, x, y):
    return any(C.get(x + dx, y + dy)[3] < 255 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

def wine_cellar():
    # 유리문(오른쪽 큰 면) → 민짜 뒤판 + 아래 냉각 통풍구. 왼쪽 옆면·윗면은 그대로(반대쪽 옆면도 같은 모양)
    im = load('wine-cellar'); C = Canvas(im); p = C.p
    PANEL = H('323646'); EDGE = H('454a5c'); TOPHI = H('5e6176'); TOP = H('3e4251')
    SLOT = H('15111b'); SLOT_HI = H('4d505e'); KICK = H('1a2031')
    edge = {10: 29, 11: 28, 12: 26, 13: 24, 14: 22, 15: 20, 16: 18, 17: 16, 18: 14}
    face = []
    for y in range(9, 61):
        for x in range(14, 34):
            c = p[x, y]
            if c[3] < 255: continue
            if y < 10 or (y in edge and x <= edge[y]): continue
            if is_outline(c) and boundary(C, x, y): continue
            face.append((x, y))
    for (x, y) in face: p[x, y] = PANEL
    # 윗면 오른쪽 위 모서리 (문틀 자리): 윗면 밝은 가장자리로 이어 줌
    for (x, y) in [(30, 10), (31, 10), (32, 10)]: p[x, y] = TOPHI
    p[31, 9] = H('010105'); p[32, 9] = H('010105')
    # 모서리 세로줄: x=14 는 밝은 모서리
    for y in range(19, 59):
        if (14, y) in face: p[14, y] = EDGE
    bot = {x: max(y for (xx, y) in face if xx == x) for x in range(14, 34)}
    top = {x: min(y for (xx, y) in face if xx == x) for x in range(14, 34)}
    # 오른쪽 끝 세로 모서리 살짝 어둡게
    for y in range(top[33], bot[33] + 1): p[33, y] = H('242832')
    # 아래 걸레받이 2줄
    for x in range(15, 33):
        p[x, bot[x]] = KICK; p[x, bot[x] - 1] = KICK
        p[x, bot[x] - 2] = H('242832')
    # 냉각 통풍구: 테두리 있는 판 + 가로 슬롯 (면 기울기 따라)
    X0, X1 = 18, 30
    for x in range(X0, X1 + 1):
        yb = bot[x] - 4; yt = bot[x] - 14
        p[x, yt] = H('1a2031'); p[x, yb] = H('4d505e')
        for y in range(yt + 1, yb):
            p[x, y] = SLOT if x % 2 == 0 else H('3e4251')
    for x in (X0 - 1, X1 + 1):
        for y in range(bot[x] - 14, bot[x] - 3): p[x, y] = H('1a2031') if x == X0 - 1 else H('4d505e')
    # 위쪽 판 이음매 한 줄
    for x in range(15, 33):
        p[x, top[x] + 12] = H('242832'); p[x, top[x] + 13] = H('393b4b')
    return im

# ───────────────────────── trophy-shelf ─────────────────────────
def trophy_shelf():
    # 유리 진열장. 긴 앞면(↙) → 불투명 금속 뒤판(테두리·이음매). 윗유리 속 트로피는 윗면 가운데 기준 점대칭으로 옮김. 오른쪽 옆유리는 그대로
    f = load('trophy-shelf'); im = f.copy(); C = Canvas(im); p = C.p; q = f.load()
    OUTL = H('000205')
    # 윗면(유리) 안쪽: 깨끗한 유리로 다시 칠하고, 유리 너머 트로피 머리 3개 (앞모습의 위칸 트로피를 점대칭으로 옮긴 자리)
    def in_top(x, y, m=1.0):
        return (y > 15 - (x - 4) / 2 + m and y > 10 + (x - 14) / 2 + m and
                y < 15 + (x - 4) / 2 - m and y < 30.5 - (x - 35) / 2 - m)
    for y in range(64):
        for x in range(52):
            if in_top(x, y, 0.6):
                d = (y - (10 + (x - 14) / 2))  # 먼 가장자리에서 거리
                p[x, y] = H('7d9296') if d < 3 else H('748688')
    # 유리 반사 빗금 2줄 (윗면 짧은 변 방향: x+2, y-1)
    for (x0, y0, n) in [(9, 17, 3), (11, 17, 2), (36, 27, 3)]:
        for k in range(n):
            for x, y in ((x0 + 2 * k, y0 - k), (x0 + 2 * k + 1, y0 - k)):
                if in_top(x, y, 0.6): p[x, y] = H('9eaab3')
    def cup(cx, cy):  # 위에서 본 트로피 컵 (유리 너머)
        for dx, dy, c in [(0, 0, 'f1dc97'), (1, 0, 'edcb54'), (-1, 1, 'c59f57'), (0, 1, '5a4134'), (1, 1, '846343'), (2, 1, 'edcb54'),
                          (0, 2, 'c59f57'), (1, 2, 'c59f57')]:
            p[cx + dx, cy + dy] = H(c)
    cup(19, 16); cup(26, 20); cup(33, 23)
    # 긴 면 → 뒤판
    yt = lambda x: 15 + (x - 4) // 2
    yb = lambda x: 38 + (x - 5) // 2
    for x in range(5, 35):
        for y in range(yt(x), 64):
            p[x, y] = T
        t, b = yt(x), yb(x)
        for y in range(t, b):
            p[x, y] = H('687e83')
        p[x, b] = OUTL
        p[x, t] = H('b3bdc4'); p[x, t + 1] = H('839ca0')
        p[x, b - 1] = H('5a5f61'); p[x, b - 2] = H('9eaab3')
        p[x, t + 2] = H('748688')
    for x, (c1) in [(5, '9eaab3'), (6, '838690')]:
        for y in range(yt(x), yb(x)): p[x, y] = H(c1)
    p[5, yt(5)] = H('c1cacd')
    # 이음매 (세로 2줄): 어두운 줄 + 밝은 줄
    for sx in (15, 25):
        for y in range(yt(sx) + 2, yb(sx) - 2): p[sx, y] = H('54707b')
        for y in range(yt(sx + 1) + 2, yb(sx + 1) - 2): p[sx + 1, y] = H('7d9296')
    # 판 아래쪽 살짝 어둡게 (그늘)
    for x in range(7, 35):
        for y in range(yb(x) - 5, yb(x) - 2):
            if p[x, y] == H('687e83'): p[x, y] = H('5f767c')
    return im

# ───────────────────────── sofa-pink ─────────────────────────
def outer_outline(im, col):
    p = im.load(); w, h = im.size
    add = [(x, y) for y in range(h) for x in range(w) if p[x, y][3] == 0 and
           any(0 <= x + dx < w and 0 <= y + dy < h and p[x + dx, y + dy][3] == 255 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for q in add: p[q] = col

def is_shadow(c): return c[3] > 0 and abs(c[0] - c[1]) < 12 and abs(c[1] - c[2]) < 14 and 50 < L(c) < 90

def sofa_pink():
    # 등받이가 앞(가까운 긴 변)으로: 큰 ↘면 = 등받이 뒤판. 왼쪽 ↙면 = 반대쪽 팔걸이 바깥면 + 등받이 끝. 팔걸이 윗면만 살짝
    f = load('sofa-pink'); q = f.load()
    W, Hh = f.size
    X0, Y0 = 18, 52
    U, V, AW, BT = 16, 8, 2.5, 3
    boxes = [('body', 0, U, BT, V, 2, 9), ('al', 0, AW, 0, V, 2, 14), ('ar', U - AW, U, 0, V, 2, 14),
             ('back', 0, U, 0, BT, 2, 19)]
    r = raycast(boxes, W, Hh, X0, Y0)
    im = Image.new('RGBA', (W, Hh), T); p = im.load()
    TOP, TOP2, SE, SW, SW2, SEAM, OUTL = H('f09fa8'), H('d78493'), H('ca7686'), H('ad5b6e'), H('a25469'), H('722d3f'), H('0a0201')
    for (x, y), (bid, face, u, v, z) in r.items():
        if face == 'top': c = TOP
        elif face == 'se': c = SE
        else: c = SW
        p[x, y] = c
    # 면 사이 경계: 서로 다른 상자·면이 만나는 곳 — 위쪽/왼쪽 점에 이음선
    def key(x, y): return r[(x, y)][:2] if (x, y) in r else None
    seam = []
    for (x, y), (bid, face, u, v, z) in r.items():
        for dx, dy in ((1, 0), (0, 1)):
            k2 = key(x + dx, y + dy)
            if k2 and k2 != (bid, face):
                b2, f2 = k2
                if {face, f2} == {'top'} or (face == f2 == 'top' and bid != b2):
                    seam.append((x, y))   # 같은 방향 면끼리(다른 덩어리) → 진한 이음선
    seam = []
    # 등받이 윗면 바로 위(더 먼 팔걸이 등)에 한 줄 진한 선 — 깊이 경계
    for (x, y), (bid, face, u, v, z) in r.items():
        if bid == 'back' and face == 'top':
            k = r.get((x, y - 1))
            if k and k[0] != 'back': seam.append((x, y - 1))
    for qq in seam: p[qq] = SEAM
    # 등받이 뒤판: 맨 윗줄 밝게(둥근 모서리), 맨 아래 2줄 어둡게, 가운데 세로 솔기
    for (x, y), (bid, face, u, v, z) in r.items():
        if bid == 'back' and face == 'se':
            if z > 17.6: p[x, y] = TOP2
            elif z < 3.6: p[x, y] = SW
            if abs(u - 8) < 0.5 and 4 < z < 17: p[x, y] = SW
        if face == 'sw' and u < 0.3 and False: pass
        if face == 'top' and bid == 'back' and v > 2.2: p[x, y] = TOP2
        if bid == 'back' and face == 'se' and u < 0.5 and z <= 17.6: p[x, y] = TOP2   # 가까운 세로 모서리 밝게
    # 왼쪽 ↙면 맨 왼쪽 세로줄은 조금 진하게 (앞모습 팔걸이와 같게)
    for y in range(Hh):
        xs = [x for x in range(W) if (x, y) in r and r[(x, y)][1] == 'sw' and r[(x, y)][3] > 7.4]
        if xs: p[min(xs), y] = SW2
    outer_outline(im, OUTL)
    # 다리: 앞모습 세 다리(왼쪽·가까운·오른쪽)를 그대로
    for (x0, y0, x1, y1) in [(3, 42, 7, 46), (16, 49, 19, 53), (44, 35, 48, 38)]:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                c = q[x, y]
                if c[3] and not is_shadow(c) and p[x, y][3] == 0: p[x, y] = c
                elif c[3] and not is_shadow(c) and (L(c) < 20 or c[:3] in [(0x91, 0x68, 0x4a), (0x72, 0x63, 0x5c), (0x7b, 0x72, 0x6f), (0x77, 0x4e, 0x33), (0x50, 0x2f, 0x1a)]) and y >= 44 - (x - 4) // 6 and False: p[x, y] = c
    # 바닥 그림자: 앞모습 그림자 점 중 빈 곳
    for y in range(Hh):
        for x in range(W):
            if p[x, y][3] == 0 and is_shadow(q[x, y]): p[x, y] = q[x, y]
    return im

# ───────────────────────── space-console ─────────────────────────
def space_console():
    # 책상 뒤판(가까운 긴 변): 가림판 + 오른쪽 끝 서랍장 뒷면 + 왼쪽 끝 옆판. 모니터 4대는 윗면 가운데 기준 반대편(가까운 쪽)으로 옮겨 뒷면(어두운 덮개)
    f = load('space-console'); q = f.load(); W, Hh = f.size
    X0, Y0, U, V, ZT = 15, 56, 17.5, 6.5, 15.5
    ZS = ZT - 3.5
    boxes = [('floor', 0, U, 0, V, -0.5, 0), ('slab', 0, U, 0, V, ZS, ZT), ('lp', 0, 1, 0, V, 0, ZS), ('ped', U - 3, U, 0, V, 0, ZS),
             ('mod', 1, U - 3, 0.5, 1, 3.5, ZS)]
    r = raycast(boxes, W, Hh, X0, Y0)
    im = Image.new('RGBA', (W, Hh), T); p = im.load()
    TOP, TOPHI, SE, SE_D, SW, EDGE, DARK, SHD = H('373d4f'), H('4f5467'), H('373d4f'), H('2c3041'), H('242736'), H('47455a'), H('18202c'), H('414242')
    for (x, y), (bid, face, u, v, z) in r.items():
        if bid == 'floor': continue      # 가림판 아래 틈 = 바닥 그림자 (외곽선 뒤에 칠함)
        elif bid == 'slab':
            c = TOP if face == 'top' else (SW if face == 'sw' else SE_D)
            if face == 'se' and z > ZT - 1: c = TOPHI          # 앞 가장자리 밝은 턱
            if face == 'sw' and z > ZT - 1: c = SE_D
            if face == 'top' and (v < 0.6 or u < 0.6): c = H('4f5467') if v < 0.6 else c
        elif bid == 'mod': c = SE_D
        elif face == 'sw': c = SW if bid == 'lp' else H('1a1c24') if False else DARK
        else: c = SE
        p[x, y] = c
    # 서랍장 뒷면: 왼쪽 세로 모서리(가림판과 만나는 곳)는 어둡게, 맨 왼쪽 모서리(옆판)는 밝게
    for (x, y), (bid, face, u, v, z) in r.items():
        if face == 'se' and bid == 'ped' and u < U - 3 + 0.5: p[x, y] = EDGE
        if face == 'se' and bid == 'lp' and u < 0.5: p[x, y] = EDGE
        if face == 'se' and bid == 'mod' and z > ZS - 1: p[x, y] = DARK      # 상판 밑 그늘
    # 가림판: 케이블 구멍 + 가로 통풍 홈
    def at(u, v, z): return (int(round(X0 + 2 * u - 2 * v)), int(round(Y0 - u - v - z)))
    for k in range(3):
        for uu in [i * 0.5 for i in range(6, 22)]:
            x, y = at(uu + k * 0, 0.5, 5.5 + k * 1.6)
    # 서랍장 뒷면 통풍 슬롯 (세로 3줄)
    for i in range(3):
        uu = U - 2.4 + i * 0.9
        for zz in range(4, 9):
            x, y = at(uu, 0, zz)
            if r.get((x, y), (None,))[0] == 'ped': p[x, y] = DARK
    # 가림판 케이블 구멍 (가로 3점 + 아래 1점 둥근 구멍)
    cx, cy = at(5.5, 0.5, ZS - 2.5)
    for dx, dy in [(-1, 0), (0, 0), (1, 0), (2, -1), (0, 1), (1, 1) ]:
        if r.get((cx + dx, cy + dy), (None,))[0] == 'mod': p[cx + dx, cy + dy] = DARK
    outer_outline(im, H('000205'))
    for (x, y), (bid, face, u, v, z) in r.items():
        if bid == 'floor' and p[x, y][3] == 0: p[x, y] = SHD
    # 바닥 그림자 (앞모습 그림자 중 빈 곳)
    for y in range(Hh):
        for x in range(W):
            if p[x, y][3] == 0 and q[x, y][:3] == (0x41, 0x42, 0x42): p[x, y] = q[x, y]
    # 모니터 4대: 앞모습 모양 그대로(세로 높이 유지), x는 52-x로, 바닥선은 57-바닥으로 → 윗면 가운데 기준 180°
    def colmask(x0, x1, bot):
        return {(x, y): bot(x) for x in range(x0, x1 + 1) for y in range(0, bot(x) + 1) if q[x, y][3]}
    mons = [('A', colmask(2, 10, lambda x: 32 if x <= 4 else 31 if x <= 7 else 30), (40, -5)),
            ('B', colmask(11, 18, lambda x: 29 - (x - 11) // 2), (23, 2)),
            ('C', colmask(19, 25, lambda x: 25 - (x - 19) // 2), (8, 10)),
            ('D', colmask(26, 43, lambda x: 20), (-17, 17))]
    # 이동량 = 2×윗면가운데(26,28.5) − 2×모니터 바닥 가운데. 모양은 그대로(평면은 180° 돌려도 같은 평행사변형)
    CAS, CAS_HI, CAS_D, HUMP, HUMP_HI = H('2f3445'), H('575b6e'), H('1a1d27'), H('474c60'), H('676976')
    for name, m, (ddx, ddy) in mons:   # 먼 것부터: A(오른쪽 끝) → B → C → D(왼쪽 앞)
        nm = {(x + ddx, y + ddy) for (x, y) in m}
        # 외톨이 점 제거 (이웃 2개 미만)
        for _ in range(2):
            nm = {(x, y) for (x, y) in nm if sum((x + dx, y + dy) in nm for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) >= 2}
        # 윗변·아랫변을 곧은 선으로 (평행사변형 모양 정리)
        xs0 = sorted({x for x, _ in nm})
        def fit(vals):
            n = len(vals); mx = sum(x for x, _ in vals) / n; my = sum(y for _, y in vals) / n
            sxx = sum((x - mx) ** 2 for x, _ in vals) or 1
            b = sum((x - mx) * (y - my) for x, y in vals) / sxx
            return lambda x: my + b * (x - mx)
        inner = xs0[1:-1] if len(xs0) > 4 else xs0
        tf = fit([(x, min(y for (xx, y) in nm if xx == x)) for x in inner])
        bf = fit([(x, max(y for (xx, y) in nm if xx == x)) for x in inner])
        nm = {(x, y) for x in xs0 for y in range(int(round(tf(x))), int(round(bf(x))) + 1)}
        for (x, y) in nm: p[x, y] = CAS
        ring = {(x, y) for (x, y) in nm if any((x + dx, y + dy) not in nm for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
        xs = sorted({x for x, _ in nm})
        top = {x: min(y for (xx, y) in nm if xx == x) for x in xs}
        bot = {x: max(y for (xx, y) in nm if xx == x) for x in xs}
        for x in xs:   # 윗 테두리 밝게, 아래 테두리 어둡게
            if top[x] + 1 <= bot[x]: p[x, top[x] + 1] = CAS_HI
            if bot[x] - 1 > top[x] + 1: p[x, bot[x] - 1] = CAS_D
        p_l = xs[1]
        for y in range(top[p_l] + 1, bot[p_l]): p[p_l, y] = CAS_HI
        # 가운데 받침(뒷면 볼록판)
        n = len(xs)
        if n >= 9:
            ins = max(2, n // 4)
            for x in xs[ins:n - ins]:
                h = bot[x] - top[x]
                y0 = top[x] + max(3, h // 3); y1 = bot[x] - max(3, h // 4)
                for y in range(y0, y1 + 1): p[x, y] = HUMP
                p[x, y0] = HUMP_HI; p[x, y1] = CAS_D
            for x in (xs[ins], xs[n - ins - 1]):
                h = bot[x] - top[x]
                y0 = top[x] + max(3, h // 3); y1 = bot[x] - max(3, h // 4)
                for y in range(y0 + 1, y1): p[x, y] = HUMP_HI if x == xs[ins] else CAS_D
        else:
            mx = xs[n // 2]
            for y in range(top[mx] + 3, bot[mx] - 2): p[mx, y] = CAS_D
        for (x, y) in ring: p[x, y] = H('000205')
    return im

# ───────────────────────── treadmill ─────────────────────────
def treadmill():
    # 계기판·기둥·손잡이·모터 덮개가 반대쪽(가까운 왼쪽 끝)으로. 계기판은 뒷면(어두운 덮개), 손잡이는 발판 위로(+u) 뻗음. 먼 오른쪽 끝은 뒤 롤러 마개
    f = load('treadmill'); q = f.load(); W, Hh = f.size
    X0, Y0, U, V, ZD = 18, 56, 14.5, 8, 4
    boxes = [('deck', 0, U, 0, V, 0.5, ZD), ('railF', 0, U, V - 1.2, V, ZD, ZD + 0.6), ('railN', 0, U, 0, 1.2, ZD, ZD + 0.6),
             ('hood', 0, 3.0, 0.3, V - 0.3, 0.5, ZD + 1.8),
             ('pF', 0.6, 1.3, V - 0.9, V - 0.2, ZD, ZD + 19), ('pN', 0.6, 1.3, 0.2, 0.9, ZD, ZD + 19),
             ('hF', 1.3, 6.5, V - 0.8, V - 0.3, ZD + 14, ZD + 14.8), ('hN', 1.3, 6.5, 0.3, 0.8, ZD + 14, ZD + 14.8),
             ('con', 0.3, 1.4, 0.6, V - 0.6, ZD + 18, ZD + 23), ('con2', 0.9, 2.0, 0.6, V - 0.6, ZD + 23, ZD + 27)]
    r = raycast(boxes, W, Hh, X0, Y0)
    im = Image.new('RGBA', (W, Hh), T); p = im.load()
    for (x, y), (bid, face, u, v, z) in r.items():
        if bid == 'deck':
            if face == 'top': c = H('313436')
            elif face == 'se': c = H('17151e') if z > ZD - 0.8 else (H('97a3b4') if z > 1.8 else H('788492'))
            else: c = H('373a45') if z > 2 else H('2c3041')
        elif bid in ('railF', 'railN'):
            c = H('4f5467') if face == 'top' else (H('17151e') if face == 'se' else H('2c3041'))
            if face == 'top' and bid == 'railN': c = H('626168')
        elif bid == 'hood':
            c = H('444650') if face == 'top' else (H('2c3041') if face == 'se' else H('373d4f'))
            if face == 'top' and u > 2.6: c = H('6b6d79')        # 덮개 위 뒤쪽 모서리 밝게
            if face == 'sw' and z > ZD + 1.4: c = H('62656c')
        elif bid in ('pF', 'pN'):
            c = H('97a3b4') if face == 'se' else (H('62656c') if face == 'sw' else H('abb3b5'))
            if bid == 'pF' and face == 'se': c = H('788492')
        elif bid in ('hF', 'hN'):
            c = H('b3bdc4') if face == 'top' else (H('788492') if face == 'se' else H('97a3b4'))
        else:   # 계기판 뒷면 (위가 달리는 쪽으로 기운 판: 두 단)
            c = H('4f525c') if face == 'top' else (H('2c3041') if face == 'se' else H('444650'))
            if face == 'top' and bid == 'con2': c = H('6b6d79')
        p[x, y] = c
    # 계기판 뒷면: 가장자리 밝은 선 + 가운데 통풍 슬롯 3줄 + 나사 대신 오목판
    con_sw = {(x, y) for (x, y), k in r.items() if k[0] in ('con', 'con2') and k[1] == 'sw'}
    if con_sw:
        xs = sorted({x for x, _ in con_sw})
        top = {x: min(y for (xx, y) in con_sw if xx == x) for x in xs}
        bot = {x: max(y for (xx, y) in con_sw if xx == x) for x in xs}
        for x in xs:
            p[x, top[x]] = H('62656c'); p[x, bot[x]] = H('2a2d36')
        for y in range(top[xs[0]], bot[xs[0]]): p[xs[0], y] = H('62656c')
        for x in xs[3:-3]:
            for k in range(3):
                y = top[x] + 3 + k * 2
                if y < bot[x] - 1: p[x, y] = H('2a2d36')
    # 손잡이 막대 위·아래 어두운 테두리 (벨트 위에서 보이게)
    for (x, y), (bid, face, u, v, z) in list(r.items()):
        if bid == 'hN':
            for dy in (-1, 1):
                k = r.get((x, y + dy))
                if k and k[0] in ('deck', 'railF', 'railN', 'hood'): p[x, y + dy] = H('020204')
    # 발판 벨트: 먼 오른쪽 끝(뒤 롤러) 마개 2줄 어둡게, 벨트 결(가로) 몇 줄
    for (x, y), (bid, face, u, v, z) in r.items():
        if bid == 'deck' and face == 'top':
            if u > U - 1.0: p[x, y] = H('1e1d25')
            elif u > U - 1.6: p[x, y] = H('2a2d36')
    outer_outline(im, H('020204'))
    add_shadow(im, f)
    if p[17, 57][3] and not p[17, 56][3]: p[17, 56] = H('414242')
    return im

def add_shadow(im, f, col=(0x41, 0x42, 0x42)):
    # 앞모습 바닥 그림자 중 새 모양과 이어진 덩어리만 (떨어진 조각은 버림)
    p = im.load(); q = f.load(); W, Hh = im.size
    sh = {(x, y) for y in range(Hh) for x in range(W) if p[x, y][3] == 0 and q[x, y][:3] == col and q[x, y][3]}
    keep = set(); stack = [s_ for s_ in sh if any(p[s_[0] + dx, s_[1] + dy][3] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if 0 <= s_[0] + dx < W and 0 <= s_[1] + dy < Hh)]
    while stack:
        c = stack.pop()
        if c in keep: continue
        keep.add(c)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                n = (c[0] + dx, c[1] + dy)
                if n in sh and n not in keep: stack.append(n)
    for c in keep: p[c] = q[c]

# ───────────────────────── spotlight ─────────────────────────
def spotlight():
    # 등이 ↘(렌즈 반대)로: 가까운 끝은 통풍구 있는 뒷마개, 렌즈·반사판 날개는 먼 끝(왼쪽 위)에서 뒷면만 살짝. 삼각대·기둥·그림자는 그대로
    f = load('spotlight'); q = f.load(); W, Hh = f.size
    im = f.copy(); p = im.load()
    for y in range(0, 27):
        for x in range(W):
            if not (13 <= x <= 16 and y >= 22) and not (y >= 23 and x < 13): p[x, y] = T
    X0, Y0, Ru, Rz, VB = 19, 14, 2.4, 4.6, 4.2
    PV = VB / 2   # 돌쩌귀(받침 팔) 위치
    boxes = [('armN', -3.4, -2.8, PV - 0.35, PV + 0.35, -6.6, 0.6), ('armF', 2.8, 3.4, PV - 0.35, PV + 0.35, -6.6, 0.6),
             ('bar', -3.4, 3.4, PV - 0.35, PV + 0.35, -7.3, -6.6),
             ('flapT', -2.2, 2.2, VB - 0.3, VB + 0.7, Rz - 0.4, Rz + 0.5), ('flapT2', -2.2, 2.2, VB + 0.7, VB + 1.3, Rz + 0.3, Rz + 0.9),
             ('flapS', -Ru - 0.6, -Ru + 0.4, VB - 0.3, VB + 0.7, -3.0, 3.0), ('flapS2', -Ru - 1.0, -Ru - 0.4, VB + 0.7, VB + 1.3, -3.0, 3.0), ('neck', -0.5, 0.5, PV - 0.35, PV + 0.35, -11.8, -7.3)]
    hits = {}
    for sy in range(0, 26):
        for sx in range(W):
            X = sx + 0.5 - X0; Y = sy + 0.5 - Y0
            u0 = (X / 2 - Y) / 2; v0 = (-Y - X / 2) / 2
            best = None
            A = 1 / Ru ** 2 + 4 / Rz ** 2; Bq = -2 * u0 / Ru ** 2; Cq = u0 ** 2 / Ru ** 2 - 1
            disc = Bq * Bq - 4 * A * Cq
            if disc >= 0:
                t1 = (-Bq + disc ** 0.5) / (2 * A)
                v = v0 - t1
                if 0 <= v <= VB: best = (t1, 'cyl', 'side', u0 - t1, v, 2 * t1)
            t = v0   # 가까운 끝 원판 (v=0)
            uu, zz = u0 - t, 2 * t
            if (uu / Ru) ** 2 + (zz / Rz) ** 2 <= 1 and (best is None or t > best[0]): best = (t, 'cyl', 'cap', uu, 0, zz)
            for (bid, a0, a1, b0, b1, c0, c1) in boxes:
                tu = sorted(((u0 - a1), (u0 - a0))); tv = sorted(((v0 - b1), (v0 - b0))); tz = (c0 / 2, c1 / 2)
                tin = max(tu[0], tv[0], tz[0]); tout = min(tu[1], tv[1], tz[1])
                if tin <= tout and (best is None or tout > best[0]):
                    face = 'sw' if tout == tu[1] else ('se' if tout == tv[1] else 'top')
                    best = (tout, bid, face, u0 - tout, v0 - tout, 2 * tout)
            if best: hits[(sx, sy)] = best[1:]
    import math
    for (x, y), (bid, face, u, v, z) in hits.items():
        if bid == 'cyl' and face == 'side':
            nz = z / Rz; nu = u / Ru
            ring = any(abs(v - k) < 0.28 for k in (1.1, 2.1, 3.1))   # 방열 띠
            if nz > 0.85: c = H('c8beb9')
            elif nz > 0.55: c = H('b1aaa2') if nu < 0 else H('a5a2a2')
            elif nz > 0.15: c = H('8b8989')
            elif nz > -0.35: c = H('6a6764')
            else: c = H('4a4b4a')
            if ring: c = {H('c8beb9'): H('8b8989'), H('a5a2a2'): H('6a6764'), H('b1aaa2'): H('8b8989'), H('8b8989'): H('57524d'),
                          H('6a6764'): H('4a4244'), H('4a4b4a'): H('2d2e2d')}[c]
        elif bid == 'cyl':
            r2 = (u / Ru) ** 2 + (z / Rz) ** 2
            if r2 > 0.55: c = H('8b8989') if (z > 0.5 or u < -1.0) else H('4a4b4a')
            else: c = H('3a3b3b')
        elif bid.startswith('flap'):
            c = H('57524d') if face == 'top' else (H('3a3b3b') if face == 'sw' else H('4a4b4a'))
        else:
            c = H('5b5c57') if face != 'se' else H('3a3b3b')
            if face == 'top': c = H('6a6764')
        p[x, y] = c
    # 뒷마개 통풍 슬롯: (2,-1) 방향 짧은 선 3줄
    for (sx, sy, n) in [(15, 14, 3), (16, 16, 2), (16, 12, 2)]:
        for i in range(n):
            for xx, yy in ((sx + 2 * i, sy - i), (sx + 2 * i + 1, sy - i)):
                k = hits.get((xx, yy))
                if k and k[1] == 'cap':
                    if (k[2] / Ru) ** 2 + (k[4] / Rz) ** 2 < 0.45: p[xx, yy] = H('1e2123')
    # 외곽선: 머리 부분 실루엣 안쪽 1줄
    head = set(hits)
    for (x, y) in list(head):
        if any(((x + dx, y + dy) not in head and p[x + dx, y + dy][3] == 0) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
               if 0 <= x + dx < W and 0 <= y + dy < Hh):
            p[x, y] = H('050201')
    # 서로 다른 부품 사이(원통 ↔ 팔·날개) 경계도 어두운 선
    for (x, y), k in hits.items():
        for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
            k2 = hits.get((x + dx, y + dy))
            if k2 and k2[0] != k[0] and {k[0], k2[0]} != {'armN', 'bar'} and {k[0], k2[0]} != {'bar', 'neck'}:
                # 더 먼 쪽(뒤) 점에 선
                if k[0] in ('armF', 'flapT', 'flapT2', 'flapS', 'flapS2') and k2[0] in ('cyl', 'armN', 'bar'): p[x, y] = H('050201')
                if k[0] == 'cyl' and k2[0] in ('armN',) : p[x + dx, y + dy] = p[x + dx, y + dy]
    return im

# ───────────────────────── watermelon-bar ─────────────────────────
def watermelon_bar():
    # 장사하는 쪽: 수박·주스 병이 윗판 가운데 기준 반대편으로(수박 → 오른쪽 뒤, 병 → 왼쪽 앞). 차양·기둥·바퀴는 그대로(대칭)
    # 가까운 긴 면(↘)에 장사꾼 쪽 수납칸(컵·여분 수박)
    f = load('watermelon-bar'); q = f.load(); W, Hh = f.size
    im = f.copy(); p = im.load()
    def green(c): return c[3] and c[1] > c[0] + 8 and c[1] >= c[2] and L(c) > 18
    def jarcol(c):
        r_, g_, b_ = c[:3]
        return c[3] and ((b_ > r_ + 20 and b_ > 120) or (r_ > 200 and g_ > 190 and b_ < 140) or (r_ > 200 and 120 < g_ < 170 and b_ < 140) or
                         c[:3] in ((0xb0, 0x69, 0x53), (0xc3, 0xa1, 0x93), (0xd0, 0xa4, 0x70), (0xb4, 0x90, 0x56), (0xf1, 0xdc, 0x97), (0xcd, 0xce, 0xd0),
                                   (0x9c, 0xd8, 0xb4), (0x86, 0xb2, 0x45), (0x9f, 0xc9, 0x51), (0xc4, 0x52, 0x47), (0xb2, 0x3c, 0x42), (0xe8, 0x84, 0x76),
                                   (0xc6, 0xb5, 0xab), (0xbc, 0xb9, 0xb2), (0xad, 0xcf, 0xcb), (0x7a, 0xa1, 0xa7), (0xf5, 0xec, 0xd5)))
    WB = (9, 24, 31, 43); JB = (28, 21, 42, 38)
    wm = {(x, y) for x in range(WB[0], WB[2] + 1) for y in range(WB[1], WB[3] + 1) if green(q[x, y]) and not (x >= 28 and y < 31) and x != 22}
    jr = {(x, y) for x in range(JB[0], JB[2] + 1) for y in range(JB[1], JB[3] + 1) if jarcol(q[x, y]) and not (y <= 22 and q[x, y][0] > 150 and q[x, y][1] < 120)
          and not (green(q[x, y]) and y >= 31)}
    def grow(m, box):
        out = set(m)
        for (x, y) in m:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    n = (x + dx, y + dy)
                    if box[0] <= n[0] <= box[2] and box[1] <= n[1] <= box[3] and q[n][3] and L(q[n]) < 30: out.add(n)
        return out
    wm = grow(wm, WB); jr = grow(jr, JB)
    # 윗판(평행사변형) L(3,40) F(29,27) R(48,35) N(22,48)
    def in_top(x, y, m=0.0):
        a = y - (40 - (x - 3) * 13 / 26)        # 먼-왼 변 아래
        b2 = y - (27 + (x - 29) * 8 / 19)       # 먼-오른 변 아래
        c = (40 + (x - 3) * 8 / 19) - y         # 가까운-왼 변 위
        d = (48 - (x - 22) * 13 / 26) - y       # 가까운-오른 변 위
        return a > m and b2 > m and c > m and d > m
    for (x, y) in wm | jr:
        p[x, y] = H('b3aca8') if in_top(x, y, 0.5) else T
    # 윗판 빈자리 점 무늬 살짝
    for (x, y) in wm | jr:
        if in_top(x, y, 0.5) and (x * 3 + y * 5) % 11 == 0: p[x, y] = H('a5a2a2')
    # 먼 기둥 (x 27~28, 윗판 먼 모서리 위) 다시 세우기
    for y in range(23, 30):
        p[27, y] = H('020204'); p[28, y] = H('a5a2a2'); p[29, y] = H('020204')
    # 옮겨 그리기: d = 2C - 2B, C=(26,37)
    def paste(m, d, src_ok=lambda x, y: True):
        for (x, y) in sorted(m, key=lambda t: t[1]):
            nx, ny = x + d[0], y + d[1]
            if 0 <= nx < W and 0 <= ny < Hh: p[nx, ny] = q[x, y]
    paste(wm, (12, -6))            # 수박: 오른쪽 뒤
    # 오른쪽 기둥(가까운-오른 모서리)이 수박 앞
    for y in range(16, 46):
        for x in (43, 44, 45):
            c = q[x, y]
            if c[3] and (c[:3] in ((0x02, 0x02, 0x04), (0x05, 0x05, 0x05), (0x00, 0x00, 0x00)) or L(c) > 100 and abs(c[0] - c[2]) < 20) and 16 <= y <= 30:
                p[x, y] = c
    paste(jr, (-22, 2))            # 병: 왼쪽 앞
    # 왼쪽 기둥(x 7~9)·가까운 기둥(x 22~24)은 다시 앞에
    for y in range(14, 46):
        for x in (7, 8, 9):
            c = q[x, y]
            if c[3] and x in (7, 8, 9) and (L(c) > 90 or L(c) < 12) and abs(c[0] - c[2]) < 25 and y < 36: p[x, y] = c
    # 가까운 기둥 (x22, 테두리 21·23) 맨 앞에
    for y in range(24, 45):
        p[21, y] = H('040a01'); p[22, y] = H('939194') if y % 3 else H('837f83'); p[23, y] = H('040a01')
    # 윗판 빈자리(가까운 오른쪽)에 도마 + 수박 조각
    def at_top(u, v):   # 윗판 위 점: N(22,48) 기준 u→(2,-1), v→(-2,-1)
        return (int(round(22 + 2 * u - 2 * v)), int(round(48 - u - v)))
    def uv(x, y):
        return (((x - 22) / 2 + 45 - y) / 2, (45 - y - (x - 22) / 2) / 2)
    board = {(x, y) for x in range(20, 44) for y in range(28, 47) if 3.0 <= uv(x + 0.5, y + 0.5)[0] <= 8.0 and 0.7 <= uv(x + 0.5, y + 0.5)[1] <= 2.2}
    for (x, y) in board: p[x, y] = H('d0a470')
    for (x, y) in board:
        if (x, y + 1) not in board: p[x, y + 1] = H('5e4036')       # 도마 두께(아래 그늘)
        if (x, y - 1) not in board: p[x, y] = H('daaf79') if False else H('d0a470')
    for (x, y) in board:
        if (x - 1, y) not in board or (x + 1, y) not in board: p[x, y] = H('b49056')
    # 수박 조각 2개 (빨강 + 초록 껍질 + 씨)
    for (x0, y0) in [(26, 38), (31, 36)]:
        for (dx, dy, c) in [(0, 0, 'c45247'), (1, 0, 'e88476'), (2, 0, 'c45247'), (1, -1, 'c45247'), (-1, 1, '2e4621'), (0, 1, '578929'), (1, 1, '578929'), (2, 1, '578929'), (3, 1, '426725')]:
            p[x0 + dx, y0 + dy] = H(c)
        p[x0 + 1, y0] = H('111d09')
    # 가까운 긴 면(↘, 장사꾼 쪽) 수납칸: 어두운 칸 + 컵 더미 + 여분 수박
    yt = lambda x: 46 - (x - 24) // 2
    for x in range(27, 38):
        for y in range(yt(x) + 1, yt(x) + 5): p[x, y] = H('302631')
        p[x, yt(x)] = H('442c27'); p[x, yt(x) + 5] = H('6d4a37')
    for y in range(yt(27) + 1, yt(27) + 5): p[26, y] = H('442c27')
    for y in range(yt(37) + 1, yt(37) + 5): p[38, y] = H('91684a')
    for (x, dy, c) in [(29, 2, 'f5ecd5'), (29, 3, 'c6b5ab'), (29, 4, 'c6b5ab'), (30, 3, 'f5ecd5'), (30, 4, 'c6b5ab'),
                       (33, 3, '578929'), (34, 2, '86b245'), (34, 3, '426725'), (35, 2, '578929'), (35, 3, '2e4621'), (34, 4, '2e4621')]:
        p[x, yt(x) + dy] = H(c)
    # 차양: 앞모습 차양 점을 맨 위에 다시
    for y in range(0, 26):
        for x in range(W):
            c = q[x, y]
            if c[3] and ((c[0] > 120 and c[1] < 110) or (c[0] > 190 and c[1] > 170 and c[2] > 140 and y < 22) or (c[:3] in ((0x72, 0x24, 0x2b), (0x83, 0x2f, 0x39), (0x14, 0x03, 0x02), (0x0a, 0x02, 0x01)) and y < 24)):
                if not (28 <= x <= 44 and y >= 21 and jarcol(c)): p[x, y] = c
    return im

# ───────────────────────── snowman ─────────────────────────
def snowman():
    # 뒷모습: 눈·코·입·단추 없음, 머리 오른쪽 둥글게(코 자리 메움), 목도리 앞 매듭·꼬리 지우고 등 쪽(왼쪽 가운데)에 꼬리. 모자·팔·그림자는 그대로
    f = load('snowman'); q = f.load(); W, Hh = f.size
    im = f.copy(); p = im.load()
    WHITE, LITE, SH1, SH2, OUT = H('f9fafa'), H('d9eaf6'), H('c7dce6'), H('b8cfda'), H('2f4a59')
    # 얼굴(눈·코·입): x 14~24, y 24~30 의 어두운 점·주황 점 → 눈
    for y in range(24, 31):
        for x in range(14, 25):
            c = q[x, y]
            if L(c) < 120 or (c[0] > 150 and c[2] < 120):
                p[x, y] = LITE if y >= 29 else WHITE
    # 머리 오른쪽 윤곽 (코가 가리던 28~29행) 복원
    for y in (28, 29):
        p[24, y] = WHITE; p[25, y] = OUT
    p[24, 30] = H('d9eaf6') if q[24, 30][3] else p[24, 30]
    p[25, 27] = OUT
    # 목도리 앞 매듭(오른쪽 볼록) 정리: 31~35행 x 21~24
    SC_D, SC_M, SC_L, SC_DK = H('500d15'), H('aa2b2e'), H('c0373c'), H('2e140f')
    for x in range(21, 25):
        if q[x, 30][3] and (q[x, 30][0] > 100 or L(q[x, 30]) < 40): p[x, 30] = LITE if x < 24 else OUT
    p[23, 30] = H('d9eaf6'); p[24, 30] = OUT
    p[22, 31] = SC_DK; p[23, 31] = SC_DK; p[24, 31] = H('050201'); p[25, 31] = T
    for x, c in [(21, SC_M), (22, SC_M), (23, SC_D), (24, SC_DK)]: p[x, 32] = c
    for x, c in [(21, SC_D), (22, SC_DK), (23, SH1), (24, LITE)]: p[x, 33] = c
    # 앞 꼬리(x 19~23, 35~41행) → 눈 몸통
    for y in range(35, 42):
        for x in range(19, 24):
            c = q[x, y]
            if c[0] > c[2] + 20 or L(c) < 40:
                p[x, y] = WHITE
    p[20, 35] = H('2e140f'); p[21, 35] = H('2e140f'); p[22, 35] = H('2e140f')
    # 단추 → 눈
    for y in range(43, 51):
        for x in (21, 22, 23):
            c = q[x, y]
            if L(c) < 160 and c[3]: p[x, y] = WHITE
    # 등 쪽 목도리 꼬리: 앞 꼬리 모양을 왼쪽으로 8칸 (빛 방향 그대로)
    tail = [(x, y) for y in range(35, 42) for x in range(20, 24) if q[x, y][3] and (q[x, y][0] > q[x, y][2] + 20 or (L(q[x, y]) < 40 and q[x, y][0] >= q[x, y][2]))]
    for (x, y) in tail: p[x - 8, y] = q[x, y]
    # 꼬리 끝 술 (밝은 점 대신 진한 끝)
    return im

# ───────────────────────── statue ─────────────────────────
def statue():
    # 금빛 인물의 등: 팔짱·칼(앞 가운데 진한 줄) 지우고 같은 빛 방향의 매끈한 등 + 등골·어깨뼈·팔 옆선·다리 사이 선. 받침 명판 지움
    f = load('statue'); q = f.load(); W, Hh = f.size
    im = f.copy(); p = im.load()
    def warm(c): return c[3] and c[0] > c[2] + 25 and L(c) > 40
    G_RIM, G_MAIN, G_HI, G_HI2, G_R, G_D, G_DD = H('c99361'), H('f8d458'), H('fad872'), H('fff4c0'), H('f0a85b'), H('a97747'), H('854a1e')
    spans = {}
    for y in range(2, 33):
        xs = [x for x in range(6, 28) if warm(q[x, y]) and not (y <= 12 and (x <= 10 or x >= 24))]
        if xs:
            # 가운데(x16)를 포함한 연속 구간만 (반짝이 점 제외)
            run = {16} if 16 in xs else {min(xs, key=lambda v: abs(v - 16))}
            lo = hi = next(iter(run))
            while lo - 1 in xs: lo -= 1
            while hi + 1 in xs: hi += 1
            spans[y] = (lo, hi)
    for y, (xl, xr) in spans.items():
        n = xr - xl
        for x in range(xl, xr + 1):
            t = (x - xl) / max(1, n)
            if x == xl: c = G_RIM if y > 9 else G_D
            elif t < 0.25: c = G_MAIN
            elif t < 0.5: c = G_HI
            elif x == xr or (x == xr - 1 and n >= 7 and y > 10): c = G_R
            else: c = G_MAIN
            p[x, y] = c
    # 머리 윗부분 빛 (앞모습과 같은 자리)
    for (x, y) in [(15, 3), (16, 4), (17, 4), (15, 4), (16, 5)]:
        if (x, y) in [(x2, y) for x2 in range(spans[y][0], spans[y][1] + 1)]: p[x, y] = G_HI2
    # 목 그늘
    for x in range(spans[9][0], spans[9][1] + 1): p[x, 9] = G_R if p[x, 9] != G_RIM else G_D
    cx = 16
    # 등골 (12~20행 가운데)
    for y in range(12, 21): p[cx + 1, y] = G_R
    # 어깨뼈 (등골 양쪽 짧은 호)
    for (x, y) in [(13, 13), (14, 14), (15, 14), (20, 13), (19, 14), (18, 14)]: p[x, y] = G_R
    # 팔과 몸통 사이 옆선 (양쪽)
    for y in range(13, 21):
        xl, xr = spans[y]
        p[xl + 2, y] = G_RIM; p[xr - 2, y] = G_R; p[xr - 1, y] = G_MAIN
    # 허리 (21행) 살짝 그늘
    for x in range(spans[21][0] + 1, spans[21][1]): p[x, 21] = G_R if x != spans[21][0] + 1 else G_RIM
    # 다리 사이 선 (25~32행)
    for y in range(25, 33): p[cx + 1, y] = G_RIM if y < 28 else G_D
    # 발·받침 윗부분의 칼끝(가운데 진한 점) 정리
    for y in (33, 34, 35):
        for x in range(15, 21):
            if q[x, y][:3] in (G_DD[:3], H('98683f')[:3], H('703c17')[:3]): p[x, y] = G_MAIN if x > 16 else G_RIM
    # 받침 명판 → 검은 대리석 (오른쪽 면)
    for y in range(42, 51):
        for x in range(20, 29):
            c = q[x, y]
            if warm(c) or c[:3] in (H('4d3d35')[:3], H('473422')[:3], H('403129')[:3], H('61402a')[:3]):
                p[x, y] = H('4a4b4a')
    for (x, y, c) in [(22, 49, '5a5f61'), (23, 48, '5a5f61'), (24, 48, '525659'), (25, 47, '5a5f61'), (26, 46, '525659'), (27, 45, '5a5f61'),
                      (22, 45, '414242'), (23, 45, '414242'), (24, 44, '3a3b3b')]:
        p[x, y] = H(c)
    return im

# ───────────────────────── dino ─────────────────────────
def dino():
    # 옆으로 선 뼈대라 180° = 좌우 뒤집힘에 가깝다: 머리는 오른쪽 위(멀리), 꼬리는 왼쪽 아래(가까이). 받침(마름모)은 대칭이라 그대로 두고 뼈만 뒤집음
    f = load('dino'); q = f.load(); W, Hh = f.size
    BASE_TOP = H('958468')
    far_edge = lambda x: 37.5 + abs(x - 17.5) * 0.5
    near_edge = lambda x: 51.5 - abs(x - 17.5) * 0.43
    def in_base(x, y): return y >= far_edge(x) + 0.5
    def in_top(x, y): return far_edge(x) + 0.5 <= y < near_edge(x) - 0.6
    base = Image.new('RGBA', (W, Hh), T); bp = base.load()
    skel = Image.new('RGBA', (W, Hh), T); sp = skel.load()
    for y in range(Hh):
        for x in range(W):
            c = q[x, y]
            if not c[3]: continue
            if in_base(x, y):
                if in_top(x, y) and c[:3] != BASE_TOP[:3]:
                    bp[x, y] = BASE_TOP; sp[x, y] = c
                else: bp[x, y] = c
            else: sp[x, y] = c
    # 받침 위 먼 가장자리 외곽선 (뼈가 가리던 곳): 받침 윤곽 맨 윗줄 이어 주기
    for x in range(2, 34):
        y = int(far_edge(x) + 0.5)
        if bp[x, y][3] and not bp[x, y - 1][3]: bp[x, y] = H('050201') if bp[x, y][:3] == BASE_TOP[:3] else bp[x, y]
    im = base.copy(); p = im.load()
    for y in range(Hh):
        for x in range(W):
            c = sp[35 - x, y] if 0 <= 35 - x < W else T
            if c[3]: p[x, y] = c
    # 머리뼈(오른쪽 위): 눈구멍·이빨 무늬 지우고 매끈한 뒤통수 + 턱 이음선 한 줄 + 멀리 보이는 작은 눈구멍
    sk = [(x, y) for y in range(6, 20) for x in range(18, 34) if p[x, y][3] and L(p[x, y]) > 40]
    skset = set(sk)
    top = {}
    for (x, y) in sk: top[x] = min(top.get(x, 99), y)
    jaw = lambda x: 17 if x <= 27 else 17 - (x - 27) // 2
    for (x, y) in sk:
        d = y - top[x]
        if y > jaw(x): c = H('c7b792') if y == jaw(x) + 1 else H('9c8e72')
        elif d <= 1: c = H('e6d8b1')
        elif d <= 3: c = H('dfd0a6')
        elif y < jaw(x) - 1: c = H('d5c39b')
        else: c = H('b4a37a')
        p[x, y] = c
    for (x, y) in sk:   # 턱 이음선
        if y == jaw(x) and x >= 21: p[x, y] = H('3a301f')
    # 뒤통수(왼쪽 끝) 살짝 그늘 + 목뼈가 붙는 자리
    for (x, y) in sk:
        if x <= 19 and y > top[x] + 1: p[x, y] = H('c7b792')
    for (x, y) in [(20, 15), (20, 16)]:
        if (x, y) in skset: p[x, y] = H('846d4e')
    # 먼 쪽 작은 눈구멍
    for (x, y, c) in [(26, 10, '846d4e'), (27, 10, '846d4e'), (26, 11, '39281f'), (27, 11, '39281f'), (28, 11, '736550')]:
        if (x, y) in skset: p[x, y] = H(c)
    return im

ITEMS = {'wine-cellar': wine_cellar, 'trophy-shelf': trophy_shelf, 'sofa-pink': sofa_pink, 'space-console': space_console, 'treadmill': treadmill, 'spotlight': spotlight, 'watermelon-bar': watermelon_bar, 'snowman': snowman, 'statue': statue, 'dino': dino}

def compare(names):
    S = 4; cells = []
    from PIL import ImageFont
    for n in names:
        f = load(n); b = Image.open(OUT + n + '-ne.png').convert('RGBA')
        cells.append((n, f, b))
    cw = max(f.width for _, f, _ in cells) * S * 2 + 3 * 12
    ch = 64 * S + 24
    cols = 2; rows = (len(cells) + cols - 1) // cols
    sheet = Image.new('RGBA', (cw * cols, ch * rows), (214, 214, 218, 255))
    d = ImageDraw.Draw(sheet)
    for i, (n, f, b) in enumerate(cells):
        ox = (i % cols) * cw; oy = (i // cols) * ch
        d.text((ox + 8, oy + 4), n + '  front | back', fill=(20, 20, 20, 255))
        sheet.alpha_composite(f.resize((f.width * S, f.height * S), Image.NEAREST), (ox + 8, oy + 20))
        sheet.alpha_composite(b.resize((b.width * S, b.height * S), Image.NEAREST), (ox + 8 + f.width * S + 16, oy + 20))
    sheet.save(OUT + 'compare.png')

if __name__ == '__main__':
    names = sys.argv[1:] or list(ITEMS)
    for n in names:
        im = ITEMS[n]()
        im.save(OUT + n + '-ne.png')
        f = load(n)
        fb = [y for y in range(f.height) if any(f.getpixel((x, y))[3] for x in range(f.width))]
        bb = [y for y in range(im.height) if any(im.getpixel((x, y))[3] for x in range(im.width))]
        print(n, f.size, im.size, 'lowest', fb[-1], bb[-1])
    if not sys.argv[1:] or os.environ.get('CMP'):
        compare([n for n in ITEMS if os.path.exists(OUT + n + '-ne.png')])
