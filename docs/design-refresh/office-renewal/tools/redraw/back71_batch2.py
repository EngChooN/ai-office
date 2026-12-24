# back71 batch2 뒷모습(-ne) 손질 — 이디자 초안(batch2/<name>-ne.png)을 바탕으로, 앞모습(앱 office/<name>.png)의 색판·바닥 그림자·맨 아래 줄을 맞춘다
# 의자: 초안은 NE를 보는 모습(앞모습 그대로 등판만 뒤집힘)이라 좌우 반전해 NW(180° 돌린 모습)로, 다리·그림자는 앞모습 그대로
# 상자형(ai-core·claw·cotton-candy)은 앞모습에서 출발해 앞면 장치를 지우고 뒷판을 그린다
import os, sys
from PIL import Image, ImageOps, ImageDraw

O = '/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
B = '/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/redraw/back71/batch2/'
OUT = B + 'final/'
os.makedirs(OUT, exist_ok=True)
T = (0, 0, 0, 0)


def front(n):
    return Image.open(O + n + '.png').convert('RGBA')


def draft(n):
    return Image.open(B + n + '-ne.png').convert('RGBA')


def palette(im):
    return sorted({c for c in im.getdata() if c[3] == 255})


def nearest(c, pal):
    r, g, b = c[:3]
    best = None
    for q in pal:
        d = 3 * (q[0] - r) ** 2 + 4 * (q[1] - g) ** 2 + 2 * (q[2] - b) ** 2
        if best is None or d < best[0]:
            best = (d, q)
    return best[1]


def remap(im, pal):
    """초안 색을 앞모습 색판의 가장 가까운 색으로"""
    im = im.copy(); p = im.load(); cache = {}
    for y in range(im.height):
        for x in range(im.width):
            c = p[x, y]
            if c[3] == 0: continue
            if c[3] < 255: p[x, y] = T; continue
            if c not in cache: cache[c] = nearest(c, pal)
            p[x, y] = cache[c]
    return im


def shift(im, dx):
    out = Image.new('RGBA', im.size, T)
    out.alpha_composite(im, (dx, 0)) if dx >= 0 else out.alpha_composite(im.crop((-dx, 0, im.width, im.height)), (0, 0))
    return out


def best_shift(f, m, y0, y1):
    """반전 초안을 좌우로 밀어 앞모습 다리 부분과 가장 잘 겹치는 칸 수"""
    fa = f.load(); best = None
    for dx in range(-3, 4):
        ms = shift(m, dx).load(); s = 0
        for y in range(y0, y1):
            for x in range(f.width):
                a = fa[x, y][3] > 0; b = ms[x, y][3] > 0
                s += 1 if a == b else -1
        if best is None or s > best[0]: best = (s, dx)
    return best[1]


def lowest(im):
    return im.getchannel('A').getbbox()[3] - 1


def islands(im):
    """주변 8칸에 불투명 점이 하나도 없는 외딴 점"""
    p = im.load(); w, h = im.size; r = []
    for y in range(h):
        for x in range(w):
            if p[x, y][3] == 0: continue
            if not any(0 <= x + dx < w and 0 <= y + dy < h and p[x + dx, y + dy][3] > 0
                       for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy):
                r.append((x, y))
    return r


# ───────────────────────── 의자류 ─────────────────────────
def chair(n, yc, fix=None):
    f = front(n); pal = palette(f)
    m = remap(ImageOps.mirror(draft(n)), pal)
    dx = best_shift(f, m, yc, f.height)
    m = shift(m, dx)
    out = Image.new('RGBA', f.size, T)
    po, pm, pf = out.load(), m.load(), f.load()
    for y in range(f.height):
        for x in range(f.width):
            po[x, y] = pm[x, y] if y < yc else pf[x, y]
    if fix: fix(out, f)
    print(n, 'shift', dx)
    return out


