# ⑤안 바탕색 시안 (정리드 2026-12-19)
# 쓰는 법: python3 bg_variants.py (이 폴더에서) → ../bg-variants/icon-5-bg-*.png, 모음판·비교판
# 그림·배율·모양·그림자는 compose.icon5 그대로, 바탕 그라데이션과 모니터 뒤 불빛 색만 바꿈.
import os
from PIL import Image, ImageDraw
import compose as C

DST = os.path.join(C.DST, 'bg-variants')
os.makedirs(DST, exist_ok=True)

# (파일 이름, 표시 이름, 바탕 그라데이션, (불빛 색, 세기))
VARIANTS = [
    ('cream',    '크림·베이지', [(0, '#f8eedc'), (0.5, '#efdcbc'), (1, '#d9b98d')], ('#fffaf0', 130)),
    ('mint',     '민트·청록',   [(0, '#9fe3d2'), (0.5, '#5fc2ad'), (1, '#2f8f86')], ('#eafff8', 120)),
    ('sky',      '하늘·파랑',   [(0, '#b6e0fa'), (0.5, '#7cbcea'), (1, '#4a8fcf')], ('#f0f9ff', 120)),
    ('lavender', '보라·라벤더', [(0, '#d6c8f5'), (0.5, '#ab95e2'), (1, '#7a62c0')], ('#f6f0ff', 120)),
    ('yellow',   '연노랑',     [(0, '#fdeeb0'), (0.5, '#f6d873'), (1, '#e0b13c')], ('#fffbe6', 130)),
    ('navy',     '짙은 남색',   [(0, '#34466e'), (0.5, '#243354'), (1, '#141d33')], ('#9fd4ff', 110)),
    ('gray',     '회색 중립',   [(0, '#e4e6ea'), (0.5, '#c4c8cf'), (1, '#9aa0aa')], ('#ffffff', 120)),
    ('brand',    '앱 포인트 파랑 #0A64D6', [(0, '#4f95f2'), (0.5, '#0a64d6'), (1, '#0a4aa0')], ('#cfe6ff', 120)),
]

def build():
    made = []
    for key, name, bg, gl in VARIANTS:
        im = C.icon5(bg=bg, glow_c=gl)
        p = os.path.join(DST, f'icon-5-bg-{key}.png')
        im.save(p)
        made.append((key, name, im))
    return made

def sheet(made):
    """모음판: 번호·색 이름, 4열×2줄 (원본 ⑤안 맨 앞에 함께)"""
    orig = Image.open(os.path.join(C.DST, 'icon-5-legacy.png')).convert('RGBA')
    items = [('0', '원래 ⑤안 (주황)', orig)] + [(str(i + 1), n, im) for i, (_, n, im) in enumerate(made)]
    cell, gap, cols = 360, 40, 3
    rows = (len(items) + cols - 1) // cols
    W = cols * (cell + gap) + gap; H = rows * (cell + 90) + 40
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    for i, (no, n, im) in enumerate(items):
        x = gap + (i % cols) * (cell + gap); y = 30 + (i // cols) * (cell + 90)
        sh.alpha_composite(im.resize((cell, cell), Image.LANCZOS), (x, y))
        C.label(d, (x + 10, y + cell + 12), f'{no}. {n}', C.hexc('#1c1c1e'))
    sh.save(os.path.join(DST, 'bg-variants-sheet.png'))

def compare(made):
    sizes = [256, 128, 64, 32]
    rowh = 300
    colw = sum(sizes) + 40 * len(sizes) + 330
    W = colw * 2; H = rowh * len(made) + 80
    cmp = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(cmp)
    for side, bg, fg in [(0, '#f2f2f4', '#1c1c1e'), (1, '#1c1c1e', '#f2f2f4')]:
        ox = side * colw
        d.rectangle((ox, 0, ox + colw, H), fill=C.hexc(bg))
        C.label(d, (ox + 30, 24), '밝은 바탕' if side == 0 else '어두운 바탕', C.hexc(fg))
        for r, (_, n, im) in enumerate(made):
            y0 = 80 + r * rowh
            C.label(d, (ox + 30, y0 + 120), f'{r + 1}. {n.split(" #")[0]}', C.hexc(fg))
            x = ox + 310
            for s in sizes:
                cmp.alpha_composite(im.resize((s, s), Image.LANCZOS), (x, y0 + (256 - s) // 2))
                C.label(d, (x, y0 + 262), f'{s}', C.hexc(fg))
                x += s + 40
    cmp.save(os.path.join(DST, 'bg-variants-compare.png'))

if __name__ == '__main__':
    m = build(); sheet(m); compare(m)
    print('ok', len(m))
