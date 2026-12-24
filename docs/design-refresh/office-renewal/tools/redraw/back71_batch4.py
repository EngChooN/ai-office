# back71 batch4: 1x 뒷모습(-ne) 10종. 앞모습 점을 바탕으로 큰 면을 뒤판으로 바꾸고, 위 물건은 윗면 가운데 기준 반대편으로 옮긴다.
# 실행: python3 back71_batch4.py  → assets/redraw/back71/batch4/final/<name>-ne.png + compare.png
import os, math, importlib.util
from collections import Counter
from PIL import Image, ImageDraw

O = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back71/batch4/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
spec = importlib.util.spec_from_file_location('ao', '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py')
ao = importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)

T = (0, 0, 0, 0)
def load(n): return Image.open(O + n + '.png').convert('RGBA')
def L(c): return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000
def shade(c, f): return (max(0, min(255, int(c[0] * f))), max(0, min(255, int(c[1] * f))), max(0, min(255, int(c[2] * f))), 255)
def ol(c): return (int(c[0] * 0.12) + 2, int(c[1] * 0.12) + 2, int(c[2] * 0.12) + 3, 255)
def is_shadow(c): return c[3] > 0 and abs(c[0] - c[1]) < 6 and abs(c[1] - c[2]) < 6 and 55 <= c[0] <= 75
def lowest(im):
    a = im.split()[3]; bb = a.getbbox(); return bb[3] - 1
def poly(im, pts, col):
    ImageDraw.Draw(im).polygon(pts, fill=col)

def clean(im, keep=()):
    """외톨이 점(상하좌우 같은 색 이웃이 하나도 없고 이웃 대부분이 다른 색) 정리: 가장 많은 이웃 색으로."""
    p = im.load(); w, h = im.size
    src = im.copy(); s = src.load()
    for y in range(h):
        for x in range(w):
            c = s[x, y]
            if c[3] == 0 or L(c) < 25: continue
            nb = [s[u, v] for u, v in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)) if 0 <= u < w and 0 <= v < h]
            if any(n == c for n in nb): continue
            ops = [n for n in nb if n[3] > 0 and L(n) >= 25]
            if len(ops) >= 3:
                p[x, y] = Counter(ops).most_common(1)[0][0]
    return im

# ───────────────────────── studio sofa: 승인된 sofa-green-ne 구조를 베이지 색으로 ─────────────────────────
def studio_sofa():
    gf, gb, sf = load('sofa-green'), load('sofa-green-ne'), load('lv-studio-sofa')
    a, b, c = gf.load(), gb.load(), sf.load(); w, h = sf.size
    # 역할별 색 대응(초록 → 베이지, 모두 앞모습 팔레트)
    role = {
        (144, 217, 173): (222, 202, 173), (134, 200, 161): (198, 171, 142), (126, 188, 152): (198, 171, 142),
        (118, 177, 145): (187, 161, 133), (101, 155, 126): (178, 151, 125),
        (87, 134, 113): (155, 128, 107), (88, 137, 114): (155, 128, 107),
        (62, 100, 84): (117, 79, 67), (52, 86, 72): (109, 74, 55),
        (42, 72, 63): (98, 70, 56), (37, 67, 58): (98, 70, 56), (34, 61, 55): (98, 70, 56), (31, 53, 48): (87, 55, 43),
        (28, 41, 42): (11, 6, 4), (16, 25, 24): (11, 6, 4),
        (101, 60, 51): (76, 75, 83), (72, 66, 67): (73, 75, 75), (54, 51, 53): (21, 22, 23), (65, 80, 83): (84, 70, 68),
    }
    def mapc(col):
        k = col[:3]
        if k in role: return role[k] + (255,)
        if L(col) < 20: return (5, 1, 1, 255)
        if k == (182, 181, 182): return None
        raise SystemExit('unmapped %s' % (k,))
    out = Image.new('RGBA', (w, h), T); o = out.load()
    # 바닥 그림자는 앞모습 그대로
    for y in range(h):
        for x in range(w):
            if is_shadow(c[x, y]): o[x, y] = c[x, y]
    for y in range(h):
        for x in range(w):
            if b[x, y][3]:
                m = mapc(b[x, y])
                if m: o[x, y] = m
    # 초록 소파의 쿠션(등받이 위로 삐죽)은 이 소파엔 없으니 지우고 등받이 윗선을 이어 준다
    for x in range(29, 40):
        yt = round(21 - (x - 30) * 0.5)
        for y in range(10, yt): o[x, y] = T
        o[x, yt] = (5, 1, 1, 255)
        for y in (yt + 1, yt + 2):
            if o[x, y][3] and L(o[x, y]) > 60: o[x, y] = (222, 202, 173, 255)
    for y in range(10, 22): o[28, y] = T
    return out

