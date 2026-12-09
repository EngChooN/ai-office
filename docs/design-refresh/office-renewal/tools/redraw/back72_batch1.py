# back72 batch1 — 자리 책상 4장의 반대편 모습(-ne) 손그림
# 앞모습(S, 앱 office/<name>.png)은 직원이 ↖에 앉아 모니터 뒤판·책상 뒤판(↘ 긴 면)이 보인다.
# 180° 돌린 모습: 바닥 윤곽·긴 변 방향(↗)·다리·끝면은 그대로, 상판 위 물건만 반대 자리로 옮기고
# 모니터는 화면 앞면, 그 앞(↘ 가장자리 쪽)에 키보드·마우스, ↘ 긴 면은 직원 쪽(다리 공간·서랍)으로 다시 그린다.
# 상판 위 물건을 지운 자리는 결 방향(↗ 긴 변과 나란히)으로 S의 상판 점을 이어 붙여 메운다.
import os, sys
from PIL import Image, ImageDraw

O = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back72/batch1/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
T = (0, 0, 0, 0)
K = (1, 1, 5, 255)          # S들이 같이 쓰는 외곽선 검정


def load(n):
    return Image.open(O + n + '.png').convert('RGBA')


def rgb(*c):
    return tuple(c) + (255,)


# ───────────────────────── 상판 지우고 메우기 ─────────────────────────
class Top:
    """상판 윤곽: L(왼 끝)·T(먼 끝)·R(오른 끝)·B(가까운 끝) 화면 좌표"""

    def __init__(self, L, Tp, R, Bp):
        self.L, self.T, self.R, self.B = L, Tp, R, Bp

    def back(self, x):            # 상판 뒤쪽 외곽선 y (↖ 변 / ↗ 변)
        if x <= self.T[0]:
            return self.L[1] - (x - self.L[0]) / 2
        return self.T[1] + (x - self.T[0]) / 2

    def front(self, x):           # 상판 앞쪽 외곽선 y (↙ 변 / ↘ 변)
        if x <= self.B[0]:
            return self.L[1] + (x - self.L[0]) / 2
        return self.B[1] - (x - self.B[0]) / 2

    def inside(self, x, y, m=0):
        return self.L[0] + m <= x <= self.R[0] - m and self.back(x) + m <= y <= self.front(x) - m


def outline_rows(S, nw_vis, ne_vis, tx):
    """뒤쪽 외곽선(맨 위 불투명 점) 줄. 보이는 열에서 재고, 가려진 열은 2칸에 1줄 규칙으로 잇는다"""
    a = S.getchannel('A').load(); w, h = S.size
    top_y = lambda x: next(y for y in range(h) if a[x, y] >= 128)
    ys = {}
    for x0, x1 in nw_vis + ne_vis:
        for x in range(x0, x1 + 1): ys[x] = top_y(x)
    def ext(x):
        if x in ys: return ys[x]
        vis = [v for v in ys if (v <= tx) == (x <= tx)]
        v = min(vis, key=lambda v: (abs(v - x), v))
        k = (x - v) // 2 if (x - v) % 2 == 0 else None
        if k is None:           # 홀수 차이: 짝이 맞는 이웃 열 기준
            v2 = min([u for u in vis if (x - u) % 2 == 0], key=lambda u: abs(u - x))
            v, k = v2, (x - v2) // 2
        return ys[v] - k if x <= tx else ys[v] + k
    return {x: ext(x) for x in range(w)}


