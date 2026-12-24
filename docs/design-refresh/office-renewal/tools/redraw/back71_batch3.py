# back71 batch3 — 뒷모습(-ne) 10종. 앞모습 점에서 직접 만든다 (180° 돌린 모습, 같은 그림판·바닥 기준점·그림자)
# 실행: python3 back71_batch3.py [이름 ...]   (이름 없으면 전부 + compare.png)
import sys, os, importlib.util
from PIL import Image, ImageDraw

OFF = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back71/batch3/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
spec = importlib.util.spec_from_file_location('ao', '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py')
ao = importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)

T = (0, 0, 0, 0)
def H(s, a=255):
    s = s.lstrip('#'); return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)
def L(c): return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000
def load(n): return Image.open(OFF + n + '.png').convert('RGBA')
def is_outline(c): return c[3] == 255 and L(c) < 16

class Canvas:
    def __init__(s, im):
        s.im = im; s.p = im.load(); s.w, s.h = im.size
    def get(s, x, y):
        return s.p[x, y] if 0 <= x < s.w and 0 <= y < s.h else T
    def put(s, x, y, c):
        if 0 <= x < s.w and 0 <= y < s.h: s.p[x, y] = c
    def hline(s, x0, x1, y, c):
        for x in range(x0, x1 + 1): s.put(x, y, c)
    def vline(s, x, y0, y1, c):
        for y in range(y0, y1 + 1): s.put(x, y, c)
    def boundary(s, x, y):
        return any(s.get(x + dx, y + dy)[3] < 255 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))


ITEMS = {}
def item(f):
    ITEMS[f.__name__.replace('_', '-')] = f
    return f

# ───────────────────────── lv-hall-of-fame ─────────────────────────
@item
def lv_hall_of_fame():
    # 명패 판(↘ 큰 면) → 뒤판: 틀은 그대로, 안쪽은 가로 널판 + 세로 버팀목 2개(못). 왼쪽 끝 두께·윗면·다리·그림자 그대로
    im = load('lv-hall-of-fame'); C = Canvas(im); p = C.p
    BASE = H('754630'); GRAIN = H('693d26'); SEAM = H('4f2d1f'); SEAMHI = H('865133')
    yT = lambda x: 9 if x == 57 else 23 - (x - 30) // 2
    yB = lambda x: 42 - (x - 31) // 2
    X0, X1 = 13, 57
    for x in range(X0, X1 + 1):
        for y in range(yT(x), yB(x) + 1): p[x, y] = BASE
    # 결: 널판 안에 짧은 줄 (면 기울기 따라 2칸에 1줄 올라감)
    for (sx, off, ln) in [(15, 3, 6), (26, 4, 5), (38, 2, 7), (44, 5, 5), (17, 10, 5), (31, 11, 6), (46, 9, 6), (22, 17, 6), (36, 16, 5), (50, 18, 4), (14, 17, 4)]:
        for x in range(sx, min(sx + ln, X1 + 1)):
            y = yT(x) + off
            if y < yB(x): p[x, y] = GRAIN
    # 널판 이음매 2줄
    for x in range(X0, X1 + 1):
        for k in (7, 14):
            p[x, yT(x) + k] = SEAM; p[x, yT(x) + k + 1] = SEAMHI
    # 세로 버팀목
    for bx in (19, 49):
        cols = [(bx, H('a26643')), (bx + 1, H('865133')), (bx + 2, H('693d26'))]
        for (x, c) in cols:
            for y in range(yT(x) + 1, yB(x)): p[x, y] = c
            p[x, yB(x)] = H('3e2520')
        # 버팀목 그림자 (오른쪽)
        for y in range(yT(bx + 3) + 1, yB(bx + 3) + 1): p[bx + 3, y] = H('4f2d1f')
        # 못 3개
        for k in (0.2, 0.5, 0.8):
            x = bx + 1; y = int(yT(x) + 1 + (yB(x) - yT(x) - 2) * k)
            p[x, y] = H('2a1a14')
    return im

# ───────────────────────── lv-floor-sign ─────────────────────────
@item
def lv_floor_sign():
    # 메뉴판(↘ 큰 면) → 뒤판: 글씨 종이 대신 회색 민판 + 안쪽 테 + 두 기둥을 잇는 금속 가로대. 기둥·발·옆 두께 그대로
    im = load('lv-floor-sign'); C = Canvas(im); p = C.p
    PANEL = H('8b8989'); PANEL_D = H('7b726f'); PANEL_L = H('9d928c'); FR = H('4a4b4a')
    top = {}; bot = {}
    for x in range(11, 25):
        ys = [y for y in range(3, 45) if p[x, y][3] == 255 and not is_outline(p[x, y])]
        top[x] = ys[0]
        # 아래 테두리: 첫 외곽선 위 2줄
        yo = next(y for y in range(top[x], 50) if is_outline(p[x, y]))
        bot[x] = yo - 3
    for x in range(11, 25):
        for y in range(top[x] + 1, bot[x] + 1):
            p[x, y] = PANEL
        p[x, bot[x] + 1] = FR; p[x, bot[x] + 2] = FR
    # 윗 테두리(두께 밝은 줄) 한 줄은 앞모습 그대로 두고, 그 아래 안쪽 그늘 1줄
    for x in range(12, 24): p[x, top[x] + 1] = PANEL_D
    # 오른쪽 테 (x=24) 어둡게
    for y in range(top[24] + 1, bot[24] + 3): p[24, y] = FR
    # 들어간 판 느낌: 위·왼쪽 안쪽은 그늘, 아래·오른쪽 안쪽은 밝은 줄
    for y in range(top[11] + 1, bot[11] + 1): p[11, y] = PANEL_D
    for x in range(12, 24): p[x, bot[x]] = PANEL_L
    for y in range(top[23] + 2, bot[23] + 1): p[23, y] = PANEL_L
    # 금속 가로대: 왼쪽 기둥(x8) → 오른쪽 기둥(x26), 기울기 -1/2
    for x in range(9, 27):
        y = 31 - (x - 9) // 2
        p[x, y - 1] = H('030306'); p[x, y] = H('8f989a'); p[x, y + 1] = H('525659'); p[x, y + 2] = H('030306')
    return im