# ───────────────────────── kettle shelf: 오른쪽 열린 칸 → 뒤판, 주전자는 윗면 가운데 기준 반대편 ─────────────────────────
def kettle_shelf():
    im = load('lv-kettle-shelf'); p = im.load(); w, h = im.size
    A, Bc, C, D, F, H = (167, 126, 88, 255), (180, 127, 83, 255), (164, 117, 85, 255), (148, 111, 85, 255), (141, 97, 70, 255), (77, 45, 36, 255)
    OUTL = (15, 0, 0, 255)
    wood = {(167, 126, 88), (180, 127, 83), (164, 117, 85), (148, 111, 85), (107, 66, 41), (141, 97, 70), (119, 78, 51),
            (77, 45, 36), (196, 149, 108), (100, 54, 35), (210, 159, 108), (127, 83, 52)}
    # 1) 주전자 떼어 두기
    kettle = {}
    for y in range(9, 25):
        for x in range(13, 27):
            c = p[x, y]
            if c[3] and c[:3] not in wood:
                if L(c) < 30 and y >= 20 and (x <= 13 or x >= 25): continue   # 윗면 뒷선
                kettle[(x, y)] = c
    # 2) 빈자리: 윗면이면 윗면색, 뒷선 위면 투명, 뒷선 자리는 외곽선
    backL = lambda x: 20 - (x - 12) * 0.5
    backR = lambda x: 19 - (26 - x) * 0.5
    for (x, y) in kettle:
        edge = max(backL(x), backR(x))
        if y < round(edge): p[x, y] = T
        elif y == round(edge): p[x, y] = (6, 1, 2, 255)
        else: p[x, y] = Bc
    # 3) 오른쪽 큰 면 → 판재 뒤판
    yt = lambda x: round(29.6 - (x - 14) * 0.47)
    for x in range(14, 32):
        col_bot = max(y for y in range(h) if p[x, y][3])
        yb = col_bot - 1
        for y in range(yt(x) - 4, yt(x)):     # 윗면 앞 가장자리 정리(앞모습 칸 윗선 흔적 지우기)
            if p[x, y][3] and L(p[x, y]) < 90 and x < 31: p[x, y] = Bc
        for y in range(yt(x), yb + 1):
            d = y - yt(x)
            if x == 31: c = F if d else A
            elif x == 30: c = D if d else C
            elif d == 0: c = C
            elif d == 1: c = H
            elif y >= yb - 1: c = H if y == yb else D
            elif x in (19, 25): c = H
            elif x in (20, 26): c = C
            elif x in (16, 23, 28) and (y + x) % 7 in (0, 1, 2): c = D
            else: c = F
            p[x, y] = c
    # 4) 주전자: 좌우 뒤집어(손잡이 반대쪽) 윗면 가운데 기준 반대편으로
    xs = [q[0] for q in kettle]; x0, x1 = min(xs), max(xs)
    dx, dy = -5, 1
    for (x, y), c in sorted(kettle.items(), key=lambda t: t[0][1]):
        nx = x0 + x1 - x + dx; ny = y + dy
        p[nx, ny] = c
    return im

# ───────────────────────── mailbox: 오른쪽 앞면(투입구·문·로고) → 민짜 뒤판 ─────────────────────────
def mailbox():
    im = load('lv-mailbox'); p = im.load(); w, h = im.size
    HI, DOME, FACE, SH, LIP, LIT, EDGE = (222, 74, 66, 255), (196, 44, 40, 255), (181, 35, 32, 255), (170, 34, 32, 255), (170, 43, 46, 255), (213, 78, 71, 255), (158, 33, 34, 255)
    yd = lambda x: round(19 - (x - 16) * 0.55)          # 지붕(둥근 머리)과 앞판 경계
    yb = lambda x: round(44 - (x - 16) * 0.33)          # 몸통 아래 가장자리
    keep_dome = {(222, 74, 66), (196, 44, 40), (187, 48, 46)}
    for x in range(16, 30):
        for y in range(3, yb(x) + 1):
            c = p[x, y]
            if not c[3] or L(c) < 30: continue
            if y <= yd(x):
                if c[:3] not in keep_dome: p[x, y] = DOME
            elif y == yd(x) + 1: p[x, y] = SH
            elif y == yb(x): p[x, y] = EDGE
            else: p[x, y] = FACE
    # 지붕 아래 그늘 한 줄 위에 밝은 테
    for x in range(16, 30):
        p[x, yd(x)] = LIT if x < 29 else DOME
    # 가운데 보강 띠(뒤판 이음매)와 양끝 리벳
    for x in range(17, 29):
        y = round(30 - (x - 16) * 0.42)
        p[x, y] = LIT; p[x, y + 1] = LIP
    for x in (18, 27):
        y = round(30 - (x - 16) * 0.42)
        p[x, y - 3] = LIT; p[x, y - 2] = SH
        p[x, y + 4] = LIT; p[x, y + 5] = SH
    return im

# ───────────────────────── projector: 렌즈는 먼 쪽(안 보임), 오른쪽 면은 뒷면(통풍구·단자·전선) ─────────────────────────
def projector():
    im = load('lv-projector'); p = im.load(); w, h = im.size
    TOP, RIM, EDGE, BASE, SLOT, DARK, CAB = (165, 162, 162, 255), (153, 161, 164, 255), (136, 145, 147, 255), (120, 126, 128, 255), (82, 86, 89, 255), (5, 5, 5, 255), (58, 59, 59, 255)
    yt = lambda x: round(18 - (x - 20) * 0.4)           # 윗면/오른쪽 면 경계
    yb = lambda x: 21 if x <= 24 else 20                # 오른쪽 면 아래
    # 렌즈 갓(윗면 오른쪽 앞) 지우기 → 윗면
    for x in range(20, 27):
        for y in range(13, yt(x)):
            if p[x, y][3] and (L(p[x, y]) >= 30 or y >= 14 and x <= 25): p[x, y] = TOP
    # 오른쪽 면 = 본체 뒷면
    VENT = (58, 62, 66, 255)
    for x in range(20, 27):
        for y in range(yt(x), yb(x) + 1):
            d = y - yt(x)
            if d == 0: c = RIM
            elif y == yb(x): c = EDGE
            elif d == 1 and 21 <= x <= 24: c = VENT      # 통풍 틈
            else: c = BASE
            p[x, y] = c
    p[24, yt(24) + 2] = DARK; p[25, yt(25) + 2] = DARK       # 전원 단자
    # 오른쪽 끝 외곽선 다시
    for (x, y) in [(26, 13), (27, 14), (27, 15), (27, 16)]:
        p[x, y] = (2, 2, 4, 255)
    p[26, 14] = RIM; p[26, 15] = RIM
    # 전선: 단자에서 수레 윗판 위로 나와 앞 가장자리 너머로 늘어져 아래 칸에 놓임
    for (x, y) in [(25, 19), (25, 20), (25, 21), (26, 22), (26, 23), (26, 24), (26, 25), (26, 26), (26, 27), (26, 28), (26, 29),
                   (26, 30), (26, 31), (26, 32), (27, 33), (28, 34)]:
        p[x, y] = CAB
    return im

