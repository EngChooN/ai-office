# back71 batch7 뒷모습(-ne) 만들기: 앞모습 점을 바탕으로 180도 돌린 뒷모습을 1배 점으로 그린다
# parrot, ghost, pumpkin, meet-podium, gold-bar, climbing-wall, beach-parasol, lv-bbq
import os, sys
from PIL import Image, ImageDraw

OFF = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back71/batch7/'
OUT = B + 'final/'
NAMES = ['parrot', 'ghost', 'pumpkin', 'meet-podium', 'gold-bar', 'climbing-wall', 'beach-parasol', 'lv-bbq']
T = (0, 0, 0, 0)


def load(n):
    return Image.open(OFF + n + '.png').convert('RGBA')


def C(h):
    return h if len(h) == 4 else (h[0], h[1], h[2], 255)


def lum(c):
    return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000


def is_ol(c):
    return c[3] == 255 and lum(c) < 30


def line_y(p0, p1, x):
    (x0, y0), (x1, y1) = p0, p1
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0)


# ───────────────────────── ghost ─────────────────────────
def ghost():
    im = load('ghost'); p = im.load()
    body = (237, 242, 246, 255)
    face = {(78, 80, 94), (81, 76, 80)}
    for y in range(im.height):
        for x in range(im.width):
            if p[x, y][:3] in face:
                p[x, y] = body
    return im


# ───────────────────────── pumpkin ─────────────────────────
def pumpkin():
    src = load('pumpkin')
    # 180도 돌리면 꼭지 기울기가 반대 → 좌우 뒤집고(윤곽은 거의 대칭) 몸통 안쪽은 다시 칠한다
    im = src.transpose(Image.FLIP_LEFT_RIGHT)
    p = im.load(); w, h = im.size
    # 몸통 = 꼭지(초록/갈색 줄기) 아래, 외곽선 안쪽
    stem_cols = {(87, 110, 60), (68, 87, 51), (100, 139, 80), (63, 79, 51), (47, 75, 40), (169, 144, 115), (127, 83, 52)}
    ramp = [(146, 57, 6), (178, 72, 8), (199, 88, 18), (221, 116, 31), (245, 127, 20), (249, 138, 23), (252, 164, 24)]
    rib = (178, 72, 8); rib_dark = (146, 57, 6)
    rows = {}
    for y in range(h):
        xs = [x for x in range(w) if p[x, y][3] == 255 and not is_ol(p[x, y])]
        if xs:
            rows[y] = xs
    # 몸통 영역(꼭지 제외): y>=21
    cx = 17.5; cy = 32.5; ry = 12.5
    ribs = [-0.66, -0.25, 0.2, 0.62]
    for y, xs in rows.items():
        if y < 21:
            continue
        # 이 줄의 몸통 안쪽 끝
        body = [x for x in xs if p[x, y][:3] not in stem_cols]
        if not body:
            continue
        x0, x1 = min(body), max(body)
        mid = (x0 + x1 + 1) / 2; hw = max(1, (x1 - x0 + 1) / 2)
        rib_x = {int(mid + r * hw) for r in ribs}
        for x in body:
            if y <= 24 and p[x, y][:3] in stem_cols:
                continue
            u = (x + 0.5 - mid) / hw
            vy = (y - cy) / ry
            d = min(abs(u - r) for r in ribs)
            au = abs(u)
            if x in rib_x and y >= 22:
                c = (178, 72, 8) if (vy > 0.5 or au > 0.6) else (199, 88, 18)
            else:
                # 앞모습처럼 바탕은 거의 한 색(K), 골은 1줄, 위 가운데만 밝게
                k = sum(1 for r in ribs if u > r)          # 0..4
                lv = 4
                if k in (1, 2, 3) and vy < 0.1 and d > 0.15:
                    lv = 5 if vy > -0.45 else 6          # 볼록한 위쪽 빛
                if k == 2 and vy < 0.35 and d > 0.15:
                    lv = 6 if vy < -0.1 else 5
                if vy > 0.62:
                    lv = 3                               # 아래 그늘
                if vy > 0.85:
                    lv = 2
                if au > 0.9:
                    c = (190, 91, 31)            # 바깥 테
                else:
                    c = ramp[max(0, min(6, lv))]
            p[x, y] = c + (255,)
    return im


