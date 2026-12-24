# back71 batch5: 뒷모습(-ne) 10종. 앞모습 점에서 출발해 앞면 전용 요소를 지우고 뒤판·반대쪽 요소를 그린다.
# 크기·바닥 기준점·그림자·맨 아래 줄은 앞모습과 같게 둔다.
import sys, os
from PIL import Image, ImageDraw
O = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back71/batch5/'
OUT = B + 'final/'
T = (0, 0, 0, 0)

def load(n):
    return Image.open(O + n + '.png').convert('RGBA')

def C(*c):
    return tuple(c) + ((255,) if len(c) == 3 else ())

def sl(x0, y0, x):
    """2:1 오른쪽 위로 오르는 선: x0에서 y0, 2칸마다 한 줄 올라감"""
    return y0 - (x - x0) // 2

def sd(x0, y0, x):
    """2:1 오른쪽 아래로 내려가는 선"""
    return y0 + (x - x0) // 2

def interior(p, x, y, w, h):
    return all(0 <= u < w and 0 <= v < h and p[u, v][3] == 255 for u, v in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)))

# ───────────────────────── mini-fridge ─────────────────────────
def mini_fridge():
    im = load('mini-fridge'); p = im.load(); w, h = im.size
    TOPH = C(157, 146, 140); EDGE = C(171, 154, 145); R = C(94, 78, 79); P = C(87, 71, 71)
    H = C(64, 55, 53); Q = C(56, 46, 50); DK = C(45, 36, 38); LT = C(110, 94, 94)
    keep = {C(87, 71, 71), C(94, 78, 79), C(64, 55, 53), C(56, 46, 50)}
    # 오른쪽 큰 면(문) → 뒤판: 문 윗틈·손잡이 홈·자석 지우기
    for x in range(17, 32):
        s = sl(17, 24, x)
        for y in range(s - 1, 50):
            c = p[x, y]
            if c[3] < 255 or not interior(p, x, y, w, h):
                continue
            if y == s - 1: p[x, y] = TOPH
            elif y == s: p[x, y] = EDGE
            elif y == s + 1: p[x, y] = R
            elif c not in keep: p[x, y] = P
    # 오른쪽 위 모서리 마감
    p[31, 19] = C(147, 129, 126)
    p[15, 25] = p[16, 25] = EDGE
    p[13, 29] = C(75, 57, 60)
    # 모서리 세로줄: 문 경첩 틈(검은 줄)·밝은 줄 → 왼쪽 면 색
    for y in range(24, 51):
        for x in (13, 14):
            c = p[x, y]
            if c[3] == 255 and interior(p, x, y, w, h) and c[:3] in ((6, 1, 2), (5, 5, 5), (12, 5, 2), (123, 114, 111), (131, 112, 108), (147, 129, 126), (157, 146, 140), (0, 0, 0)):
                p[x, y] = p[12, y] if p[12, y][3] == 255 and interior(p, 12, y, w, h) else C(75, 57, 60)
    # 뒤판 위쪽: 환기 틈 3줄
    for i, yy in enumerate((4, 7, 10)):
        for x in range(21, 29):
            y = sl(17, 24, x) + yy
            p[x, y] = DK
            p[x, y + 1] = LT
    # 뒤판 아래쪽: 응축 코일(검은 지그재그 관) 틀
    x0, x1 = 19, 30
    top, bot = 14, 22
    for x in range(x0, x1):
        yt = sl(17, 24, x) + top; yb = sl(17, 24, x) + bot
        for y in range(yt, yb + 1):
            if x in (x0, x1 - 1) or y in (yt, yb):
                p[x, y] = Q
            else:
                p[x, y] = H if (y - yt) % 2 == 1 else C(76, 64, 64)
    # 전선: 코일 아래 오른쪽에서 짧게 빠져 나옴
    return im


# ───────────────────────── lv-trophy-case ─────────────────────────
def trophy_case():
    """큰 유리면(왼쪽 아래를 보는 면) → 나무 뒤판. 기둥·윗판·아래 받침·옆 유리는 그대로"""
    im = load('lv-trophy-case'); p = im.load(); w, h = im.size
    BASE = C(126, 98, 76); SEAM = C(94, 75, 63); HI = C(141, 114, 80); SH = C(108, 83, 72); LO = C(116, 90, 70)
    GR = C(120, 93, 72)
    seams = (11, 17, 23, 29)
    for x in range(6, 36):
        top = (x + 13) // 2 + 2          # 윗판 모서리(ii) 아래 테두리 다음 줄
        bo = 44 + (x - 9) // 2           # 아래 외곽선 줄
        for y in range(top, bo):
            if p[x, y][3] < 255 or not interior(p, x, y, w, h): continue
            if y == bo - 1: p[x, y] = C(138, 118, 103); continue
            if y == bo - 2: p[x, y] = SEAM; continue
            c = BASE
            if x in seams: c = SEAM
            elif x - 1 in seams: c = HI
            if y == top: c = SH
            elif y >= bo - 4 and c == BASE: c = LO
            p[x, y] = c
        # 나뭇결: 판자마다 짧은 세로결 한 줄
    for x, y0, n in ((8, 20, 9), (14, 26, 7), (20, 22, 10), (26, 31, 8), (32, 30, 9), (9, 33, 5), (21, 38, 6), (27, 43, 5)):
        for y in range(y0, y0 + n):
            if p[x, y] == BASE: p[x, y] = GR
    return im