# ───────────────────────── 작은 아이소 렌더러: 모양(거리함수)을 앞모습과 같은 카메라로 1배 점으로 찍기 ─────────────────────────
# 화면 x = cx + u - v,  y = cy + (u + v)/2 - z   (u: 오른쪽 아래 축, v: 왼쪽 아래 축, z: 위)
def sd_box(p, lo, hi, r=0.0):
    q = []
    for i in range(3):
        c = (lo[i] + hi[i]) / 2; e = (hi[i] - lo[i]) / 2 - r
        q.append(abs(p[i] - c) - e)
    out = math.sqrt(sum(max(a, 0) ** 2 for a in q))
    return out + min(max(q), 0) - r

def sd_cyl_u(p, v0, z0, rad, u0, u1):          # u축 방향 원기둥(둥근 팔걸이 등)
    d = math.hypot(p[1] - v0, p[2] - z0) - rad
    e = max(u0 - p[0], p[0] - u1)
    return max(d, e) if not (d > 0 and e > 0) else math.hypot(d, e)

def sd_cyl_v(p, u0, z0, rad, v0, v1):
    d = math.hypot(p[0] - u0, p[2] - z0) - rad
    e = max(v0 - p[1], p[1] - v1)
    return max(d, e) if not (d > 0 and e > 0) else math.hypot(d, e)

def sd_cyl_z(p, cu, cv, rad, z0, z1):
    d = math.hypot(p[0] - cu, p[1] - cv) - rad
    e = max(z0 - p[2], p[2] - z1)
    return max(d, e) if not (d > 0 and e > 0) else math.hypot(d, e)

def render(size, cx, cy, parts, light=(0.45, 0.05, 1.0), zmax=80, zmin=-2):
    """parts: [(sdf(p)->d, mat)], mat: dict(ramp=[어두움..밝음], detail=fn(p,n,idx)->idx 또는 색)
    반환: (그림, 깊이, 부품번호)"""
    w, h = size
    img = Image.new('RGBA', size, T); px = img.load()
    depth = [[None] * w for _ in range(h)]; pid = [[-1] * w for _ in range(h)]
    ln = math.sqrt(sum(a * a for a in light)); light = [a / ln for a in light]
    def scene(p):
        best, bi = 1e9, -1
        for i, (f, m) in enumerate(parts):
            d = f(p)
            if d < best: best, bi = d, i
        return best, bi
    for sy in range(h):
        for sx in range(w):
            X = sx + 0.5 - cx; Y = sy + 0.5 - cy
            z = zmax; hit = None
            while z > zmin:
                s = Y + z; p = ((2 * s + X) / 2, (2 * s - X) / 2, z)
                d, i = scene(p)
                if d < 0.02: hit = (p, i); break
                z -= max(d / 1.732, 0.02)
            if not hit: continue
            p, i = hit
            e = 0.05
            n = [scene((p[0] + e, p[1], p[2]))[0] - scene((p[0] - e, p[1], p[2]))[0],
                 scene((p[0], p[1] + e, p[2]))[0] - scene((p[0], p[1] - e, p[2]))[0],
                 scene((p[0], p[1], p[2] + e))[0] - scene((p[0], p[1], p[2] - e))[0]]
            nl = math.sqrt(sum(a * a for a in n)) or 1; n = [a / nl for a in n]
            m = parts[i][1]; ramp = m['ramp']
            lam = max(0.0, sum(n[k] * light[k] for k in range(3)))
            s = m.get('amb', 0.25) + (1 - m.get('amb', 0.25)) * lam
            idx = max(0, min(len(ramp) - 1, int(s * len(ramp))))
            col = ramp[idx]
            if 'detail' in m:
                r = m['detail'](p, n, idx)
                if r is not None:
                    col = ramp[max(0, min(len(ramp) - 1, r))] if isinstance(r, int) else r
            px[sx, sy] = col if len(col) == 4 else col + (255,)
            depth[sy][sx] = p[0] + p[1] + p[2]; pid[sy][sx] = i
    return img, depth, pid

def inner_lines(img, depth, pid, jump=3.0, same_part=False, col=None):
    """가까운 부품 뒤로 꺾여 들어가는 경계(깊이 차 큰 곳)에 어두운 선."""
    px = img.load(); w, h = img.size; marks = []
    for y in range(h):
        for x in range(w):
            if depth[y][x] is None: continue
            for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= u < w and 0 <= v < h and depth[v][u] is not None:
                    if depth[v][u] - depth[y][x] > jump and (same_part or pid[v][u] != pid[y][x] or True):
                        marks.append((x, y)); break
    for x, y in marks:
        c = px[x, y]; px[x, y] = col or ol(c)
    return img

def fill_holes(img, col=(65, 66, 66, 255), gap=3, ok=lambda x, y: True):
    """좌우·위아래가 모두 막힌 작은 투명 구멍을 그림자색으로."""
    p = img.load(); w, h = img.size
    for _ in range(2):
        todo = []
        for y in range(h):
            for x in range(w):
                if p[x, y][3] or not ok(x, y): continue
                def hit(dx, dy):
                    return any(0 <= x + dx * k < w and 0 <= y + dy * k < h and p[x + dx * k, y + dy * k][3] for k in range(1, gap + 1))
                if hit(1, 0) and hit(-1, 0) and hit(0, 1) and hit(0, -1): todo.append((x, y))
        for x, y in todo: p[x, y] = col
    return img

def under(base, top):
    """top 아래에 base(앞모습 그림자 등) 깔기"""
    out = base.copy(); out.alpha_composite(top); return out

def shadow_of(n, floor=None, col=(65, 66, 66, 255)):
    """앞모습 그림자 점. floor(x,y)가 참인 곳(먼 바닥선 앞)은 앞모습 물건이 가리던 바닥도 그림자로 채움."""
    f = load(n); o = Image.new('RGBA', f.size, T); a, b = f.load(), o.load()
    for y in range(f.height):
        for x in range(f.width):
            if is_shadow(a[x, y]): b[x, y] = a[x, y]
            elif floor and a[x, y][3] and floor(x, y): b[x, y] = col
    return o

