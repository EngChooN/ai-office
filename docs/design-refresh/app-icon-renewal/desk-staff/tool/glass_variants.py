# ⑤안 바탕색 8장 + 유리막(리퀴드 글래스) (정리드 2026-12-19)
# 쓰는 법: python3 glass_variants.py (이 폴더에서) → ../bg-variants/glass/
# 유리막 식은 liquid-glass/make_previews.py(A 얇은 유리: 가장자리 빛·윗면 반사·옅은 막)
#  + make_front_previews.py(앞면 왼쪽 위 빛·대각선 줄) 그대로, A2 '중'을 기본 강도 1.0으로 씀.
# 그림(직원·책상·의자·모니터·말풍선) 점은 유리막을 0으로 막아 원본과 같게 둠.
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
import compose as C
import bg_variants as V

DST = os.path.join(V.DST, 'glass')
os.makedirs(DST, exist_ok=True)
S = C.S
Y, X = np.mgrid[0:S, 0:S].astype(np.float32)
ALPHA = np.asarray(C.SA).astype(np.float32) / 255

# 그림 자리: 바탕을 검정·흰색으로 바꿔 두 번 만들어 같은 점 = 그림이 덮은 점
def art_mask():
    a = np.asarray(C.icon5(bg=[(0, '#000000'), (1, '#000000')], glow_c=('#000000', 0))).astype(int)
    b = np.asarray(C.icon5(bg=[(0, '#ffffff'), (1, '#ffffff')], glow_c=('#000000', 0))).astype(int)
    return (np.abs(a - b).max(axis=2) == 0) & (ALPHA > 0)

ART = art_mask()
FREE = (~ART).astype(np.float32)  # 유리막이 닿아도 되는 곳(바탕)

def rim(width):
    m = Image.fromarray(np.uint8(ALPHA * 255))
    inside = np.asarray(m.filter(ImageFilter.MinFilter(width))).astype(np.float32) / 255
    return np.maximum(0, ALPHA - inside)

EDGE = rim(17)
TOP = np.exp(-((Y - 108) / 27) ** 2) * np.exp(-((X - 510) / 340) ** 6) * ALPHA
SIDE = EDGE * (0.22 + 0.35 * (1 - Y / S))
GLOW = np.clip(1 - (X + Y - 150) / 900, 0, 1) ** 1.8
STREAK = np.exp(-((X + Y - 640) / 70) ** 2) * np.clip(1 - (X - Y) ** 2 / 700 ** 2, 0, 1)
FADE = np.clip(1 - (Y - 500) / 450, 0, 1)
TINT = np.array((224, 245, 255), np.float32)

LEVELS = {'weak': ('약', 0.6), 'mid': ('중', 1.0), 'strong': ('강', 1.5)}

def glass(base, k=1.0):
    p = np.asarray(base).astype(np.float32).copy()
    # 1) A 얇은 유리: 옅은 막 + 윗면 반사 + 가장자리 빛
    s = np.clip(k * (0.035 * ALPHA + 0.19 * TOP + 0.45 * SIDE), 0, 1) * FREE
    p[:, :, :3] = p[:, :, :3] * (1 - s[:, :, None]) + TINT * s[:, :, None]
    # 2) 앞면 반사(screen): A2 강도 .26
    f = np.clip(k * 0.26 * (0.55 * GLOW + STREAK) * FADE, 0, 1) * FREE
    p[:, :, :3] = 255 - (255 - p[:, :, :3]) * (1 - f[:, :, None])
    out = Image.fromarray(np.uint8(np.clip(np.rint(p), 0, 255)), 'RGBA')
    return out

def check(plain, g):
    a = np.asarray(plain).astype(int); b = np.asarray(g).astype(int)
    art_diff = int(np.abs(a - b)[ART].max())
    alpha_same = bool((a[:, :, 3] == b[:, :, 3]).all())
    return art_diff, alpha_same

def build():
    made, extra, log = [], [], []
    for key, name, bg, gl in V.VARIANTS:
        plain = Image.open(os.path.join(V.DST, f'icon-5-bg-{key}.png')).convert('RGBA')
        g = glass(plain, 1.0)
        g.save(os.path.join(DST, f'icon-5-glass-{key}.png'))
        log.append((key, 'mid') + check(plain, g))
        made.append((key, name, plain, g))
        if key in ('mint', 'brand'):
            for lv in ('weak', 'strong'):
                gg = glass(plain, LEVELS[lv][1])
                gg.save(os.path.join(DST, f'icon-5-glass-{key}-{lv}.png'))
                log.append((key, lv) + check(plain, gg))
                extra.append((key, name, lv, plain, gg))
    return made, extra, log

def short(n):
    return n.split(' #')[0]