def recolor(out, box, cond, new):
    p = out.load(); x0, y0, x1, y1 = box
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            c = p[x, y]
            if c[3] == 255 and cond(c): p[x, y] = new


def fix_gaming(out, f):
    # 등판 위쪽 빨간 베개 끈 자국(앞모습 베개가 남은 것) → 등판 검정
    recolor(out, (21, 8, 31, 15), lambda c: c[0] > c[2] + 25 and c[0] > 60, (36, 37, 37, 255))
    recolor(out, (24, 8, 29, 13), lambda c: True, (36, 37, 37, 255))
    recolor(out, (24, 14, 26, 14), lambda c: True, (36, 37, 37, 255))
    recolor(out, (23, 12, 23, 13), lambda c: True, (36, 37, 37, 255))
    # 오른쪽 가장자리 갈색 → 어두운 빨강 테두리
    recolor(out, (0, 0, 35, 46), lambda c: c[:3] in [(90, 54, 42), (70, 42, 34), (98, 62, 50), (72, 54, 42)], (131, 29, 50, 255))


def fix_neon(out, f):
    # 등판 위 오른쪽 하얀 얼룩(앞모습 머리 받침 흔적) → 등판 검정
    recolor(out, (24, 8, 31, 15), lambda c: sum(c[:3]) > 200, (36, 37, 37, 255))
    recolor(out, (23, 9, 28, 14), lambda c: True, (36, 37, 37, 255))
    recolor(out, (29, 9, 31, 11), lambda c: True, (36, 37, 37, 255))
    recolor(out, (24, 15, 26, 15), lambda c: True, (36, 37, 37, 255))


# ───────────────────────── 달걀 의자 ─────────────────────────
def egg():
    n = 'chair-egg'; f = front(n); pal = palette(f)
    d = remap(draft(n), pal)
    out = Image.new('RGBA', f.size, T); po, pd, pf = out.load(), d.load(), f.load()
    for y in range(f.height):
        for x in range(f.width):
            po[x, y] = pd[x, y] if y <= 45 else pf[x, y]
    return out


RESULTS = {}
RESULTS['chair-egg'] = egg()
RESULTS['chair-ergo'] = chair('chair-ergo', 47)
RESULTS['chair-pink'] = chair('chair-pink', 47)
RESULTS['chair-gaming'] = chair('chair-gaming', 47, fix_gaming)
RESULTS['chair-neon'] = chair('chair-neon', 47, fix_neon)
RESULTS['chair-throne'] = chair('chair-throne', 51)


def last_row(im, x):
    a = im.getchannel('A').load()
    ys = [y for y in range(im.height) if a[x, y] > 0]
    return ys[-1] if ys else None