# ───────────────────────── reading chair: 등받이 뒤판이 오른쪽 아래(가까운 쪽)로, 팔걸이 바깥 옆면 ─────────────────────────
LEATHER = [(37, 18, 12), (46, 20, 15), (51, 31, 22), (60, 36, 30), (74, 41, 34), (90, 54, 42), (101, 61, 50), (120, 75, 60), (129, 83, 67)]
def reading_chair():
    D, W = 16, 20
    leg = {'ramp': [(20, 8, 5), (28, 11, 8), (46, 20, 15), (58, 29, 20)]}
    def back_detail(p, n, idx):
        if n[0] > 0.8 and 2.5 < p[1] < 17.5:
            if abs(p[2] - 12.6) < 0.5: return idx - 3           # 등판 아래 이음 줄(파이핑)
            if abs(p[2] - 11.6) < 0.5: return idx + 1
            if 13 < p[2] < 30 and (abs(p[1] - 5.2) < 0.5 or abs(p[1] - 14.8) < 0.5): return idx - 1   # 세로 박음질
        return None
    def arm_detail(p, n, idx):
        if n[1] > 0.8 and abs(p[2] - 12.6) < 0.5: return idx - 2   # 옆판 이음 줄
        return None
    lea = {'ramp': LEATHER, 'amb': 0.3}
    lea_b = {'ramp': LEATHER, 'amb': 0.3, 'detail': back_detail}
    lea_a = {'ramp': LEATHER, 'amb': 0.3, 'detail': arm_detail}
    parts = [
        (lambda p: sd_box(p, (0.5, 0.5, 2), (15.5, 19.5, 13), 1.5), lea_a),                   # 아래 몸통
        (lambda p: sd_box(p, (0.5, 4.5, 10), (12, 15.5, 17), 1.5), lea),                      # 앉는 쿠션
        (lambda p: min(sd_box(p, (0, 0.5, 2), (12.5, 4.5, 19), 1.2),
                       sd_cyl_u(p, 2.3, 19.5, 3.0, 0, 12.5)), lea_a),                          # 팔걸이(먼 쪽, 둥글게 말린 윗부분)
        (lambda p: min(sd_box(p, (0, 15.5, 2), (12.5, 19.5, 19), 1.2),
                       sd_cyl_u(p, 17.7, 19.5, 3.0, 0, 12.5)), lea_a),                         # 팔걸이(가까운 쪽)
        (lambda p: min(sd_box(p, (11, 0.3, 2), (16, 19.7, 33), 2.5),
                       sd_cyl_u(p, 10, 28.4, 9.6, 11.6, 15.4) - 0.4 if p[2] > 28 else 1e9), lea_b),  # 등받이(둥근 머리)
    ]
    for (u0, v0) in ((1, 1), (13.5, 1), (1, 17.5), (13.5, 17.5)):
        parts.append(((lambda u0, v0: lambda p: sd_box(p, (u0, v0, -1.2), (u0 + 1.6, v0 + 1.6, 3), 0.3))(u0, v0), leg))
    img, dep, pid = render((36, 64), 18.5, 39, parts, light=(0.3, 0.1, 1.0))
    inner_lines(img, dep, pid, 4.0)
    img = ao.outline(img)
    return under(shadow_of('lv-reading-chair'), img)

# ───────────────────────── hall seats: 등받이 4개의 뒤판(위 빨간 천, 아래 검은 덮개)이 가까운 쪽으로 ─────────────────────────
RED = [(43, 3, 15), (68, 3, 21), (77, 2, 23), (87, 6, 27), (99, 3, 27), (108, 5, 30), (121, 1, 31), (134, 6, 35), (144, 15, 42), (162, 18, 47), (173, 20, 50)]
DARKG = [(19, 14, 21), (34, 31, 38), (38, 37, 41), (44, 42, 49), (55, 53, 58), (70, 71, 76)]
def hall_seats():
    S, D = 18.0, 12.5
    light = (0.2, 0.5, 1.0)
    def back_detail(p, n, idx):
        if n[1] > 0.75:                       # 등받이 뒤판(+V 면)
            if p[2] < 16.5: return DARKG[min(5, max(0, idx - 4))]        # 아래 검은 덮개
            if p[2] < 17.5: return idx + 2                               # 덮개 윗 테 반짝
        return None
    red_b = {'ramp': RED, 'amb': 0.3, 'detail': back_detail}
    red = {'ramp': RED, 'amb': 0.3}
    dk = {'ramp': DARKG, 'amb': 0.3}
    parts = []
    # 앉는 쿠션(등받이 뒤에 숨음)
    for i in range(4):
        u0 = i * S
        parts.append(((lambda u0: lambda p: sd_box(p, (u0 + 1.5, 1.0, 10), (u0 + S - 1.5, 9.0, 13.5), 1.2))(u0), red))
    # 등받이: 가까운 쪽(v 8.5~11.5), 둥근 머리
    for i in range(4):
        u0 = i * S
        def f(p, u0=u0):
            c = u0 + S / 2
            body = sd_box(p, (u0 + 0.9, 8.6, 9), (u0 + S - 0.9, 11.6, 34), 1.2)
            if p[2] > 22:      # 머리는 앞모습 등받이와 같은 아치
                cap = sd_cyl_v(p, c, 23.6, 9.4, 8.6, 11.6)
                body = max(body, cap)
            return body
        parts.append((f, red_b))
    # 팔걸이·받침 다리(경계마다), 양 끝은 판
    for k in range(5):
        u = k * S
        end = k in (0, 4)
        th = 1.6 if end else 1.0
        parts.append(((lambda u, th: lambda p: sd_box(p, (u - th, 1.0, 0), (u + th, 10.5, 12), 0.4))(u, th), dk))     # 받침
        parts.append(((lambda u: lambda p: sd_box(p, (u - 1.6, 0.5, 12), (u + 1.6, 10.8, 16.5), 1.0))(u), dk))        # 팔걸이
    img, dep, pid = render((104, 84), 22, 35, parts, light=light, zmax=60)
    inner_lines(img, dep, pid, 4.0)
    img = ao.outline(img)
    out = under(shadow_of('lv-hall-seats', floor=lambda x, y: y > 35 + (x - 22) / 2 + 2), img)
    return fill_holes(out, ok=lambda x, y: y > 35 + (x - 22) / 2 + 1)