def sheet(made):
    """모음판: 색마다 유리막 없음 | 있음 나란히, 2묶음씩 4줄"""
    cell, gap = 300, 24
    pair = cell * 2 + gap
    cols = 2
    W = cols * pair + (cols + 1) * 60
    H = 110 + 4 * (cell + 100)
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (60, 30), '⑤안 바탕색 8가지 — 왼쪽: 유리막 없음 / 오른쪽: 유리막 있음(중)', C.hexc('#1c1c1e'))
    for i, (_, n, plain, g) in enumerate(made):
        x = 60 + (i % cols) * (pair + 60); y = 100 + (i // cols) * (cell + 100)
        sh.alpha_composite(plain.resize((cell, cell), Image.LANCZOS), (x, y))
        sh.alpha_composite(g.resize((cell, cell), Image.LANCZOS), (x + cell + gap, y))
        C.label(d, (x + 6, y + cell + 10), f'{i + 1}. {short(n)}', C.hexc('#1c1c1e'))
        C.label(d, (x + cell + gap + 6, y + cell + 10), '유리막', C.hexc('#6b6b70'))
    sh.save(os.path.join(DST, 'glass-sheet.png'))

def levels(extra, made):
    """강도 비교판: 민트·앱 포인트 파랑 × 없음·약·중·강"""
    mid = {k: g for k, _, _, g in made}
    rows = {}
    for key, name, lv, plain, gg in extra:
        rows.setdefault(key, (name, plain, {}))[2][lv] = gg
    cell, gap = 280, 30
    W = 60 + 4 * (cell + gap) + 30; H = 100 + len(rows) * (cell + 90)
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (60, 30), '유리막 강도 — 없음 · 약 · 중(기본) · 강', C.hexc('#1c1c1e'))
    for r, (key, (name, plain, lvs)) in enumerate(rows.items()):
        y = 90 + r * (cell + 90)
        for c, (title, im) in enumerate([('없음', plain), ('약', lvs['weak']), ('중', mid[key]), ('강', lvs['strong'])]):
            x = 60 + c * (cell + gap)
            sh.alpha_composite(im.resize((cell, cell), Image.LANCZOS), (x, y))
            C.label(d, (x + 6, y + cell + 10), f'{short(name)} · {title}', C.hexc('#1c1c1e'))
    sh.save(os.path.join(DST, 'glass-levels.png'))

def compare(made):
    """256·128·64·32, 밝은·어두운 바탕 (유리막 중)"""
    sizes = [256, 128, 64, 32]
    rowh = 300
    colw = sum(sizes) + 40 * len(sizes) + 330
    W = colw * 2; H = rowh * len(made) + 80
    cmp = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(cmp)
    for side, bg, fg in [(0, '#f2f2f4', '#1c1c1e'), (1, '#1c1c1e', '#f2f2f4')]:
        ox = side * colw
        d.rectangle((ox, 0, ox + colw, H), fill=C.hexc(bg))
        C.label(d, (ox + 30, 24), ('밝은 바탕' if side == 0 else '어두운 바탕') + ' · 유리막(중)', C.hexc(fg))
        for r, (_, n, _, im) in enumerate(made):
            y0 = 80 + r * rowh
            C.label(d, (ox + 30, y0 + 120), f'{r + 1}. {short(n)}', C.hexc(fg))
            x = ox + 310
            for s in sizes:
                cmp.alpha_composite(im.resize((s, s), Image.LANCZOS), (x, y0 + (256 - s) // 2))
                C.label(d, (x, y0 + 262), f'{s}', C.hexc(fg))
                x += s + 40
    cmp.save(os.path.join(DST, 'glass-compare.png'))

def zoom32(made):
    """32px로 줄인 것을 8배 키워 나란히(없음 위·유리막 아래), 밝은·어두운 바탕 — 확인용"""
    z, gap = 256, 20
    W = 40 + len(made) * (z + gap); H = 80 + 4 * (z + gap) + 40
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (20, 20), '32px 확대 — 줄마다: 밝은 없음 / 밝은 유리막 / 어두운 없음 / 어두운 유리막', C.hexc('#1c1c1e'))
    for row, (bgc, which) in enumerate([('#f2f2f4', 2), ('#f2f2f4', 3), ('#1c1c1e', 2), ('#1c1c1e', 3)]):
        for i, item in enumerate(made):
            small = item[which].resize((32, 32), Image.LANCZOS)
            tile = Image.new('RGBA', (32, 32), C.hexc(bgc)); tile.alpha_composite(small)
            sh.alpha_composite(tile.resize((z, z), Image.NEAREST), (20 + i * (z + gap), 70 + row * (z + gap)))
    sh.save(os.path.join(DST, 'glass-32-zoom.png'))

if __name__ == '__main__':
    made, extra, log = build()
    sheet(made); levels(extra, made); compare(made); zoom32(made)
    print('art pixels', int(ART.sum()))
    for row in log:
        print(*row)
