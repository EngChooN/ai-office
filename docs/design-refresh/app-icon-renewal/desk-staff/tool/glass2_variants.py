# ⑤안 강화 유리막 A(중간+)·B(분명한 리퀴드) — 통과 4색 (정리드 2026-12-19)
# 쓰는 법: python3 glass2_variants.py (이 폴더에서) → ../bg-variants/glass2/
# 바탕: bg_variants.py의 유리막 없는 원본. 비교 기준: glass/의 중간 단계.
# 더하는 것(단계적으로):
#  1) 가장자리 굴절: 몸통 둘레 띠에서 바탕을 안쪽으로 당겨 휘어 보이게(liquid-glass/C-thick-glass 방식)
#  2) 이중 테두리: 바깥 가는 선(위 밝음·아래 은은) + 안쪽 넓은 빛, 그 안쪽에 얇은 그림자
#  3) 윗면 넓은 부드러운 반사 + 대각선 빛줄기(주 줄기 + 가는 보조 줄기)
#  4) 바탕만 살짝 번진 투명감 + 바탕색이 둘레 안쪽에서 번지는 빛
#  5) 아래 가장자리 색 번짐(바탕 아래색을 진하고 밝게)
# 그림(직원·책상·의자·모니터·말풍선)은 '핵심'(둘레 띠 밖)이면 점 하나도 안 바꿈.
# 몸통 맨 가장자리(둘레 띠 안)에 걸친 책상·의자만 가는 테두리 빛을 받음 — 유리 두께 표현.
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import compose as C
import bg_variants as V
import glass_variants as G

DST = os.path.join(V.DST, 'glass2')
os.makedirs(DST, exist_ok=True)
S = C.S
Y, X = np.mgrid[0:S, 0:S].astype(np.float32)
ALPHA = np.asarray(C.SA).astype(np.float32) / 255
BODY = np.asarray(C.COV).astype(np.float32) / 255
BODY_IMG = C.COV
ART = G.ART
KEYS = ['mint', 'brand', 'sky', 'lavender']
INFO = {k: (n, bg, gl) for k, n, bg, gl in V.VARIANTS}

def inner(width):
    """몸통을 width만큼 깎은 안쪽(부드러운 경계)"""
    m = BODY_IMG.filter(ImageFilter.MinFilter(width)).filter(ImageFilter.GaussianBlur(width / 4))
    return np.asarray(m).astype(np.float32) / 255

def band(w):
    return np.clip(BODY - inner(w), 0, 1)

