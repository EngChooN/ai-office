# back72 batch2 — 자리 책상 4종의 반대편(-ne) 그림
# S(앱 *-back.png, 직원이 ↖에 앉아 ↘를 봄, 모니터 뒤판이 보임)를 180° 돌린 모습:
#   - 바닥 윤곽·몸통 실루엣·빛 방향은 S 그대로(맨 아래 줄 동일)
#   - S의 모니터 뒤판을 지우고 그 자리 상판은 같은 깊이 줄(↗ 방향)의 상판 점으로 메움
#   - 모니터는 상판 중심 기준 점대칭 자리로 옮겨 화면 앞면으로 다시 그림 + 키보드·마우스
#   - ↘ 긴 면(직원 쪽): 서랍 칸 + 다리 공간(어두운 안쪽), 게이밍은 LED 색 양 끝 교체
import os
from PIL import Image, ImageDraw

O = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back72/batch2/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
T = (0, 0, 0, 0)
W, H = 52, 64


def load(n):
    return Image.open(O + n + '.png').convert('RGBA')


def rgb(*c):
    return (c[0], c[1], c[2], 255)


# ---------- 마스크·메우기 ----------

def mask_from_cols(cols):
    """cols: {x: [(y0, y1), ...]} (양 끝 포함) → 점 집합"""
    s = set()
    for x, rs in cols.items():
        for y0, y1 in rs:
            for y in range(y0, y1 + 1):
                s.add((x, y))
    return s


def mask_poly(pts):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon(pts, fill=255)
    p = m.load()
    return {(x, y) for y in range(H) for x in range(W) if p[x, y]}


def fill_top(out, S, hidden, in_top, ok=None, vertical=0):
    """hidden 점: 상판 안이면 같은 깊이 줄(↗ 방향 (2,-1))에서 가장 가까운 보이는 상판 점을 가져오고, 밖이면 투명.
    ok(색, x, y): 가져올 점 거르기. vertical>0이면 먼저 같은 열 위아래에서 찾음(금 상판의 세로 반사 줄 유지)"""
    sp = S.load(); op = out.load()

    def good(sx, sy, x, y):
        return 0 <= sx < W and 0 <= sy < H and (sx, sy) not in hidden and in_top(sx, sy) \
            and sp[sx, sy][3] == 255 and (ok is None or ok(sp[sx, sy], x, y))

    for (x, y) in hidden:
        if not in_top(x, y):
            op[x, y] = T
            continue
        got = None
        for k in range(1, vertical + 1):
            for sx, sy in ((x, y - k), (x, y + k)):
                if good(sx, sy, x, y):
                    got = sp[sx, sy]
                    break
            if got:
                break
        for k in range(1, 30):
            if got:
                break
            for sx, sy in ((x - 2 * k, y + k), (x + 2 * k, y - k)):
                if good(sx, sy, x, y):
                    got = sp[sx, sy]
                    break
        op[x, y] = got if got else T


# ---------- 그리기 도구 ----------

def put(im, x, y, c):
    if 0 <= x < W and 0 <= y < H:
        im.load()[x, y] = c


