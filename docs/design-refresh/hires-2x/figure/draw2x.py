# 직원 도트 2배 손질 시안: python3 -I draw2x.py
# 32x48 원본(src-dump.json) -> 64x96 "다시 그린" 그림 (SE_h0t2, NE_h0t2)
# 1) 실루엣은 알파 마스크에만 Scale2x를 걸어 1점 계단으로
# 2) 바깥 외곽선은 새 실루엣 둘레 1점으로 다시 긋기
# 3) 안쪽 구분선(턱·어깨·팔·발)은 원본 'o' 칸 2x2 중 한쪽 1점만 남김
# 4) 속 색은 원본 부위 색을 2배로 깔고, 머리카락 명암 띠만 Scale2x, 1칸짜리 어두운 선은 1점으로
# 5) 얼굴·머리 결·옷 주름은 팔레트 색으로 1점 손질(케이스별 표)
import os, sys, json, site
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.append(site.getusersitepackages())  # -I 에서 PIL(사용자 site) 찾기
sys.path.insert(0, HERE)
from PIL import Image
from common import D, W, H, src_img, up, on_bg, hexrgb

T = None  # 투명
BLACK = '#000000'


def cells(name):
    return [[D['cells'][name][y * W + x] or None for x in range(W)] for y in range(H)]


def part(c):
    return None if c is None else c['p']


def s2x_grid(g, w, h, same=lambda a, b: a == b):
    """Scale2x(EPX) on a 2D list of hashable values"""
    o = [[None] * (w * 2) for _ in range(h * 2)]
    G = lambda x, y: g[min(max(y, 0), h - 1)][min(max(x, 0), w - 1)]
    for y in range(h):
        for x in range(w):
            P = G(x, y); A = G(x, y - 1); B = G(x + 1, y); C = G(x - 1, y); Dd = G(x, y + 1)
            e = [P] * 4
            if same(C, A) and not same(C, Dd) and not same(A, B): e[0] = A
            if same(A, B) and not same(A, C) and not same(B, Dd): e[1] = B
            if same(Dd, C) and not same(Dd, B) and not same(C, A): e[2] = C
            if same(B, Dd) and not same(B, A) and not same(Dd, C): e[3] = Dd
            o[2 * y][2 * x], o[2 * y][2 * x + 1], o[2 * y + 1][2 * x], o[2 * y + 1][2 * x + 1] = e
    return o


MASK_ADD = {
    'NE_h0t2': [(24, 4), (23, 5), (22, 6), (21, 7), (20, 8), (19, 9), (19, 10)],
}


