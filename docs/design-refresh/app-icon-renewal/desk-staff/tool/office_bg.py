# ⑤안 유리막 없음 + 사무실 배경 시안 (정리드 2026-12-19)
# 쓰는 법: python3 office_bg.py (이 폴더에서) → ../bg-variants/office-bg/
#  안1: 그라데이션 바탕만(앱 포인트 파랑·민트), 모니터 뒤 흐린 불빛도 뺌(흐림 0)
#  안2: 벽+창 중심 — out/officebg/wall-scene.png(앱 그림 코드로 뽑은 1배 방)를 정수 배율 NEAREST로 키워 뒤에 깖
#  안3: 바닥+가구 중심 — out/officebg/floor-scene.png 같은 방식
# 직원·책상·의자·모니터·말풍선 층은 compose.icon5와 같은 자리·배율(15배)로 얹고, 원본 ⑤안과 점 단위로 비교함.
# 흐림·번짐·유리 효과 없음. 배경에 쓰는 처리는 정수 배율 확대와 (안3만) 단색 덮기(밝기 낮추기)뿐.
import json, os
import numpy as np
from PIL import Image, ImageDraw
import compose as C

DST = os.path.join(C.DST, 'bg-variants', 'office-bg')
os.makedirs(DST, exist_ok=True)
S, B0, B1 = C.S, C.B0, C.B1
BGOUT = os.path.join(C.OUT, 'officebg')

# ── 그림 층(⑤안과 같은 자리) ──
def art_layer():
    unit, m = C.seat('seat-desk-bamboo-back-chair-wood')
    k = 15
    crop = (6, 0, 55, 44)
    u = C.up(unit.crop(crop), k)
    lay = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    x = (S - u.width) // 2 - 70; y = B1 - u.height + 2
    C.paste(lay, u, x, y)
    e = C.up(C.load(C.EMOTE5), k)
    C.paste(lay, e, B1 - e.width - 70, B0 + 60)
    return lay

ART_LAYER = art_layer()
ALPHA = np.asarray(C.SA)
COVA = np.asarray(C.COV)
# 비교 대상: 그림이 덮고(알파 255) 몸통이 꽉 찬(COV 255) 점 — 모서리 반투명 띠는 바탕과 섞여 원래도 바탕 따라 바뀜
ART = (np.asarray(ART_LAYER)[:, :, 3] == 255) & (COVA == 255)

def flat(stops):
    return C.vgrad(stops)

def scene_body(name, k, ox, oy, fill, dim=None):
    """1배 방 그림을 k배 NEAREST로 키워 (ox, oy)에 깖. 방 밖은 fill 단색/그라데이션."""
    sc = Image.open(os.path.join(BGOUT, name)).convert('RGBA')
    big = C.up(sc, k)
    body = fill.copy()
    if dim:  # 단색 반투명 덮기(흐림 아님): 직원과 떨어져 보이게 배경만 살짝
        col, a = dim
        ov = Image.new('RGBA', big.size, C.hexc(col, 0))
        ov.putalpha(Image.eval(big.getchannel('A'), lambda v: a if v else 0))
        big = Image.alpha_composite(big, ov)
    C.paste(body, big, ox, oy)
    return body

def make(body):
    b = body.copy()
    b.alpha_composite(ART_LAYER)
    return C.finish(b)

# (파일 키, 표시 이름, 만드는 함수)
BRAND = [(0, '#4f95f2'), (0.5, '#0a64d6'), (1, '#0a4aa0')]
MINT = [(0, '#9fe3d2'), (0.5, '#5fc2ad'), (1, '#2f8f86')]
CFG = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'office_bg.json')))

def variants():
    v = [
        ('1-brand', '안1 · 앱 포인트 파랑 단색', lambda: flat(BRAND)),
        ('1-mint', '안1 · 민트 단색', lambda: flat(MINT)),
    ]
    for key, label in [('2-wall', '안2 · 벽+창 중심'), ('3-floor', '안3 · 바닥+가구 중심')]:
        c = CFG[key]
        v.append((key, label, lambda c=c: scene_body(c['scene'], c['k'], c['ox'], c['oy'], flat(c['fill']),
                                                        tuple(c['dim']) if c.get('dim') else None)))
    return v

def check(im):
    """원본 ⑤안(주황)과 그림 점 비교 + 알파(모양) 비교"""
    ref = np.asarray(Image.open(os.path.join(C.DST, 'icon-5-legacy.png')).convert('RGBA')).astype(int)
    a = np.asarray(im).astype(int)
    diff = np.abs(a - ref)[ART]
    return dict(art_px=int(ART.sum()), art_max_diff=int(diff.max()), art_diff_px=int((diff.max(axis=1) > 0).sum()),
                alpha_same=bool((a[:, :, 3] == ref[:, :, 3]).all()))

def sheet(made):
    cell, gap = 380, 36
    W = gap + len(made) * (cell + gap); H = 120 + cell + 80
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (gap, 30), '⑤안 유리막 없음 — 안1 단색 바탕 · 안2·3 사무실 그래픽 배경', C.hexc('#1c1c1e'))
    for i, (_, n, im) in enumerate(made):
        x = gap + i * (cell + gap)
        sh.alpha_composite(im.resize((cell, cell), Image.LANCZOS), (x, 100))
        C.label(d, (x + 6, 100 + cell + 14), n, C.hexc('#1c1c1e'))
    sh.save(os.path.join(DST, 'office-bg-sheet.png'))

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
            a, b = n.split(' · ')
            C.label(d, (ox + 30, y0 + 100), a, C.hexc(fg))
            C.label(d, (ox + 30, y0 + 140), b, C.hexc(fg))
            x = ox + 310
            for s in sizes:
                cmp.alpha_composite(im.resize((s, s), Image.LANCZOS), (x, y0 + (256 - s) // 2))
                C.label(d, (x, y0 + 262), f'{s}', C.hexc(fg))
                x += s + 40
    cmp.save(os.path.join(DST, 'office-bg-compare.png'))

def zoom32(made):
    z, gap = 256, 20
    W = 40 + len(made) * (z + gap); H = 130 + 2 * (z + gap) + 10
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff'))
    d = ImageDraw.Draw(sh)
    C.label(d, (20, 16), '32px 확대(8배) — 위: 밝은 바탕 / 아래: 어두운 바탕', C.hexc('#1c1c1e'))
    for i, (_, n, im) in enumerate(made):
        C.label(d, (20 + i * (z + gap), 66), n.replace('안', '').replace(' · ', '·')[:14], C.hexc('#1c1c1e'))
        for j, bgc in enumerate(['#f2f2f4', '#1c1c1e']):
            tile = Image.new('RGBA', (32, 32), C.hexc(bgc)); tile.alpha_composite(im.resize((32, 32), Image.LANCZOS))
            sh.alpha_composite(tile.resize((z, z), Image.NEAREST), (20 + i * (z + gap), 110 + j * (z + gap)))
    sh.save(os.path.join(DST, 'office-bg-32-zoom.png'))

if __name__ == '__main__':
    made, log = [], {}
    for key, n, fn in variants():
        im = make(fn())
        im.save(os.path.join(DST, f'icon-5-office-{key}.png'))
        made.append((key, n, im)); log[key] = check(im)
    sheet(made); compare(made); zoom32(made)
    json.dump(log, open(os.path.join(DST, 'check.json'), 'w'), ensure_ascii=False, indent=1)
    for k, v in log.items(): print(k, v)