# ───────────────────────── parrot ─────────────────────────
PARROT_BACK = {  # x=5부터 25칸. 뒷모습: 머리 오른쪽 위(부리 끝만 살짝), 날개 노랑→파랑, 꼬리 왼쪽 아래
    5:  "............####.........",
    6:  "...........#rroo#........",
    7:  "..........#drrrlo#.......",
    8:  ".........#Ddrrrll#.......",
    9:  ".........#Ddrrrrll#......",
    10: ".........#Ddrrrrrlw#.....",
    11: "........#DDdrrrrrlm#.....",
    12: ".......#SDDdrrrrr##......",
    13: "......#SDdrrrrrl#........",
    14: "......#SDdrrrrrll#.......",
    15: ".....#SDdrrdrrrll#.......",
    16: ".....#Duttudutytu#.......",
    17: "....#Dutttdtyyytu#.......",
    18: "....#ktyytdtyytuD#.......",
    19: "...#kgbbbkbbcbgk#........",
    20: "...#kgbbgkbccbgk#........",
    21: "...#vgbbkbcbbgk#.........",
    22: "..#vggbbkbbbgnk#.........",
    23: "..#vngbkbbggnk#..........",
    24: "..#knggkggnnk#...........",
    25: ".#kngkrkgnk#.............",
    26: ".#knkDrdkn#..............",
    27: "..#kDrdk#................",
    28: "..#Drld#.................",
    29: "..#Drld#.................",
    30: "..#Drrd#.................",
    31: "...#Drd#.................",
    32: "...#Drd#.................",
    33: "...#Drd#.................",
    34: "...#kbc#.................",
    35: "...#nb#..................",
    36: "...#n#...................",
    37: "....#....................",
}
PARROT_PAL = {
    '#': (2, 2, 4), 'o': (191, 54, 32), 'r': (200, 30, 39), 'd': (178, 40, 47), 'D': (137, 24, 37),
    'S': (102, 16, 33), 'l': (222, 74, 66), 'y': (248, 212, 88), 't': (240, 168, 91), 'u': (234, 113, 63),
    'b': (44, 111, 176), 'g': (44, 105, 163), 'n': (43, 55, 165), 'c': (72, 152, 205), 'k': (50, 71, 102),
    'v': (40, 75, 118), 'w': (226, 211, 201), 'm': (221, 188, 142),
}


def parrot():
    src = load('parrot'); s = src.load()
    im = Image.new('RGBA', src.size, T); p = im.load()
    OL = (2, 2, 4, 255)
    # 1) 받침·기둥: 앞모습 27줄 아래 그대로 (가운데 기둥 14~19열)
    for y in range(27, src.height):
        for x in range(src.width):
            if y >= 47 or 14 <= x <= 19:
                p[x, y] = s[x, y]
    # 기둥 위쪽(횃대 밑까지) 이어 그리기: 앞모습 기둥 색 열
    for y in range(24, 27):
        for x in range(14, 20):
            p[x, y] = s[x, 30]
    # 2) 횃대: 앞모습과 같은 자리(180도 돌려도 제자리). 2줄 굵기 + 외곽선
    top_c = (173, 137, 95, 255); bot_c = (138, 97, 69, 255); end_c = (197, 171, 152, 255)
    for x in range(7, 26):
        t = 27 + (x - 20) // 2
        p[x, t - 1] = OL
        p[x, t] = end_c if x <= 8 else top_c
        p[x, t + 1] = (164, 144, 131, 255) if x <= 8 else bot_c
        p[x, t + 2] = OL
    for (x, y) in ((6, 21), (6, 22), (26, 30), (26, 31)):
        p[x, y] = OL
    # 오른쪽 끝은 앞모습 점 그대로(나뭇결)
    for (x, y) in ((22, 28), (23, 28), (22, 29), (23, 29), (24, 29), (25, 29), (24, 30), (25, 30)):
        p[x, y] = s[x, y]
    # 3) 새 뒷모습
    for y, row in PARROT_BACK.items():
        for i, ch in enumerate(row):
            if ch != '.':
                p[5 + i, y] = PARROT_PAL[ch] + (255,)
    return im