# ───────────────────────── 인형뽑기 ─────────────────────────
# 앞모습의 오른쪽 큰 면(유리·집게·조작대·동전 구멍·전광판)이 앞면 → 뒷모습에선 빨간 뒷판(점검문·환기구)
# 왼쪽 면은 옆 유리라 그대로(반대편 옆도 유리). 튀어나온 조작대는 지우고 오른쪽 파란 기둥을 이어 그린다
def claw():
    n = 'claw'; f = front(n); out = f.copy(); p = out.load()
    H_ = (222, 74, 66, 255); S_ = (146, 35, 50, 255); A_ = (237, 109, 109, 255); F_ = (181, 51, 54, 255)
    E4 = (187, 77, 80, 255); BL = (43, 92, 161, 255); BL2 = (98, 156, 214, 255); DK = (2, 6, 17, 255)
    W_ = (129, 42, 63, 255); U_ = (112, 28, 35, 255); GR = (120, 126, 128, 255); GR2 = (90, 95, 97, 255)
    # 조작대 자리: 오른쪽 기둥(x32 파랑·x33 외곽선)만 남기고 바깥은 비움
    for y in range(34, 49):
        p[32, y] = BL2; p[33, y] = DK; p[34, y] = T; p[35, y] = T
    for x in range(18, 32):
        u = x - 18
        y0 = 16 - u // 2                    # 윗면 밝은 모서리('aa') 바로 아래
        y1 = last_row(f, x) - 3              # 아래 받침(파란 줄·외곽선) 위까지
        for y in range(y0, y1 + 1):
            v = y - y0
            c = H_
            if v == 0: c = E4                      # 윗모서리 바로 아래 밝은 띠
            if v == 6: c = BL                      # 윗 띠와 몸통 사이 파란 테
            if v == 7: c = S_                      # 테 아래 그늘
            if v == 25: c = BL                     # 허리 파란 테 (앞모습 유리 아래 선 높이)
            if v == 26: c = S_
            if u == 0 and v not in (6, 25): c = F_ # 가운데 기둥 옆 그늘
            p[x, y] = c
        # 점검문: 허리 위 몸통 안쪽 네모 (u 3..10, v 10..21)
        for y in range(y0, y1 + 1):
            v = y - y0
            if 3 <= u <= 10 and 10 <= v <= 21:
                if v == 10 or u == 3: p[x, y] = S_          # 위·왼쪽 가장자리 그늘
                elif v == 21 or u == 10: p[x, y] = A_       # 아래·오른쪽 가장자리 빛
            # 자물쇠
            if u == 9 and v in (15, 16): p[x, y] = GR if v == 15 else GR2
            # 아래 판 환기구 세 줄
            if 3 <= u <= 10 and v in (y1 - y0 - 9, y1 - y0 - 6, y1 - y0 - 3):
                p[x, y] = U_
    return out