def monitor_rect(im, x0, y0, x1, y1, ol, bez, bez_hi, bez_lo, scr, chin=2, logo=None):
    """정면 사각 모니터(화면이 보는 사람 쪽). scr = (어두움, 중간, 밝음, 반사)"""
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            edge = x in (x0, x1) or y in (y0, y1)
            if edge:
                c = ol
            elif y >= y1 - chin:
                c = bez_lo
            elif y == y0 + 1 or x == x0 + 1:
                c = bez_hi
            elif x == x1 - 1:
                c = bez
            else:
                c = None
            if c:
                put(im, x, y, c)
    sx0, sx1, sy0, sy1 = x0 + 2, x1 - 2, y0 + 2, y1 - chin - 1
    paint_screen(im, [(x, y) for y in range(sy0, sy1 + 1) for x in range(sx0, sx1 + 1)], scr)
    if logo:
        put(im, (x0 + x1) // 2, y1 - 1, logo)


def para_cols(x0, x1, yb0, h, slope=-0.5):
    """↗ 방향 세운 판: 열마다 (x, 위, 아래)"""
    r = []
    for x in range(x0, x1 + 1):
        yb = round(yb0 + (x - x0) * slope + 1e-6)
        r.append((x, yb - h + 1, yb))
    return r


def monitor_para(im, x0, x1, yb0, h, ol, bez, bez_hi, bez_lo, scr, chin=2, top_trim=None):
    """↗ 방향으로 놓인 모니터의 화면 앞면(↘를 봄)"""
    cols = para_cols(x0, x1, yb0, h)
    pts = []
    for x, yt, yb in cols:
        for y in range(yt, yb + 1):
            if x in (x0, x1) or y in (yt, yb):
                put(im, x, y, ol)
            elif y >= yb - chin:
                put(im, x, y, bez_lo)
            elif y == yt + 1:
                put(im, x, y, top_trim or bez_hi)
            elif x == x0 + 1:
                put(im, x, y, bez_hi)
            elif x == x1 - 1:
                put(im, x, y, bez)
            else:
                pts.append((x, y))
    paint_screen(im, pts, scr)


def paint_screen(im, pts, scr):
    """화면: 위쪽 밝게 → 아래 어둡게, 왼쪽 위에서 비스듬한 반사 한 줄"""
    if not pts:
        return
    dark, mid, light, glare = scr
    ys = [p[1] for p in pts]; xs = [p[0] for p in pts]
    y0, y1 = min(ys), max(ys); x0 = min(xs)
    for x, y in pts:
        f = (y - y0) / max(1, y1 - y0)
        c = light if f < 0.25 else mid if f < 0.65 else dark
        d = (x - x0) + (y - y0)
        if d in (3, 4) and f < 0.8:
            c = glare
        put(im, x, y, c)


def keyboard(im, x0, yb0, n, ol, base, key, key2=None):
    """↗ 방향 납작한 키보드: 열마다 [뒤 테두리, 키 줄, 키 줄(엇갈림), 앞 테두리]"""
    for i in range(n):
        x = x0 + i
        yb = round(yb0 - i * 0.5 + 1e-6)
        if i in (0, n - 1):
            for y in range(yb - 2, yb + 1):
                put(im, x, y, ol)
        else:
            put(im, x, yb - 3, ol)
            put(im, x, yb - 2, key if i % 2 else base)
            put(im, x, yb - 1, (key2 or key) if i % 2 == 0 else base)
            put(im, x, yb, ol)


def mouse(im, x, y, ol, body, hi):
    for (dx, dy), c in {(0, -1): ol, (1, -1): ol, (-1, 0): ol, (0, 0): hi, (1, 0): body, (2, 0): ol,
                        (0, 1): ol, (1, 1): ol}.items():
        put(im, x + dx, y + dy, c)


def drawers(im, xs, base, hs, seam, seam_hi, knobs, knob, knob_sh=None):
    """서랍 앞판: base(x)=그 열의 바닥 줄, hs=칸 나눔 높이들, knobs=[(x, h)]"""
    for x in xs:
        for h in hs:
            y = round(base(x) - h)
            put(im, x, y, seam)
            if seam_hi:
                put(im, x, y + 1, seam_hi)
    for x, h in knobs:
        y = round(base(x) - h)
        put(im, x, y, knob)
        if knob_sh:
            put(im, x, y + 1, knob_sh)


# ---------- 공통 ----------

def lowest_rows(im):
    p = im.load(); r = []
    for x in range(W):
        ys = [y for y in range(H) if p[x, y][3] >= 128]
        r.append(max(ys) if ys else -1)
    return r


def recolor(im, pts, mp):
    p = im.load()
    for (x, y) in pts:
        c = p[x, y]
        if c[:3] in mp:
            p[x, y] = rgb(*mp[c[:3]])


# =========================================================
# 1) executive — 모니터 2대(정면 넓은 것 A + ↗ 세운 것 B), 양쪽 서랍 받침 + 가운데 오목한 칸
# =========================================================
EX_K = rgb(2, 2, 4)


def executive():
    S = load('desk-executive-back'); out = S.copy()
    warm = lambda c: c[0] - c[2] >= 18
    sp = S.load()
    hidden = set()
    poly_b = mask_poly([(29, 12), (39, 3), (42, 3), (42, 14), (41, 25), (29, 25)])
    for y in range(4, 25):
        for x in range(12, 42):
            if (x <= 30 and y >= 13) or (x >= 29 and (x, y) in poly_b):
                hidden.add((x, y))
    for y in range(25, 30):
        for x in range(12, 27):
            if sp[x, y][3] and not warm(sp[x, y]):
                hidden.add((x, y))
    for y in range(22, 26):
        for x in range(30, 42):
            if sp[x, y][3] and not warm(sp[x, y]):
                hidden.add((x, y))
    in_top = lambda x, y: y + x / 2 >= 27 and y >= x / 2 - 8 and y <= x / 2 + 28 and y <= 45 - x / 2
    fill_top(out, S, hidden, in_top, ok=lambda c, x, y: warm(c) or y + x / 2 < 28.5)

    K = EX_K
    scr = (rgb(24, 30, 46), rgb(34, 44, 66), rgb(48, 62, 90), rgb(84, 102, 134))
    # B'(왼쪽, ↗ 세운 판)과 A'(오른쪽 정면 넓은 판): S에서 A 왼쪽·B 오른쪽이던 것이 180° 돌아 자리 바뀜
    monitor_para(out, 12, 22, 21, 15, K, rgb(50, 50, 60), rgb(68, 70, 80), rgb(55, 58, 69), scr)
    monitor_rect(out, 22, 6, 40, 17, K, rgb(50, 50, 60), rgb(68, 70, 80), rgb(55, 58, 69), scr,
                 logo=rgb(107, 112, 114))
    for x, c in ((29, K), (30, rgb(55, 58, 69)), (31, rgb(55, 58, 69)), (32, rgb(36, 37, 37)), (33, K)):
        put(out, x, 18, c)
    for x in range(27, 36):
        put(out, x, 19, K if x in (27, 35) else rgb(79, 82, 92))
        put(out, x, 20, K)
    for x, c in ((16, K), (17, rgb(55, 58, 69)), (18, rgb(36, 37, 37)), (19, K)):
        put(out, x, 21, c)
    for x in range(14, 21):
        put(out, x, 22, K if x in (14, 20) else rgb(79, 82, 92))
        put(out, x, 23, K)
    keyboard(out, 20, 29, 12, K, rgb(36, 37, 37), rgb(107, 112, 114), rgb(90, 95, 97))
    mouse(out, 34, 25, K, rgb(68, 70, 80), rgb(107, 112, 114))

    # ↘ 긴 면 = 직원 쪽: 가운데 오목한 칸 → 다리 들어가는 빈 공간, 양쪽 받침 → 서랍
    bot = lowest_rows(S)
    op = out.load()
    for x in range(28, 38):
        yk = round(38 - (x - 28) / 2 + 1e-6)
        for y in range(yk, bot[x]):
            if y == yk:
                c = rgb(22, 12, 9)                     # 상판 밑 그늘
            elif y >= bot[x] - 2:
                c = rgb(30, 18, 14)                    # 안쪽 바닥 그늘
            elif x >= 35:
                c = rgb(50, 29, 26) if y > yk + 1 else rgb(36, 20, 16)   # 오른쪽 받침 안 옆면(↙)
            else:
                c = rgb(62, 38, 30) if y > yk + 1 else rgb(36, 20, 16)   # 안쪽 뒷판(그늘)
            op[x, y] = c
    seam, seam_hi, knob, knob_sh = rgb(41, 14, 4), rgb(135, 88, 63), rgb(241, 220, 151), rgb(62, 35, 27)
    base_l = lambda x: 57 - (x - 18) / 2
    drawers(out, range(21, 27), base_l, (9, 13), seam, seam_hi, [(23, 6.5), (23, 11), (23, 15)], knob, knob_sh)
    base_r = lambda x: 40 + (50 - x) / 2
    drawers(out, list(range(39, 44)) + list(range(45, 50)), base_r, (6.5, 10), seam, seam_hi,
            [(41, 4.5), (41, 8.5), (41, 12), (47, 4.5), (47, 8.5), (47, 12)], knob, knob_sh)
    return S, out


# =========================================================
# 2) gaming — 모니터 2대(정면 A + ↗ 세운 B, B 윗변 빨간 줄), 상판 LED: 양 끝 색 바뀜
# =========================================================
def gaming():
    S = load('desk-gaming-back'); out = S.copy()
    hidden = set()
    hidden |= mask_from_cols({x: [(14, 26)] for x in range(14, 31)})
    hidden |= mask_from_cols({x: [(27, 27)] for x in range(14, 26)})
    hidden |= mask_from_cols({x: [(28, 28)] for x in range(14, 27) if x not in (17, 18)})
    hidden |= mask_from_cols({x: [(29, 30)] for x in range(18, 28)})
    hidden |= mask_from_cols({x: [(31, 31)] for x in range(20, 27)})
    hidden |= mask_from_cols({x: [(4, 26)] for x in range(30, 40)})
    hidden |= mask_from_cols({40: [(4, 13)], 41: [(4, 13)]})
    in_top = lambda x, y: y + x / 2 >= 27 and y >= x / 2 - 7 and y <= x / 2 + 28 and y <= 46 - x / 2

    def ok(c, x, y):
        if y + x / 2 < 28.5:                           # 뒤 테두리 줄은 테두리 색 그대로
            return True
        return sum(c[:3]) >= 150 and max(c[:3]) - min(c[:3]) < 40
    fill_top(out, S, hidden, in_top, ok=ok)

    # 상판 LED: S의 ↙ 끝 하늘색 / ↗ 끝 빨강 → 180° 돌면 ↙ 끝 빨강 / ↗ 끝 하늘색
    c2r = {(145, 207, 238): (164, 60, 65), (134, 182, 193): (164, 60, 65), (91, 142, 161): (131, 47, 57),
           (89, 127, 145): (122, 58, 51)}
    r2c = {(164, 60, 65): (134, 182, 193), (131, 47, 57): (91, 142, 161), (122, 58, 51): (89, 127, 145),
           (97, 33, 48): (89, 127, 145), (79, 47, 45): (50, 75, 90), (147, 129, 126): (145, 207, 238),
           (53, 34, 35): (34, 53, 59)}
    mp = dict(c2r); mp.update(r2c)
    recolor(out, [(x, y) for y in range(0, 39) for x in range(W) if (x, y) not in hidden], mp)

    K = rgb(1, 1, 5)
    blue = (rgb(30, 50, 92), rgb(44, 78, 132), rgb(62, 108, 168), rgb(110, 150, 200))
    purple = (rgb(48, 30, 78), rgb(70, 46, 112), rgb(94, 64, 146), rgb(140, 110, 186))
    monitor_para(out, 13, 23, 22, 15, K, rgb(42, 45, 54), rgb(55, 58, 69), rgb(48, 38, 49), purple,
                 top_trim=rgb(164, 60, 65))
    monitor_rect(out, 23, 8, 40, 19, K, rgb(42, 45, 54), rgb(55, 58, 69), rgb(50, 50, 60), blue)
    for x, c in ((29, K), (30, rgb(55, 58, 69)), (31, rgb(55, 58, 69)), (32, rgb(42, 45, 54)), (33, K)):
        put(out, x, 20, c)
    for x in range(27, 36):
        put(out, x, 21, K if x in (27, 35) else rgb(68, 70, 80))
        put(out, x, 22, K)
    for x, c in ((17, K), (18, rgb(55, 58, 69)), (19, rgb(42, 45, 54)), (20, K)):
        put(out, x, 22, c)
    for x in range(15, 22):
        put(out, x, 23, K if x in (15, 21) else rgb(68, 70, 80))
        put(out, x, 24, K)
    keyboard(out, 20, 31, 12, K, rgb(30, 29, 37), rgb(90, 95, 97), rgb(131, 139, 159))
    put(out, 21, 29, rgb(164, 60, 65)); put(out, 30, 25, rgb(134, 182, 193))   # 키보드 양 끝 LED
    mouse(out, 35, 26, K, rgb(42, 45, 54), rgb(145, 207, 238))
    return S, out


# =========================================================
# 3) glass — 투명 상판(왼쪽 불투명 반사 + 오른쪽 비침)은 그대로, 작은 모니터 1대 + 키보드
# =========================================================
def glass():
    S = load('desk-glass-back'); out = S.copy()
    sp = S.load()
    hidden = set()
    for y in range(14, 30):
        for x in range(17, 31):
            c = sp[x, y]
            if not c[3]:
                continue
            if c[2] - c[0] < 25 and (y >= 15 and (x <= 29 and y <= 22 or x <= 26)):
                hidden.add((x, y))
    in_top = lambda x, y: y + x / 2 >= 25 and y >= x / 2 - 9 and y <= x / 2 + 24 and y <= 43 - x / 2
    fill_top(out, S, hidden, in_top, ok=lambda c, x, y: x < 30)
    K = rgb(1, 5, 10)
    scr = (rgb(26, 40, 52), rgb(36, 56, 70), rgb(52, 78, 96), rgb(104, 140, 160))
    monitor_para(out, 26, 37, 16, 11, K, rgb(73, 75, 75), rgb(117, 123, 134), rgb(90, 95, 97), scr)
    for x, c in ((30, K), (31, rgb(90, 95, 97)), (32, rgb(73, 75, 75)), (33, K)):
        put(out, x, 15, c)
    for x in range(29, 36):
        put(out, x, 16, K if x in (29, 35) else rgb(129, 138, 140))
        put(out, x, 17, K)
    keyboard(out, 26, 26, 11, K, rgb(73, 75, 75), rgb(193, 202, 205), rgb(169, 177, 195))
    mouse(out, 39, 21, K, rgb(117, 123, 134), rgb(193, 202, 205))
    return S, out


# =========================================================
# 4) gold — 금 모니터 1대(금 테 + 검은 화면), 양쪽 서랍 받침 + 가운데 다리 공간(S에도 뚫려 있음)
# =========================================================
def gold():
    S = load('desk-gold-back'); out = S.copy()
    hidden = mask_poly([(19, 12), (35, 4), (38, 4), (38, 24), (26, 31), (19, 23)])
    hidden = {(x, y) for (x, y) in hidden if y <= 43 - x / 2}
    in_top = lambda x, y: y + x / 2 >= 27.5 and y >= x / 2 - 6.5 and y <= x / 2 + 28 and y <= 45 - x / 2
    clean = lambda c, x, y: c[0] >= 230 and c[1] >= 185
    fill_top(out, S, hidden, in_top, ok=clean, vertical=6)
    K = rgb(14, 0, 0)
    # 숨었던 뒤 테두리(↖ 변 · 꼭짓점) 다시 긋기
    for x in range(19, 37):
        y = 29 - (x + 1) // 2 if x <= 35 else 12
        put(out, x, y, K)
        put(out, x, y + 1, rgb(241, 220, 151) if x % 3 else rgb(237, 203, 84))
        for yy in range(0, y):
            put(out, x, yy, T)
    scr = (rgb(31, 27, 28), rgb(45, 46, 45), rgb(55, 58, 69), rgb(90, 96, 104))
    monitor_para(out, 14, 30, 23, 11, K, rgb(184, 136, 43), rgb(245, 208, 61), rgb(191, 147, 50), scr)
    for x, c in ((20, K), (21, rgb(214, 167, 47)), (22, rgb(145, 104, 19)), (23, K)):
        put(out, x, 21, c)
    for x in range(18, 26):
        put(out, x, 22, K if x in (18, 25) else rgb(231, 186, 52))
        put(out, x, 23, K)
    keyboard(out, 21, 30, 12, K, rgb(45, 46, 45), rgb(90, 96, 104), rgb(55, 58, 69))
    mouse(out, 35, 26, K, rgb(45, 46, 45), rgb(184, 136, 43))
    # ↘ 받침 두 개에 서랍 칸·손잡이
    seam, seam_hi, knob, knob_sh = rgb(76, 44, 6), None, rgb(253, 239, 124), rgb(76, 44, 6)
    base_l = lambda x: 56 - (x - 17) / 2
    drawers(out, range(19, 26), base_l, (8, 12.5), seam, seam_hi, [(22, 5.5), (22, 10), (22, 14.5)], knob, knob_sh)
    base_r = lambda x: 44 - (x - 40) / 2
    drawers(out, range(39, 49), base_r, (6.5, 10.5), seam, seam_hi, [(43, 4.5), (43, 8.5), (43, 12.5)], knob, knob_sh)
    return S, out


NAMES = [('desk-executive', executive), ('desk-gaming', gaming), ('desk-glass', glass), ('desk-gold', gold)]


def compare(rows):
    Z = 6; gap = 4 * Z
    Wc = (52 + 52 + 64) * Z + gap * 4
    sheet = Image.new('RGBA', (Wc, len(rows) * (64 * Z + gap) + gap), (196, 198, 208, 255))
    d = ImageDraw.Draw(sheet)
    for i, (S, out, R) in enumerate(rows):
        y = gap + i * (64 * Z + gap); x = gap
        for im in (S, out, R):
            bg = Image.new('RGBA', im.size, (226, 228, 234, 255)); bg.alpha_composite(im)
            sheet.alpha_composite(bg.resize((im.width * Z, im.height * Z), Image.NEAREST), (x, y))
            x += im.width * Z + gap
    sheet.save(B + 'compare.png')


def main():
    rows = []
    for n, fn in NAMES:
        S, out = fn()
        assert out.size == (52, 64)
        out.save(OUT + n + '-back-ne.png')
        ls, lo = lowest_rows(S), lowest_rows(out)
        bad = [(x, ls[x], lo[x]) for x in range(W) if abs(ls[x] - lo[x]) > 1]
        print(n, 'size', out.size, 'bottom diff>1:', bad)
        rows.append((S, out, load(n)))
    compare(rows)


if __name__ == '__main__':
    main()