# ───────────────────────── lv-bbq ─────────────────────────
def lv_bbq():
    # 앞모습: 왼쪽 큰 면(↙)에 뚜껑 손잡이·온도계·손잡이 4개·문 2짝. 뒤에서 보면 뚜껑 뒷면+경첩, 민짜 뒤판
    im = load('lv-bbq'); p = im.load()
    J = (226, 211, 201); D = (198, 181, 171); G = (187, 170, 159); M = (171, 154, 145); N = (157, 146, 140)
    U = (153, 137, 129); R = (147, 129, 126); W = (118, 104, 104); c = (114, 99, 92); X = (101, 91, 92)
    O = (94, 78, 79); Tt = (76, 60, 61); K = (48, 38, 49)

    def ridge(x):   # 뚜껑 꼭대기 밝은 줄
        return 12 + (x - 15) * 0.45

    def lip(x):     # 뚜껑 아래 끝(경첩 줄 바로 위)
        return round(25 + (x - 11) * 0.5)

    def ctop(x):    # 몸통 윗테
        return round(30 + (x - 11) * 0.5)

    for x in range(11, 29):
        col_top = int(ridge(x)) + 2
        # 몸통 바닥: 아래에서 위로 외곽선(어두운 점) 건너뛰고 첫 밝은 점
        ys = [y for y in range(im.height) if p[x, y][3] == 255]
        yb = max(ys)
        while yb > 0 and lum(p[x, yb]) < 30:
            yb -= 1
        x_min_hood = 13
        for y in range(col_top, yb + 1):
            if y < lip(x) + 1 and x < x_min_hood:
                continue
            L, H, Ct = lip(x), lip(x) + 1, ctop(x)
            if y < L:
                v = (y - col_top) / max(1, (L - 1 - col_top))
                col = G if v < 0.2 else M if v < 0.55 else N if v < 0.85 else U
                if y == L - 1:
                    col = W
            elif y == L:
                col = K                      # 뚜껑 아래 끝 그늘선
            elif y == H:
                col = Tt                     # 경첩 막대
            elif y < Ct:
                col = O if y == H + 1 else X
            elif y == Ct:
                col = G
            else:
                col = U
                if x == 11:
                    col = N
                if y == yb:
                    col = R
            p[x, y] = col + (255,)
        # 경첩 두 개 (뚜껑 아래 끝)
        if x in (14, 15, 23, 24):
            p[x, lip(x)] = D + (255,)
            p[x, lip(x) + 1] = O + (255,)
    # 앞모습 손잡이판 왼쪽 끝(튀어나온 점) 지우고 몸통 왼쪽 외곽선을 위로 잇기
    for y in range(24, 31):
        p[8, y] = T; p[9, y] = T
        p[10, y] = (8, 2, 5, 255)
    p[9, 23] = (5, 1, 1, 255); p[10, 23] = (5, 1, 1, 255)
    # 뒤판 가운데 가로 이음줄(옅게)
    for x in range(12, 28):
        y = ctop(x) + 7
        if p[x, y][:3] == U:
            p[x, y] = W + (255,)
    return im