def build(name):
    c = cells(name)
    W2, H2 = W * 2, H * 2
    # --- 1) 실루엣 마스크 Scale2x
    m = [[c[y][x] is not None for x in range(W)] for y in range(H)]
    m2 = s2x_grid(m, W, H)
    # 손질: 긴 45도 사선은 가운데를 1점 밀어 둥글게(케이스별 표)
    for x, y in MASK_ADD.get(name, ()):
        m2[y][x] = True
    # --- 4) 속 색: 'o' 칸은 가장 가까운 속 색으로 채운 뒤 2배
    inner = [[None if (c[y][x] is None or c[y][x]['p'] == 'o') else c[y][x]['hex'] for x in range(W)] for y in range(H)]
    filled = [row[:] for row in inner]
    for _ in range(4):
        nxt = [row[:] for row in filled]
        for y in range(H):
            for x in range(W):
                if c[y][x] is not None and filled[y][x] is None:
                    for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
                        X, Y = x + dx, y + dy
                        if 0 <= X < W and 0 <= Y < H and filled[Y][X]:
                            nxt[y][x] = filled[Y][X]; break
        filled = nxt
    # 명암 경계 다듬기: 머리카락만 Scale2x(곡선 띠). 피부·옷·fix는 그대로(Scale2x로 얼룩·번짐)
    fixed = [[c[y][x] is not None and c[y][x]['p'] == 'fix' for x in range(W)] for y in range(H)]
    keep = [[c[y][x] is not None and c[y][x]['p'] != 'hair' for x in range(W)] for y in range(H)]
    col2 = s2x_grid(filled, W, H)
    near2 = [[filled[y // 2][x // 2] for x in range(W2)] for y in range(H2)]
    pix = [[None] * W2 for _ in range(H2)]
    for y in range(H2):
        for x in range(W2):
            if not m2[y][x]:
                continue
            v = near2[y][x] if keep[y // 2][x // 2] else col2[y][x]
            pix[y][x] = v if v else near2[y][x]
    # fix 색이 다른 칸으로 번진 곳 되돌리기
    fixhex = set(c[y][x]['hex'] for y in range(H) for x in range(W) if fixed[y][x])
    for y in range(H2):
        for x in range(W2):
            if pix[y][x] in fixhex and not fixed[y // 2][x // 2]:
                pix[y][x] = near2[y][x]
    # 실루엣이 넓어진 점(원본 밖)은 안쪽 이웃 색으로
    for _ in range(3):
        for y in range(H2):
            for x in range(W2):
                if m2[y][x] and pix[y][x] is None:
                    for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
                        X, Y = x + dx, y + dy
                        if 0 <= X < W2 and 0 <= Y < H2 and pix[Y][X]:
                            pix[y][x] = pix[Y][X]; break
    # 'o' 칸의 각 점은 자기가 향한 쪽(위·아래 먼저, 그다음 좌우) 이웃 칸 색으로 채움
    for y in range(H):
        for x in range(W):
            if part(c[y][x]) != 'o':
                continue
            for r in (0, 1):
                for q in (0, 1):
                    for X, Y in ((x, y + (1 if r else -1)), (x + (1 if q else -1), y)):
                        if 0 <= X < W and 0 <= Y < H and inner[Y][X] and not fixed[Y][X]:
                            if m2[2 * y + r][2 * x + q]:
                                pix[2 * y + r][2 * x + q] = inner[Y][X]
                            break
    # --- 3) 안쪽 구분선: 원본 'o' 칸 2x2 중 남길 점
    ink = [[False] * W2 for _ in range(H2)]

    def kind(x, y):
        if not (0 <= x < W and 0 <= y < H) or c[y][x] is None:
            return 'T'
        return 'O' if c[y][x]['p'] == 'o' else 'I'

    for y in range(H):
        for x in range(W):
            if part(c[y][x]) != 'o':
                continue
            U, Dn, L, R = kind(x, y - 1), kind(x, y + 1), kind(x - 1, y), kind(x + 1, y)
            if 'T' in (U, Dn, L, R):
                continue  # 바깥 외곽선은 2)에서
            rows = [0, 1]
            if U == 'I' and Dn == 'I': rows = [0]
            elif U == 'I': rows = [1]
            elif Dn == 'I': rows = [0]
            cols = [0, 1]
            if L == 'I' and R == 'I': cols = [0]
            elif L == 'I': cols = [1]
            elif R == 'I': cols = [0]
            for r in rows:
                for q in cols:
                    ink[2 * y + r][2 * x + q] = True
    # --- 2) 바깥 외곽선: 새 실루엣 둘레(4방향으로 밖과 닿은 점)
    def inside(x, y):
        return 0 <= x < W2 and 0 <= y < H2 and m2[y][x]
    edge = [[m2[y][x] and any(not inside(x + dx, y + dy) for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)))
             for x in range(W2)] for y in range(H2)]
    for y in range(H2):
        for x in range(W2):
            if edge[y][x] or ink[y][x]:
                pix[y][x] = BLACK
    # 원본 'o' 칸 안에 낀 한 점 틈(좌우 또는 위아래가 검정)은 메워 선 끊김 막기
    for y in range(1, H2 - 1):
        for x in range(1, W2 - 1):
            if part(c[y // 2][x // 2]) == 'o' and pix[y][x] not in (None, BLACK):
                if (pix[y][x - 1] == BLACK and pix[y][x + 1] == BLACK) or (pix[y - 1][x] == BLACK and pix[y + 1][x] == BLACK):
                    pix[y][x] = BLACK
    return pix


def clean_outline(pix):
    """바깥 외곽선 L자 겹점 지우기: 외곽선 점이 두 직각 이웃과 L자를 이루고 대각선이 밖이면 그 점을 밖으로"""
    H2, W2 = len(pix), len(pix[0])
    changed = True
    while changed:
        changed = False
        for y in range(H2):
            for x in range(W2):
                if pix[y][x] != BLACK:
                    continue
                g = lambda X, Y: pix[Y][X] if 0 <= X < W2 and 0 <= Y < H2 else None
                for dx, dy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
                    # 꼭짓점 점: 두 직각 방향(dx,0),(0,dy)은 외곽선, 반대 두 방향은 밖
                    if g(x + dx, y) == BLACK and g(x, y + dy) == BLACK and g(x - dx, y) is None and g(x, y - dy) is None \
                            and g(x + dx, y + dy) not in (None, BLACK):
                        pix[y][x] = None; changed = True; break
    return pix


def lum(h):
    r, g, b = hexrgb(h)[:3]
    return 0.299 * r + 0.587 * g + 0.114 * b


CLOTH = set(D['PREVIEW']['top'] + D['PREVIEW']['pants'])
HAIRS = set(D['PREVIEW']['hair'])
FIXHEX = set(g['hex'] for n in D['cells'] for g in D['cells'][n] if g and g['p'] == 'fix')


def thin_lines(pix):
    """원본 1칸짜리 어두운 줄(명암 선·주름)이 2점 굵기가 된 곳을 1점으로: A C C B (C가 양옆보다 어두움).
    옷(상의·바지 팔레트)은 양옆보다 밝은 줄(솔기 하이라이트)도 1점으로"""
    H2, W2 = len(pix), len(pix[0])
    ok = lambda v: v in CLOTH or v in HAIRS  # 피부는 제외(1점 선이 주름처럼 보임)

    def line(A, C, B):
        if lum(C) < lum(A) and lum(C) < lum(B):
            return True
        return C in CLOTH and A in CLOTH and B in CLOTH and lum(C) > lum(A) and lum(C) > lum(B)
    for y in range(H2):
        for x in range(1, W2 - 2):
            A, C1, C2, B = pix[y][x - 1], pix[y][x], pix[y][x + 1], pix[y][x + 2]
            if C1 == C2 and ok(A) and ok(B) and ok(C1) and A != C1 and B != C1 and line(A, C1, B):
                pix[y][x + 1] = B
    for x in range(W2):
        for y in range(1, H2 - 2):
            A, C1, C2, B = pix[y - 1][x], pix[y][x], pix[y + 1][x], pix[y + 2][x]
            if C1 == C2 and ok(A) and ok(B) and ok(C1) and A != C1 and B != C1 and line(A, C1, B):
                pix[y + 1][x] = B
    return pix


def to_img(pix):
    H2, W2 = len(pix), len(pix[0])
    im = Image.new('RGBA', (W2, H2), (0, 0, 0, 0))
    for y in range(H2):
        for x in range(W2):
            if pix[y][x]:
                im.putpixel((x, y), hexrgb(pix[y][x]))
    return im


# ---------------- 5) 손질 표 (64x96 좌표) ----------------
def put(pix, pts, hexv):
    for x, y in pts:
        pix[y][x] = hexv


def rect(pix, x0, y0, x1, y1, hexv):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            pix[y][x] = hexv


def touch(name, pix):
    P = D['PREVIEW']
    HAIR_HI, HAIR, HAIR_DK = '#C99A6C', '#7E5536', '#5A3A24'
    SK_HI, SK, SK_SH = P['skin']
    TOP, TOP_SH, TOP_DK = P['top']
    PA, PA_SH, PA_DK = P['pants']
    EYE, MOUTH, BLUSH = '#2B1A12', '#B4604E', '#F06A70'
    TIE_HI, TIE, TIE_DK = '#F06A70', '#D3313C', '#9A222C'
    if name == 'SE_h0t2':
        # 얼굴: 눈 2x3 + 하이라이트 1점, 눈썹, 입 3점, 볼
        rect(pix, 36, 26, 37, 29, SK); rect(pix, 42, 24, 43, 27, SK)
        # 눈 2x3 + 하이라이트 1점(오른쪽 위 = 보는 쪽)
        rect(pix, 42, 24, 43, 26, EYE); pix[24][43] = SK_HI   # 먼 쪽 눈
        rect(pix, 36, 26, 37, 28, EYE); pix[26][37] = SK_HI   # 가까운 쪽 눈
        rect(pix, 38, 34, 41, 35, SK); pix[34][42] = SK_SH; pix[35][42] = SK_SH
        put(pix, [(38, 34), (39, 34), (40, 34), (39, 35)], MOUTH)  # 살짝 벌린 입
        put(pix, [(33, 30), (34, 30)], BLUSH)
        # 머리 결: 짧은 어두운 결 3줄 + 앞머리 갈래 홈 + 하이라이트 끝 가늘게
        put(pix, [(28, 15), (29, 15), (30, 14), (31, 14), (32, 13)], HAIR_DK)   # 띠와 나란한 결
        put(pix, [(39, 12), (40, 12), (41, 11), (42, 11)], HAIR_DK)
        put(pix, [(23, 13), (24, 13), (26, 12)], HAIR_HI)                       # 띠 아래 끝 갈래
        put(pix, [(29, 19), (29, 20)], HAIR_DK)
        put(pix, [(41, 17), (41, 18), (42, 19)], HAIR_DK)
        put(pix, [(38, 6), (39, 6), (24, 9), (25, 8)], HAIR_HI)
        # 옷 주름: 팔꿈치 접힘, 허리 옆 주름, 바지 무릎 주름
        put(pix, [(23, 52), (24, 52), (25, 53), (26, 53)], TOP_DK); put(pix, [(24, 51), (25, 51)], TOP)
        put(pix, [(42, 56), (43, 57), (44, 57)], TOP_SH)
        put(pix, [(33, 58), (34, 59), (35, 59)], TOP_DK)
        put(pix, [(29, 69), (30, 70), (30, 71)], PA)
        # 넥타이: 매듭 + 좁은 목 + 넓어지는 몸통 + 뾰족한 끝
        rect(pix, 36, 40, 37, 51, TOP_SH); rect(pix, 38, 40, 39, 51, TOP_DK)
        put(pix, [(37, 40)], TIE_HI); put(pix, [(38, 40), (37, 41)], TIE); put(pix, [(38, 41)], TIE_DK)
        put(pix, [(37, 42)], TIE); put(pix, [(38, 42)], TIE_DK)
        for y in range(43, 49):
            put(pix, [(36, y), (37, y)], TIE); put(pix, [(38, y)], TIE); put(pix, [(39, y)], TIE_DK)
        put(pix, [(37, 43), (37, 44)], TIE_HI)
        put(pix, [(37, 49)], TIE); put(pix, [(38, 49)], TIE_DK); put(pix, [(37, 50)], TIE_DK)
    if name == 'NE_h0t2':
        # 머리 결: 띠와 나란한 어두운 결, 뒤통수 아래 머리 뭉치 끝, 하이라이트 끝
        put(pix, [(25, 15), (26, 15), (27, 14), (28, 14), (29, 13), (30, 13)], HAIR_DK)
        put(pix, [(36, 19), (37, 19), (38, 18), (39, 18), (40, 17)], HAIR_DK)
        put(pix, [(23, 13), (24, 12)], HAIR_HI)
        put(pix, [(28, 25), (29, 26), (34, 25), (35, 26)], HAIR)
    return pix


def make(name):
    pix = thin_lines(clean_outline(build(name)))
    pix = touch(name, pix)
    return pix


def scale2x_auto(name):
    s = src_img(name)
    b = Image.new('RGBA', (W + 2, H + 2), (0, 0, 0, 0)); b.paste(s, (1, 1))
    g = [[b.getpixel((x, y)) for x in range(W + 2)] for y in range(H + 2)]
    o = s2x_grid(g, W + 2, H + 2)
    im = Image.new('RGBA', ((W + 2) * 2, (H + 2) * 2))
    for y in range(len(o)):
        for x in range(len(o[0])):
            im.putpixel((x, y), o[y][x])
    return im.crop((2, 2, 2 + W * 2, 2 + H * 2))


if __name__ == '__main__':
    BG = (220, 223, 228, 255)
    out = {}
    for d, name in (('SE', 'SE_h0t2'), ('NE', 'NE_h0t2')):
        im = to_img(make(name)); im.save(os.path.join(HERE, f'hires-{d}.png')); out[d] = (name, im)
    # compare: 한 칸 256x384
    cw, ch, gap = 256, 384, 24
    cmp_ = Image.new('RGBA', (gap + 3 * (cw + gap), gap + 2 * (ch + gap)), BG)
    for r, d in enumerate(('SE', 'NE')):
        name, im = out[d]
        for i, a in enumerate((up(src_img(name), 8), up(scale2x_auto(name), 4), up(im, 4))):
            cmp_.alpha_composite(a, (gap + i * (cw + gap), gap + r * (ch + gap)))
    cmp_.save(os.path.join(HERE, 'compare.png'))
    # actual-size: 원본 2배 nearest vs 새 그림, 원래 크기
    act = Image.new('RGBA', (16 + 4 * (64 + 16), 96 + 32), BG)
    for r, d in enumerate(('SE', 'NE')):
        name, im = out[d]
        act.alpha_composite(up(src_img(name), 2), (16 + r * 2 * 80, 16))
        act.alpha_composite(im, (16 + r * 2 * 80 + 80, 16))
    act.save(os.path.join(HERE, 'actual-size.png'))
    print('ok')