# ───────────────────────── AI 코어(서버 랙) ─────────────────────────
# 앞모습 오른쪽 면(랙 칸·불빛)이 앞문 → 뒷모습 오른쪽 면은 타공 뒷문 + 케이블 구멍
# 앞모습 왼쪽 면(빛나는 속·밖으로 나온 케이블)은 옆면 → 뒷모습에선 반대 옆판(민짜 판 두 칸). 밖으로 늘어진 케이블은 뒤로 가서 안 보임
def ai_core():
    n = 'ai-core'; f = front(n); out = f.copy(); p = out.load()
    K0 = (2, 2, 4, 255); K1 = (1, 4, 14, 255); FR = (41, 47, 68, 255); G6 = (27, 33, 55, 255); G8 = (29, 43, 72, 255)
    GG = (41, 42, 71, 255); CC = (51, 62, 69, 255); EE = (47, 70, 84, 255); HH = (55, 77, 87, 255); AA = (30, 46, 60, 255)
    DD = (26, 36, 46, 255); OO = (64, 90, 102, 255); KK = (2, 9, 18, 255); MM = (41, 61, 81, 255); B5 = (55, 78, 100, 255)
    # 왼쪽 바깥 케이블 지우기 (x0~2), 외곽선·테 잇기
    for y in range(36, 49):
        for x in range(0, 3): p[x, y] = T
        p[3, y] = K0; p[4, y] = FR
    # 왼쪽 옆판
    for x in range(5, 17):
        yt = 14 + (x - 4) // 2; ob = 53 + (x - 4) // 2
        for y in range(yt, ob - 2):
            v = y - yt; Hh = ob - 3 - yt
            if x in (5, 16): c = K1
            else:
                c = G8
                mid = Hh // 2
                if v in (1, mid + 1): c = K1                 # 판 윗가장자리 그늘
                elif v in (mid - 1, Hh - 1): c = FR          # 판 아래 가장자리 빛
                elif v in (0, mid, Hh): c = G6               # 판 사이 틈
                elif x == 6: c = DD                          # 왼쪽 안쪽 그늘
                elif x == 15: c = GG
            p[x, y] = c
        # 나사(판 네 귀퉁이)
        if x in (7, 14):
            for v in (2, mid - 2, mid + 2, Hh - 2): p[x, yt + v] = MM
    # 오른쪽 뒷문: 두 짝 타공문 + 아래 케이블 칸
    for x in range(21, 33):
        u = x - 21
        rr = 17 - (x - 20) // 2
        y0 = rr + 2; y1 = last_row(f, x) - 6
        Hh = y1 - y0
        for y in range(y0, y1 + 1):
            v = y - y0
            c = HH
            if v == 0: c = MM                                   # 윗테 아래 그늘
            elif u == 0: c = AA                                 # 왼쪽 기둥 옆 그늘
            elif u == 11: c = EE                                # 오른쪽 테 안쪽
            elif v == Hh - 7: c = KK                            # 문 아래 선
            elif v > Hh - 7: c = CC                             # 케이블 칸
            elif u == 6: c = KK                                 # 두 짝 사이 틈
            elif v == 1: c = OO                                 # 문 윗가장자리 빛
            elif u in (5, 10): c = EE                           # 문짝 오른쪽 그늘
            elif 3 <= v <= Hh - 9 and v % 2 == 1 and u % 2 == 0:
                c = DD                                          # 타공 구멍
            p[x, y] = c
        # 문 손잡이(세로 막대, 불빛 아님)
        if u in (4, 7):
            for v in range(Hh // 2 - 3, Hh // 2 + 1): p[x, y0 + v] = OO if u == 4 else B5
        # 케이블 칸: 꽂는 구멍 세 쌍(어두운 구멍 + 아래 밝은 테)
        if u in (2, 3, 5, 6, 8, 9):
            p[x, y0 + Hh - 4] = KK; p[x, y0 + Hh - 3] = KK if u in (2, 5, 8) else DD
            p[x, y0 + Hh - 2] = OO
    return out


# ───────────────────────── 솜사탕 수레 ─────────────────────────
# 180° 돌리면: 왼쪽 손잡이 → 오른쪽(뒤쪽 면이라 몸통 뒤에서 끝만 보임), 오른쪽 앞 바퀴 → 왼쪽(다리 뒤),
# 오른쪽 면 장식판 → 민짜, 다리·가로대는 좌우 대칭
def cotton():
    n = 'cotton-candy'; f = front(n); pf = f.load(); w, h = f.size
    out = f.copy(); p = out.load()
    pink = lambda c: c[3] == 255 and c[0] > 150 and c[0] - c[1] > 40
    U_ = (192, 90, 145, 255); T_ = (181, 90, 139, 255); O_ = (171, 91, 135, 255); Z_ = (240, 139, 195, 255); V_ = (234, 148, 194, 255)
    N_ = (86, 62, 73, 255); P_ = (9, 0, 3, 255); W_ = (26, 12, 24, 255)
    # 1) 바퀴 점 모으기 (오른쪽 아래, 분홍 아닌 점)
    wheel = {}
    for y in range(36, 52):
        for x in range(22, 36):
            c = pf[x, y]
            if c[3] == 255 and (x - 30) ** 2 + (y - 44.5) ** 2 <= 6.6 ** 2: wheel[(x, y)] = c
    # 2) 손잡이 점 모으기 (왼쪽, 회색)
    grey = lambda c: c[3] == 255 and abs(c[0] - c[1]) < 25 and abs(c[1] - c[2]) < 25 and c[0] > 100
    handle = {}
    for y in range(23, 33):
        for x in range(0, 16):
            c = pf[x, y]
            if c[3] == 255 and (x <= 4 or grey(c) or c[:3] in [(26, 12, 24), (9, 0, 3), (4, 2, 3)] and y >= 28):
                handle[(x, y)] = c
    # 3) 다리·가로대: 몸통 아래(37행~)는 왼쪽 절반을 오른쪽으로 대칭 복사 (가운데 다리 x15~18은 그대로)
    for y in range(36, h):
        for x in range(19, w): p[x, y] = T
        for x in range(19, w):
            sx = 33 - x
            if 0 <= sx < w: p[x, y] = pf[sx, y]
    # 4) 왼쪽 면: 손잡이 대·자국 지우고 분홍 면으로
    for x in range(0, 4):
        for y in range(23, 31): p[x, y] = T
    for y in range(23, 31):
        if pf[4, y][3] == 255: p[4, y] = P_ if y >= 25 else p[4, y]
    for x in range(5, 16):
        top = 26 if x < 7 else 27
        for y in range(top, 37):
            c = pf[x, y]
            bottom = 35 + (x - 5) // 3
            if y > bottom: continue
            if x == 5: p[x, y] = T_
            elif y == top: p[x, y] = N_ if x >= 7 else O_
            else: p[x, y] = U_
    # 5) 오른쪽 면 장식판 지우기 → 민짜 밝은 분홍
    for x in range(17, 28):
        for y in range(27, 37):
            c = pf[x, y]
            if c[:3] in [(192, 90, 145), (234, 148, 194), (181, 90, 139)] and not (x == 17): p[x, y] = Z_
    # 6) 바퀴를 왼쪽 다리 뒤로 (좌우 반전, 빈 칸에만)
    for (x, y), c in wheel.items():
        nx = 35 - x
        if 0 <= nx < w and p[nx, y][3] == 0: p[nx, y] = c
    # 7) 손잡이를 오른쪽으로 (반전, 몸통 뒤 → 빈 칸에만)
    for (x, y), c in handle.items():
        nx = 33 - x
        if x <= 6 and 0 <= nx < w and p[nx, y][3] == 0: p[nx, y] = c
    return out


# ───────────────────────── 괘종시계 ─────────────────────────
# 초안: 오른쪽 면(앞모습 숫자판·추 창이 있던 면)이 민짜 뒷판 — 맞다. 색판만 앞모습으로, 뒷판에 세로 판자 이음새 두 줄
def clock():
    n = 'clock-tower'; f = front(n); out = remap(draft(n), palette(f)); p = out.load()
    base = p[22, 30]
    seam = (46, 20, 15, 255)
    for x in (20, 25):
        ys = [y for y in range(f.height) if p[x, y] == base]
        for y in range(ys[0] + 1, ys[-1] + 1):
            if p[x, y] == base: p[x, y] = seam
    return out


RESULTS['claw'] = claw()
RESULTS['ai-core'] = ai_core()
RESULTS['cotton-candy'] = cotton()
RESULTS['clock-tower'] = clock()

if __name__ == '__main__':
    only = sys.argv[1:]
    for n, im in RESULTS.items():
        if only and n not in only: continue
        im.save(OUT + n + '-ne.png')
        f = front(n)
        print('%-13s size %s/%s lowest %d/%d islands %s' % (n, f.size, im.size, lowest(f), lowest(im), islands(im)))
    # 비교판: 앞 | 뒤, 4배, 밝은 회색 바탕, 이름
    S = 4; names = list(RESULTS); cols = 5
    cw, ch = 36 * S * 2 + 24, 64 * S + 22
    sheet = Image.new('RGBA', (cols * cw + 12, ((len(names) + cols - 1) // cols) * ch + 12), (226, 226, 230, 255))
    dr = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        x0 = 12 + (i % cols) * cw; y0 = 6 + (i // cols) * ch
        dr.text((x0, y0), n + '   front | back', fill=(30, 30, 30, 255))
        fr = front(n); bk = Image.open(OUT + n + '-ne.png')
        sheet.alpha_composite(fr.resize((36 * S, 64 * S), Image.NEAREST), (x0, y0 + 16))
        sheet.alpha_composite(bk.resize((36 * S, 64 * S), Image.NEAREST), (x0 + 36 * S + 6, y0 + 16))
    sheet.save(OUT + 'compare.png')