# ───────────────────────── climbing-wall ─────────────────────────
def climbing_wall():
    # 앞모습: 벽판이 칸 뒤쪽(↗), 매트가 앞쪽(↙). 180도 돌리면 벽이 앞쪽, 매트가 뒤쪽.
    # → 벽은 뒷면(합판+각목 틀+볼트), 매트는 벽 오른쪽으로만 보인다
    src = load('climbing-wall'); s = src.load()
    w, h = src.size
    im = Image.new('RGBA', (w, h), T); p = im.load()
    # 1) 매트: 앞모습 매트 점(파랑 계열+매트 외곽선)을 벽 두께만큼 (+6,-3) 옮긴다
    mat_cols = {(73, 118, 177), (98, 144, 192), (44, 74, 122), (42, 63, 112), (1, 4, 22), (1, 2, 9),
                (93, 94, 119), (5, 5, 5)}
    for y in range(36, h):
        for x in range(w):
            c = s[x, y]
            if y < 39 + (x - 16) / 2 - 1:          # 벽면 위(파란 홀드)는 제외
                continue
            if c[3] == 255 and c[:3] in mat_cols:
                nx, ny = x + 6, y - 3
                if 0 <= nx < w and 0 <= ny < h:
                    p[nx, ny] = c
    # 2) 벽판(뒷면) 꼴 정하기
    F = (176, 162, 146); D = (209, 194, 170); E = (218, 202, 183); G = (228, 216, 194)
    M = (132, 112, 109); Q = (138, 118, 103); Z = (159, 139, 122); R = (101, 84, 78); W = (80, 47, 26)

    def bot_b(x): return 49 + (x - 3) // 2         # 뒷면 아래 줄(외곽선 포함, 29열이 62줄 = 앞모습 최저줄)
    def top_b(x): return bot_b(x) - 37
    def bot_s(x): return 62 - (x - 29 + 1) // 2     # 옆면 아래 줄
    def top_s(x): return 25 - (x - 29 + 1) // 2
    def top_t(x): return 12 - (x - 3 + 1) // 2 if x <= 9 else 9 + (x - 9) // 2   # 윗면 위 끝
    lab = {}
    for x in range(3, 36):
        if x <= 29:
            for y in range(top_b(x), bot_b(x) + 1):
                lab[(x, y)] = 'B'
            tb = top_b(x)
        else:
            for y in range(top_s(x), bot_s(x) + 1):
                lab[(x, y)] = 'S'
            tb = top_s(x)
        for y in range(top_t(x), tb):
            lab[(x, y)] = 'T'
    # 지우기: 벽 자리(매트 위로 덮음)
    for (x, y) in lab:
        p[x, y] = T
    for (x, y), f in lab.items():
        if f == 'T':
            c = D
            if (x, y + 1) in lab and lab[(x, y + 1)] != 'T':
                c = G                              # 윗면 앞 모서리 밝은 줄
        elif f == 'S':
            c = M
            if x == 30:
                c = E                              # 세로 모서리 밝은 줄
        else:
            u = x - 3; v = bot_b(x) - y
            c = F
            stud = u in (1, 2) or u in (13, 14) or u in (24, 25)
            rail = v in (1, 2) or v in (17, 18) or v in (33, 34)
            if stud or rail:
                c = D
                if (stud and u in (2, 14, 25)) and not rail:
                    c = Z                          # 각목 오른쪽 면(그늘)
            elif u in (3, 15, 26) or v in (16, 32):
                c = Q                              # 각목이 판에 드리운 그늘
            elif (u in (7, 19) and v in (9, 25)) or (u in (9, 21) and v in (12, 28)):
                c = R                              # 홀드 볼트(티너트) 머리
        p[x, y] = c + (255,)
    # 3) 외곽선: 벽 둘레 1칸
    OL = (5, 2, 1, 255)
    for (x, y) in lab:
        for (a, b) in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if (a, b) not in lab:
                p[x, y] = OL
                break
    return im


# ───────────────────────── beach-parasol ─────────────────────────
def _iso(X, Y, Z):
    # 1칸 바닥 마름모: (0,0)→(18,44) 위, (1,1)→(18,60) 아래. Z는 위로 점 수
    return 18 + 16 * (X - Y), 44 + 8 * (X + Y) - Z