# ───────────────────────── lounge sofa(ㄱ자 소파): 꺾인 곳이 가까운 쪽으로 → 등받이 뒤판 두 장이 V자 ─────────────────────────
NAVY = [(13, 17, 34), (21, 25, 39), (27, 32, 52), (30, 36, 62), (37, 44, 67), (40, 48, 77), (45, 56, 87), (56, 70, 104), (61, 77, 106), (66, 82, 119)]
def lounge_sofa():
    UA, VB, d = 34.0, 36.0, 11.0          # u 날개 길이, v 날개 길이, 깊이
    BT, ZB, ZS, ZA = 3.2, 20.0, 9.5, 15.0   # 등받이 두께·높이, 앉는 높이, 팔걸이 높이
    light = (0.25, 0.35, 1.0)
    def seams(p, n, idx):
        # 등받이 뒤판: 모듈 이음(세로선), 아래 걸레받이 띠
        if n[1] > 0.75 and p[1] > VB - BT - 0.3:
            if p[2] < 2.6: return idx - 2
            if any(abs(p[0] - s) < 0.45 for s in (11.5, 23.0)): return idx - 2
        if n[0] > 0.75 and p[0] > UA - BT - 0.3:
            if p[2] < 2.6: return idx - 2
            if any(abs(p[1] - s) < 0.45 for s in (12.5, 24.5)): return idx - 2
        return None
    fab = {'ramp': NAVY, 'amb': 0.3, 'detail': seams}
    leg = {'ramp': [(55, 47, 48), (80, 68, 67), (97, 66, 51), (97, 82, 79)]}
    parts = [
        # u 날개(왼쪽 아래 가장자리): 앉는 부분 + 등받이 + 끝 팔걸이
        (lambda p: sd_box(p, (0.3, VB - d, 1.5), (UA, VB - BT + 0.5, ZS), 1.2), fab),
        (lambda p: sd_box(p, (0.3, VB - BT, 1.5), (UA, VB, ZB), 1.3), fab),
        (lambda p: sd_box(p, (0.0, VB - d, 1.5), (3.6, VB, ZA), 1.3), fab),
        # v 날개(오른쪽 아래 가장자리)
        (lambda p: sd_box(p, (UA - d, 0.3, 1.5), (UA - BT + 0.5, VB, ZS), 1.2), fab),
        (lambda p: sd_box(p, (UA - BT, 0.3, 1.5), (UA, VB, ZB), 1.3), fab),
        (lambda p: sd_box(p, (UA - d, 0.0, 1.5), (UA, 3.6, ZA), 1.3), fab),
    ]
    for (u0, v0) in ((0.8, VB - 1.8), (UA - 1.8, VB - 1.8), (UA - 1.8, 0.8), (16.5, VB - 1.8), (UA - 1.8, 17.5)):
        parts.append(((lambda u0, v0: lambda p: sd_box(p, (u0, v0, -1.0), (u0 + 1.4, v0 + 1.4, 2.0), 0.2))(u0, v0), leg))
    img, dep, pid = render((84, 72), 44, 21.5, parts, light=light, zmax=40)
    inner_lines(img, dep, pid, 4.0)
    img = ao.outline(img)
    # 바닥 그림자: 꺾인 곳이 앞으로 왔으니 앞모습 그림자 대신 새 바닥 자리 기준(앞모습처럼 왼쪽 아래로 조금), 맨 아래 줄은 앞모습과 같게
    sh = Image.new('RGBA', img.size, T)
    S2 = lambda u, v: (44 + u - v - 3, 21.5 + (u + v) / 2 + 1)
    poly(sh, [S2(0, VB - d), S2(UA, VB - d), S2(UA, VB), S2(0, VB)], (65, 66, 66, 255))
    poly(sh, [S2(UA - d, 0), S2(UA, 0), S2(UA, VB), S2(UA - d, VB)], (65, 66, 66, 255))
    sp = sh.load()
    for y in range(57, 72):
        for x in range(84): sp[x, y] = T
    return under(sh, img)

# ───────────────────────── sleep pod: 유리(문·창)는 먼 쪽으로 → 가까운 두 면은 흰 껍데기(이음선·통풍구) ─────────────────────────
def inpaint_cols(im, mask, pal, ok=lambda c: True):
    """mask 점을 같은 열 위·아래의 가장 가까운 남은 점 밝기로 이어 칠하고 pal 안의 가장 가까운 색으로."""
    p = im.load(); w, h = im.size
    src = im.copy(); s = src.load()
    for (x, y) in mask:
        up = next((s[x, yy] for yy in range(y - 1, -1, -1) if (x, yy) not in mask and s[x, yy][3] and L(s[x, yy]) > 60 and ok(s[x, yy])), None)
        dn = next((s[x, yy] for yy in range(y + 1, h) if (x, yy) not in mask and s[x, yy][3] and L(s[x, yy]) > 60 and ok(s[x, yy])), None)
        yu = next((yy for yy in range(y - 1, -1, -1) if (x, yy) not in mask and s[x, yy][3] and L(s[x, yy]) > 60 and ok(s[x, yy])), None)
        yd = next((yy for yy in range(y + 1, h) if (x, yy) not in mask and s[x, yy][3] and L(s[x, yy]) > 60 and ok(s[x, yy])), None)
        if up and dn:
            t = (y - yu) / (yd - yu); tgt = L(up) * (1 - t) + L(dn) * t
        else:
            tgt = L(up or dn)
        p[x, y] = min(pal, key=lambda c: abs(L(c) - tgt))
    return im