def clean(im, top, boxes, surface, rows, below=None, ne_band=3, edge_c=K, lip=None, filler=None):
    """boxes 안의 물건 점(상판색 아닌 점)을 지우고 결 방향으로 메운다.
    rows: 열마다 뒤쪽 외곽선 y. 그 위는 투명, 그 줄은 외곽선, 바로 아래 줄은 다시 이어 붙인다.
    below(x,y): 상판 앞 외곽선 아래(옆면)인지 — 메울 때 같은 쪽 점만 가져온다"""
    src = im.copy(); s = src.load(); p = im.load(); w, h = im.size
    below = below or (lambda x, y: y > top.front(x))
    hole = set()
    inb = lambda x, y, bs: any(x0 <= x <= x1 and y0 <= y <= y1 for x0, y0, x1, y1 in bs)
    for y in range(h):
        for x in range(w):
            if not inb(x, y, boxes): continue
            if lip is not None and y >= top.front(x) - lip: continue     # 앞 모서리(두께)·그 아래는 그대로
            e = rows[x]
            if y < e: p[x, y] = T; continue
            if y == e: p[x, y] = edge_c; continue
            if y <= e + 1 or not surface(s[x, y]):
                hole.add((x, y))
    def ok(x, y):
        return 0 <= x < w and 0 <= y < h and (x, y) not in hole and s[x, y][3] == 255 and y > rows[x]
    for (x, y) in sorted(hole):
        e = rows[x]
        near_ne = x > top.T[0] and y <= e + ne_band
        d = (2, 1) if near_ne else (2, -1)
        band = y - e
        got = None
        if filler and band > 1 and not below(x, y):
            p[x, y] = filler(x, y); continue
        for dd in (d, (2, -d[1])):
            for k in range(1, 40):
                for sg in (1, -1):
                    xx, yy = x + sg * k * dd[0], y + sg * k * dd[1]
                    if not ok(xx, yy): continue
                    if band <= 1 and yy - rows[xx] != band: continue
                    if band > 1 and not (surface(s[xx, yy]) and below(xx, yy) == below(x, y)): continue
                    got = s[xx, yy]; break
                if got: break
            if got: break
        if not got and band > 1:            # 마지막: 가장 가까운 상판 점
            cand = [(abs(xx - x) + abs(yy - y), xx, yy) for yy in range(max(0, y - 12), min(h, y + 13))
                    for xx in range(max(0, x - 12), min(w, x + 13))
                    if ok(xx, yy) and surface(s[xx, yy]) and below(xx, yy) == below(x, y) and yy - rows[xx] > 1]
            if cand:
                _, xx, yy = min(cand); got = s[xx, yy]
        p[x, y] = got if got else T
    return im


def grain(S, top, regions, surface, seg=4):
    """상판 결 메우개: S의 깨끗한 상판 점 색을 모아, ↗(긴 변) 방향으로 seg칸씩 같은 색이 이어지는 줄결을 만든다"""
    s = S.load()
    smp = [s[x, y] for x0, y0, x1, y1 in regions for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)
           if surface(s[x, y]) and top.inside(x, y, 1)]
    hsh = lambda a, b: ((a * 73856093) ^ (b * 19349663) ^ 0x5bd1e995) & 0xffffffff
    def f(x, y):
        st = para(top.L, 0, 0, x, y)
        band = int((st[1] * 2) // 1)
        sg = int((st[0] + hsh(band, 7) % seg) // seg)
        return smp[hsh(band, sg) % len(smp)]
    return f


# ───────────────────────── 그리기 도구 ─────────────────────────
def para(P0, a, b, x, y):
    """평행사변형 평면 좌표: P0에서 ↗(2,-1)로 a칸, ↘(2,1)로 b칸. (s,t) 반환"""
    dx = x + 0.5 - P0[0]; dy = y + 0.5 - P0[1]
    t = (dx / 2 + dy) / 2; s = (dx / 2 - dy) / 2
    return s, t


def draw_flat(im, P0, a, b, fill, edge=K, side=None):
    """상판에 놓인 납작한 물건(키보드·종이 등). fill(s,t,x,y)->색. side: 앞쪽 두께 1줄 색. 둘레는 외곽선"""
    p = im.load(); w, h = im.size
    inside = lambda x, y: (lambda st: 0 <= st[0] < a and 0 <= st[1] < b)(para(P0, a, b, x, y))
    pts = {(x, y) for y in range(h) for x in range(w) if inside(x, y)}
    sd = {(x, y + 1) for (x, y) in pts if (x, y + 1) not in pts} if side else set()
    al = pts | sd
    ol = {(x + dx, y + dy) for (x, y) in al for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))} - al
    for q in ol:
        if 0 <= q[0] < w and 0 <= q[1] < h: p[q] = edge
    for q in sd: p[q] = side
    for (x, y) in pts: p[x, y] = fill(*para(P0, a, b, x, y), x, y)
    return al