def beach_parasol():
    # 파라솔(8조각 줄무늬)은 180도 돌려도 같은 모양 → 그대로. 의자만 칸 가운데 기준 반대편으로,
    # 등받이가 앞(↙)으로 오고 발쪽이 뒤(↗)로. 등받이 뒷면과 나무틀이 보인다
    src = load('beach-parasol'); s = src.load(); w, h = src.size
    im = src.copy(); p = im.load()
    shadow_cols = {(58, 59, 59), (65, 66, 66), (49, 52, 54)}
    SH = (58, 59, 59, 255); SH2 = (65, 66, 66, 255)
    cx, cy, rx, ry = 18, 50, 17.5, 8.5

    def in_ell(x, y):
        return ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1
    # 1) 앞모습 의자 지우기 → 그림자(타원)로 메우기
    for y in range(31, h):
        for x in range(w):
            c = s[x, y]
            if c[3] == 0 or (c[:3] in shadow_cols and ((x + 0.5 - cx) / (rx + 1.5)) ** 2 + ((y + 0.5 - cy) / (ry + 1.5)) ** 2 <= 1):
                continue                                    # 그림자 점은 그대로(타원 바깥 멀리 있는 것만 의자 점)
            if in_ell(x, y):
                ring = any(not in_ell(a, b) for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
                p[x, y] = SH2 if ring else SH
            else:
                p[x, y] = T
    # 2) 새 의자 (180도 돌린 자리). 앞모습 의자를 3D로 재서(X 0.38~0.91, 앉는 판 Y 0.16~0.97 높이 5,
    #    등받이는 뒤로 0.22칸 눕고 7~8점 높음) 칸 가운데 기준으로 돌린 뒤 화면 좌표로 옮긴 꼭짓점
    A, Bp, Cp, Dp = (6, 47), (14, 51), (26, 45), (18, 41)      # 앉는 판: 등받이 쪽 왼/오, 발쪽 오/왼
    A2, B2 = (3, 37), (11, 41)                                  # 등받이 윗모서리(앞모습처럼 9~10점 높이로 보이게)
    SEAT = [(71, 129, 204), (163, 195, 229)]                    # 앉는 판 줄무늬
    BACK = [(54, 98, 175), (149, 177, 189)]                     # 등받이 뒷면(그늘진 천)
    WOOD = (197, 171, 152); WOOD_M = (181, 156, 136); WOOD_D = (126, 109, 93)

    def solve(P, O, U, V):
        # P-O = s*U + t*V
        det = U[0] * V[1] - U[1] * V[0]
        dx, dy = P[0] - O[0], P[1] - O[1]
        return (dx * V[1] - dy * V[0]) / det, (U[0] * dy - U[1] * dx) / det
    chair = {}
    U = (Bp[0] - A[0], Bp[1] - A[1]); V = (Dp[0] - A[0], Dp[1] - A[1])
    for y in range(30, h):
        for x in range(w):
            sx_, tx_ = solve((x + 0.5, y + 0.5), (A[0] + 0.5, A[1] + 0.5), U, V)
            if -0.02 <= sx_ <= 1.02 and -0.02 <= tx_ <= 1.02:
                if sx_ < 0.1 or sx_ > 0.9:
                    c = WOOD if sx_ < 0.1 else WOOD_M           # 양옆 나무 막대
                elif tx_ > 0.92:
                    c = WOOD_M                                  # 발쪽 가로대
                else:
                    c = SEAT[int(tx_ * 6) % 2]
                chair[(x, y)] = (c, 'seat')
    V2 = (A2[0] - A[0], A2[1] - A[1])
    for y in range(30, h):
        for x in range(w):
            sx_, tx_ = solve((x + 0.5, y + 0.5), (A[0] + 0.5, A[1] + 0.5), U, V2)
            if -0.02 <= sx_ <= 1.02 and -0.02 <= tx_ <= 1.02:
                if tx_ > 0.84:
                    c = WOOD                                    # 등받이 윗가로대
                elif sx_ < 0.12 or sx_ > 0.88:
                    c = WOOD if sx_ < 0.12 else WOOD_M          # 등받이 양옆 막대
                elif tx_ < 0.12:
                    c = WOOD_D                                  # 앉는 판과 꺾이는 곳 가로대(그늘)
                else:
                    c = BACK[int((tx_ - 0.12) / 0.24) % 2]
                chair[(x, y)] = (c, 'back')
    # 다리: 등받이 쪽 두 개(A, B 아래), 발쪽 오른쪽(C 아래). 발쪽 왼쪽(D)은 판에 가려 안 보임
    for (lx, ly) in (A, Bp, Cp):
        for k in range(1, 6):
            if (lx, ly + k) not in chair:
                chair[(lx, ly + k)] = (WOOD_M if k < 5 else WOOD_D, 'leg')
    # 3) 기둥: 앞모습 기둥(27~43줄)을 쓰고 앉는 판까지 잇는다. 판보다 높은 곳은 판 앞, 판 아래 2줄도 보임
    pole = {}
    for y in range(27, 44):
        for x in range(15, 21):
            c = s[x, y]
            if c[3] == 255 and (lum(c) < 30 or c[:3] in {(136, 145, 147), (143, 152, 154), (237, 242, 246),
                                                       (193, 202, 205), (160, 170, 172), (149, 177, 189),
                                                       (172, 190, 211), (249, 250, 250)}):
                pole[(x, y)] = c
    for y in range(44, 47):
        pole[(16, y)] = (2, 2, 4, 255); pole[(17, y)] = s[17, 39]; pole[(18, y)] = (2, 2, 4, 255)
    for (x, y), (c, tag) in chair.items():
        p[x, y] = c + (255,)
    for (x, y), c in pole.items():
        p[x, y] = c
    # 판 아래로 보이는 기둥 끝(바닥까지)
    for y in (50, 51):
        if (17, y) not in chair:
            p[16, y] = (2, 2, 4, 255); p[17, y] = s[17, 39]; p[18, y] = (2, 2, 4, 255)
    # 바깥 외곽선 1칸
    OL = (5, 2, 1, 255)
    for (x, y) in list(chair):
        for a, b in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if (a, b) not in chair and (a, b) not in pole and 0 <= a < w and 0 <= b < h:
                if not (16 <= a <= 18 and 50 <= b <= 51):
                    p[a, b] = OL
    # 등받이 왼쪽 위 모서리 1점 뿔 정리
    p[3, 36] = T; p[2, 37] = T; p[3, 37] = OL
    return im


# ───────────────────────── meet-podium ─────────────────────────
def meet_podium():
    # 무대(5x1)는 그대로. 위에 있는 화면·연단은 무대 윗면 가운데 기준 점대칭으로 옮긴다:
    #   화면(무대 뒤 모서리 위 10점 떠 있음) → 무대 앞 모서리 위, 뒷면(밝은 회색 몸체+거치판+늘어진 선)이 보임
    #   연단(오른쪽 앞) → 왼쪽 뒤. 화면 뒤에 가려 아래쪽 6~7줄만 보임(뒤판, 명패 없음)
    src = load('meet-podium'); s = src.load(); w, h = src.size
    im = Image.new('RGBA', (w, h), T); p = im.load()
    L_, T_, R_, B_ = (2, 50), (19, 40), (100, 81), (83, 90)

    def ne_y(x):    # 무대 윗면 뒤(↗) 모서리 외곽선 줄
        return T_[1] + (x - T_[0]) * (R_[1] - T_[1]) / (R_[0] - T_[0]) if x >= T_[0] else T_[1] + (T_[0] - x) * (L_[1] - T_[1]) / (T_[0] - L_[0])

    def sw_y(x):    # 무대 윗면 앞(↙) 모서리
        return L_[1] + (x - L_[0]) * 0.5 if x <= B_[0] else B_[1] - (x - B_[0]) * 0.5

    def on_top(x, y):
        return ne_y(x) + 1.2 <= y <= sw_y(x) - 0.6 and 3 <= x <= 99

    pod_box = lambda x, y: 63 <= x <= 82 and 52 <= y <= 81
    stagey = lambda c: c[3] == 255 and c[0] > c[2] + 20 and c[0] > 60
    # 1) 무대: 앞모습에서 무대 점만(뒤 모서리 아래 + 그림자), 화면·연단·마이크는 빼고
    for y in range(h):
        for x in range(w):
            c = s[x, y]
            if c[3] == 0:
                continue
            if c[3] < 255:
                p[x, y] = c                       # 바닥 그림자(반투명) 그대로
                continue
            if y >= ne_y(x) - 1 and (not pod_box(x, y) or y > sw_y(x) - 0.6):
                p[x, y] = c                       # 무대 옆면은 연단 자리 밑이라도 그대로
    # 윗면 무늬: 점대칭으로 돌린 무늬(널빤지 이음 위치까지 180도)
    for y in range(h):
        for x in range(w):
            if not on_top(x, y):
                continue
            sx, sy = 101 - x, 130 - y
            c = None
            if 0 <= sx < w and 0 <= sy < h and on_top(sx, sy) and not pod_box(sx, sy) and stagey(s[sx, sy]):
                c = s[sx, sy]
            elif not pod_box(x, y) and stagey(s[x, y]):
                c = s[x, y]
            else:
                c = (150, 81, 55, 255)
            p[x, y] = c
    OL = (2, 2, 3, 255)
    # 2) 연단(뒤판 쪽): 바닥 꼭짓점 왼(20,55) 앞(28,59) 오른(36,55), 높이 17
    HP = 17
    for x in range(19, 38):
        if x <= 28:
            yb = 55 + (x - 20) // 2 if x >= 20 else 55
        else:
            yb = 59 - (x - 28 + 1) // 2
        for y in range(yb - HP, yb + 1):
            if x < 28:
                c = (110, 54, 42) if (x - 20) % 3 else (101, 47, 40)      # 뒤판 널빤지
            elif x == 28:
                c = (135, 72, 52)                                       # 세로 모서리
            else:
                c = (95, 45, 46) if x % 2 else (78, 33, 36)              # 옆면
            if y == yb - 1 and x != 28:
                c = (83, 32, 21) if x < 28 else (74, 33, 38)
            p[x, y] = c + (255,)
        # 외곽선: 바닥줄과 양끝
        p[x, yb + 1] = OL
        if x in (19, 37):
            for y in range(yb - HP, yb + 2):
                p[x, y] = OL
    # 3) 화면 뒷면: 왼끝 외곽선 x=12, 몸체 13~75, 옆면 76, 오른끝 외곽선 77
    def yt(x): return 18 + (x - 13) // 2
    def yb_(x): return 45 + (x - 13) // 2
    BODY = (181, 169, 177); HI = (201, 192, 196); HI2 = (212, 209, 214); SHD = (145, 129, 137)
    EDGE = (105, 93, 102); DARK = (68, 54, 65); DK2 = (58, 44, 54)
    for x in range(12, 78):
        xx = min(max(x, 13), 75)
        top, bot = yt(xx), yb_(xx)
        if x == 76:
            top, bot = yt(75) - 1, yb_(75) - 1
        if x == 77:
            top, bot = yt(75) - 1, yb_(75)
        for y in range(top, bot + 1):
            if x in (12, 77) or y in (top, bot):
                c = OL[:3]
            elif x == 76:
                c = HI                                            # 옆면(앞모습 옆면과 같은 밝은 회색)
            else:
                c = BODY
                if y == top + 1:
                    c = HI2                                       # 윗모서리 빛
                elif y == top + 2 or x == 13:
                    c = HI
                elif y == bot - 1:
                    c = SHD
            p[x, y] = c + (255,)
    # 위 모서리 흰/검 점선(앞모습 화면 윗모서리와 같은 표현)
    for x in range(13, 77):
        if x % 4 == 1:
            p[x, yt(min(x, 75)) if x < 76 else yt(75) - 1] = (255, 255, 255, 255)
    # 거치판(가운데, 볼록): 좌우 37~51, 위에서 9~18줄
    for x in range(36, 53):
        t0 = yt(x) + 9; t1 = yt(x) + 18
        for y in range(t0, t1 + 1):
            if x == 52 or y == t1:
                c = DK2
            elif x == 36 or y == t0:
                c = HI2
            else:
                c = EDGE
            p[x, y] = c + (255,)
    # 나사 4개
    for (x, dy) in ((39, 11), (49, 11), (39, 16), (49, 16)):
        p[x, yt(x) + dy] = DK2 + (255,)
    # 환기 구멍(가로 틈) 두 무리
    for gx in (20, 60):
        for k in range(3):
            for x in range(gx, gx + 7):
                y = yt(x) + 4 + 2 * k
                p[x, y] = SHD + (255,)
    # 4) 늘어진 선: 거치판 아래 가운데에서 화면 아래로, 무대 윗면까지
    cx = 44
    y0 = yt(cx) + 19
    pts = [(cx, y) for y in range(y0, yb_(cx) + 1)] + [(cx, yb_(cx) + 1), (cx, yb_(cx) + 2), (cx + 1, yb_(cx) + 3),
                                                       (cx + 1, yb_(cx) + 4), (cx + 2, yb_(cx) + 5), (cx + 3, yb_(cx) + 5)]
    for (x, y) in pts:
        p[x, y] = DK2 + (255,)
    return im


# ───────────────────────── gold-bar (금고) ─────────────────────────
def gold_bar():
    # 앞모습: 오른쪽 면에 열린 문 + 금괴. 뒤에서 보면 두 면 모두 민짜 철판
    im = load('gold-bar'); p = im.load()
    OL = (1, 1, 5, 255)
    F = (82, 90, 100, 255); J = (103, 117, 132, 255); P = (74, 80, 90, 255); E = (82, 86, 89, 255)

    def edge_y(x):  # 윗면 오른쪽 모서리(밝은 선) 줄
        return round(25 - (x - 17) / 2)

    def bot_y(x):   # 오른쪽 면 마지막 줄
        return round(49 - (x - 17) * 7 / 16)
    for x in range(17, 34):
        top = edge_y(x) + 1
        if x == 17:
            top = 26
        bot = bot_y(x)
        for y in range(top, bot + 1):
            c = F
            if y == top and x > 17:
                c = J
            if y == bot:
                c = P
            if x == 33:
                c = E if y > top else J
            p[x, y] = c
        # 문 아래 튀어나온 점 지우고 바닥 외곽선
        for y in range(bot + 1, im.height):
            if 22 <= x <= 29:
                p[x, y] = T
        if 21 <= x <= 30:
            p[x, bot + 1] = OL
    return im


def low_row(im):
    a = im.split()[3].load()
    return max(y for y in range(im.height) for x in range(im.width) if a[x, y] > 0)


def compare():
    # 앞 | 뒤 4배, 밝은 회색 바탕, 이름 표시
    S = 4; pad = 16; lab = 18
    cells = []
    for n in NAMES:
        if not os.path.exists(OUT + n + '-ne.png'):
            continue
        a = load(n); b = Image.open(OUT + n + '-ne.png').convert('RGBA')
        cells.append((n, a, b))
    cw = max(a.width for _, a, _ in cells) * S * 2 + pad * 3
    rows = []
    for n, a, b in cells:
        rows.append(a.height * S + lab + pad)
    W = cw * 2; H = 0
    # 2열 배치
    col_h = [0, 0]; pos = []
    for i, (n, a, b) in enumerate(cells):
        ci = 0 if col_h[0] <= col_h[1] else 1
        pos.append((ci * cw, col_h[ci]))
        col_h[ci] += a.height * S + lab + pad
    H = max(col_h) + pad
    sheet = Image.new('RGBA', (W, H), (214, 214, 214, 255))
    d = ImageDraw.Draw(sheet)
    for (n, a, b), (x0, y0) in zip(cells, pos):
        ok = a.size == b.size and low_row(a) == low_row(b)
        d.text((x0 + pad, y0 + 4), f'{n}   front | back(-ne)   size {a.size[0]}x{a.size[1]}  low row {low_row(a)}/{low_row(b)}  {"OK" if ok else "CHECK"}', fill=(20, 20, 20, 255))
        A = a.resize((a.width * S, a.height * S), Image.NEAREST)
        Bm = b.resize((b.width * S, b.height * S), Image.NEAREST)
        sheet.alpha_composite(A, (x0 + pad, y0 + lab))
        sheet.alpha_composite(Bm, (x0 + pad * 2 + A.width, y0 + lab))
    sheet.save(OUT + 'compare.png')
    print('compare', sheet.size)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    which = sys.argv[1:] or NAMES
    for n in which:
        f = globals()[n.replace('-', '_')]
        im = f()
        im.save(OUT + n + '-ne.png')
        print('saved', n)
    compare()
