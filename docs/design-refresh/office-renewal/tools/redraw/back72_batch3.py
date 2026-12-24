# back72 batch3 — 자리 책상 4종 반대편(-ne) 그림. 원본 S(<name>-back.png, 앱 그림)를 180° 돌린 모습을 1배로 손으로 그린다.
# 그림판·바닥 윤곽(2×1)·긴 변 방향(↗)은 S 그대로. 보이는 면만 바꾼다: 직원이 ↘쪽에 앉아 ↖를 보므로
# 모니터는 화면 앞면, 키보드는 ↘ 가장자리 근처, ↘ 긴 면은 다리 들어가는 빈 곳. 색은 S 그림판 우선.
import os, sys
from PIL import Image, ImageDraw

O = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back72/batch3/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
T = (0, 0, 0, 0)


def load(n):
    return Image.open(O + n + '.png').convert('RGBA')


def c4(rgb):
    return tuple(rgb) + (255,) if len(rgb) == 3 else tuple(rgb)


def put(p, x, y, c, w=52, h=64):
    if 0 <= x < w and 0 <= y < h:
        p[x, y] = c4(c) if c[3:] != (0,) else T


def clear(p, x0, y0, x1, y1, keep=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if keep and keep(x, y): continue
            p[x, y] = T


def fill(p, x0, y0, x1, y1, c, cond=None):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if cond and not cond(x, y): continue
            p[x, y] = c4(c)


def iso_box(p, ox, oy, L, D, Hh, top, left, right, ol=None, top_fn=None):
    """바닥 왼쪽 귀퉁이(ox,oy)에서 긴 변 L칸(2,-1)·짧은 변 D칸(2,1)·높이 Hh 상자. 보이는 면: 위·↙·↘.
    top_fn(x,y,a,b)가 있으면 윗면 색을 그걸로(a: 긴 변 위치 0..2L, b: 짧은 변 위치 0..2D)"""
    pts = {}
    nx_, ny_ = ox + 2 * D, oy + D                     # 가까운 귀퉁이
    rx_ = nx_ + 2 * L                                 # 오른쪽 귀퉁이
    for x in range(ox, rx_ + 1):
        # 앞(아래쪽) 경계: ↙면·↘면 바닥선
        if x <= nx_: yb = oy + (x - ox) // 2
        else: yb = ny_ - (x - nx_ + 1) // 2
        yt_ = yb - Hh                                 # 윗면 앞 경계
        fx = ox + 2 * L                               # 먼 귀퉁이 x
        if x <= fx: yu = oy - (x - ox + 1) // 2 - Hh
        else: yu = (oy - L) + (x - fx) // 2 - Hh
        for y in range(yu, yt_ + 1):
            dx_, dy_ = x - ox, y - (oy - Hh)
            a = (dx_ - 2 * dy_) / 2.0; b = (dx_ + 2 * dy_) / 2.0
            pts[(x, y)] = top_fn(x, y, a, b) if top_fn else top
        for y in range(yt_ + 1, yb + 1):
            pts[(x, y)] = left if x < nx_ or (x == nx_ and False) else right
    if ol:
        sh = set(pts)
        for (x, y) in list(pts):
            if any((x + ex, y + ey) not in sh for ex, ey in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                pts[(x, y)] = ol
    for (x, y), c in pts.items():
        if 0 <= x < 52 and 0 <= y < 64: p[x, y] = c4(c)
    return pts


def lowest_cols(im):
    a = im.load(); w, h = im.size; r = []
    for x in range(w):
        ys = [y for y in range(h) if a[x, y][3] >= 128]
        r.append(ys[-1] if ys else -1)
    return r


# ───────────────────────── 파스텔 책상 ─────────────────────────
# S: 양 끝 판다리 + ↘쪽 가림판(직원 반대쪽), 위에 흰 모니터(뒤판)·흰 키보드(↖쪽)·라벤더 화분(오른쪽 먼 귀퉁이)
# 돌리면: 가림판은 먼 쪽(↖)으로 가서 상판에 가려 안 보임 → ↘ 긴 면은 상판 두께 띠 + 빈 다리 공간,
# 빈 공간 안으로 오른쪽 판다리 안쪽 면(그늘)이 보임. 왼쪽 판다리(↙ 끝면)는 반대편 판다리라 모양 그대로.
# 모니터는 먼 쪽 가운데로(화면 앞면), 키보드·마우스는 그 앞 ↘ 가장자리 근처, 화분은 왼쪽 가까운 끝으로.
def pastel():
    S = load('desk-pastel-back'); out = S.copy(); p = out.load(); s = S.load()
    C_ = (182, 226, 196); A_ = (157, 197, 171); B_ = (129, 173, 146); H_ = (114, 155, 137)
    E_ = (0, 9, 1); G_ = (5, 6, 7); N_ = (90, 95, 97); K_ = (116, 134, 136)
    D_ = (210, 214, 217); J_ = (193, 202, 205); L_ = (249, 250, 250); P_ = (224, 230, 237)
    U_ = (190, 192, 194); V_ = (170, 171, 174); I_ = (107, 112, 114); Sg = (145, 155, 166)
    SH = (92, 128, 112)                                  # 책상 밑 그늘(새 색, H보다 한 단계 어둡게)
    SC0 = (36, 37, 37); SC1 = (49, 52, 54); SC2 = (68, 70, 80); SC3 = (107, 109, 121)   # 화면 (S 회색 + R 화면색)

    def y_line(x): return 37 - (x - 21) // 2           # ↘ 윗모서리 진한 선(S)
    def y_far(x): return 28 - (x - 1) // 2 if x <= 34 else 12 + (x - 33) // 2   # 먼 쪽 윤곽

    # 1) 화분(S 오른쪽 먼 귀퉁이) 점 뽑아 두기
    pot = {}
    for y in range(12, 22):
        for x in range(39, 47):
            c = s[x, y]
            if c[3] == 0: continue
            if y >= 18 and x < 42: continue                 # 모니터 그림자(B)
            if c[:3] == B_ and y >= 18: continue
            if y >= 20 and x >= 45: continue                  # 상판 오른쪽 귀퉁이 윤곽
            pot[(x, y)] = c

    # 2) 상판 위 물건 지우기: 위쪽 윤곽 위는 비우고, 상판 안은 C
    for x in range(14, 50):
        top = y_far(x)
        bot = (y_line(x) - 1) if x >= 20 else 33 - (19 - x) // 2 - 1
        if x >= 47: bot = 21
        for y in range(0, bot + 1):
            if y < top: p[x, y] = T
            elif y == top: p[x, y] = c4(G_ if x % 3 else E_)
            else: p[x, y] = c4(C_)
    # ↙ 위 모서리 선 위(14~19열) 키보드 그림자 점 정리
    for x in range(14, 20):
        for y in range(y_far(x) + 1, 40):
            if s[x, y][:3] in (E_, (36, 37, 37), (73, 75, 75), (65, 66, 66), (190, 192, 194), (193, 202, 205),
                               (210, 214, 217), (185, 196, 216), (134, 182, 193), (157, 157, 168), (170, 171, 174),
                               (33, 46, 23), (107, 112, 114), (49, 52, 54)) and y < 31 - (19 - x) // 2:
                p[x, y] = c4(C_)
    # 오른쪽 귀퉁이 윤곽(S 그대로 이어지게)
    for x, y in ((47, 19), (48, 19), (49, 20)): p[x, y] = c4(G_)
    p[46, 19] = c4(G_); p[45, 18] = c4(G_); p[46, 18] = T; p[47, 18] = T
    for x, y in ((46, 20), (47, 20), (48, 20), (46, 21), (47, 21), (48, 21)): p[x, y] = c4(C_)
    p[49, 21] = c4(G_)

    # 3) ↘ 긴 면: 가림판 → 상판 두께 띠(H 선 + A 두 줄 + 윤곽) 아래는 빈 다리 공간
    for x in range(20, 46):
        yl = y_line(x)
        for y in range(yl, 64):
            v = y - yl
            if v == 0: p[x, y] = c4(H_)
            elif v in (1, 2): p[x, y] = c4(A_)
            elif v == 3: p[x, y] = c4(E_)
            else: p[x, y] = T
    p[19, 39] = c4(E_); p[19, 40] = s[19, 40]
    # 오른쪽 판다리 안쪽 면(↙을 봄, 상판 밑이라 그늘)
    for x in range(30, 46):
        yf = 39 - (46 - x) // 2                             # 바닥에 닿는 아래 윤곽
        y0 = y_line(x) + 4
        if yf <= y0: continue
        for y in range(y0, yf):
            v = y - y0
            p[x, y] = c4(SH if v == 0 else H_)
        p[x, yf] = c4(E_)
    # 판다리 앞 가장자리(46~48열)는 S 그대로, 맨 아래 귀퉁이도
    for x in range(46, 49):
        for y in range(22, 41): p[x, y] = s[x, y]
    for y in range(24, 39): p[46, y] = c4(N_)
    p[44, 39] = T; p[45, 39] = c4(E_)

    # 4) 모니터(앞면): S 판 크기 그대로(윤곽 17×14), 먼 쪽 가운데로
    xl, xr = 11, 27
    def yt(x): return 11 - (x - xl) // 2
    Hm = 13
    for x in range(xl, xr + 1):
        t = yt(x); b = t + Hm
        for y in range(t, b + 1):
            if x in (xl, xr) or y in (t, b): c = G_
            elif y == t + 1: c = L_ if x < xr - 1 else J_         # 윗 테(빛)
            elif x == xl + 1: c = P_                               # 왼쪽 테
            elif x == xr - 1: c = J_                               # 오른쪽 테(그늘)
            elif y >= b - 2: c = D_ if y == b - 2 else J_          # 아래 턱
            else:
                # 화면: 왼쪽 위 밝고 오른쪽 아래 어둡게 + 빗긴 반사 두 줄
                u = x - xl - 2; w_ = y - t - 2
                c = SC1
                if w_ + (u // 2) <= 2: c = SC2
                if u + 2 * w_ in (9, 10) or u + 2 * w_ in (14,): c = SC3 if w_ < 6 else SC2
                if w_ >= 7 and u >= 9: c = SC0
            p[x, y] = c4(c)
    # 받침: 목 + 발판(정사각 발판 → 마름모)
    nx = 19; nb = yt(nx) + Hm
    for y in range(nb + 1, nb + 3):
        p[nx, y] = c4(D_); p[nx + 1, y] = c4(V_); p[nx - 1, y] = c4(G_); p[nx + 2, y] = c4(G_)
    fy = nb + 3
    foot = {fy: (17, 22), fy + 1: (15, 24), fy + 2: (17, 22)}
    for y, (a, b) in foot.items():
        for x in range(a - 1, b + 2): p[x, y] = c4(G_)
    for x in range(17, 23): p[x, fy - 1] = c4(G_) if x not in (nx, nx + 1) else p[x, fy - 1]
    for x in range(17, 23): p[x, fy] = c4(D_ if x < 20 else J_)
    for x in range(15, 25): p[x, fy + 1] = c4(D_ if x < 18 else (J_ if x < 22 else U_))
    for x in range(17, 23): p[x, fy + 2] = c4(V_)
    for x in range(17, 23): p[x, fy + 3] = c4(G_)
    p[nx, fy] = c4(D_); p[nx + 1, fy] = c4(V_)
    for x in range(19, 25): p[x, fy + 4] = c4(B_)          # 발판 그림자(오른쪽 아래)
    p[25, fy + 2] = c4(B_); p[24, fy + 3] = c4(B_)

    # 5) 키보드·마우스: 모니터 앞 ↘ 가장자리 근처, 흰색(S 키보드 색)
    kx, ky = 24, 30
    for x in range(kx, kx + 11):
        b0 = ky - (x - kx) // 2
        p[x, b0 - 1] = c4(Sg)                               # 뒤 가장자리
        p[x, b0] = c4(U_ if (x - kx) % 2 else D_)
        p[x, b0 + 1] = c4(D_ if (x - kx) % 2 else J_)
        p[x, b0 + 2] = c4(V_)                               # 앞 가장자리
        p[x, b0 + 3] = c4(B_)                               # 그림자
    mx, my = 37, 26
    p[mx, my] = c4(D_); p[mx + 1, my] = c4(J_); p[mx, my + 1] = c4(V_); p[mx + 1, my + 1] = c4(V_)
    p[mx, my - 1] = c4(Sg); p[mx + 1, my - 1] = c4(Sg); p[mx, my + 2] = c4(B_); p[mx + 1, my + 2] = c4(B_)

    # 6) 화분: 왼쪽 가까운 끝으로 옮김(모양·색 그대로)
    dx, dy = -36, 9
    for (x, y), c in pot.items(): p[x + dx, y + dy] = c
    return out


# ───────────────────────── 접이식 책상 ─────────────────────────
# S: 흰 플라스틱 상판 + 양 끝 접이식 다리(앞뒤 대칭이라 180° 돌려도 같은 모양), 위에 올리브색 노트북(뚜껑 뒤),
# 왼쪽 가까운 쪽 상자(크림 뚜껑·갈색 옆), 오른쪽 먼 쪽 종이 더미.
# 돌리면: 상판·다리는 그대로, 노트북은 화면·키보드가 ↘를 보게, 상자 ↔ 종이 더미 자리 바꿈(반대편 끝으로).
def folding():
    S = load('lv-folding-desk-back'); out = S.copy(); p = out.load(); s = S.load()
    A_ = (224, 230, 237); J_ = (237, 240, 242); G_ = (249, 250, 250); E_ = (210, 214, 217); I_ = (171, 179, 181)
    K_ = (5, 6, 7); D_ = (1, 1, 5)
    OL = (114, 113, 98); OLd = (101, 91, 92); OLl = (155, 155, 145); Qd = (73, 75, 75); Zd = (65, 66, 66)
    BZ = (41, 42, 42); SC = (98, 101, 108); SC2 = (117, 123, 134); SC3 = (107, 109, 121); SC0 = (98, 97, 104)
    BXt = (207, 202, 191); BXh = (233, 232, 224); BXl = (171, 154, 145); BXr = (153, 137, 129)
    PPt = (220, 218, 211); PPh = (233, 232, 224); PPl = (188, 185, 178); PPr = (165, 162, 162); PPg = (199, 198, 193)

    def y_far(x): return 27 - x // 2 if x <= 34 else 10 + (x - 33) // 2
    def y_lip(x): return 29 + (x - 3) // 2 if x <= 17 else 35 - (x - 17) // 2

    # 1) 물건 지우기(노트북·상자·종이 더미) → 상판 다시 칠하기
    for x in range(8, 46):
        lo = y_lip(x) - 1
        if x >= 44: lo = min(lo, 21)
        for y in range(0, lo + 1):
            yf = y_far(x)
            if x >= 45 and y >= yf: continue                  # 오른쪽 귀퉁이는 S 그대로
            if x <= 15 and y < 25 and y >= yf: continue          # 왼쪽 먼 가장자리 S 그대로
            if y < yf: p[x, y] = T
            elif y == yf: p[x, y] = c4(K_)
            elif y == yf + 1: p[x, y] = c4(J_ if x % 5 else G_)
            else: p[x, y] = c4(A_)
    # 상판 가까운 쪽 옅은 그늘(S처럼 E 점 조금)
    for x in range(10, 44):
        y = y_lip(x) - 1
        if p[x, y][:3] == A_ and x % 3 == 0: p[x, y] = c4(E_)

    # 2) 종이 더미(왼쪽 가까운 쪽)
    def paper_top(x, y, a, b):
        if int(a + b) % 4 == 1: return PPg
        return PPh if b < 1.5 else PPt
    iso_box(p, 6, 29, 3, 2, 2, None, PPl, PPr, ol=K_, top_fn=paper_top)
    for x in range(6, 19):                                    # 옆면 종이 결 한 줄
        for y in range(20, 34):
            if p[x, y][:3] in (PPl, PPr) and p[x, y - 1][:3] in (PPl, PPr): p[x, y] = c4(PPg if p[x, y][:3] == PPl else (155, 155, 145))

    # 3) 노트북: 뚜껑(화면이 ↘를 봄) + 바닥판(키보드) ↘쪽
    hx, hy = 18, 24                                           # 경첩 왼쪽 끝
    def hinge(x): return hy - (x - hx + 1) // 2
    # 바닥판(두께 1)
    def kb_top(x, y, a, b):
        if b < 1: return Qd                                     # 경첩 밑 그늘
        if b >= 5.5: return OLl if 3 <= a <= 9 else OL          # 손목 받침
        if 1.5 <= a <= 10.5 and 1.5 <= b < 5:
            return Zd if (int(a) + int(b)) % 2 == 0 else Qd      # 키(어두운 바둑)
        return OL
    iso_box(p, hx, hy, 6, 4, 1, None, OLd, Qd, ol=K_, top_fn=kb_top)
    # 터치패드
    # 뚜껑
    Hl = 9
    for x in range(hx, hx + 13):
        b = hinge(x); t = b - Hl
        for y in range(t, b + 1):
            if x in (hx, hx + 12) or y == t: c = K_
            elif y == b: c = BZ
            elif x in (hx + 1, hx + 11) or y == t + 1: c = BZ
            else:
                u = x - hx - 2; w_ = y - t - 2
                c = SC
                if w_ + u // 2 <= 1: c = SC2                     # 왼쪽 위 밝게
                elif u + 2 * w_ in (8, 9): c = SC3               # 빗긴 반사
                elif w_ >= 5 and u >= 8: c = SC0
            p[x, y] = c4(c)

    # 4) 상자(오른쪽 먼 쪽)
    def box_top(x, y, a, b):
        return BXh if (b < 1 or a < 1) else BXt
    iso_box(p, 34, 17, 3, 2, 3, None, BXl, BXr, ol=K_, top_fn=box_top)
    return out


# ───────────────────────── 홀로그램 책상 ─────────────────────────
# S: 흰 테 유리 상판 + 양 끝 폭포형 판다리(왼쪽 바깥면·오른쪽 안쪽면이 보임). 몸통은 180° 돌려도 같은 모양이라 그대로.
# 위에 큰 홀로 화면(왼쪽, 뒷면이라 흐리고 글자가 안 보임) + 작은 홀로 화면(오른쪽) + 유리 위 빛 키보드(왼쪽).
# 돌리면: 큰 화면은 오른쪽으로, 작은 화면은 왼쪽 끝으로, 둘 다 앞면(테두리·글줄·그래프가 또렷).
# 빛 키보드는 큰 화면 앞(↘쪽)으로.
def hologram():
    S = load('desk-hologram-back'); out = S.copy(); p = out.load(); s = S.load()
    A_ = (237, 240, 242); U_ = (249, 250, 250); Y_ = (42, 45, 54); Q_ = (5, 6, 7); P_ = (1, 1, 5)
    F_ = (51, 63, 80); O_ = (56, 72, 98); K_ = (44, 53, 69); J_ = (50, 75, 90)
    hB = (91, 142, 161); hC = (89, 127, 145); hE = (84, 112, 123); hG = (145, 207, 238)
    hH = (135, 183, 210); hI = (192, 228, 244); hN = (134, 182, 193)
    pal = sorted({c[:3] for c in S.getdata() if c[3] == 255})

    def near(c):
        return min(pal, key=lambda q: 3 * (q[0] - c[0]) ** 2 + 4 * (q[1] - c[1]) ** 2 + 2 * (q[2] - c[2]) ** 2)

    def y_out(x): return 14 + (34 - x) // 2 if x <= 34 else 21 + (x - 46) // 2      # 먼 쪽 테 윤곽
    def y_lo(x):                                                                   # 유리 아래 경계(가까운 테 위)
        if x <= 19: return 26 + x // 2
        return 30 - (x - 30) // 2 - 1

    # 1) 홀로 화면·빛 키보드 지우고 먼 쪽 테 + 유리 다시 칠하기
    rim_keep = {(237, 240, 242), (249, 250, 250), (210, 214, 217), (179, 189, 196), (193, 202, 205),
                (190, 192, 194), (151, 163, 180), (169, 177, 195)}
    for y in range(0, 26): p[8, y] = T; p[7, y] = T
    for x in range(9, 47):
        yo = y_out(x)
        for y in range(0, y_lo(x) + 1):
            if x >= 45 and y >= yo: continue
            if y >= yo + 4 and s[x, y][:3] in rim_keep: continue
            if y < yo: c = T
            elif y == yo: c = Q_ if x % 2 else P_
            elif y == yo + 1: c = A_ if x % 3 else U_
            elif y == yo + 2: c = Y_ if x <= 34 else A_
            elif y == yo + 3 and x > 34: c = Y_
            else: c = O_ if (x * 5 + y * 11) % 13 == 0 else F_
            p[x, y] = c4(c) if c != T else T
    # 먼 귀퉁이(34~35열) 둥글게
    p[34, 14] = c4(Q_); p[35, 14] = c4(Q_); p[35, 15] = c4(U_); p[34, 15] = c4(A_)

    # 2) 화면(앞면) 그리기: 긴 변과 나란한 판, 아래는 유리 위에 살짝 떠 있음
    def holo(x0, x1, yb0, Hh, content):
        for x in range(x0, x1 + 1):
            yb = yb0 - (x - x0) // 2; yt = yb - Hh
            for y in range(yt, yb + 1):
                u, v = x - x0, y - yt
                W_ = x1 - x0
                if v == 0 or u == 0: c = hI                      # 위·왼쪽 테(빛)
                elif v == Hh or u == W_: c = hG                  # 아래·오른쪽 테
                else: c = content(u, v, W_, Hh)
                under = p[x, y]
                if under[3] == 255 and c not in (hI, hG):
                    c = near(tuple((c[i] * 2 + under[i]) // 3 for i in range(3)))   # 비치는 유리
                p[x, y] = c4(c)

    def big(u, v, W_, Hh):
        if v == 2 and 2 <= u <= W_ - 2: return hH                # 제목 줄
        if v == 3 and u in (W_ - 3, W_ - 2): return hI            # 창 단추
        if 5 <= v <= 10 and 2 <= u <= 8:                           # 왼쪽 글줄
            if v % 2 == 1 and u <= (8, 6, 7)[(v - 5) // 2]: return hI
            return hB
        if 5 <= v <= 10 and 10 <= u <= W_ - 2:                     # 오른쪽 막대 그래프
            hgt = (3, 5, 2, 4, 6, 3)[(u - 10) % 6]
            if v >= 11 - hgt: return hG if u % 2 else hN
            return hC
        return hB if (u + v) % 5 else hC

    def small(u, v, W_, Hh):
        if v in (2, 4, 6) and 2 <= u <= W_ - 2 - (v // 2) % 3: return hI
        if v == 7 and 2 <= u <= 5: return hH
        return hB if (u + 2 * v) % 6 else hC

    holo(25, 42, 23, 13, big)                                     # 큰 화면: 오른쪽
    holo(6, 17, 30, 9, small)                                     # 작은 화면: 왼쪽 끝

    # 3) 빛 키보드(유리 위 납작한 판) — 큰 화면 앞
    def pad(x, y, a, b):
        if b < 0.6 or a < 0.6 or b > 3.4 or a > 7.4: return hH
        return hI if (int(a) % 2 == 0 and int(b) % 2 == 1) else hG
    iso_box(p, 26, 27, 4, 2, 0, None, hG, hG, ol=None, top_fn=pad)
    return out


# ───────────────────────── 칸막이 책상 ─────────────────────────
# S: ㄷ자 칸막이(↙·↘ 판은 바깥면, ↗ 판은 ↘판 위로 안쪽면 윗부분), 입구는 ↖. 책상(연어색 상판)은 ↘판 안쪽을 따라,
# 그 위 모니터 뒤판(어두운 판), ↗쪽에 화분·머그.
# 돌리면: 판은 ↗(S의 ↙)·↖(S의 ↘)·↙(S의 ↗)로 가고 입구가 ↘. ↙판 바깥면·가까운 기둥·오른쪽 끝 기둥은 S 그대로,
# ↘판 자리는 비고 안이 보임: ↖판 안쪽면(빛 받는 밝은 천), ↗판 안쪽면(어두운 천), ↖판을 따라 연어색 책상,
# 책상 위 모니터 앞면·키보드·마우스, 왼쪽 끝 화분·머그, 책상 밑 그늘과 오른쪽 서랍장.
def cubicle():
    S = load('lv-cubicle-desk-back'); out = S.copy(); p = out.load(); s = S.load()
    fA = (86, 93, 109); fB = (114, 114, 131); fC = (117, 123, 134); fD = (107, 109, 121); fE = (98, 101, 108)
    fG = (100, 102, 124); fc = (79, 82, 92); fh = (68, 70, 80); fJ = (55, 58, 69); fL = (50, 50, 60)
    M_ = (3, 1, 5); a_ = (0, 0, 0); X_ = (10, 2, 1); P_ = (36, 37, 37); W_ = (41, 42, 42); O_ = (49, 52, 54)
    g_ = (210, 214, 217); S_ = (190, 192, 194); I_ = (170, 171, 174); K_ = (131, 127, 131); R_ = (171, 179, 181)
    F_ = (154, 150, 151); H_ = (107, 112, 114); Z_ = (147, 145, 148)
    Q_ = (195, 161, 147); f_ = (187, 170, 159); q_ = (153, 137, 129); w_ = (139, 123, 116); t_ = (157, 146, 140)
    n_ = (101, 91, 92); Y_ = (199, 198, 193); p_ = (200, 193, 182)
    v_ = (129, 173, 146); z_ = (46, 70, 33); s_ = (90, 65, 52); x_ = (117, 88, 75); o_ = (249, 250, 250); k_ = (233, 232, 224)
    SCR = (89, 119, 129); SCRl = (124, 150, 160); SCRd = (70, 96, 108)      # 화면(R 화면색 + 한 단계씩)

    def noise(x, y, cols):
        return cols[(x * 7 + y * 13 + (x * y) % 5) % len(cols)]

    def y_capL(x): return 19 + (x - 2) // 2 - 1          # ↙판 윗 윤곽(S)
    def yN(x): return 19 - (x - 2) // 2                  # ↖판 윗 윤곽
    def yNf(x): return 51 - x // 2                       # ↖판 안쪽면 바닥
    def yE(x): return 4 + (x - 31) // 2                  # ↗판 윗 윤곽
    def yEf(x): return 36 + (x - 29) // 2                # ↗판 안쪽면 바닥

    # 1) 다시 그릴 곳 비우기: ↙판 윗 윤곽 위, ↘판 전부(가까운 기둥 19~22열·오른쪽 기둥 49~50열은 남김)
    for x in range(0, 49):
        for y in range(64):
            if x <= 18 and y >= y_capL(x): continue
            if 19 <= x <= 22 and y >= 27: continue
            p[x, y] = T
    for x in (49, 50):
        for y in range(0, 13): p[x, y] = T

    # 2) ↖판 안쪽면(↘를 봄 → 밝은 천)
    for x in range(1, 31):
        y0 = yN(x)
        for y in range(y0, yNf(x) + 1):
            if p[x, y][3]: continue
            if x <= 18 and y >= y_capL(x): continue               # ↙판 뒤로 가려짐
            if 19 <= x <= 22 and y >= 27: continue
            v = y - y0; bot = yNf(x) - y
            if v == 0: c = M_
            elif v == 1: c = g_ if x % 4 else S_
            elif v == 2: c = I_
            elif bot == 0: c = X_
            elif bot <= 3: c = F_ if bot != 3 else Z_          # 아래 쇠틀
            else: c = noise(x, y, (fB, fC, fB, fD, fC, fB, fG))
            p[x, y] = c4(c)
    # 3) ↗판 안쪽면(↙를 봄 → 어두운 천)
    for x in range(31, 49):
        y0 = yE(x)
        for y in range(y0, yEf(x) + 1):
            v = y - y0; bot = yEf(x) - y
            if v == 0: c = M_
            elif v == 1: c = R_ if x % 3 else S_
            elif v == 2: c = K_
            elif bot == 0: c = X_
            elif bot <= 3: c = H_ if bot != 3 else fc
            else: c = noise(x, y, (fA, fE, fA, fG, fA, fD, fE))
            p[x, y] = c4(c)
    # 먼 귀퉁이 기둥(두 판이 만나는 곳)
    for y in range(yN(30) , yNf(30) + 1):
        p[30, y] = c4(K_ if y > yN(30) + 1 else p[30, y][:3]); p[31, y] = c4(fL)
    p[30, yN(30)] = c4(M_); p[31, yN(30) - 1] = c4(M_); p[31, yN(30)] = c4(M_)
    # 오른쪽 끝 기둥 꼭대기
    p[49, 13] = c4(M_); p[50, 13] = c4(M_); p[49, 14] = c4(S_); p[50, 14] = c4(W_)
    # ↙판 끝 기둥(19~22열) 꼭대기 정리
    for x in range(19, 23):
        p[x, 27] = c4(M_)
        p[x, 28] = c4((fL, S_, g_, P_)[x - 19])
        p[x, 29] = c4((fL, K_, I_, P_)[x - 19])
        p[x, 30] = c4((fL, K_, I_, P_)[x - 19])
    for x in range(12, 19):                              # ↙판 윗 윤곽·빛 줄 다시
        y = y_capL(x); p[x, y] = c4(M_); p[x, y + 1] = c4(S_ if x % 3 else Y_)
        if p[x, y + 2][:3] in (Q_, f_, q_, w_, x_, p_, (73, 75, 75)): p[x, y + 2] = c4(fA)

    # 4) 책상(↖판을 따라, 높이 16·깊이 5칸)
    def yDf(x): return 36 - (x - 1) // 2
    def yDn(x): return yDf(x) + 12
    def yR(x): return 21 + (x - 31) // 2
    for x in range(23, 44):
        top = yDf(x) if x < 31 else yR(x)
        bot = yDn(x)
        for y in range(top, bot + 1):
            c = Q_
            if y == top and x < 31: c = q_                     # 판과 만나는 곳 그늘
            if x >= 31 and y == top: c = w_                    # ↗판 쪽 그늘
            if y == bot: c = f_                                # 앞 모서리 빛
            p[x, y] = c4(c)
        p[x, bot + 1] = c4(w_); p[x, bot + 2] = c4(q_ if x % 2 else w_); p[x, bot + 3] = c4(X_)
        # 책상 밑: ↖판 안쪽면 아래쪽이 그늘
        for y in range(bot + 4, 64):
            c = p[x, y]
            if c[3] == 0: break
            m = {fB: fA, fC: fG, fD: fc, fG: fh, F_: H_, Z_: fc, I_: K_}
            if c[:3] in m: p[x, y] = c4(m[c[:3]])
    # 5) 서랍장(책상 오른쪽 아래)
    for x in range(33, 41):
        y0 = yDn(x) + 4; y1 = 62 - (x - 1) // 2
        for y in range(y0, y1 + 1):
            v = y - y0; Hh = y1 - y0
            if x in (33, 40) or y == y1: c = X_
            elif v == Hh // 2 or v == 0: c = n_                # 서랍 틈
            elif x == 34: c = t_
            else: c = f_ if x < 38 else t_
            if x == 36 and v in (2, Hh // 2 + 2): c = Y_         # 손잡이
            p[x, y] = c4(c)
    # 6) 모니터 앞면 + 받침
    mx0, mx1 = 26, 37
    def ymb(x): return 22 - (x - 31) // 2
    for x in range(mx0, mx1 + 1):
        b = ymb(x); t = b - 9
        for y in range(t, b + 1):
            if x in (mx0, mx1) or y in (t, b): c = a_
            elif y == t + 1 or x == mx0 + 1: c = fJ
            elif y == b - 1 or x == mx1 - 1: c = fL
            else:
                u = x - mx0 - 2; w2 = y - t - 2
                c = SCR
                if w2 + u // 2 <= 1: c = SCRl
                elif u + 2 * w2 in (7, 8): c = SCRl
                elif w2 >= 4 and u >= 6: c = SCRd
            p[x, y] = c4(c)
    nb = ymb(31)
    for y in range(nb + 1, nb + 3): p[31, y] = c4(fL); p[32, y] = c4(fJ)
    for x in range(29, 35): p[x, nb + 3 - (x - 29) // 4] = c4(fJ if x < 32 else fL)
    for x in range(29, 35): p[x, nb + 4 - (x - 29) // 4] = c4(q_)
    # 7) 키보드·마우스(모니터 앞, 책상 앞 모서리 근처)
    kx, ky = 28, 31
    for x in range(kx, kx + 10):
        b0 = ky - (x - kx) // 2
        p[x, b0 - 1] = c4(fL)
        p[x, b0] = c4(fc if (x - kx) % 2 else fh)
        p[x, b0 + 1] = c4(fJ)
        p[x, b0 + 2] = c4(q_)
    for (x, y), c in {(39, 25): fL, (40, 25): fL, (39, 26): fh, (40, 26): fc, (39, 27): q_, (40, 27): q_}.items(): p[x, y] = c4(c)
    # 8) 화분·머그(책상 왼쪽 끝 — S에선 반대쪽 끝에 있던 것)
    plant = ['..zz.',
             '.zvvz',
             'zvvzv',
             '.vzvz',
             '.XxxX',
             '.Xxsk',
             '.Xsss',
             '..XX.']
    cm = {'z': z_, 'v': v_, 'x': x_, 's': s_, 'X': X_, 'k': s_}
    for j, row in enumerate(plant):
        for i, ch in enumerate(row):
            if ch != '.': p[22 + i, 24 + j] = c4(cm[ch])
    mug = ['XXX', 'okX', 'kkX', 'XX.']
    cm2 = {'X': X_, 'o': o_, 'k': k_}
    for j, row in enumerate(mug):
        for i, ch in enumerate(row):
            if ch != '.': p[26 + i, 30 + j] = c4(cm2[ch])
    return out


RESULTS = {}
RESULTS['desk-pastel-back'] = pastel
RESULTS['lv-folding-desk-back'] = folding
RESULTS['desk-hologram-back'] = hologram
RESULTS['lv-cubicle-desk-back'] = cubicle


def compare(names):
    k = 6; gap = 8
    rows = []
    for n in names:
        S = load(n); M = Image.open(OUT + n + '-ne.png'); R = load(n.replace('-back', ''))
        rows.append((n, S, M, R))
    W = (52 + 52 + 64) * k + gap * 4
    H = len(rows) * (64 * k + 20) + 10
    sheet = Image.new('RGBA', (W, H), (214, 216, 222, 255)); d = ImageDraw.Draw(sheet)
    for i, (n, S, M, R) in enumerate(rows):
        y0 = 6 + i * (64 * k + 20)
        d.text((gap, y0), n + '   S | -ne (new) | R', fill=(20, 20, 20, 255))
        x = gap
        for im in (S, M, R):
            sheet.alpha_composite(im.resize((im.width * k, 64 * k), Image.NEAREST), (x, y0 + 14))
            x += im.width * k + gap
    sheet.save(B + 'compare.png')


if __name__ == '__main__':
    only = sys.argv[1:]
    done = []
    for n, fn in RESULTS.items():
        if only and n not in only: continue
        im = fn(); assert im.size == (52, 64)
        im.save(OUT + n + '-ne.png'); done.append(n)
        S = load(n); a, b = lowest_cols(S), lowest_cols(im)
        diff = [(x, a[x], b[x]) for x in range(52) if abs(a[x] - b[x]) > 1]
        print('%-22s size %s  bottom S/new %d/%d  cols>1px: %s' % (n, im.size, max(a), max(b), diff))
    compare(list(RESULTS))