def monitor(im, x0, yb0, w=17, h=13, C=None, stand=True, foot=None):
    """화면 앞면이 ↘를 보는 모니터. x0: 왼쪽 외곽선 열, yb0: 왼쪽 열의 아래 외곽선 y.
    위·아래 변은 2칸에 1줄씩 올라간다(↗). C: 색 사전"""
    p = im.load()
    def col(i):                       # i열의 (위 외곽선 y, 아래 외곽선 y)
        yb = yb0 - (i + 1) // 2
        return yb - h + 1, yb
    cx = x0 + w // 2
    if stand:
        # 받침 목: 화면 아래 가운데에서 받침판까지 (화면 뒤에 붙어 있어 아래로만 보임)
        _, ybc = col(w // 2)
        fy = ybc + 2
        # 받침판: 작은 납작한 평행사변형(목 앞쪽)
        draw_flat(im, (cx - 3, fy + 1), 2, 1, lambda s, t, x, y: C['foot2'] if s + t < 1.6 else C['foot'], K, C['foot'])
        for y in range(ybc - 1, fy + 1):
            p[cx, y] = C['neck']; p[cx + 1, y] = C['neck2']
    for i in range(w):
        x = x0 + i; yt, yb = col(i)
        for y in range(yt, yb + 1):
            v = y - yt
            if i == 0 or i == w - 1 or y == yt or y == yb: c = K
            elif i == 1: c = C['side']                      # 왼쪽 옆 두께(빛 받는 면)
            elif v == 1: c = C['bezel_hi']                  # 위 테두리
            elif y == yb - 1: c = C['bezel_lo']             # 아래 테두리
            elif i == w - 2: c = C['bezel']                 # 오른쪽 테두리
            elif i == 2: c = C['bezel']                     # 왼쪽 테두리
            else:
                c = C['screen']
                # 화면 반사: 왼쪽 위에서 오른쪽 아래로 비스듬한 옅은 띠
                if (v - 2) - (i - 3) // 2 in (0,) and 3 <= i <= 8: c = C['glare']
                if v >= h - 4 and i >= w - 6: c = C['screen_lo']
            p[x, y] = c
    return col


# ───────────────────────── 1) 흰 책상 ─────────────────────────
def white():
    n = 'x-desk-white-2'; S = load(n); im = S.copy()
    top = Top((2, 29), (34.5, 12.5), (50, 21), (18, 37))
    surface = lambda c: c[3] == 255 and min(c[:3]) >= 205 and max(c[:3]) - min(c[:3]) < 20
    rows = outline_rows(S, [(2, 18)], [(37, 40), (49, 50)], 34)
    # 물건 자리: 모니터·받침, 왼쪽 검은 소품 둘, 오른쪽 공유기·안테나
    boxes = [(19, 4, 37, 31), (13, 19, 22, 35), (36, 12, 48, 24), (38, 24, 43, 25), (44, 12, 47, 22)]
    s = S.load()
    router = {(x, y): s[x, y] for x in range(37, 46) for y in range(14, 24)
              if s[x, y][3] == 255 and not surface(s[x, y]) and (x, y) not in ((37, 20), (37, 14), (38, 14))}
    clean(im, top, boxes, surface, rows)
    p = im.load()
    Q = rgb(237, 240, 242); P_ = rgb(224, 230, 237); O_ = rgb(210, 214, 217); M_ = rgb(190, 192, 194)
    L_ = rgb(179, 189, 196); J_ = rgb(158, 170, 179); G_ = rgb(146, 147, 155); I_ = rgb(157, 157, 168)
    # ── ↘ 긴 면 = 직원 쪽: 다리 공간. 가림판은 반대편(↖)으로 가서 더 안쪽·그늘, 오른쪽 끝판 안쪽 면이 더 넓게 보인다
    front_row = lambda x: 37 - (x - 18 + 1) // 2           # 상판 앞 외곽선 아래 마지막 상판 줄
    for x in range(20, 46):
        ye = front_row(x)
        for y in range(ye + 1, 50): p[x, y] = T
        p[x, ye] = M_                                       # 상판 앞 모서리(두께)
        p[x, ye + 1] = K if x < 40 else K                   # 상판 밑 그늘 선
        if x >= 40:                                         # 오른쪽 끝판 안쪽 면(↙를 봄)
            yb = 36 + (x - 40) // 2                         # 바닥 외곽선이 S 끝판 바닥 줄과 같게
            for y in range(ye + 2, yb + 1): p[x, y] = rgb(107, 112, 114) if y <= ye + 3 else rgb(120, 126, 128)
            p[x, yb + 1] = K
        else:                                               # 가림판 안쪽 면(↘를 봄) — S보다 (-2,-1) 안쪽
            yb = 45 - (x - 19) // 2
            for y in range(ye + 2, yb + 1):
                p[x, y] = G_ if y <= ye + 3 else I_
            p[x, yb + 1] = K
    # 가림판과 끝판 안쪽 면이 만나는 안쪽 모서리
    for y in range(front_row(39) + 2, 36): p[39, y] = rgb(107, 112, 114)
    # ── 상판 위: 모니터(화면 앞면), 받침, 키보드·마우스, 공유기(왼쪽 앞 끝으로)
    MC = dict(side=rgb(120, 126, 128), bezel_hi=rgb(98, 97, 104), bezel=rgb(68, 70, 80), bezel_lo=rgb(36, 37, 37),
              screen=rgb(55, 58, 69), screen_lo=rgb(50, 50, 60), glare=rgb(79, 82, 92),
              neck=rgb(82, 84, 92), neck2=rgb(55, 58, 69), foot=rgb(50, 50, 60), foot2=rgb(79, 82, 92))
    def kb(s_, t, x, y):
        if t < 0.35: return rgb(98, 97, 104)                # 먼 쪽 테
        return rgb(79, 82, 92) if (x + y) % 2 else rgb(55, 58, 69)
    monitor(im, 16, 24, 17, 13, MC)
    draw_flat(im, (20, 29), 5, 2, kb, K, rgb(36, 37, 37))
    # 마우스(키보드 오른쪽 ↗)
    for (x, y), c in {(38, 22): K, (39, 22): K, (37, 23): K, (38, 23): rgb(98, 97, 104), (39, 23): rgb(68, 70, 80), (40, 23): K,
                      (38, 24): K, (39, 24): K}.items():
        p[x, y] = c
    # 공유기: S의 오른쪽 뒤 끝 → 왼쪽 앞 끝 (바닥 자리 점대칭), 안테나는 상자 반대쪽 모서리로
    dx, dy = -30, 7
    for (x, y), c in router.items():
        if x == 46: continue
        p[x + dx, y + dy] = c
    for y in range(22, 29): p[8, y] = K
    return im, S, top


# ───────────────────────── 2) 높이 조절 책상(나무 상판·T 다리) ─────────────────────────
# 다리·상판 두께는 좌우 대칭이라 그대로. 모니터 팔 기둥은 S의 오른쪽 끝(↘ 가장자리) → 왼쪽 끝(↖ 가장자리)
# S 왼쪽 끝의 흰 키보드는 화면 앞(↘ 가장자리 쪽)으로, 상판 밑에 늘어진 선은 반대편으로 가 상판에 가린다
def standing():
    n = 'desk-standing-back'; S = load(n); im = S.copy(); s = S.load()
    top = Top((4, 24), (34, 8.5), (47, 15), (17, 30))
    wood = lambda c: c[3] == 255 and c[0] > 130 and c[0] - c[2] > 45 and c[0] > c[1] > c[2]
    rows = outline_rows(S, [(4, 9), (18, 19)], [(44, 47)], 34)
    boxes = [(19, 0, 37, 24), (33, 4, 44, 20), (5, 18, 20, 29)]
    clean(im, top, boxes, wood, rows, lip=0.5)
    p = im.load()
    # 상판 밑에 늘어진 선(앞 외곽선 아래 회색 고리) 지우기
    for x in range(24, 34):
        ol = 31 - (x - 21 + 1) // 2                          # 앞 모서리 아래 외곽선 줄
        for y in range(ol + 1, 36):
            if not (39 <= x <= 42): p[x, y] = T
    # ── 모니터(팔에 매달림, 받침 없음)
    MC = dict(side=rgb(117, 123, 134), bezel_hi=rgb(90, 95, 97), bezel=rgb(68, 70, 80), bezel_lo=rgb(36, 37, 37),
              screen=rgb(55, 58, 69), screen_lo=rgb(42, 45, 54), glare=rgb(79, 82, 92))
    # 모니터 팔 기둥: ↖ 가장자리 왼쪽 끝에 집게로 물림
    P0_ = rgb(179, 189, 196); PZ = rgb(169, 177, 195); PY = rgb(158, 170, 179); PL = rgb(97, 109, 120); PG = rgb(90, 95, 97)
    px_ = 10
    for y in range(9, 22):
        p[px_ - 1, y] = K; p[px_, y] = PY if y > 10 else P0_; p[px_ + 1, y] = PL; p[px_ + 2, y] = K
    for x in range(px_ - 1, px_ + 3): p[x, 8] = K
    # 집게(상판 가장자리를 무는 받침): 한 칸 넓은 짧은 토막
    for y in range(20, 23): p[px_ - 2, y] = K; p[px_ + 3, y] = K
    for y in range(20, 22):
        p[px_ - 1, y] = PZ; p[px_, y] = PY; p[px_ + 1, y] = PL; p[px_ + 2, y] = PG
    for x in range(px_ - 1, px_ + 3): p[x, 22] = K
    # 팔: 기둥 위쪽에서 모니터 뒤로 (↘로 내려가며 2칸에 1줄)
    for i, x in enumerate(range(px_ + 3, 16)):
        y = 11 + i // 2
        p[x, y - 1] = K; p[x, y] = P0_; p[x, y + 1] = PL; p[x, y + 2] = K
    monitor(im, 15, 21, 17, 13, MC, stand=False)
    # ── 흰 키보드(S 왼쪽 끝 키보드의 색) + 마우스
    W2 = rgb(237, 240, 242); W3 = rgb(249, 250, 250); W1 = rgb(193, 202, 205); WZ = rgb(169, 177, 195); WY = rgb(158, 170, 179)
    def kb(s_, t, x, y):
        if t < 0.35: return W1
        return W3 if (x + y) % 2 else WZ
    draw_flat(im, (16, 24), 5, 2, kb, K, rgb(145, 155, 166))
    for (x, y), c in {(33, 16): K, (34, 16): K, (32, 17): K, (33, 17): W3, (34, 17): W1, (35, 17): K,
                      (33, 18): K, (34, 18): K}.items():
        p[x, y] = c
    return im, S, top


# ───────────────────────── 3) 호두나무 서랍 책상 ─────────────────────────
# S의 ↘ 긴 면은 통짜 뒤판(양쪽 서랍장 뒷면 + 가운데 가림판). 돌리면 ↘ 면이 직원 쪽:
# 양쪽 서랍장 앞면(서랍 3단·손잡이), 가운데는 다리 공간(오른쪽 서랍장 안쪽 옆면이 보이고 아래는 바닥)
def walnut():
    n = 'desk-walnut-back'; S = load(n); im = S.copy(); s = S.load()
    top = Top((2, 28), (34, 12), (49, 19.5), (18, 36))
    wood = lambda c: c[3] == 255 and c[0] >= 50 and c[0] - c[2] >= 18 and c[0] > c[1] + 10
    rows = outline_rows(S, [(2, 9)], [(45, 49)], 34)
    # 소품 떼어 두기 (상판색 아닌 점)
    def cut(box, extra=lambda x, y: True):
        x0, y0, x1, y1 = box
        return {(x, y): s[x, y] for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)
                if s[x, y][3] == 255 and not wood(s[x, y]) and y > rows[x] and extra(x, y)}
    phone = cut((9, 18, 20, 26))            # 왼쪽 뒤: 회색 전화기
    note = cut((7, 24, 14, 30))             # 왼쪽 앞: 흰 메모지(납작)
    # 오른쪽 뒤 모서리 무리: 나무 상자(상판과 같은 나무색이라 칸째로), 그 앞 회색 기기, 오른쪽 가는 스탠드
    tray = {(x, y): s[x, y] for x in range(36, 42) for y in range(13, 18) if s[x, y][3] == 255 and y >= rows[x]}
    dev = cut((38, 18, 42, 21))
    lamp = cut((43, 12, 45, 20))
    boxes = [(20, 5, 37, 32), (7, 17, 21, 33), (35, 10, 47, 23)]
    clean(im, top, boxes, wood, rows, lip=0.5, filler=grain(S, top, [(2, 22, 10, 32), (44, 16, 49, 26), (20, 26, 34, 31)], wood))
    p = im.load()
    BK = rgb(5, 0, 0); i_ = rgb(22, 12, 9); k_ = rgb(36, 20, 16); n_ = rgb(44, 30, 30); q_ = rgb(53, 34, 35)
    t_ = rgb(61, 41, 41); x_ = rgb(79, 47, 45); z_ = rgb(81, 58, 47); D_ = rgb(97, 71, 61); F_ = rgb(109, 74, 55)
    H_ = rgb(117, 88, 75); O_ = rgb(157, 146, 140); P_ = rgb(154, 150, 151)
    bot = lowest_rows(S)
    # ↘ 면 위 끝(상판 두께 아래 첫 줄): S의 뒤판 윗줄
    face_top = lambda x: 39 - (x - 17) // 2                 # x=18 → 39 … x=48 → 24
    # ── 서랍장 앞면: 서랍 3단
    def pedestal(xa, xb):
        for x in range(xa, xb + 1):
            yt = face_top(x); yb = bot[x] - 3                 # 아래 3줄(받침 몰딩·외곽선)은 S 그대로
            Hh = yb - yt
            cuts = [yt + round(Hh * f) for f in (0.36, 0.68)]
            for y in range(yt, yb + 1):
                c = z_
                if y == yt: c = n_                                  # 상판 밑 그늘
                elif y in cuts: c = BK                              # 서랍 사이 틈
                elif y - 1 in cuts or y == yt + 1: c = D_           # 서랍 윗가장자리 빛
                elif y + 1 in cuts or y == yb: c = q_               # 서랍 아랫가장자리 그늘
                if x == xa: c = H_ if c not in (BK,) else c        # 왼쪽 모서리 빛
                elif x == xb: c = t_ if c not in (BK,) else c      # 오른쪽 모서리 그늘
                p[x, y] = c
            # 손잡이: 가운데 열, 서랍마다 위에서 두 번째 줄
            if x in ((xa + xb) // 2, (xa + xb) // 2 + 1):
                for y0 in [yt + 1] + [cy + 1 for cy in cuts]:
                    p[x, y0 + 2] = O_ if x == (xa + xb) // 2 else P_
                    p[x, y0 + 3] = i_
    pedestal(18, 26)
    pedestal(38, 48)
    # ── 다리 공간 (x 27~37): 오른쪽 서랍장 안쪽 옆면(↙를 봄) + 아래는 바닥
    for x in range(27, 38):
        yt = face_top(x)
        ib = 41 - (37 - x + 1) // 2                          # 안쪽 옆면 바닥 줄 (↖로 올라감, x37에서 서랍장 바닥과 같은 줄)
        for y in range(yt, 56):
            if y == yt: c = i_
            elif y <= yt + 1: c = k_                         # 상판 밑 깊은 그늘
            elif y <= ib: c = n_ if x < 36 else q_           # 안쪽 옆면
            elif y == ib + 1: c = BK                         # 안쪽 옆면 바닥 외곽선
            else: c = T
            p[x, y] = c
    for y in range(face_top(37), 43): p[37, y] = BK          # 서랍장 왼쪽 모서리 외곽선(바닥 42까지)
    for y in range(face_top(27), 47): p[26, y] = BK if y > face_top(26) else p[26, y]
    # ── 상판 위: 모니터·받침, 키보드·마우스, 소품 자리 바꾸기
    MC = dict(side=rgb(117, 123, 134), bezel_hi=rgb(90, 95, 97), bezel=rgb(68, 70, 80), bezel_lo=rgb(33, 37, 48),
              screen=rgb(55, 58, 69), screen_lo=rgb(50, 50, 60), glare=rgb(76, 75, 83),
              neck=rgb(90, 95, 97), neck2=rgb(55, 58, 69), foot=rgb(50, 50, 60), foot2=rgb(76, 75, 83))
    # 오른쪽 소품 → 왼쪽 앞 끝. 서 있는 물건은 각자 바닥 자리를 점대칭(중심 25.5,23.75)으로 옮김 —
    # 앞뒤 순서도 뒤집혀 S에서 상자 앞에 있던 기기가 이제 상자 뒤, 스탠드는 왼쪽
    for (x, y), c in lamp.items(): p[x - 36, y + 7] = c       # 바닥 (43.5,20) → (7.5,27.5)
    for (x, y), c in dev.items(): p[x - 29, y + 6] = c        # (40,21) → (11,26.5)
    for (x, y), c in tray.items(): p[x - 27, y + 13] = c      # (39,17) → (12,30.5)
    monitor(im, 15, 22, 17, 13, MC)
    def kb(s_, t, x, y):
        if t < 0.35: return rgb(90, 95, 97)
        return rgb(76, 75, 83) if (x + y) % 2 else rgb(55, 58, 69)
    draw_flat(im, (16, 29), 5, 2, kb, K, rgb(33, 37, 48))
    # 왼쪽 소품 → 오른쪽 끝: 메모지는 납작해서 점 그대로 점대칭, 전화기는 바닥 (15,25) → (36,22.5)
    for (x, y), c in note.items(): p[51 - x, 47 - y] = c
    for (x, y), c in phone.items(): p[x + 22, y - 2] = c
    for (x, y), c in {(32, 24): K, (33, 24): K, (31, 25): K, (32, 25): rgb(90, 95, 97), (33, 25): rgb(68, 70, 80), (34, 25): K,
                      (32, 26): K, (33, 26): K}.items():
        p[x, y] = c
    return im, S, top


# ───────────────────────── 4) 대나무 책상(다리 4개·옆 가로대) ─────────────────────────
# S의 ↘ 면은 큰 뒤판. 돌리면 그 판은 ↖ 쪽으로 가서 거의 다 상판에 가리고, ↘ 면은 직원 쪽: 앞 띠(에이프런)만 남고 아래는 트임.
# 트인 곳으로 오른쪽 끝(S의 ↙ 끝 구조가 돌아온 것)의 가로대 안쪽이 조금 보이고, 왼쪽 끝 트임으로는 ↖로 간 뒤판 안쪽이 조금 보인다
def bamboo():
    n = 'desk-bamboo-back'; S = load(n); im = S.copy(); s = S.load()
    top = Top((2, 29.5), (34.5, 11.5), (50, 20), (18, 37))
    wood = lambda c: c[3] == 255 and c[0] >= 150 and c[0] - c[2] >= 60 and c[0] > c[1] > c[2]
    rows = outline_rows(S, [(2, 20)], [(49, 50)], 34)
    holder = {(x, y): s[x, y] for x in range(40, 47) for y in range(13, 22)
              if s[x, y][3] == 255 and y >= rows[x] - 1 and (sum(s[x, y][:3]) < 400 or s[x, y][2] > s[x, y][0])}
    boxes = [(20, 5, 38, 31), (6, 18, 21, 33), (37, 12, 48, 24), (21, 29, 38, 39)]
    clean(im, top, boxes, wood, rows, lip=0.5, filler=grain(S, top, [(2, 22, 12, 31), (38, 18, 46, 27), (22, 24, 38, 31)], wood, 3))
    p = im.load()
    a_ = rgb(5, 0, 0); d_ = rgb(14, 0, 0); i_ = rgb(33, 2, 0); m_ = rgb(62, 37, 17); t_ = rgb(102, 67, 39)
    A_ = rgb(132, 99, 67); B_ = rgb(156, 105, 49); C_ = rgb(160, 110, 72); G_ = rgb(177, 127, 78); I_ = rgb(193, 142, 84)
    L_ = rgb(204, 150, 95); N_ = rgb(202, 159, 110); O_ = rgb(214, 165, 104)
    # ── ↘ 면: 상판 앞 모서리 아래 앞 띠 4줄, 그 아래 트임
    ftop = lambda x: 37 - (x - 18 + 1) // 2                    # 상판 앞 외곽선 줄
    for x in range(20, 46):
        f = ftop(x)
        for y in range(f + 1, 50): p[x, y] = T
        for k, c in enumerate((N_, O_, L_, I_, B_)): p[x, f + 1 + k] = c
        p[x, f + 6] = a_
    for x in range(20, 46): p[x, ftop(x)] = i_                 # 상판 앞 모서리 선(뒤판 없이 또렷하게)
    # ↙ 끝 앞 띠: S에는 키보드 선이 걸쳐 있었음 → 선 없이 깨끗한 띠로 (다리 사이 x7~19)
    for x in range(7, 20):
        fe = int(29.5 + (x - 2) / 2)                           # 상판 앞(↙) 외곽선 줄
        ab = 31 + x // 2 if x <= 15 else 38                     # 띠 아래 외곽선 (앞다리 위는 다리 시작 전까지)
        if x >= 18: fe = ftop(x)
        for y in range(fe, ab + 1):
            if y == fe: c = i_
            elif y == fe + 1: c = N_ if x < 18 else N_
            elif y == ab: c = a_ if x <= 15 else (B_ if x < 18 else I_)
            elif x >= 18: c = (O_, L_, I_, B_)[min(y - fe - 2, 3)]
            else: c = G_ if y == fe + 2 else (B_ if y == ab - 1 else C_)
            p[x, y] = c
    for y in range(ftop(16) + 1, 39): p[16, y] = a_ if y > 35 else p[16, y]     # 앞다리 왼쪽 외곽선 잇기
    # 오른쪽 끝 가로대 안쪽 면(↙를 봄): 오른쪽 앞다리(x46)에서 ↖로 들어가며 앞 띠 뒤로 숨는다
    for x in range(36, 46):
        yb = 35 - (46 - x + 1) // 2                            # 가로대 아랫줄
        for y in range(yb - 3, yb + 2):
            if p[x, y][3] != 0: continue
            p[x, y] = a_ if y in (yb - 3, yb + 1) else (A_ if y == yb else C_)
    # 왼쪽 끝 트임 안: ↖로 옮겨 간 뒤판의 안쪽 면(그늘)
    for x in range(7, 11):
        for y in range(34, 40 - (x - 7 + 1) // 2):
            if p[x, y][3] == 0: p[x, y] = (t_ if y <= 34 + (x - 7) // 2 + 1 else A_) if y < 39 - (x - 7 + 1) // 2 else a_
    # ── 상판 위: 모니터·받침, 흰 키보드·마우스, 연필꽂이(오른쪽 뒤 → 왼쪽 앞)
    for (x, y), c in holder.items(): p[x - 34, y + 8] = c       # 바닥 (43,20.5) → (9,29)
    MC = dict(side=rgb(117, 123, 134), bezel_hi=rgb(90, 95, 97), bezel=rgb(76, 75, 83), bezel_lo=rgb(42, 45, 54),
              screen=rgb(68, 70, 80), screen_lo=rgb(55, 58, 69), glare=rgb(90, 95, 97),
              neck=rgb(90, 95, 97), neck2=rgb(55, 58, 69), foot=rgb(55, 58, 69), foot2=rgb(76, 75, 83))
    monitor(im, 15, 24, 17, 13, MC)
    W0 = rgb(249, 250, 250); WZ = rgb(233, 232, 224); WY = rgb(220, 218, 211); WU = rgb(188, 185, 178); WP = rgb(165, 162, 162)
    def kb(s_, t, x, y):
        if t < 0.35: return WY
        return W0 if (x + y) % 2 else WU
    draw_flat(im, (16, 30), 5, 2, kb, rgb(33, 2, 0), WP)
    for (x, y), c in {(33, 24): i_, (34, 24): i_, (32, 25): i_, (33, 25): W0, (34, 25): WY, (35, 25): i_,
                      (33, 26): i_, (34, 26): i_}.items():
        p[x, y] = c
    return im, S, top


RESULTS = {}


def build():
    im, S, top = white()
    RESULTS['x-desk-white-2'] = im
    im, S, top = standing()
    RESULTS['desk-standing-back'] = im
    im, S, top = walnut()
    RESULTS['desk-walnut-back'] = im
    im, S, top = bamboo()
    RESULTS['desk-bamboo-back'] = im


def lowest_rows(im):
    a = im.getchannel('A').load(); w, h = im.size; r = []
    for x in range(w):
        ys = [y for y in range(h) if a[x, y] >= 128]
        r.append(ys[-1] if ys else None)
    return r


PAIRS = [('x-desk-white-2', 'desk-white'), ('desk-standing-back', 'desk-standing'),
         ('desk-walnut-back', 'desk-walnut'), ('desk-bamboo-back', 'desk-bamboo')]

if __name__ == '__main__':
    build()
    for n, im in RESULTS.items():
        im.save(OUT + n + '-ne.png')
    # 비교판: 줄마다 [S | 만든 그림 | R], 6배
    Z = 6; rows = [p for p in PAIRS if p[0] in RESULTS]
    sheet = Image.new('RGBA', ((52 + 52 + 64) * Z + 60, len(rows) * (64 * Z + 24) + 8), (150, 170, 150, 255))
    dr = ImageDraw.Draw(sheet)
    for i, (n, r) in enumerate(rows):
        y0 = 8 + i * (64 * Z + 24)
        dr.text((10, y0 - 2), n + '  |  -ne  |  ' + r, fill=(0, 0, 0, 255))
        x = 10
        for im in (load(n), RESULTS[n], load(r)):
            sheet.alpha_composite(im.resize((im.width * Z, im.height * Z), Image.NEAREST), (x, y0 + 12))
            x += im.width * Z + 20
    sheet.save(B + 'compare.png')
    for n, im in RESULTS.items():
        a, b = lowest_rows(load(n)), lowest_rows(im)
        diff = [(x, a[x], b[x]) for x in range(52) if a[x] != b[x]]
        print(n, im.size, 'bottom diffs', diff)