def inpaint_smooth(im, mask, pal, iters=400, bright=60):
    """mask 점 밝기를 둘레 점(외곽선 제외)에서 고르게 번지게(라플라스) 채우고 pal 밝기 단계로."""
    p = im.load(); w, h = im.size
    val = {}
    for (x, y) in mask: val[(x, y)] = None
    def fixed(x, y):
        if (x, y) in mask or not (0 <= x < w and 0 <= y < h): return None
        c = p[x, y]
        return L(c) if c[3] and L(c) > bright else None
    init = []
    for q in mask:
        x, y = q
        nb = [fixed(u, v) for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))]
        nb = [a for a in nb if a is not None]
        val[q] = sum(nb) / len(nb) if nb else 180.0
    for _ in range(iters):
        nv = {}
        for (x, y) in mask:
            acc = []
            for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if (u, v) in mask: acc.append(val[(u, v)])
                else:
                    f = fixed(u, v)
                    if f is not None: acc.append(f)
            nv[(x, y)] = sum(acc) / len(acc) if acc else val[(x, y)]
        val = nv
    for q, a in val.items():
        p[q] = min(pal, key=lambda c: abs(L(c) - a)) + (255,)
    return im

def sleep_pod():
    im = load('lv-sleep-pod'); p = im.load(); w, h = im.size
    glass = {(39, 62, 76), (113, 176, 172), (73, 113, 120), (31, 53, 84), (140, 235, 249), (118, 147, 151), (126, 217, 241),
             (46, 82, 112), (135, 183, 210), (16, 45, 53), (192, 228, 244), (77, 90, 98), (17, 19, 25), (217, 220, 210),
             (159, 201, 81), (134, 178, 69), (36, 59, 54), (79, 84, 103), (55, 61, 79), (4, 11, 7)}
    SHELL = [(237, 240, 242), (224, 230, 237), (211, 221, 226), (202, 213, 218), (193, 202, 205), (179, 189, 196), (171, 179, 181), (149, 160, 167), (151, 163, 180)]
    def opaque(x, y): return 0 <= x < w and 0 <= y < h and p[x, y][3] > 0
    def edge(x, y): return any(not opaque(u, v) for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    mask = set()
    for y in range(h):
        for x in range(w):
            c = p[x, y]
            if c[3] and c[:3] in glass and y < 48 and not edge(x, y): mask.add((x, y))
    # 유리 테두리(검은 선·흰 테)도 껍데기로
    for _ in range(2):
        add = set()
        for (x, y) in mask:
            for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1), (x + 1, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1)):
                if (u, v) in mask or not opaque(u, v) or edge(u, v) or v >= 48: continue
                c = p[u, v]
                if L(c) < 30 or c[:3] in {(249, 250, 250)}: add.add((u, v))
        mask |= add
    inpaint_smooth(im, mask, SHELL)
    # 긴 옆면(오른쪽) 다시 칠하기: 어깨 밝은 띠 → 몸통 → 아래 그늘, 가운데 이음 띠, 통풍구
    C7, C8, CB, CD, CC, CA, C4 = (224, 230, 237, 255), (193, 202, 205, 255), (179, 189, 196, 255), (149, 160, 167, 255), (120, 132, 146, 255), (131, 139, 159, 255), (237, 240, 242, 255)
    xc = lambda y: 28 - (y - 22) * 11 / 26          # 끝면/옆면 모서리
    yr = lambda x: 22 - (x - 28) * 0.53             # 지붕/옆면 경계
    yp = lambda x: 49 - (x - 18) * 0.5              # 아래 받침 윗선
    for x in range(17, 45):
        for y in range(8, 52):
            if x <= xc(y) + 0.5 or y <= yr(x) or y > yp(x) or not opaque(x, y) or edge(x, y): continue
            d = y - yr(x); e = yp(x) - y
            c = C7 if d < 2.5 else C8 if d < 4.5 else CD if e < 1.5 else CB
            p[x, y] = c
    # 아래 받침(치마): 밝은 회색 → 짙은 회색, 외곽선 바로 위는 가장 짙게
    CS1, CS2, CS3 = (171, 179, 181, 255), (120, 132, 146, 255), (108, 121, 138, 255)
    for x in range(int(xc(50)) + 1, 45):
        ys = [y for y in range(h) if opaque(x, y)]
        bot = max(ys)
        for y in range(int(yp(x)) + 1, bot):
            if x <= xc(y) + 0.5 or edge(x, y): continue
            k = bot - y
            p[x, y] = CS3 if k == 1 else CS2 if k <= 3 else CS1
    for x in range(int(xc(36)) + 2, 44):           # 가운데 이음 띠
        y = round(yr(x) + (yp(x) - yr(x)) * 0.55)
        if opaque(x, y) and not edge(x, y): p[x, y] = CC
        if opaque(x, y + 1) and not edge(x, y + 1): p[x, y + 1] = C7
    for k in range(3):                              # 통풍구(비스듬한 틈 3줄)
        for x in range(35, 40):
            y = round(yr(x) + 7 + k * 2 + (x - 35) * 0.0)
            p[x, y] = CA
    # 끝면(왼쪽) 통풍구와 초록 불 지우기
    green = {(159, 201, 81), (134, 178, 69), (36, 59, 54)}
    for y in range(h):
        for x in range(w):
            if p[x, y][3] and p[x, y][:3] in green: p[x, y] = (171, 179, 181, 255)
    # 끝면(왼쪽, 머리 쪽) 다시 칠하기: 위는 밝게, 아래로 조금씩 회색
    C2, C3 = (211, 221, 226, 255), (202, 213, 218, 255)
    yl = lambda x: 22 - (28 - x) * 0.53             # 지붕/끝면 경계
    yq = lambda x: 45 + (x - 2) * 0.5               # 끝면 아래 받침 윗선
    for x in range(1, 28):
        col = [y for y in range(h) if opaque(x, y)]
        if not col: continue
        top = min(col)
        for y in range(top, h):
            if not opaque(x, y) or edge(x, y) or x > xc(y) - 0.5 or y <= yl(x) or y >= yq(x): continue
            d = y - max(top, yl(x)); e = yq(x) - y
            p[x, y] = C7 if d < 2 else C2 if e > 12 else C3 if e > 3 else C8
    # 모서리 선: 끝면/옆면 사이 둥근 모서리(밝은 줄), 지붕 경계(회색 줄)
    for y in range(22, 48):
        x = round(xc(y))
        if opaque(x, y) and not edge(x, y): p[x, y] = C4
        if opaque(x + 1, y) and not edge(x + 1, y): p[x + 1, y] = CD
    for x in range(14, 29):
        y = round(yl(x))
        if opaque(x, y) and not edge(x, y): p[x, y] = CA
    for x in range(29, 46):
        y = round(yr(x))
        if opaque(x, y) and not edge(x, y): p[x, y] = CA
    for k in range(3):                              # 통풍구
        for i in range(6):
            x, y = 5 + i, 28 + k * 3 + round(i * 0.5)
            p[x, y] = CA; p[x, y + 1] = C4
    return im