# 몸통 가장자리까지 거리(대략): 여러 폭으로 깎아 쌓음
def edge_dist(maxw=161, step=4):
    d = np.zeros((S, S), np.float32)
    b = np.asarray(BODY_IMG).astype(np.float32) / 255 > 0.5
    img = BODY_IMG
    for w in range(1, maxw, step):
        cur = np.asarray(img.filter(ImageFilter.MinFilter(2 * (w // 2) + 1))).astype(np.float32) / 255 > 0.5
        d += cur * step / 2
    return d * b

DIST = edge_dist()                    # 0(가장자리) ~ 80(안쪽)
RIM_ZONE = DIST < 14                  # 그림이 테두리 빛을 받아도 되는 띠
BUBBLE = (X >= 640) & (X <= 870) & (Y >= 140) & (Y <= 360)   # 말풍선은 테두리 빛도 받지 않음
CORE_ART = ART & (~RIM_ZONE | BUBBLE)  # 절대 안 바뀌는 그림
FREE = (~ART).astype(np.float32) * BODY
RIM_ART_OK = (ART & RIM_ZONE & ~BUBBLE).astype(np.float32)

# 몸통 중심 기준 방향(굴절·빛 위치용)
CX, CY = 512.0, 520.0
TOPNESS = np.clip(1 - (Y - 100) / 824, 0, 1)          # 위=1, 아래=0
LEFTTOP = np.clip(1 - ((X - 100) + (Y - 100)) / 1648, 0, 1)

def bg_only(key):
    """그림 없이 바탕(그라데이션+모니터 뒤 불빛)만 — 굴절·번짐이 그림을 끌어오지 않게"""
    _, bg, gl = INFO[key]
    keep_paste = C.paste
    C.paste = lambda *a, **k: None
    try:
        im = C.icon5(bg=bg, glow_c=gl)
    finally:
        C.paste = keep_paste
    return np.asarray(im).astype(np.float32)

def hex3(h):
    return np.array(C.hexc(h)[:3], np.float32)

def screen(p, color, s):
    s = np.clip(s, 0, 1)[:, :, None]
    p[:, :, :3] = 255 - (255 - p[:, :, :3]) * (1 - s * color / 255)

def mix(p, color, s):
    s = np.clip(s, 0, 1)[:, :, None]
    p[:, :, :3] = p[:, :, :3] * (1 - s) + color * s

# 단계별 세기
LEVELS = {
    'a': dict(name='강화 A(중간+)', refr=0.030, refr_w=70, blur=5, film=0.045,
              rim_out=0.62, rim_in=0.30, shadow=0.16, top=0.30, streak=0.30, streak2=0.14,
              bloom=0.22, bottom=0.30),
    'b': dict(name='강화 B(분명한 리퀴드)', refr=0.055, refr_w=100, blur=10, film=0.07,
              rim_out=0.90, rim_in=0.48, shadow=0.24, top=0.44, streak=0.40, streak2=0.22,
              bloom=0.36, bottom=0.46),
}

def glass2(key, lv):
    L = LEVELS[lv]
    _, bgstops, _ = INFO[key]
    plain = Image.open(os.path.join(V.DST, f'icon-5-bg-{key}.png')).convert('RGBA')
    src = np.asarray(plain).astype(np.float32)
    bgo = bg_only(key)
    p = src.copy()

    # 4) 바탕 번짐: 바탕만 흐린 것을 바탕 점에 섞음(그림 가장자리를 끌어오지 않음)
    bl = np.asarray(Image.fromarray(np.uint8(bgo)).filter(ImageFilter.GaussianBlur(L['blur']))).astype(np.float32)
    p[:, :, :3] = p[:, :, :3] * (1 - FREE[:, :, None]) + bl[:, :, :3] * FREE[:, :, None]

    # 1) 가장자리 굴절: 둘레 띠에서 바탕을 중심 쪽으로 당겨 옴 + 띠가 살짝 밝아짐
    r = np.clip((L['refr_w'] - DIST) / L['refr_w'], 0, 1) ** 1.6 * BODY
    sx = np.clip(np.rint(X + (CX - X) * L['refr'] * r), 0, S - 1).astype(int)
    sy = np.clip(np.rint(Y + (CY - Y) * L['refr'] * r), 0, S - 1).astype(int)
    warped = bl[sy, sx, :3]
    w = (r * 0.85 * FREE)[:, :, None]
    p[:, :, :3] = p[:, :, :3] * (1 - w) + warped * w

    # 옅은 유리막(바탕만)
    mix(p, np.array((232, 248, 255), np.float32), L['film'] * FREE)

    # 4) 안쪽 색 번짐: 바탕 위쪽 색을 밝게 띄워 둘레 안쪽에서 퍼지게
    top_c = hex3(bgstops[0][1])
    bloom_c = np.clip(top_c * 0.5 + 255 * 0.5, 0, 255)
    bloom = np.clip((60 - DIST) / 60, 0, 1) ** 1.3 * (0.45 + 0.55 * TOPNESS)
    screen(p, bloom_c, L['bloom'] * bloom * FREE)

    # 5) 아래 가장자리 색 번짐: 바탕 아래색을 채도 높여 아래 둘레에 깔기
    bot_c = hex3(bgstops[-1][1])
    sat = np.clip(bot_c + (bot_c - bot_c.mean()) * 0.8 + 30, 0, 255)
    bottom = np.clip((Y - 700) / 224, 0, 1) ** 1.5 * np.clip((55 - DIST) / 55, 0, 1)
    screen(p, sat, L['bottom'] * bottom * BODY * (FREE + 0.0))

    # 3) 윗면 넓은 반사(위쪽 둥근 판) + 대각선 빛줄기 두 줄
    top = np.exp(-((Y - 150) / 70) ** 2) * np.exp(-((X - 470) / 360) ** 6) * np.clip(DIST / 18, 0, 1)
    screen(p, np.array((255, 255, 255), np.float32), L['top'] * top * FREE)
    fade = np.clip(1 - (Y - 420) / 480, 0, 1) * np.clip(1 - (X - 640) / 360, 0, 1)
    st1 = np.exp(-((X + Y - 600) / 85) ** 2)
    st2 = np.exp(-((X + Y - 790) / 22) ** 2)
    screen(p, np.array((255, 255, 255), np.float32), (L['streak'] * st1 + L['streak2'] * st2) * fade * FREE)

    # 2) 안쪽 그림자: 둘레 바로 안쪽 아래·오른쪽에 얇은 어둠(두께감)
    sh = np.exp(-((DIST - 22) / 9) ** 2) * (0.35 + 0.65 * (1 - TOPNESS))
    mix(p, np.array((10, 25, 45), np.float32), L['shadow'] * sh * FREE)

    # 2) 이중 테두리: 바깥 가는 선 + 안쪽 넓은 빛(위 밝음, 아래 은은). 둘레 띠 안이면 그림 위도 허용
    lightdir = 0.30 + 0.70 * (0.6 * TOPNESS + 0.4 * LEFTTOP)
    outer = np.exp(-((DIST - 2.5) / 2.6) ** 2)
    inner_l = np.exp(-((DIST - 10) / 5) ** 2)
    allow = FREE + RIM_ART_OK
    s = (L['rim_out'] * outer + L['rim_in'] * inner_l) * lightdir * BODY * allow
    screen(p, np.array((240, 250, 255), np.float32), s)

    # 그림 핵심은 원본 그대로 되돌림(안전장치), 알파도 원본
    p[CORE_ART] = src[CORE_ART]
    p[:, :, 3] = src[:, :, 3]
    out = Image.fromarray(np.uint8(np.clip(np.rint(p), 0, 255)), 'RGBA')
    return plain, out

def check(plain, g):
    a = np.asarray(plain).astype(int); b = np.asarray(g).astype(int)
    core = int(np.abs(a - b)[CORE_ART].max())
    rim = int(np.abs(a - b)[ART & RIM_ZONE].max()) if (ART & RIM_ZONE).any() else 0
    return core, rim, int((ART & RIM_ZONE).sum()), bool((a[:, :, 3] == b[:, :, 3]).all())

def short(n):
    return n.split(' #')[0]

def build():
    made, log = [], []
    for key in KEYS:
        name = INFO[key][0]
        mid = Image.open(os.path.join(G.DST, f'icon-5-glass-{key}.png')).convert('RGBA')
        row = {'key': key, 'name': name, 'mid': mid}
        for lv in ('a', 'b'):
            plain, g = glass2(key, lv)
            g.save(os.path.join(DST, f'icon-5-glass2-{key}-{lv}.png'))
            row['plain'] = plain; row[lv] = g
            log.append((key, lv) + check(plain, g))
        made.append(row)
    return made, log

COLS = [('plain', '유리막 없음'), ('mid', '기존 중간'), ('a', '강화 A'), ('b', '강화 B')]

def sheet(made):
    cell, gap = 300, 28
    W = 60 + 4 * (cell + gap) + 32; H = 110 + len(made) * (cell + 80)
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (60, 30), '⑤안 강화 유리막 — 없음 · 기존 중간 · 강화 A(중간+) · 강화 B(분명한 리퀴드)', C.hexc('#1c1c1e'))
    for r, row in enumerate(made):
        y = 100 + r * (cell + 80)
        for c, (k, t) in enumerate(COLS):
            x = 60 + c * (cell + gap)
            sh.alpha_composite(row[k].resize((cell, cell), Image.LANCZOS), (x, y))
            C.label(d, (x + 6, y + cell + 8), f'{short(row["name"])} · {t}', C.hexc('#1c1c1e'))
    sh.save(os.path.join(DST, 'glass2-sheet.png'))

def compare(made):
    """256·128·64·32 × 밝은·어두운 바탕. 줄 = 색×(중간·A·B)"""
    sizes = [256, 128, 64, 32]
    rows = [(row, k, t) for row in made for k, t in COLS[1:]]
    rowh = 300
    colw = sum(sizes) + 40 * len(sizes) + 360
    W = colw * 2; H = rowh * len(rows) + 80
    cmp = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(cmp)
    for side, bg, fg in [(0, '#f2f2f4', '#1c1c1e'), (1, '#1c1c1e', '#f2f2f4')]:
        ox = side * colw
        d.rectangle((ox, 0, ox + colw, H), fill=C.hexc(bg))
        C.label(d, (ox + 30, 24), '밝은 바탕' if side == 0 else '어두운 바탕', C.hexc(fg))
        for r, (row, k, t) in enumerate(rows):
            y0 = 80 + r * rowh
            C.label(d, (ox + 30, y0 + 110), short(row['name']), C.hexc(fg))
            C.label(d, (ox + 30, y0 + 150), t, C.hexc(fg))
            x = ox + 340
            for s in sizes:
                cmp.alpha_composite(row[k].resize((s, s), Image.LANCZOS), (x, y0 + (256 - s) // 2))
                C.label(d, (x, y0 + 262), f'{s}', C.hexc(fg))
                x += s + 40
    cmp.save(os.path.join(DST, 'glass2-compare.png'))

def zoom32(made):
    """32px을 8배 확대: 열 = 색×(중간·A·B), 줄 = 밝은·어두운 바탕"""
    z, gap = 192, 14
    items = [(row, k, t) for row in made for k, t in COLS[1:]]
    W = 40 + len(items) * (z + gap); H = 150 + 2 * (z + gap) + 20
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (20, 16), '32px 확대(8배) — 위: 밝은 바탕 / 아래: 어두운 바탕', C.hexc('#1c1c1e'))
    for i, (row, k, t) in enumerate(items):
        C.label(d, (20 + i * (z + gap), 70), f'{short(row["name"])[:2]} {t.replace("기존 ", "")}', C.hexc('#1c1c1e'))
        for j, bgc in enumerate(['#f2f2f4', '#1c1c1e']):
            small = row[k].resize((32, 32), Image.LANCZOS)
            tile = Image.new('RGBA', (32, 32), C.hexc(bgc)); tile.alpha_composite(small)
            sh.alpha_composite(tile.resize((z, z), Image.NEAREST), (20 + i * (z + gap), 120 + j * (z + gap)))
    sh.save(os.path.join(DST, 'glass2-32-zoom.png'))

if __name__ == '__main__':
    made, log = build()
    sheet(made); compare(made); zoom32(made)
    print('art', int(ART.sum()), 'core art', int(CORE_ART.sum()))
    print('key lv core_max rim_max rim_px alpha_same')
    for row in log:
        print(*row)