# ───────────────────────── lv-fridge ─────────────────────────
@item
def lv_fridge():
    # 문 두 짝(↘ 큰 면) → 뒤판: 손잡이·자석·문 틈·문 두께 없앰. 뒤판엔 응축 코일 판 + 위 명판 + 아래 통풍 슬롯. 왼쪽 옆면은 그대로
    im = load('lv-fridge'); C = Canvas(im); p = C.p
    TOP = H('bbaa9f'); RIM = H('d3c5ba'); P1 = H('8b7b74'); P2 = H('83706c'); EDGE = H('c8beb9')
    GAP = H('31252d')
    # 1) 윗면: 문 틈 사선과 문 윗두께 띠를 윗면색으로, 앞 모서리에 밝은 테 1줄 (문이 없어도 윤곽은 그대로 — 뒤판이 문 자리까지 나옴)
    face_top = {x: (19 if x <= 18 else 19 - (x - 17) // 2) for x in range(14, 33)}
    for x in range(14, 33):
        g = next((y for y in range(4, 19) if p[x, y][:3] == GAP[:3]), 16)
        for y in range(g, face_top[x] - 1):
            if x >= 16 or p[x, y][:3] in (GAP[:3], (0x38, 0x2e, 0x32)): p[x, y] = TOP
        p[x, face_top[x] - 1] = RIM
    # 2) 큰 면 전체 민판 (x14 = 모서리 밝은 줄)
    bot = {}
    for x in range(14, 33):
        ys = [y for y in range(face_top[x], 61) if p[x, y][3] == 255 and not is_outline(p[x, y])]
        bot[x] = ys[-1]
    for x in range(14, 33):
        for y in range(face_top[x], bot[x] + 1):
            p[x, y] = EDGE if x == 14 else (P2 if (x * 3 + y * 5) % 11 == 0 else P1)
    # 큰 면 아래 걸레받이 그늘 2줄
    for x in range(15, 33):
        p[x, bot[x]] = H('766868'); p[x, bot[x] - 1] = H('766868')
    # 3) 응축 코일 판: x 17..29, 면 기울기 따라
    yT = lambda x: face_top[x]
    X0, X1 = 17, 29
    for x in range(X0, X1 + 1):
        y0 = yT(x) + 9; y1 = bot[x] - 9
        p[x, y0] = H('5e4e4f'); p[x, y1] = H('9d928c')
        for y in range(y0 + 1, y1):
            k = (y - y0) % 3
            p[x, y] = GAP if k == 1 else (H('655b5c') if k == 2 else H('766868'))
    for x in (X0 - 1, X1 + 1):
        for y in range(yT(x) + 9, bot[x] - 8):
            p[x, y] = H('5e4e4f') if x == X0 - 1 else H('9d928c')
    # 코일 굽은 곳: 좌우 끝 세로 이음 (번갈아)
    for x in (X0, X1):
        y0 = yT(x) + 9; y1 = bot[x] - 9
        for y in range(y0 + 1, y1):
            if (y - y0) % 3 == 0: p[x, y] = GAP
    # 4) 위 명판 (밝은 판 + 어두운 글씨 줄)
    for x in range(18, 25):
        y = yT(x) + 3
        p[x, y] = EDGE; p[x, y + 1] = H('9d928c') if x == 24 else EDGE; p[x, y + 2] = H('766868')
        if x == 18: p[x, y + 1] = EDGE
    # 5) 아래 통풍 슬롯 3개 (세로 틈)
    for x in (19, 22, 25, 28):
        for y in range(bot[x] - 6, bot[x] - 2): p[x, y] = GAP
    return im

# ───────────────────────── gacha ─────────────────────────
@item
def gacha():
    # 손잡이·배출구(↘ 받침 면) → 빨간 뒤판 + 보충용 뒷문 틈·열쇠 구멍. 유리 속 캡슐 더미는 좌우를 바꿔(반대편에서 본 더미) 다시 놓음
    im = load('gacha'); src = im.copy(); C = Canvas(im); p = C.p; q = src.load()
    RED = H('cc312f'); RED2 = H('bf3439'); RED3 = H('ae3438'); SEAM = H('941a31'); DK = H('671928'); HI = H('fa6d6e')
    # 1) 받침 오른쪽 면: 윗테(y_rim) 아래 ~ 받침 굽(y_p) 위를 민판으로
    y_rim = lambda x: 41 - (x - 19) // 2
    y_p = lambda x: 56 - (x - 19) // 2
    for x in range(19, 32):
        for y in range(y_rim(x) + 1, y_p(x)):
            p[x, y] = RED3 if x == 31 else RED2 if x == 30 else RED
        p[x, y_p(x)] = DK
        p[x, y_p(x) + 1] = HI
        for y in range(y_p(x) + 2, 61):
            c = p[x, y]
            if c[3] == 255 and not is_outline(c) and c[:3] not in (RED[:3], RED2[:3], RED3[:3], HI[:3], DK[:3], H('bf3439')[:3]):
                p[x, y] = RED
    # 윗테 바로 아래는 그늘 한 줄
    for x in range(19, 32): p[x, y_rim(x) + 1] = RED3
    # 2) 뒷문 틈 (평행사변형), 열쇠 구멍, 나사
    X0, X1 = 22, 29
    for x in range(X0, X1 + 1):
        p[x, y_rim(x) + 4] = SEAM; p[x, y_p(x) - 3] = SEAM
    for y in range(y_rim(X0) + 4, y_p(X0) - 2): p[X0, y] = SEAM
    for y in range(y_rim(X1) + 4, y_p(X1) - 2): p[X1, y] = SEAM
    # 틈 아래·오른쪽 밝은 결
    for x in range(X0 + 1, X1): p[x, y_p(x) - 2] = H('e03431')
    kx = 26; ky = y_rim(kx) + 9
    p[kx, ky] = H('d4cec9'); p[kx + 1, ky] = H('99a1a4')
    p[kx, ky + 1] = H('1b1e27'); p[kx + 1, ky + 1] = H('99a1a4')
    p[kx, ky + 2] = H('d4cec9'); p[kx + 1, ky + 2] = H('787e80')
    # 3) 유리 속 캡슐 더미 좌우 바꿈 (유리면 색은 그 자리 면 색으로)
    GLASS = {H(c)[:3] for c in ('afc4d0', '8f989a', '99a1a4', 'd4cec9', 'edf2f6', '6a7f85', 'c6ddf5')}
    REDS = {H(c)[:3] for c in ('541e30', '671928', '831d32', '2a0c1c', 'a33c3f', 'ae3438', '941a31', 'bc141e', 'fa6d6e', 'cc312f', 'e03431', 'bf3439', '0e0101', '050607', '050201', '1b1e27')}
    def pile(c, x, y):
        return c[3] == 255 and c[:3] not in GLASS and c[:3] not in REDS and y >= 21
    for y in range(21, 41):
        for x in range(5, 31):
            if x == 17 or q[x, y][:3] in REDS: continue          # x17 = 유리 앞 모서리 밝은 줄은 그대로
            if (x >= 19 and y > y_rim(x)) or (x <= 18 and y >= 35 + (x - 5) // 2): continue
            xm = 35 - x
            s = q[xm, y]
            if pile(s, xm, y) and s[:3] not in REDS:
                p[x, y] = s
            elif pile(q[x, y], x, y):
                p[x, y] = H('8f989a') if x <= 17 else H('99a1a4')
    return im

# ───────────────────────── dartboard ─────────────────────────
WOOD_LEG = {H(c)[:3] for c in ('bc885a', 'b48661', '8d6146', '7f5334', '774e33', '946f55', 'a47555', 'c4956c', '654237', 'b19586', '674a41')}

def wood_bar(p, x0, x1, yfn, hi, lo, ol):
    """기울기 따라 가는 2줄 나무 막대 (위 밝게, 아래 어둡게, 위아래 외곽선)"""
    for x in range(x0, x1 + 1):
        y = yfn(x)
        p[x, y - 1] = ol; p[x, y] = hi; p[x, y + 1] = lo; p[x, y + 2] = ol

@item
def dartboard():
    # 과녁 판(↘) → 판 뒷면: 검회색 민판 + 가운데 걸이 쇠 + 다리가 이어 올라온 나무 받침대(가로대·세로대). 옆 테·다리·발 그대로
    im = load('dartboard'); C = Canvas(im); p = C.p
    OL = H('0a0201'); BASE = H('313436'); LITE = H('414242'); DARK = H('292a2a'); GROOVE = H('2b2c2e')
    cx, cy, rx, ry = 20.0, 14.5, 7.6, 11.8
    RIM = {H(c)[:3] for c in ('525659', '5a5f61', '514c50', '414242', '292a2a')}
    face = []
    for y in range(3, 28):
        for x in range(12, 29):
            c = p[x, y]
            if c[3] < 255 or is_outline(c): continue
            if y >= 23 and c[:3] in WOOD_LEG: continue
            if x <= 15 and c[:3] in RIM: continue
            face.append((x, y))
    for (x, y) in face:
        d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
        col = BASE
        if C.boundary(x, y) or any(is_outline(C.get(x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            col = LITE if (x - cx) + (y - cy) * 0.6 < 0 else DARK
        elif 0.50 <= d <= 0.62:
            col = GROOVE
        p[x, y] = col
    # 걸이 쇠 (가운데 위쪽)
    for (x, y, c) in [(19, 8, '8f989a'), (20, 8, '8f989a'), (21, 8, '525659'), (19, 9, '525659'), (21, 9, '292a2a'), (20, 9, '0a0a0c')]:
        p[x, y] = H(c)
    # 다리 받침대: 가로대 (왼 다리 위 → 오른 다리 위), 세로대 2개 (가운데 다리·오른 다리 이어 올림)
    for y in range(17, 31):
        p[11, y] = OL; p[12, y] = H('8d6146'); p[13, y] = H('b48661'); p[14, y] = OL
    for y in range(14, 27):
        p[23, y] = OL; p[24, y] = H('7f5334'); p[25, y] = H('b48661'); p[26, y] = OL
    wood_bar(p, 9, 27, lambda x: 26 - (x - 9) // 2, H('b48661'), H('7f5334'), OL)
    # 세로대가 가로대 위로 지나가게 (앞쪽) — 가로대 위에 다시 세로대 2줄
    for y in range(21, 28):
        p[12, y] = H('8d6146'); p[13, y] = H('b48661')
    for y in range(17, 24):
        p[24, y] = H('7f5334'); p[25, y] = H('b48661')
    # 판 뒷면 나사 4개 (받침대 끝)
    for (x, y) in [(13, 18), (25, 15)]:
        p[x, y] = H('525659')
    return im

# ───────────────────────── easel ─────────────────────────
@item
def easel():
    # 그림(↘) → 캔버스 뒷면: 아마천 + 나무 틀(테두리 + 십자 버팀), 앞에선 캔버스에 가려졌던 가운데 기둥이 위에서 아래까지 보임
    im = load('easel'); src = im.copy(); C = Canvas(im); p = C.p
    PAINT = {H(c)[:3] for c in ('839eb0', '95b1bd', 'acbed3', 'b8bbbc', 'c6ddf5', 'abd0d0', '89a5ab', '889193', '8f989a', 'a5a2a2', 'c1cacd',
                                 '655f5c', '5b5c57', '4c5a50', '4a553e', '445733', '4c6a40', '526e71', '6a7f85', '566455', '3f4f33', '58774a', '7b7067', '414242')}
    LIN = H('c6b5ab'); LIN2 = H('b5a593'); LIN_D = H('998981'); WL = H('9f8561'); WD = H('7c5e41'); OL = H('171618')
    R = set()
    for y in range(9, 39):
        for x in range(7, 28):
            if p[x, y][3] == 255 and p[x, y][:3] in PAINT: R.add((x, y))
    # 앞쪽 받침 선반(아래)에 가렸던 캔버스 아랫부분도 캔버스 뒷면으로 — 바닥선 y = 38 - (x-7)//2 위
    ybot = lambda x: 37 - (x - 7) // 2
    for x in range(7, 28):
        for y in range(9, ybot(x) + 1):
            if (x, y) in R: continue
            c = p[x, y]
            if c[3] == 255 and not is_outline(c) and (x, y - 1) in R and y > 20: R.add((x, y))
    for x in range(7, 28):
        ys = [y for (xx, y) in R if xx == x]
        if not ys: continue
        for y in range(min(ys), ybot(x) + 1):
            if p[x, y][3] == 255: R.add((x, y))
    def dist(x, y):
        for d in range(1, 4):
            if any((x + dx * d, y + dy * d) not in R for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): return d
        return 9
    yt = {x: min(y for (xx, y) in R if xx == x) for x in range(7, 28) if any(xx == x for (xx, _) in R)}
    for (x, y) in R:
        d = dist(x, y)
        if d == 1: col = LIN_D
        elif d == 2: col = WL if y - yt[x] <= 2 else WD
        else: col = LIN
        p[x, y] = col
    # 십자 버팀 (1줄): 세로 x=17, 가로는 가운데 높이에서 기울기 -1/2
    for (x, y) in R:
        if dist(x, y) > 2:
            mid = 26 - (x - 7) // 2
            if x == 17 or y == mid: p[x, y] = WD
            elif x == 18 or y == mid + 1: p[x, y] = LIN_D
    # 캔버스 아래 선 (선반 위)
    for x in range(7, 28):
        if (x, ybot(x)) in R: p[x, ybot(x)] = H('403129')
    # 가운데 기둥: 위(13,14)@y12 → 아래(10,11)@y40, 캔버스 앞을 지남
    for y in range(12, 41):
        t = (y - 12) / 28.0
        xl = round(13 - 3 * t)
        p[xl - 1, y] = OL; p[xl, y] = H('8a5837'); p[xl + 1, y] = H('946f55'); p[xl + 2, y] = OL
    return im

# ───────────────────────── icecream ─────────────────────────
@item
def icecream():
    # 로고·아이스바 그림이 있던 ↘ 큰 면 → 크림색 뒤판 + 압축기 통풍 그릴 + 은색 명판. 위·아래 띠, 왼쪽 옆면(옆 그림), 유리 뚜껑은 그대로
    im = load('icecream'); C = Canvas(im); p = C.p
    CREAM = H('eee1c2'); TRIM = H('d29f6c'); BAND = H('9b4f44')
    tr = lambda x: 36 - (x - 13) // 2
    band = lambda x: 47 - (x - 13) // 2
    for x in range(14, 36):
        bottom = max(y for y in range(64) if p[x, y][3] == 255)
        for y in range(tr(x) + 1, band(x) - 1): p[x, y] = CREAM
        p[x, band(x) - 1] = TRIM
        for y in range(band(x), bottom):
            c = p[x, y]
            if c[3] == 255 and not is_outline(c) and c[:3] != H('756a6b')[:3]: p[x, y] = BAND
    # 윗 띠 아래 그늘 1줄
    for x in range(14, 36): p[x, tr(x) + 1] = H('e9dcd3')
    # 통풍 그릴 (x 23..33)
    X0, X1 = 23, 33
    for x in range(X0, X1 + 1):
        y0 = tr(x) + 3
        for k in range(7):
            y = y0 + k
            if k in (0, 6): p[x, y] = H('c5ab98')
            elif x in (X0, X1): p[x, y] = H('c5ab98')
            else: p[x, y] = H('633a33') if k % 2 else H('d3c5ba')
    # 명판 (x 16..19)
    for x in range(16, 20):
        y0 = tr(x) + 4
        p[x, y0] = H('b5aeaa'); p[x, y0 + 1] = H('a0aaac'); p[x, y0 + 2] = H('a0aaac'); p[x, y0 + 3] = H('7f6664')
    return im

# ───────────────────────── lv-ceo-desk ─────────────────────────
@item
def lv_ceo_desk():
    # 손님 쪽(↙ 긴 면) → 사장 쪽: 왼·오른 서랍장(서랍 3단 + 놋쇠 손잡이), 가운데 무릎 공간(위 얕은 서랍 + 어두운 안쪽).
    # 윗면 물건은 윗면 가운데(53,32) 기준 반대편으로: 스탠드 → 앞 오른쪽 모서리(좌우 뒤집음), 가죽 패드·명패(뒷면) 이동. 오른쪽 옆면 그대로
    im = load('lv-ceo-desk'); src = im.copy(); C = Canvas(im); p = C.p; q = src.load()
    OL = H('020209'); TOPC = {H(c)[:3] for c in ('573331', '603934', '72453f')}
    DESK = TOPC | {H(c)[:3] for c in ('482a2b', '3b2225', '311b22', '29141c')}
    CX2, CY2 = 106, 64                                      # 반사: (x, y) → (106 - x, 64 - y), 윗면 네 꼭짓점 평균 (53, 32)
    y_lb = lambda x: 25 - (x - 19) // 2                     # 윗면 왼쪽 뒤 모서리(외곽선 줄)
    y_rb = lambda x: 15 + (x - 43) // 2                     # 윗면 오른쪽 뒤 모서리
    y_fl = lambda x: 43 + (x - 50) // 2                     # 윗면 앞 왼쪽 끝
    y_fr = lambda x: 49 - (x - 63) // 2                     # 윗면 앞 오른쪽 끝
    def on_top(x, y):
        yb = y_lb(x) if x <= 43 else y_rb(x)
        yf = y_fl(x) if x <= 63 else y_fr(x)
        return yb < y <= yf
    # 1) 물건 가려내기
    lamp = {(x, y): q[x, y] for x in range(20, 37) for y in range(10, 30) if q[x, y][3] == 255 and q[x, y][:3] not in DESK}
    # 책상 외곽선만 걸린 어두운 점은 스탠드에서 뺌 (밝은 스탠드 점과 붙어 있어야 스탠드)
    lamp = {t: c for t, c in lamp.items() if L(c) >= 16 or any((t[0] + dx, t[1] + dy) in lamp and L(lamp[(t[0] + dx, t[1] + dy)]) >= 16 for dx in (-1, 0, 1) for dy in (-1, 0, 1))}
    # 스탠드 받침 그늘(윗면 위 어두운 점)도 같이 지움 — 옮길 땐 빼고
    lamp_shadow = {(x, y) for x in range(20, 38) for y in range(18, 30) if q[x, y][3] == 255 and on_top(x, y) and q[x, y][:3] not in TOPC and (x, y) not in lamp}
    BL = {H(c)[:3] for c in ('3a393f', '41393a', '1d1d22', '21222c', '2b2b32')}
    GOLD = {H(c)[:3] for c in ('f2d079', 'cbba86', 'dc9e54', 'e6b461', '1f1800', '3a210a', 'c17d42', 'aa744b')}
    def grab(cols, x0, x1, y0, y1):
        test = cols if callable(cols) else (lambda c: c[:3] in cols)
        m = {(x, y) for x in range(x0, x1) for y in range(y0, y1) if q[x, y][3] == 255 and test(q[x, y])}
        ring = set()
        for (x, y) in m:
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    t = (x + dx, y + dy)
                    if t not in m and q[t][3] == 255 and L(q[t]) < 16 and on_top(*t) and t[1] > (y_lb(t[0]) if t[0] <= 43 else y_rb(t[0])) + 1: ring.add(t)
        return {t: q[t] for t in m | ring}
    blot = grab(BL, 36, 84, 18, 46)
    plate = grab(lambda c: c[0] > 150 and c[0] - c[2] > 40, 36, 53, 30, 43)
    # 명패가 윗면·패드에 드리운 그늘
    plate_sh = {(x, y) for x in range(38, 52) for y in range(30, 42) if (x, y) not in plate and on_top(x, y) and q[x, y][:3] in {H('482a2b')[:3], H('3b2225')[:3], H('311b22')[:3]}
                and y <= y_fl(x) - 1}
    # 2) 물건 지우기: 윗면 위 → 나뭇결 따라 깨끗한 윗면 점 가져오기, 윗면 밖(스탠드 갓) → 투명, 뒤 모서리 외곽선 다시
    gone = set(lamp) | set(blot) | set(plate) | lamp_shadow | plate_sh
    def clean(x, y):
        return (x, y) not in gone and q[x, y][3] == 255 and q[x, y][:3] in TOPC and on_top(x, y)
    for (x, y) in gone:
        if not on_top(x, y):
            p[x, y] = T
            continue
        for k in range(1, 40):
            hit = None
            for s in ((x - 2 * k, y - k), (x + 2 * k, y + k)):
                if 0 <= s[0] < 104 and 0 <= s[1] < 84 and clean(*s): hit = q[s]; break
            if hit: p[x, y] = hit; break
    for x in range(20, 38):
        p[x, y_lb(x)] = OL
        for y in range(8, y_lb(x)):
            if (x, y) in gone: p[x, y] = T
    # 3) 가죽 패드·명패를 반대편으로 (밀어서 옮김 — 빛 방향 유지)
    def bbox_c(m):
        xs = [x for x, _ in m]; ys = [y for _, y in m]
        return (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    bx, by = bbox_c(blot); dx, dy = round(CX2 - 2 * bx), round(CY2 - 2 * by)
    for (x, y), c in blot.items(): p[x + dx, y + dy] = c
    # 명패에 가려졌던 패드 구멍 메우기 (줄마다 패드 안쪽)
    moved = {(x + dx, y + dy) for (x, y) in blot}
    for y in set(v for _, v in moved):
        xs = [u for (u, v) in moved if v == y]
        for x in range(min(xs) + 1, max(xs)):
            if (x, y) not in moved: p[x, y] = H('3a393f')
    # 명패 뒷면: 금색 대신 어두운 놋쇠
    px_, py_ = bbox_c(plate); dx, dy = round(CX2 - 2 * px_), round(CY2 - 2 * py_)
    for (x, y), c in sorted(plate.items(), key=lambda t: t[0][1]): p[x + dx, y + dy] = (H('aa744b') if L(c) > 170 else H('8f5a30')) if (c[0] > 150 and c[0] - c[2] > 40) else c
    # 4) 스탠드: 좌우 뒤집어 앞 오른쪽 모서리로 (받침 아래 가운데 기준)
    lx = [x for x, _ in lamp]; ly = [y for _, y in lamp]
    bcx = (min(lx) + max(lx)) / 2; bcy = max(ly)
    tx, ty = CX2 - bcx, CY2 - bcy + 0
    for (x, y), c in sorted(lamp.items(), key=lambda t: t[0][1]):
        nx = round(tx - (x - bcx)); ny = round(ty - (bcy - y))
        p[nx, ny] = c
    # 스탠드 왼쪽에 딸려 온 책상 외곽선 조각(윗면 위 떠 있는 어두운 점) 정리: 윗면 나무색 이웃이 2개 이상이면 윗면색
    for _ in range(2):
        for x in range(64, 80):
            for y in range(26, 38):
                c = p[x, y]
                if c[3] == 255 and L(c) < 16 and on_top(x, y):
                    wood = [p[x + a, y + b] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if p[x + a, y + b][:3] in TOPC]
                    if len(wood) >= 2: p[x, y] = wood[0]
    # 5) ↙ 긴 면: 사장 쪽 서랍장 2개 + 무릎 공간
    y_us = lambda x: 33 + (x - 25) // 2                     # 윗판 아래 그늘 줄
    y_bot = lambda x: 52 + (x - 29) // 2                    # 면 맨 아래 줄 (그 아래 외곽선)
    LIT, MID, SHD, SEAM = H('573331'), H('482a2b'), H('3b2225'), H('1b0e16')
    def drawers(x0, x1, cx, n_rows):
        for x in range(x0, x1 + 1):
            top = y_us(x)
            for i in range(1, n_rows + 1):
                k = (i - 1) % 5
                y = top + i
                if k == 4: p[x, y] = SEAM
                else: p[x, y] = LIT if k == 0 else SHD if k == 3 else MID
        for d in range((n_rows + 1) // 5):
            for x, c in ((cx, H('f2d079')), (cx + 1, H('dc9e54'))):
                y = y_us(x) + d * 5 + 2
                p[x, y] = c; p[x, y + 1] = H('29141c')
    drawers(21, 33, 27, 14)          # 왼쪽 서랍장: 서랍 3단
    drawers(53, 61, 57, 14)          # 오른쪽 서랍장
    # 서랍장 아래 받침 위 그늘 1줄
    for x in list(range(21, 34)) + list(range(53, 62)):
        p[x, y_us(x) + 15] = SEAM
    # 무릎 공간: 위 얕은 서랍(가운데 손잡이) + 어두운 안쪽, 왼쪽은 서랍장 안쪽 옆판
    y_mb = lambda x: 50 + (x - 36) // 2
    for x in range(36, 51):
        top = y_us(x)
        for i in range(1, 5): p[x, top + i] = LIT if i == 1 else SHD if i == 4 else MID
        p[x, top + 5] = SEAM
        for y in range(top + 6, y_mb(x) + 1):
            p[x, y] = H('29141c') if x <= 38 else H('1b0e16')
    for x in range(36, 39): p[x, y_us(x) + 6] = H('311b22')
    for x, c in ((43, H('f2d079')), (44, H('dc9e54'))):
        p[x, y_us(x) + 2] = c; p[x, y_us(x) + 3] = H('29141c')
    return im

# ───────────────────────── lv-espresso-bar ─────────────────────────
@item
def lv_espresso_bar():
    # 손님 쪽 판벽 → 직원 쪽: 왼쪽 면 여닫이 문 2짝, 오른쪽 면 컵 놓인 열린 선반 + 문 2짝 (손잡이). 윤곽은 그대로.
    # 커피 머신은 뒷면(회색 민판 + 통풍 틈, 빨간 불·추출구 없음), 오른쪽 끝 컵 2개는 반대쪽(모퉁이 쪽)으로
    im = load('lv-espresso-bar'); src = im.copy(); C = Canvas(im); p = C.p; q = src.load()
    D0, D1, DK, HI = H('55352b'), H('311a18'), H('200f0f'), H('73462c')
    R0, R1, RHI = H('623a28'), H('3e2520'), H('8f5934')
    MET, MET_HI = H('8f989a'), H('dee1e8')
    # 1) 왼쪽 면 (x 4..31)
    lt = lambda x: 33 + (x - 4) // 2
    lb = lambda x: 47 + (x - 8) // 2 - 2           # 아래 2줄(굽)은 앞모습 그대로
    for x in range(4, 32):
        for y in range(lt(x), lb(x) + 1): p[x, y] = D0
    def panel(x0, x1, top, bot, base, sh, hi, dark):
        """문 한 짝: 바깥 틈(dark) + 안쪽 들어간 판(위·왼쪽 그늘, 아래·오른쪽 밝은 줄)"""
        for x in range(x0, x1 + 1):
            t, b = top(x), bot(x)
            for y in range(t, b + 1): p[x, y] = base
            p[x, t] = dark; p[x, b] = dark
        for y in range(top(x0), bot(x0) + 1): p[x0, y] = dark
        for y in range(top(x1), bot(x1) + 1): p[x1, y] = dark
        for x in range(x0 + 2, x1 - 1):
            p[x, top(x) + 2] = sh; p[x, bot(x) - 2] = hi
        for y in range(top(x0 + 2) + 2, bot(x0 + 2) - 1): p[x0 + 2, y] = sh
        for y in range(top(x1 - 2) + 2, bot(x1 - 2) - 1): p[x1 - 2, y] = hi
    panel(6, 17, lambda x: lt(x) + 1, lambda x: lb(x) - 1, D0, D1, HI, DK)
    panel(19, 30, lambda x: lt(x) + 1, lambda x: lb(x) - 1, D0, D1, HI, DK)
    for (x, dy) in ((16, 0), (20, 0)):
        m = (lt(x) + lb(x)) // 2
        p[x, m - 1] = MET_HI; p[x, m] = MET; p[x, m + 1] = MET
    # 2) 오른쪽 면 (x 33..63)
    rt = lambda x: 44 - (x - 36) // 2
    rb = lambda x: 57 - (x - 36) // 2 - 2
    for x in range(33, 64):
        for y in range(rt(x), rb(x) + 1): p[x, y] = R0
    # 열린 선반 (x 35..46): 어두운 안쪽 + 가운데 선반 판 + 컵
    for x in range(35, 47):
        t, b = rt(x) + 1, rb(x) - 1
        for y in range(t, b + 1): p[x, y] = DK
        mid = (t + b) // 2
        p[x, mid] = RHI; p[x, mid + 1] = R1
        p[x, t] = H('080909')
    for y in range(rt(34), rb(34) + 1): p[34, y] = R1
    for y in range(rt(47), rb(47) + 1): p[47, y] = RHI
    def cup(x, ybase):
        p[x, ybase - 2] = MET_HI; p[x + 1, ybase - 2] = H('f9fafa')
        p[x, ybase - 1] = MET_HI; p[x + 1, ybase - 1] = H('b6bcca')
    for x in (37, 41, 44):
        t, b = rt(x) + 1, rb(x) - 1
        mid = (t + b) // 2
        cup(x, mid)          # 위 선반
        cup(x, b + 0) if x != 41 else None
    # 문 2짝 (x 48..55, 56..63)
    panel(49, 55, lambda x: rt(x) + 1, lambda x: rb(x) - 1, R0, R1, RHI, H('2a1712'))
    panel(56, 62, lambda x: rt(x) + 1, lambda x: rb(x) - 1, R0, R1, RHI, H('2a1712'))
    for x in (54, 57):
        m = (rt(x) + rb(x)) // 2
        p[x, m - 1] = MET_HI; p[x, m] = MET; p[x, m + 1] = MET
    # 3) 커피 머신 뒷면: x 39..50, 위 모서리 tf, 아래 bf (↙ 면 기울기)
    tf = lambda x: 12 + (x - 39) // 2
    bf = lambda x: 22 + (x - 39) // 2
    for x in range(39, 51):
        for y in range(tf(x) - 3, tf(x)):
            c = q[x, y]
            if c[3] == 255 and not is_outline(c) and L(c) < 200: p[x, y] = H('767983') if y == tf(x) - 1 else H('6b7072')
        p[x, tf(x)] = H('818a8c')
        for y in range(tf(x) + 1, bf(x)): p[x, y] = H('484954')
        p[x, bf(x)] = H('080909')
    for k in (3, 5, 7):
        for x in range(41, 49): p[x, tf(x) + k] = H('16161b')
    # 전선: 머신 아래 왼쪽에서 상판으로
    for (x, y) in ((40, bf(40) + 1), (39, bf(39) + 2)): p[x, y] = H('16161b')
    # 4) 컵 2개 (x 54..58, y 25..29) → 모퉁이 쪽으로
    cups = {(x, y): q[x, y] for x in range(51, 61) for y in range(24, 31) if q[x, y][3] == 255 and (q[x, y][0] > 150 or q[x, y][:3] in {H('cf664c')[:3], H('865133')[:3], H('a55b27')[:3]})}
    ring = {}
    for (x, y) in list(cups):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                t = (x + dx, y + dy)
                if t not in cups and q[t][3] == 255 and L(q[t]) < 30: ring[t] = q[t]
    allc = dict(cups); allc.update(ring)
    def granite(x, y):
        for k in range(1, 6):
            for s in ((x - 2 * k, y + k), (x + 2 * k, y - k), (x - 2 * k, y - k)):
                c = q[s]
                if s not in allc and c[3] == 255 and 80 < L(c) < 150 and abs(c[0] - c[2]) < 25: return c
        return H('767983')
    for (x, y) in allc:
        # 상판 가장자리 외곽선(바깥쪽이 투명)은 남김
        if any(q[x + a, y + b][3] < 255 for a, b in ((1, 0), (0, 1), (0, -1), (-1, 0))): continue
        p[x, y] = granite(x, y)
    # 머신 받침 아래(물받이·포터필터 자리) 어두운 점 → 상판 화강암
    for x in range(41, 51):
        for y in range(bf(x) + 1, 30):
            c = p[x, y]
            if c[3] == 255 and not (80 < L(c) < 150 and abs(c[0] - c[2]) < 25): p[x, y] = granite(x, y)
    for (x, y), c in sorted(allc.items(), key=lambda t: t[0][1]):
        if any(q[x + a, y + b][3] < 255 for a, b in ((1, 0), (0, 1), (0, -1), (-1, 0))): continue
        p[x - 18, y + 9] = c
    return im

# ───────────────────────── lv-hall-bench ─────────────────────────
# 등받이 의자형이라 점 옮기기로는 안 됨 → 앞모습 치수·색으로 나무 막대(상자)들을 등각 투영해 다시 그림.
# 바닥 좌표: X = ↘(화면 +2,+1), Y = ↗(화면 +2,−1), Z = 위(화면 0,−1). 앞모습: 등받이 X=0 쪽, 앉는 쪽 +X.
# 180° 돌림 = (X, Y) → (XL − X, YL − Y). 그림자는 앞모습 점 그대로 바탕에 둠.
def iso_boxes(boxes, base, SX0, SY0):
    W, Hh = base.size
    im = base.copy(); p = im.load()
    order = sorted(range(len(boxes)), key=lambda i: ((boxes[i][0] + boxes[i][1]) / 2 - (boxes[i][2] + boxes[i][3]) / 2, boxes[i][1], -boxes[i][2]))
    idb = {}; col = {}
    for rank, i in enumerate(order):
        X0, X1, Y0, Y1, Z0, Z1, ct, cl, cr = boxes[i]
        for py in range(Hh):
            for px in range(W):
                sx = px + 0.5; sy = py + 0.5; c = None
                a = (sx - SX0) / 2; b = sy - SY0 + Z1; X = (a + b) / 2; Y = (a - b) / 2
                if X0 <= X < X1 and Y0 <= Y < Y1: c = ct                      # 윗면
                X = (sx - SX0 - 2 * Y0) / 2; Z = SY0 + X - Y0 - sy
                if c is None and X0 <= X < X1 and Z0 <= Z < Z1: c = cl         # ↙ 면
                Y = (sx - SX0 - 2 * X1) / 2; Z = SY0 + X1 - Y - sy
                if c is None and Y0 <= Y < Y1 and Z0 <= Z < Z1: c = cr         # ↘ 면
                if c is not None: idb[(px, py)] = rank; col[(px, py)] = c
    OLc = H('0a0201')
    for (x, y), r in idb.items():
        edge = any((x + dx, y + dy) not in idb or idb[(x + dx, y + dy)] < r for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
        p[x, y] = OLc if edge else col[(x, y)]
    return im

@item
def lv_hall_bench():
    # 등받이가 앞(↘ 가장자리)으로 와서 등받이 뒷면(가로대 2 + 세로 살 6)이 보이고, 살 틈으로 뒤쪽 좌판이 보임.
    # 높은 기둥은 앞 두 모서리, 짧은 다리(팔걸이 받침)는 뒤 두 모서리. 팔걸이는 양옆 그대로
    src = load('lv-hall-bench'); sp = src.load()
    base = Image.new('RGBA', src.size, T); bp = base.load()
    for y in range(src.height):
        for x in range(src.width):
            if sp[x, y][:3] in (H('414242')[:3], H('242525')[:3]): bp[x, y] = sp[x, y]
    LT, MID, TOP, SEAT, SEATF, SEATL = H('bd865d'), H('87583f'), H('daaf79'), H('cc965f'), H('dba063'), H('af7a5a')
    XL, YL, P = 6.0, 15.5, 1.25
    B = []
    def add(X0, X1, Y0, Y1, Z0, Z1, ct, cl, cr):
        B.append((XL - X1, XL - X0, YL - Y1, YL - Y0, Z0, Z1, ct, cl, cr))      # 180° 돌림
    add(0, P, 0, P, 0, 27, TOP, MID, LT); add(0, P, YL - P, YL, 0, 27, TOP, MID, LT)          # 등받이 기둥
    add(XL - P, XL, 0, P, 0, 20, TOP, MID, LT); add(XL - P, XL, YL - P, YL, 0, 20, TOP, MID, LT)  # 팔걸이 다리
    add(0, 1.0, P, YL - P, 14, 27, TOP, MID, LT)                                             # 등받이 판 (살·가로대는 아래에서 줄로)
    for x0 in (1.0, 2.5, 4.0): add(x0, x0 + 1.0, P, YL - P, 11.5, 13.5, SEAT, SEATL, SEATF)  # 좌판 널
    add(5.0, XL, P, YL - P, 11, 13.5, SEATF, SEATL, SEATF)
    add(0, XL, 0, P, 19.5, 21.5, TOP, MID, LT); add(0, XL, YL - P, YL, 19.5, 21.5, TOP, MID, LT)  # 팔걸이
    add(P, XL - P, 0.25, P - 0.25, 10, 11.5, TOP, MID, LT); add(P, XL - P, YL - P + 0.25, YL - 0.25, 10, 11.5, TOP, MID, LT)
    SX0, SY0 = 4, 50
    im = iso_boxes(B, base, SX0, SY0); p = im.load()
    # 등받이 뒷면(↘ 면, 돌린 뒤 X=6): 화면점 = (SX0 + 12 + 2Y', SY0 + 6 − Y' − Z)
    OLc = H('0a0201')
    def fpx(Yp, Z): return int(SX0 + 12 + 2 * Yp), int(SY0 + 6 - Yp - Z)
    Ya, Yb = YL - (YL - P), YL - P            # 돌린 뒤 판의 Y' 범위
    def on_panel(x, y):
        Yp = (x + 0.5 - SX0 - 12) / 2; Z = SY0 + 6 - Yp - (y + 0.5)
        return Ya <= Yp < Yb and 14 <= Z < 27
    # 가로대 경계 (Z=24 위, Z=16 아래) 어두운 줄, 위 가로대 윗줄 밝게
    for x in range(52):
        for y in range(64):
            if not on_panel(x, y) or is_outline(p[x, y]): continue
            Yp = (x + 0.5 - SX0 - 12) / 2; Z = SY0 + 6 - Yp - (y + 0.5)
            if 23.5 <= Z < 24.5 or 15.5 <= Z < 16.5: p[x, y] = OLc
            elif 16.5 <= Z < 23.5:
                # 살: 3칸 주기 (선, 어두운 결, 밝은 면)
                k = (x - SX0 - 12 - int(2 * Ya)) % 3
                p[x, y] = OLc if k == 0 else MID if k == 1 else LT
            elif Z >= 26: p[x, y] = TOP if Z >= 26.5 else LT
    # 외톨이 점 정리 (나무 점 중 이웃 불투명 점이 1개 이하)
    for _ in range(2):
        for y in range(im.height):
            for x in range(im.width):
                c = p[x, y]
                if c[3] == 255 and c[:3] != H('414242')[:3]:
                    n = sum(1 for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + a < im.width and 0 <= y + b < im.height and p[x + a, y + b][3] == 255)
                    if n <= 1: p[x, y] = sp[x, y] if sp[x, y][:3] == H('414242')[:3] else T
    return im


# ───────────────────────── 실행 ─────────────────────────
def lowest_row(im):
    a = im.split()[3]; bb = a.getbbox()
    return bb[3] - 1 if bb else None

def compare(names):
    from PIL import ImageFont
    S = 4; GAP = 16; LBL = 18
    pairs = [(n, load(n), Image.open(OUT + n + '-ne.png').convert('RGBA')) for n in names]
    cols = 2
    cw = max(f.width for _, f, _ in pairs) * S * 2 + GAP * 3
    rows = [pairs[i:i + cols] for i in range(0, len(pairs), cols)]
    rh = [max(f.height for _, f, _ in r) * S + LBL + GAP for r in rows]
    sheet = Image.new('RGBA', (cw * cols, sum(rh)), (214, 214, 218, 255))
    d = ImageDraw.Draw(sheet)
    y = 0
    for r, h in zip(rows, rh):
        for j, (n, f, b) in enumerate(r):
            x = j * cw + GAP
            d.text((x, y + 3), f'{n}   front | back (-ne)   {f.width}x{f.height}', fill=(20, 20, 20, 255))
            sheet.alpha_composite(f.resize((f.width * S, f.height * S), Image.NEAREST), (x, y + LBL))
            sheet.alpha_composite(b.resize((b.width * S, b.height * S), Image.NEAREST), (x + f.width * S + GAP, y + LBL))
        y += h
    sheet.save(OUT + 'compare.png')

if __name__ == '__main__':
    names = sys.argv[1:] or list(ITEMS)
    for n in names:
        im = ITEMS[n]()
        f = load(n)
        assert im.size == f.size, n
        im.save(OUT + n + '-ne.png')
        print(f'{n:18s} size {im.size} front {f.size}  lowest row back {lowest_row(im)} front {lowest_row(f)}')
    if not sys.argv[1:]:
        compare(sorted(ITEMS))
        print('compare.png')