# ───────────────────────── salad bar: 긴 면 = 직원 쪽(열린 선반에 접시·그릇), 위 반찬 칸은 가운데 기준 반대편 ─────────────────────────
def salad_bar():
    im = load('lv-salad-bar'); p = im.load(); w, h = im.size
    wood = {(129, 79, 53), (119, 78, 51), (117, 79, 67), (172, 114, 74), (112, 66, 46), (160, 110, 72), (88, 57, 60), (70, 59, 67), (145, 104, 74)}
    def food(c): return c[3] and c[:3] not in wood and (max(c[:3]) - min(c[:3]) > 28)
    boxes = {'A': (12, 28, 24, 38), 'B': (18, 22, 28, 29), 'C': (23, 25, 34, 32), 'D': (28, 18, 37, 24), 'E': (34, 21, 45, 28)}
    def pix(k):
        x0, y0, x1, y1 = boxes[k]
        return [(x, y) for y in range(y0, y1) for x in range(x0, x1) if food(p[x, y])]
    def pal(k): return sorted(set(p[q][:3] for q in pix(k)), key=L)
    pals = {k: pal(k) for k in boxes}
    own, seen = {}, set()
    for k in ('C', 'A', 'E', 'B', 'D'):
        own[k] = [q for q in pix(k) if q not in seen]; seen |= set(own[k])
    pals = {k: sorted(set(p[q][:3] for q in own[k]), key=L) for k in boxes}
    orig = {q: p[q][:3] for k in own for q in own[k]}
    def recolor(k, src):
        a, b = pals[k], pals[src]
        m = {c: b[round(i * (len(b) - 1) / max(1, len(a) - 1))] for i, c in enumerate(a)}
        for q in own[k]: p[q] = m[orig[q]] + (255,)
    for k, src in (('A', 'E'), ('E', 'A'), ('B', 'D'), ('D', 'B')):
        recolor(k, src)
    # 긴 오른쪽 면 → 직원 쪽: 위 가로대 / 열린 선반 두 칸(가운데 칸막이·가운데 선반) / 아래 가로대
    RAIL, RAIL2, DARK, DARK2, SHELF, PLATE, PLATE2, PLATE3 = (160, 110, 72, 255), (112, 66, 46, 255), (53, 36, 34, 255), (70, 59, 67, 255), (172, 114, 74, 255), (237, 240, 242, 255), (202, 213, 218, 255), (149, 160, 167, 255)
    TOPW = (129, 79, 53, 255)
    yt = lambda x: min(44, 43 - (x - 22) // 2)                     # 윗판 아래 경계선(어두운 줄) 행
    kick = {}
    for x in range(18, 47):                                        # 아래 철판(걸레받이) 시작 행
        kick[x] = next(y for y in range(yt(x) + 1, h) if p[x, y][:3] in ((88, 57, 60), (70, 59, 67), (146, 147, 155)))
    yb = lambda x: kick[x] - 1
    for x in range(18, 47):
        top, bot = yt(x) + 1, yb(x)
        for y in range(top, bot + 1):
            if not p[x, y][3] or L(p[x, y]) < 20: continue
            k = y - top
            if k <= 1: c = TOPW                                                            # 윗판 밑 띠(앞모습과 같은 짙은 나무)
            elif x in (18, 19, 33, 34, 45, 46): c = RAIL if x in (18, 33, 45) else RAIL2   # 기둥(양끝·가운데)
            elif y == bot: c = RAIL2
            elif k == 2: c = DARK                                                          # 띠 아래 그늘
            else: c = DARK2
            p[x, y] = c
    # 칸마다 접시 더미(아래가 그늘진 흰 원반 쌓음)와 그릇 하나
    def plates(x0, x1, n):
        for x in range(x0, x1 + 1):
            bot = yb(x) - 1
            hh = n - (1 if x in (x0, x1) else 0)
            for j in range(hh):
                y = bot - j
                p[x, y] = PLATE if j == hh - 1 else PLATE3 if j % 2 == 0 else PLATE2      # 접시 사이 회색 줄
    plates(22, 27, 4); plates(29, 31, 3)
    plates(36, 41, 4); plates(43, 44, 3)
    return im

# ───────────────────────── reception: 직원 쪽(안쪽) — 높은 날개는 왼쪽, 모니터 화면이 보이고, 책상 아래 무릎 자리·선반 ─────────────────────────
def reception():
    from PIL import ImageOps
    im = ImageOps.mirror(load('lv-reception')); p = im.load(); w, h = im.size
    C2, C5, C6, C7, CL, CS, CH = (222, 225, 232, 255), (202, 204, 216, 255), (182, 188, 202, 255), (212, 215, 224, 255), (249, 250, 250, 255), (152, 161, 176, 255), (169, 174, 190, 255)
    D8, DB, DD, DI, DK, DP, DQ, DR, OUTL = (59, 55, 61, 255), (61, 62, 76, 255), (52, 54, 66, 255), (61, 65, 72, 255), (40, 50, 58, 255), (72, 73, 84, 255), (101, 104, 117, 255), (76, 84, 95, 255), (2, 2, 4, 255)
    ORA = (241, 119, 42, 255)
    # 1) 로고(주황) 지우기 → 판 색
    for y in range(h):
        for x in range(w):
            c = p[x, y]
            if c[3] and c[0] > 200 and c[2] < 120: p[x, y] = C2
            elif c[3] and c[:3] == (237, 225, 224): p[x, y] = C2
    # 2) 모니터: 뒷면 → 화면(검은 테 + 어두운 화면 + 비스듬한 반사)
    for y in range(22, 29):
        for x in range(30, 44):
            if not p[x, y][3]: continue
            if y == 22 or y == 28 or x in (30, 43): c = DK
            else:
                c = DI
                if (x - 31) + (y - 23) in (2, 3): c = DR       # 반사 줄
                if (x - 31) + (y - 23) == 3 and y < 25: c = DQ
            p[x, y] = c
    # 3) 앞쪽(가까운) 둥근 판 = 안쪽 면: 윗판 아래 안벽 → 낮은 업무용 책상판 → 그 아래 무릎 자리·서랍장(열린 칸)
    src = ImageOps.mirror(load('lv-reception')).load()
    ytop = {}
    for x in range(20, 61):
        ys = [y for y in range(26, 37) if src[x, y][:3] == (249, 250, 250)]
        if ys: ytop[x] = max(ys)
        elif x == 22: ytop[x] = 33
        elif x >= 46: ytop[x] = round(35 - (x - 45) * 0.38)   # 오른쪽 돌아 나가는 부분 윗선
    plinth = {(107, 112, 114), (120, 126, 128), (101, 104, 117), (61, 65, 72), (2, 2, 4), (5, 5, 5), (0, 0, 0), (61, 62, 76), (52, 54, 66)}
    for x, yt in ytop.items():
        yb = next(y for y in range(yt + 3, h) if src[x, y][:3] in plinth) - 1
        side = x >= 50                       # 오른쪽으로 돌아 나가는 부분은 한 단계 어둡게
        for y in range(yt + 1, yb + 1):
            if not p[x, y][3]: continue
            k = y - yt
            if k == 1: c = CS
            elif k <= 3: c = CS if side else CH
            elif k == 4: c = C7 if side else CL
            elif k == 5: c = C6 if side else C5
            elif k == 6: c = DP if 30 <= x <= 43 else CS
            else:
                if 31 <= x <= 42:                       # 무릎 자리
                    c = DD if k == 7 else DP if x in (31, 42) else DB
                elif 23 <= x <= 28:                     # 왼쪽 서랍장 자리: 열린 칸
                    c = DD if k == 7 else DB
                else:
                    c = C6 if side or x in (30, 43, 44) else C2
                    if x in (22, 29) or x == 51: c = CS                # 판 이음

            p[x, y] = c
    # 열린 칸 서류철
    for x, c in [(24, ORA), (25, ORA), (27, CH)]:
        yt = ytop[x]; yb = next(y for y in range(yt + 3, h) if src[x, y][:3] in plinth) - 1
        for y in range(yt + 9, yb + 1): p[x, y] = c
    return im

ITEMS = {
    'lv-hall-seats': hall_seats,
    'lv-kettle-shelf': kettle_shelf,
    'lv-lounge-sofa': lounge_sofa,
    'lv-mailbox': mailbox,
    'lv-projector': projector,
    'lv-reading-chair': reading_chair,
    'lv-reception': reception,
    'lv-salad-bar': salad_bar,
    'lv-sleep-pod': sleep_pod,
    'lv-studio-sofa': studio_sofa,
}

def tidy(im):
    """마무리: 사방이 막힌 1점 구멍은 이웃 색(그림자 우선)으로, 사방이 빈 외톨이 점은 지움."""
    p = im.load(); w, h = im.size
    for y in range(h):
        for x in range(w):
            nb = [p[u, v] for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= u < w and 0 <= v < h]
            ops = [c for c in nb if c[3]]
            if not p[x, y][3] and len(ops) == 4:
                sh = [c for c in ops if is_shadow(c)]
                p[x, y] = sh[0] if sh else Counter(ops).most_common(1)[0][0]
            elif p[x, y][3] and not ops:
                p[x, y] = T
    return im

def compare(names):
    s = 4; pad = 10; rows = []
    for n in names:
        f = load(n); bk = Image.open(OUT + n + '-ne.png').convert('RGBA')
        rows.append((n, f, bk))
    W = max(f.width * s * 2 + pad * 3 for _, f, _ in rows) + 160
    H = sum(f.height * s + pad * 2 for _, f, _ in rows)
    c = Image.new('RGBA', (W, H), (205, 205, 210, 255)); d = ImageDraw.Draw(c); y = 0
    for n, f, bk in rows:
        d.text((pad, y + pad), n, fill=(0, 0, 0, 255))
        c.alpha_composite(f.resize((f.width * s, f.height * s), Image.NEAREST), (150, y + pad))
        c.alpha_composite(bk.resize((bk.width * s, bk.height * s), Image.NEAREST), (150 + f.width * s + pad * 2, y + pad))
        y += f.height * s + pad * 2
    c.save(OUT + 'compare.png')

if __name__ == '__main__':
    import sys
    want = sys.argv[1:] or list(ITEMS)
    for n in want:
        im = tidy(ITEMS[n]())
        f = load(n)
        assert im.size == f.size
        im.save(OUT + n + '-ne.png')
        print(n, im.size, 'lowest front', lowest(f), 'back', lowest(im))
    done = [n for n in ITEMS if os.path.exists(OUT + n + '-ne.png')]
    compare(done)