# ───────────────────────── record-shelf ─────────────────────────
def poly_fill(p, pts, col, w, h):
    """볼록 다각형 채우기(점 중심 판정)"""
    xs = [q[0] for q in pts]; ys = [q[1] for q in pts]
    n = len(pts)
    for y in range(int(min(ys)), int(max(ys)) + 1):
        for x in range(int(min(xs)), int(max(xs)) + 1):
            cx, cy = x + 0.5, y + 0.5; sgn = 0; ok = True
            for i in range(n):
                ax, ay = pts[i]; bx, by = pts[(i + 1) % n]
                cr = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
                if cr != 0:
                    if sgn == 0: sgn = 1 if cr > 0 else -1
                    elif (cr > 0) != (sgn > 0): ok = False; break
            if ok and 0 <= x < w and 0 <= y < h:
                p[x, y] = col(x, y) if callable(col) else col

def planks(p, x, y, x0, base, dark, light, period=5, seed=0):
    """세로 판자 무늬: period마다 어두운 이음매, 판자 안에 짧은 결 (책장 뒷모습 방식)"""
    k = (x - x0) % period
    if k == 0: return dark
    r = ((x * 7 + seed) * 13 + (y // 5) * 5) % 11
    if k == 2 and r in (1, 4): return light
    if k == 3 and r == 7: return dark
    return base

def record_shelf():
    """레코드 칸(오른쪽 아래를 보는 면) → 나무 뒤판. 턴테이블은 윗면 가운데 기준 점대칭(판은 오른쪽, 톤암은 왼쪽 앞)"""
    im = load('record-shelf'); p = im.load(); w, h = im.size
    src = im.copy(); sp = src.load()
    # 1) 오른쪽 면 → 뒤판 (윗판 앞 모서리 아래 ~ 아래 테두리 위)
    BASE = C(103, 74, 65); DK = C(83, 53, 51); LT = C(122, 85, 72); RAIL = C(114, 80, 69); GROOVE = C(83, 53, 51)
    for x in range(13, 33):
        T = 27 - (x - 13) // 2
        Bt = 52 - (x - 13) // 2
        for y in range(T, Bt - 1):
            if p[x, y][3] < 255: continue
            if y == T: p[x, y] = RAIL
            elif y == T + 1: p[x, y] = GROOVE
            elif y == Bt - 3: p[x, y] = RAIL
            elif y == Bt - 2: p[x, y] = DK
            else: p[x, y] = planks(p, x, y, 13, BASE, DK, LT, 5, 3)
    # 2) 턴테이블 받침: 앞모습과 같은 윤곽(줄마다 좌우 끝)을 그대로 쓰고 안쪽만 다시 칠함
    spans = {7: (18, 18), 8: (17, 19), 9: (16, 21), 10: (14, 23), 11: (12, 25), 12: (10, 27), 13: (8, 29),
             14: (6, 31), 15: (4, 29), 16: (4, 29), 17: (4, 29), 18: (3, 27), 19: (5, 25), 20: (7, 23),
             21: (9, 21), 22: (11, 19), 23: (13, 17)}
    P0 = {(x, y) for y, (l, r) in spans.items() for x in range(l, r + 1)}
    inner = {q for q in P0 if all((q[0]+dx, q[1]+dy) in P0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))}
    TOPC = C(153, 161, 164); TOPL = C(177, 179, 180); SWc = C(110, 116, 120); SEc = C(129, 138, 140)
    OUTL = C(5, 5, 5)
    for q in P0 - inner:
        p[q] = OUTL
    # 윗면 아래 모서리: 왼쪽 (4,15)→(15,21), 오른쪽 (16,21)→(29,14); 그 아래 두 줄은 옆면
    def topEdge(x):
        return 16 + (x - 4) // 2 if x <= 15 else 22 - (x - 15) // 2
    for (x, y) in inner:
        e = topEdge(x)
        if y > e: c = SWc if x <= 15 else SEc
        elif y == e: c = C(143, 152, 154)
        else: c = TOPC
        p[x, y] = c
    # 윗면 뒤쪽 모서리 밝은 줄
    for x in range(5, 31):
        for y in range(6, 24):
            if (x, y) in inner:
                p[x, y] = TOPL; break
    # 레코드판: 앞모습 판 중심 (15,14.5) → 받침 윗면 중심 (17.5,15) 기준 점대칭 → 오른쪽 (20,14.5)
    disc = ["..ddddddd..",
            ".dddgggddd.",
            "dddgdRrgddd",
            "ddddgRkdgdd",
            ".dddddddds.",
            "..sssssss.."]
    cmap = {'d': C(71, 66, 73), 'g': C(58, 59, 59), 'R': C(187, 77, 80), 'r': C(225, 121, 88), 'k': C(92, 20, 33),
            's': C(46, 50, 61)}
    for j, row in enumerate(disc):
        for i, ch in enumerate(row):
            if ch != '.': p[15 + i, 12 + j] = cmap[ch]
    # 톤암: 왼쪽 앞에 축, 팔은 판 왼쪽 가장자리로 (앞모습은 오른쪽 뒤)
    ARM = C(212, 206, 201); ARMd = C(143, 152, 154); PIV = C(30, 33, 35)
    p[11, 17] = PIV; p[12, 17] = PIV; p[11, 16] = C(98, 97, 104); p[12, 16] = ARM
    for x, y in ((13, 16), (14, 15), (15, 15), (16, 14)):
        p[x, y] = ARM
    p[17, 14] = C(30, 33, 35)
    return im

# ───────────────────────── popcorn ─────────────────────────
def popcorn():
    """앞(오른쪽 아래 면)의 글자·지붕 전구 지움. 바퀴(왼·앞 모서리)는 반대편(오른쪽 모서리)로,
    긴 다리(오른쪽)는 왼쪽·앞 모서리로, 손잡이는 왼쪽 끝으로 옮김"""
    src = load('popcorn'); sp = src.load(); w, h = src.size
    im = src.copy(); p = im.load()
    REDS = {C(200, 30, 39), C(226, 88, 87), C(222, 74, 66), C(156, 33, 39), C(142, 24, 34), C(131, 26, 39),
            C(181, 51, 54), C(146, 35, 50), C(202, 55, 57), C(187, 77, 80), C(112, 28, 35)}
    LIGHT = {C(250, 216, 114), C(240, 168, 91), C(225, 121, 88), C(218, 110, 80), C(196, 63, 39)}
    # 1) 지붕 오른쪽 띠의 전구 → 옆 빨강
    for y in range(7, 16):
        for x in range(18, 34):
            if p[x, y] in LIGHT:
                for d in (1, -1, 2, -2, 3, -3):
                    q = sp[x + d, y] if 0 <= x + d < w else T
                    if q in REDS: p[x, y] = q; break
    # 2) 아래 상자 오른쪽 면 글자 → 빨강 면
    for y in range(34, 47):
        for x in range(20, 32):
            if p[x, y] in LIGHT or p[x, y] in (C(200, 30, 39), C(222, 74, 66), C(226, 88, 87)):
                p[x, y] = C(202, 55, 57)
    # 3) 몸통 아래(다리·바퀴·손잡이) 비우기
    def yb(x):   # 몸통 아래 외곽선 줄
        return 42 + (x - 5) // 2 if x <= 19 else 47 - (x - 20) // 2
    # 오른쪽 아래 면을 고른 빨강으로 (은색 띠 아래 한 줄 밝게, 맨 아래 한 줄 어둡게)
    SILVER = {C(193, 202, 205), C(209, 214, 217), C(90, 95, 97), C(198, 181, 171), C(171, 154, 145), C(120, 126, 128), C(123, 114, 111), C(103, 74, 65)}
    for x in range(21, 31):
        rail = max(y for y in range(26, 42) if p[x, y] in SILVER)
        for y in range(rail + 1, yb(x)):
            p[x, y] = C(181, 51, 54) if y == rail + 1 else (C(156, 33, 39) if y == yb(x) - 1 else C(202, 55, 57))
    for y in range(26, h):
        for x in range(w):
            if x < 6 or x > 32 or (y > yb(x) and y >= 42):
                p[x, y] = T
    # 몸통 아래 모서리 다시 잇기: 앞모습 바닥선 위 칸 색 유지, 바닥선은 외곽선
    for x in range(6, 33):
        y = yb(x)
        p[x, y] = C(6, 0, 0)
    # 왼쪽 면 아래쪽의 앞바퀴 받침 흔적(검은·회색 점) → 왼쪽 면 색
    for y in range(41, 49):
        for x in range(6, 20):
            if y < yb(x) and p[x, y][3] == 255 and x > 6 and p[x, y] not in REDS:
                p[x, y] = C(131, 26, 39)
    # 4) 바퀴: 앞모습 앞쪽 큰 바퀴를 오른쪽 모서리 뒤로 (+10,-7) — 몸통 뒤라 먼저 깔고 몸통을 위에
    wheel = {}
    for y in range(49, 62):
        for x in range(15, 26):
            c = sp[x, y]
            if c[3] == 255 and not (y <= 49 and x <= 18):
                wheel[(x + 10, y - 7)] = c
    base = Image.new('RGBA', (w, h), T); bp = base.load()
    for (x, y), c in wheel.items():
        if 0 <= x < w: bp[x, y] = c
    base.alpha_composite(im); im = base; p = im.load()
    # 5) 다리: 앞모습 오른쪽 긴 다리 모양(a t q b, 발 a W J a)을 왼쪽·앞 모서리에
    leg = [C(6, 0, 0), C(112, 28, 35), C(181, 51, 54), C(15, 0, 0)]
    foot = [C(6, 0, 0), C(123, 114, 111), C(197, 171, 152), C(6, 0, 0)]
    def draw_leg(x0, ytop, yfoot):
        for y in range(ytop, yfoot):
            for i in range(4): p[x0 + i, y] = leg[i]
        for y in (yfoot, yfoot + 1):
            for i in range(4): p[x0 + i, y] = foot[i]
        p[x0 + 1, yfoot + 2] = C(6, 0, 0); p[x0 + 2, yfoot + 2] = C(5, 5, 5)
    draw_leg(6, yb(6) + 1, 53)      # 왼쪽 모서리: 바닥 55 (앞모습 오른쪽 다리와 같은 높이)
    draw_leg(18, yb(19) + 1, 59)    # 앞 모서리: 바닥 61 (앞모습 맨 아래 줄과 같음)
    # 오른쪽 모서리 바퀴 축 받침(짧은 다리)
    for y in range(yb(30) + 1, 47):
        p[29, y] = C(6, 0, 0); p[30, y] = C(92, 20, 33); p[31, y] = C(146, 35, 50); p[32, y] = C(6, 0, 0)
    # 6) 손잡이: 오른쪽 끝(x33) → 왼쪽 끝(x5)
    for y in range(27, 37):
        c = sp[33, y]
        if c[3] == 255 and y >= 28: p[5, y] = c
    # 7) 뒤쪽 유리: 가운데 문 틈(세로 틀) + 작은 손잡이 → 뒤에서 여는 유리문
    for y in range(17, 31):
        p[26, y] = C(88, 106, 114)
    p[27, 22] = C(209, 214, 217); p[25, 22] = C(209, 214, 217)
    return im

# ───────────────────────── neon-sign ─────────────────────────
def neon_sign():
    """판 앞면(네온 글자·테두리 관) → 어두운 금속 뒤판: 보강대 2줄, 다리 붙는 고정쇠, 변압기 상자와 전선.
    판 위 띠·왼쪽 두께·다리는 앞모습 윤곽 그대로(파란 네온 빛은 뺌)"""
    im = load('neon-sign'); p = im.load(); w, h = im.size
    BASE = C(62, 66, 81); RIM = C(77, 80, 94); RIMD = C(50, 52, 64); RIB = C(84, 88, 104); RIBD = C(48, 50, 62)
    tt = lambda x: 16 - (x - 8) // 2
    bt = lambda x: 41 - (x - 10) // 2
    # 판 윗면 띠: 네온 빛(파랑) → 회색
    for x in range(3, 33):
        for y in range(0, tt(x)):
            c = p[x, y]
            if c == C(60, 89, 138): p[x, y] = C(94, 97, 118)
            elif c in (C(52, 111, 162), C(95, 114, 141), C(115, 149, 187)): p[x, y] = C(94, 97, 118)
            elif c == C(104, 211, 234): p[x, y] = C(94, 97, 118)
            elif c == C(50, 76, 99): p[x, y] = C(77, 80, 94)
    # 왼쪽 두께(반대쪽 끝)
    for y in range(14, 43):
        for x, col in ((4, RIM), (5, RIMD)):
            if p[x, y][3] == 255 and interior(p, x, y, w, h): p[x, y] = col
    # 뒤판
    for x in range(6, 33):
        for y in range(tt(x), bt(x) + 1):
            if x == 6: c = RIM
            elif y == tt(x): c = RIM
            elif y == bt(x): c = RIMD
            elif y == tt(x) + 8 or y == tt(x) + 17: c = RIB
            elif y == tt(x) + 9 or y == tt(x) + 18: c = RIBD
            else: c = BASE
            p[x, y] = c
    # 다리 고정쇠(다리 위 판 아래쪽 네모 판 + 볼트)
    PLATE = C(58, 59, 59); BOLT = C(153, 161, 164)
    for x0 in (8, 27):
        for x in range(x0, x0 + 4):
            for y in range(bt(x) - 5, bt(x)):
                p[x, y] = PLATE
        p[x0 + 1, bt(x0 + 1) - 4] = BOLT; p[x0 + 2, bt(x0 + 2) - 2] = BOLT
    # 변압기 상자 (판 가운데 아래)
    BOX = C(89, 100, 114); BOXL = C(112, 125, 141); BOXD = C(40, 42, 52)
    for x in range(17, 23):
        yb = bt(x) - 3
        for y in range(yb - 4, yb + 1):
            c = BOX
            if y == yb - 4: c = BOXL
            if y == yb or x in (17, 22): c = BOXD
            p[x, y] = c
    # 전선: 상자 아래 → 판 아래 → 오른쪽 다리 왼쪽을 따라 바닥까지
    K = C(2, 6, 17)
    cx = 24
    for x in range(22, cx + 1):
        p[x, bt(x) - 4] = K
    for y in range(bt(cx) - 4, bt(cx) + 1):
        p[cx, y] = K
    path = [(25, bt(25) + 1), (26, bt(26) + 2)] + [(26, y) for y in range(bt(26) + 3, 48)] + [(25, 48), (24, 48)]
    for q in path:
        p[q] = K
    p[23, 48] = C(120, 126, 128); p[22, 48] = C(2, 6, 17)   # 플러그
    return im

# ───────────────────────── lv-tool-shelf ─────────────────────────
def tool_shelf():
    """구멍판(타공판) 뒷면: 판 윤곽·윗면 띠·왼쪽 두께는 그대로, 앞에 걸린 공구·선반·공구함은 판 뒤로 가서 안 보임.
    뒷면엔 구멍 줄과 가로 받침목 두 줄, 판 왼쪽 끝 너머로 선반 끝이 조금 보임"""
    im = load('lv-tool-shelf'); p = im.load(); w, h = im.size
    o = lambda x: max(4, 18 - (x - 8) // 2)       # 위 외곽선 줄 (오른쪽 위 모서리 (38,4))
    b = lambda x: 58 - (x - 9) // 2       # 아래 외곽선 줄
    BASE = C(139, 114, 93); HOLE = C(74, 66, 68); HOLEL = C(151, 122, 97)
    BAT = C(126, 111, 99); BATL = C(153, 131, 110); BATD = C(104, 92, 84); SHAD = C(114, 99, 92)
    OUTL = C(2, 2, 4)
    # 판 오른쪽 너머로 튀어나온 선반·공구 지움, 판 아래로 나온 것 지움
    for x in range(w):
        for y in range(h):
            if x >= 40 or (8 <= x <= 39 and y > b(x)) or (8 <= x <= 39 and y < o(x)):
                p[x, y] = T
    # 오른쪽 외곽선
    for y in range(5, b(39) + 1):
        p[39, y] = OUTL
    for y in range(0, 5):
        p[39, y] = T
    # 위 외곽선·아래 외곽선 다시
    for x in range(8, 39):
        p[x, o(x)] = OUTL
        p[x, b(x)] = OUTL
    # 판 뒷면
    for x in range(8, 39):
        top = o(x) + 3
        for y in range(o(x) + 1, b(x)):
            if y < top:
                p[x, y] = C(153, 137, 129)     # 판 윗면 두께 띠
                continue
            v = y - top; u = x - 8
            c = BASE
            if v == 0: c = SHAD
            if v in (6, 26): c = BATL
            elif v in (7, 8, 27, 28): c = BAT
            elif v in (9, 29): c = BATD
            elif u % 4 == 2 and v % 4 == 2 and v > 1 and y < b(x) - 2:
                c = HOLE
            elif u % 4 == 3 and v % 4 == 2 and v > 1 and y < b(x) - 2:
                c = HOLEL
            if y == b(x) - 1 and c == BASE: c = SHAD
            p[x, y] = c
    # 판 왼쪽 끝 너머 선반 끝 (선반이 판 뒤쪽으로 나와 있음): 두 단
    WOOD = C(151, 122, 97); WOODD = C(114, 99, 92)
    for y0 in (37, 47):
        pts = {(2, y0): WOOD, (3, y0): WOOD, (4, y0 + 1): WOOD, (2, y0 + 1): WOODD, (3, y0 + 1): WOODD, (4, y0 + 2): WOODD}
        for q, c in pts.items(): p[q] = c
        for q in ((1, y0), (1, y0 + 1), (2, y0 - 1), (3, y0 - 1), (4, y0), (2, y0 + 2), (3, y0 + 2), (4, y0 + 3)):
            if p[q][3] == 0: p[q] = OUTL
    return im

# ───────────────────────── magazine-rack ─────────────────────────
MAG_WOOD = {(180, 127, 83), (192, 147, 106), (158, 115, 80), (146, 96, 59), (127, 83, 52), (119, 78, 51), (83, 54, 32),
            (124, 90, 70), (67, 39, 22), (47, 23, 10)}

def magazine_cover_mask(sp, w, h):
    """앞쪽 표지(오른쪽 아래를 보는 면) 점: 씨앗에서 나무·검은 선을 넘지 않게 퍼짐"""
    def ok(x, y):
        c = sp[x, y]
        if c[3] < 255 or not (13 <= x <= 27): return False
        if sum(c[:3]) < 60: return False
        if c[:3] in MAG_WOOD:
            # 표지 안 외딴 갈색 점(로고 그림자)은 표지로 침
            n = sum(1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if sp[x+dx, y+dy][:3] in MAG_WOOD)
            return n <= 1 and y < 24
        return True
    seen = set(); st = [(18, 30), (20, 22), (17, 35), (20, 33), (24, 31), (15, 39), (23, 29)]
    while st:
        q = st.pop()
        if q in seen or not ok(*q): continue
        seen.add(q)
        x, y = q
        st += [(x+1, y), (x-1, y), (x, y+1), (x, y-1)]
    return seen

def magazine_rack():
    """잡지 앞표지 → 맨 뒤 잡지의 뒤표지(흰 바탕, 작은 광고 칸, 바코드). 양 끝 X다리·가로대는 180° 돌려도 같은 자리라 그대로"""
    im = load('magazine-rack'); p = im.load(); w, h = im.size
    src = im.copy(); sp = src.load()
    M = magazine_cover_mask(sp, w, h)
    WHITE = C(237, 242, 246); WH2 = C(225, 225, 225); SHADE = C(193, 202, 205)
    for (x, y) in M:
        p[x, y] = WHITE
    # 표지 윗선 아래 한 줄·오른쪽 끝 한 줄은 살짝 그늘
    cols = {}
    for (x, y) in M: cols.setdefault(x, []).append(y)
    for x, ys in cols.items():
        p[x, min(ys)] = WH2
        if x >= 26:
            for y in ys: p[x, y] = WH2
    # 광고 칸: 표지 가운데 위쪽, 2:1 기울기를 따라 (연파랑 + 아래 진한 띠)
    AD = C(123, 151, 172); ADD = C(101, 150, 159); ADL = C(150, 184, 217)
    for x in range(15, 25):
        y0 = 26 - (x - 15) // 2
        for y in range(y0, y0 + 6):
            if (x, y) in M:
                c = AD
                if y == y0: c = ADL
                elif y >= y0 + 4: c = ADD
                p[x, y] = c
    # 바코드: 아래 왼쪽 (검은·흰 세로줄)
    BAR = C(5, 5, 5)
    for x in range(15, 20):
        y0 = 35 - (x - 15) // 2
        for y in range(y0, y0 + 3):
            if (x, y) in M:
                p[x, y] = BAR if x % 2 == 1 else WHITE
    return im

# ───────────────────────── iso 상자 그리기 (소파용) ─────────────────────────
def inpoly(px, py, pts):
    n = len(pts); sgn = 0
    for i in range(n):
        ax, ay = pts[i]; bx, by = pts[(i + 1) % n]
        cr = (bx - ax) * (py - ay) - (by - ay) * (px - ax)
        if cr != 0:
            s = 1 if cr > 0 else -1
            if sgn == 0: sgn = s
            elif s != sgn: return False
    return True

class IsoCanvas:
    def __init__(self, w, h, proj):
        self.w, self.h, self.proj = w, h, proj
        self.col = {}; self.id = {}
    def quad(self, pts3, color, oid):
        pts = [self.proj(*q) for q in pts3]
        xs = [q[0] for q in pts]; ys = [q[1] for q in pts]
        for y in range(max(0, int(min(ys)) - 1), min(self.h, int(max(ys)) + 2)):
            for x in range(max(0, int(min(xs)) - 1), min(self.w, int(max(xs)) + 2)):
                if inpoly(x + 0.5, y + 0.5, pts):
                    self.col[(x, y)] = color(x, y) if callable(color) else color
                    self.id[(x, y)] = oid
    def box(self, a0, a1, b0, b1, z0, z1, top, sw, se, oid):
        # 보이는 세 면: 윗면, 왼쪽 아래(a=a0), 오른쪽 아래(b=b0)
        self.quad([(a0, b0, z0), (a0, b1, z0), (a0, b1, z1), (a0, b0, z1)], sw, oid)
        self.quad([(a0, b0, z0), (a1, b0, z0), (a1, b0, z1), (a0, b0, z1)], se, oid)
        self.quad([(a0, b0, z1), (a1, b0, z1), (a1, b1, z1), (a0, b1, z1)], top, oid)
    def outline(self, outc, order):
        out = dict(self.col)
        for (x, y), i in self.id.items():
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                j = self.id.get((x + dx, y + dy))
                if j is None or (j != i and order[j] < order[i]):
                    out[(x, y)] = outc; break
        return out

# ───────────────────────── lv-waiting-sofa ─────────────────────────
def waiting_sofa():
    """등받이 뒤판이 앞(오른쪽 아래 면)으로. 팔걸이는 양 끝 그대로, 오른쪽 팔걸이는 등받이 뒤로 살짝 보임.
    아래 받침 띠·금속 막대·다리·그림자와 왼쪽 팔걸이 바깥면은 앞모습 점 그대로"""
    src = load('lv-waiting-sofa'); sp = src.load(); w, h = src.size
    proj = lambda a, b, z: (14.5 + 2 * a - 2 * b, 53.5 - a - b - z)
    cv = IsoCanvas(w, h, proj)
    TOP = C(149, 160, 167); TOPD = C(157, 157, 168); SW = C(79, 82, 92); SE = C(146, 147, 155); SEd = C(131, 134, 144)
    A0, A1, B0, B1 = -0.5, 18.25, -0.5, 6.5
    ZB, ZA, ZT = 5.5, 15.5, 21.0
    cv.box(16.25, A1, 1.5, B1, ZB, ZA, TOP, SW, SE, 'rarm')
    cv.box(A0, 1.5, 1.5, B1, ZB, ZA, TOP, SW, SE, 'larm')
    def back_se(x, y):
        return SE
    cv.box(A0, A1, B0, 1.5, ZB, ZT, TOP, SW, back_se, 'back')
    order = {'rarm': 0, 'larm': 1, 'back': 2}
    px = cv.outline(C(2, 2, 4), order)
    im = Image.new('RGBA', (w, h), T); p = im.load()
    for q, c in px.items(): p[q] = c
    # 앞모습에서 그대로 가져올 아래쪽: 금속 막대(위아래 외곽선 포함)·다리·그림자, 왼쪽 팔걸이 바깥면
    rbar = lambda x: 45 - (x - 20) // 2
    L_sw = lambda x: 34 + (x - 1) // 2
    BAND = (C(114, 114, 131), C(107, 109, 121), C(114, 114, 131))
    for x in range(w):
        for y in range(h):
            c = sp[x, y]
            if x >= 14:
                rb = rbar(x)
                if y >= rb - 1:
                    p[x, y] = c
                elif rb - 4 <= y <= rb - 2 and p[x, y][3] == 255:
                    p[x, y] = C(2, 2, 4) if x >= 51 else BAND[y - (rb - 4)]
                elif y == rb - 5 and p[x, y][3] == 255 and p[x, y] == SE:
                    p[x, y] = SEd
            elif y >= L_sw(x):
                p[x, y] = c
    # 등받이 뒤판 위 모서리 밝은 줄, 윗면은 한 톤 밝게
    for (x, y), i in cv.id.items():
        if i == 'back' and px[(x, y)] == TOP: p[x, y] = TOPD
    for x in range(15, 51):
        for y in range(h):
            if cv.id.get((x, y)) == 'back' and px[(x, y)] == SE:
                p[x, y] = C(171, 179, 181); break
    return im

# ───────────────────────── massage-chair ─────────────────────────
def massage_chair():
    """의자가 반대(왼쪽 위)를 보게 돌림(의자 메시 뒷모습과 같은 배치): 둥근 등받이 껍데기 뒤판이 오른쪽 앞(가까운 쪽),
    그 왼쪽엔 반대편 팔걸이 바깥면(은색 줄)이 앞모습 팔걸이 자리 그대로, 오른쪽 끝엔 다른 팔걸이 뒤끝이 조금(그림판 경계에서 잘림).
    발받침·좌석은 껍데기·팔걸이에 가려 안 보임. 맨 아래 줄(57)은 앞모습과 같음"""
    src = load('massage-chair'); sp = src.load(); w, h = src.size
    proj = lambda a, b, z: (22.5 + 2 * a - 2 * b, 57.5 - a - b - z)
    cv = IsoCanvas(w, h, proj)
    REAR, REARL, REARD = C(58, 59, 59), C(73, 75, 75), C(45, 46, 45)
    TOP, SIDE, SIDEL = C(82, 86, 89), C(36, 37, 37), C(49, 52, 54)
    ZS = 36
    cv.box(6.0, 10.0, 0.0, 8.0, 0, 17, TOP, SIDE, REAR, 'rarm')
    cv.box(0.0, 6.0, 0.0, 2.5, 0, ZS, TOP, SIDE, REAR, 'shell')
    # 위를 둥글게(머리 덮개): 껍데기 각 열의 맨 위를 가장자리로 갈수록 깎음
    cols = {}
    for (x, y), i in cv.id.items():
        if i == 'shell': cols.setdefault(x, []).append(y)
    xs = sorted(cols); xl, xr = xs[0], xs[-1]; xc = (xl + xr) / 2.0; hw = (xr - xl) / 2.0
    tc = min(cols[int(xc)])
    for x, ys in cols.items():
        d = abs(x + 0.5 - xc) / (hw + 0.5)
        lim = tc + int(round(7 * d ** 2))
        for y in ys:
            if y < lim:
                del cv.col[(x, y)]; del cv.id[(x, y)]
    order = {'rarm': 0, 'shell': 1}
    px = cv.outline(C(0, 0, 0), order)
    im = Image.new('RGBA', (w, h), T); p = im.load()
    # 1) 왼쪽 팔걸이 덩어리: 앞모습 그대로 (x<=23, 32줄 아래)
    for y in range(32, h):
        for x in range(0, 24):
            if sp[x, y][3]: p[x, y] = sp[x, y]
    # 앞모습에선 등받이에 이어졌던 팔걸이 윗면 위쪽 끝 → 외곽선 한 줄
    for x in range(6, 15):
        p[x, 31] = C(0, 0, 0)
    # 2) 껍데기·오른쪽 팔걸이 끝
    for q, c in px.items():
        p[q] = c
    # 껍데기 칠: 각 열 맨 위(외곽선 아래) 2칸은 윗면 띠, 다음 1칸 밝은 테, 아래 3줄 어둡게, 은색 줄·허리 이음선
    scol = {}
    for (x, y), i in cv.id.items():
        if i == 'shell' and px[(x, y)] != C(0, 0, 0): scol.setdefault(x, []).append(y)
    for x, ys in scol.items():
        ys.sort(); top = ys[0]
        for y in ys:
            k = y - top
            side = x <= 22
            zz = (57 - (x - 22) // 2 - y) if not side else (57 - (23 - x) // 2 - y)
            if k <= 1: c = TOP
            elif k == 2: c = REARL if not side else SIDEL
            elif side: c = SIDE
            else: c = REAR
            if not side and k > 2:
                if zz <= 3: c = REARD
                if x == 23: c = REARL
                if zz == 25: c = C(30, 33, 35)
                elif zz == 24: c = C(68, 70, 70)
            if zz == 15: c = C(120, 126, 128) if not side else C(107, 112, 114)
            elif zz == 14: c = C(98, 104, 106) if not side else C(90, 95, 97)
            p[x, y] = c
    # 오른쪽 팔걸이 뒤끝: 은색 줄도 같은 높이
    for (x, y), i in cv.id.items():
        if i == 'rarm' and px[(x, y)] == REAR:
            zz = 57 - (x - 22) // 2 - y
            if zz == 15: p[x, y] = C(120, 126, 128)
            elif zz == 14: p[x, y] = C(98, 104, 106)
            elif zz <= 3: p[x, y] = REARD
    return im

# ───────────────────────── robot ─────────────────────────
def robot():
    """얼굴 화면(오른쪽 아래를 보던 쪽) → 매끈한 뒤통수 + 작은 스피커 구멍, 가슴 문·배지 → 등 배터리 덮개(나사·환기 틈).
    귀(왼쪽 원판)·팔·목 띠·허리 띠·바퀴·그림자는 180° 돌려도 같은 자리라 그대로"""
    im = load('robot'); p = im.load(); w, h = im.size
    J, Hh, G, Q, Z = C(237, 242, 246), C(216, 227, 231), C(193, 202, 205), C(176, 189, 196), C(164, 177, 183)
    FACE = {C(36, 40, 50), C(26, 36, 46), C(27, 30, 39), C(55, 77, 87), C(64, 90, 102), C(129, 228, 228),
            C(143, 191, 195), C(29, 69, 68), C(113, 137, 143), C(17, 22, 29), C(51, 62, 69), C(137, 165, 171),
            C(8, 11, 12), C(1, 6, 9), C(30, 33, 35), C(200, 213, 218)}
    # 1) 얼굴 화면 지우기 → 머리 흰색 (왼쪽 밝음, 오른쪽 가장자리 쪽 연회색, 아래쪽 그늘)
    for y in range(13, 26):
        for x in range(13, 26):
            c = p[x, y]
            if c in FACE and interior(p, x, y, w, h):
                col = J
                if x >= 22: col = Hh
                if y >= 24: col = Hh if x < 22 else G
                p[x, y] = col
    # 머리 오른쪽 가장자리 (얼굴 테두리 끝이 닿던 곳) 정리
    for y in range(13, 26):
        for x in (24, 25, 26):
            if p[x, y] in FACE and interior(p, x, y, w, h):
                p[x, y] = Hh
    # 뒤통수 스피커 구멍: 짧은 가로 홈 3줄
    for y, (x0, x1) in ((16, (18, 22)), (18, (17, 22)), (20, (18, 22))):
        for x in range(x0, x1):
            p[x, y] = Q
            p[x, y + 1] = J if p[x, y + 1] == J else p[x, y + 1]
    # 2) 가슴 앞 문선·배지 지우기 → 몸통 색
    TORSO_DET = {C(129, 138, 140), C(136, 145, 147), C(86, 100, 85), C(82, 110, 113), C(68, 87, 51),
                 C(26, 36, 46), C(30, 33, 35), C(137, 165, 171)}
    for y in range(29, 44):
        for x in range(15, 26):
            if p[x, y] in TORSO_DET and interior(p, x, y, w, h):
                p[x, y] = Hh
    # 3) 등 배터리 덮개: 네모 테두리 + 나사 4개 + 환기 틈 2줄
    LINE, SCREW, SLIT = C(136, 145, 147), C(111, 119, 124), C(129, 138, 140)
    x0, x1, y0, y1 = 17, 24, 32, 41
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            if x in (x0, x1) or y in (y0, y1):
                if not ((x, y) in ((x0, y0), (x1, y0), (x0, y1), (x1, y1))):
                    p[x, y] = LINE
            else:
                p[x, y] = Hh if x < x1 - 1 else C(200, 213, 218)
    for q in ((x0 + 1, y0 + 1), (x1 - 1, y0 + 1), (x0 + 1, y1 - 1), (x1 - 1, y1 - 1)):
        p[q] = SCREW
    for y in (35, 37):
        for x in range(x0 + 2, x1 - 1):
            p[x, y] = SLIT
    return im

ITEMS = {'mini-fridge': mini_fridge, 'lv-trophy-case': trophy_case, 'record-shelf': record_shelf, 'popcorn': popcorn, 'neon-sign': neon_sign, 'lv-tool-shelf': tool_shelf, 'magazine-rack': magazine_rack, 'lv-waiting-sofa': waiting_sofa, 'massage-chair': massage_chair, 'robot': robot}

def compare(names):
    S = 4; pad = 12; lab = 14
    cells = []
    for n in names:
        a = load(n); b = Image.open(OUT + n + '-ne.png').convert('RGBA')
        cells.append((n, a, b))
    cw = max(a.width for _, a, _ in cells) * S * 2 + pad * 3
    chh = max(a.height for _, a, _ in cells) * S + lab + pad
    cols = 2; rows = (len(cells) + 1) // 2
    can = Image.new('RGBA', (cw * cols, chh * rows), (214, 214, 214, 255)); d = ImageDraw.Draw(can)
    for i, (n, a, b) in enumerate(cells):
        ox = (i % cols) * cw; oy = (i // cols) * chh
        d.text((ox + pad, oy + 2), n + '   front | back', fill=(0, 0, 0, 255))
        A = a.resize((a.width * S, a.height * S), Image.NEAREST); Bb = b.resize((b.width * S, b.height * S), Image.NEAREST)
        can.alpha_composite(A, (ox + pad, oy + lab)); can.alpha_composite(Bb, (ox + pad * 2 + A.width, oy + lab))
    can.save(OUT + 'compare.png')

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    names = sys.argv[1:] or list(ITEMS)
    for n in names:
        im = ITEMS[n]()
        im.save(OUT + n + '-ne.png')
    if not sys.argv[1:]:
        compare(sorted(ITEMS))
