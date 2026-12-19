# 사무실 배경 비율 수정 시안 (정리드 2026-12-19)
# 쓰는 법: python3 scale_fix.py (이 폴더에서) → ../bg-variants/office-bg/scale-fix/
# 문제: 직원 층은 1배 원본 15배인데 방 그림은 8배(안2)·5배(안3)라 창·책장이 사람 머리보다 작거나 비슷하게 보임.
#  (가) 방 그림을 직원과 같은 15배 근처로 키워 일부만 보이게 자름
#  (나) 큰 가구(큰 창·키 큰 책장)로 장면을 새로 렌더(render-bg-wall.mts, 환경변수는 scale_fix.json)해 10배 근처로 구도 새로 잡음
# 직원·책상·의자·모니터·말풍선 층은 office_bg.ART_LAYER 그대로(원본 ⑤안과 점 비교).
# 흐림 검사: 배경 방 그림 영역의 모든 점이 k×k 칸 안에서 같은 색인지(정수 배 NEAREST 그대로인지) 셈.
import json, os
import numpy as np
from PIL import Image, ImageDraw
import compose as C
import office_bg as O

HERE = os.path.dirname(os.path.abspath(__file__))
DST = os.path.join(O.DST, 'scale-fix')
os.makedirs(DST, exist_ok=True)
CFG = json.load(open(os.path.join(HERE, 'scale_fix.json')))
HEAD_1X = 19  # seat-meta headBox.h (직원 머리 1배 높이)
STAFF_K = 15
# 가구 1배 세로 높이(그림 안 가장 긴 세로 한 줄, 점) — app/src/renderer/map/iso/office 원본에서 잼
ITEM_H = {'창': 50, '책장(bookshelf)': 48, '키 큰 책장(lv-tall-bookshelf)': 50, '정수기': 56, '레코드 선반': 45, '주전자 선반': 41}

def scene_path(name):
    return name if os.path.isabs(name) else os.path.join(O.BGOUT, name)

def body_of(c):
    if c.get('flat'):
        return O.flat(c['flat'])
    return O.scene_body(scene_path(c['scene']), c['k'], c['ox'], c['oy'], O.flat(c['fill']), tuple(c['dim']) if c.get('dim') else None)

def blur_check(c, body):
    """방 그림이 놓인 영역(아이콘 몸통 안)에서 k×k 칸 안 색이 다른 점 수. 0이면 흐림·번짐 없음."""
    if c.get('flat'):
        return dict(k=None, checked_px=0, blur_px=0)
    sc = Image.open(scene_path(c['scene']))
    k, ox, oy = c['k'], c['ox'], c['oy']
    b = np.asarray(body).astype(int)
    x0, y0 = max(ox, 0), max(oy, 0)
    x1, y1 = min(ox + sc.width * k, C.S), min(oy + sc.height * k, C.S)
    ys, xs = np.mgrid[y0:y1, x0:x1]
    by = oy + ((ys - oy) // k) * k; bx = ox + ((xs - ox) // k) * k
    # 칸 첫 점이 화면 밖이면 그 칸에서 화면 안 첫 점과 비교
    by = np.maximum(by, y0); bx = np.maximum(bx, x0)
    # 방 그림이 꽉 찬(알파 255) 칸만 — 투명한 칸엔 방 밖 바탕(세로 그라데이션)이 비쳐 원래 칸마다 색이 다름
    sa = np.asarray(sc.getchannel('A'))[(ys - oy) // k, (xs - ox) // k] == 255
    inside = (np.asarray(C.COV)[y0:y1, x0:x1] > 0) & sa
    diff = (b[ys, xs] != b[by, bx]).any(axis=2) & inside
    return dict(k=k, checked_px=int(inside.sum()), blur_px=int(diff.sum()))

def ratios(c):
    if c.get('flat'):
        return None
    head = HEAD_1X * STAFF_K
    return dict(head_px=head, room_k=c['k'],
                items={n: dict(px=ITEM_H[n] * c['k'], vs_head=round(ITEM_H[n] * c['k'] / head, 2)) for n in c['items']})

def label(d, xy, t, col='#1c1c1e'):
    C.label(d, xy, t, C.hexc(col))

def sheet(made, name, title):
    cell, gap = 380, 36
    W = gap + len(made) * (cell + gap); H = 120 + cell + 80
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff')); d = ImageDraw.Draw(sh)
    label(d, (gap, 30), title)
    for i, (_, n, im) in enumerate(made):
        x = gap + i * (cell + gap)
        sh.alpha_composite(im.resize((cell, cell), Image.LANCZOS), (x, 100))
        label(d, (x + 6, 100 + cell + 14), n)
    sh.save(os.path.join(DST, name))

def compare(made):
    sizes = [256, 128, 64, 32]; rowh = 300
    colw = sum(sizes) + 40 * len(sizes) + 330
    W = colw * 2; H = rowh * len(made) + 80
    cmp = Image.new('RGBA', (W, H), C.hexc('#ffffff')); d = ImageDraw.Draw(cmp)
    for side, bg, fg in [(0, '#f2f2f4', '#1c1c1e'), (1, '#1c1c1e', '#f2f2f4')]:
        ox = side * colw
        d.rectangle((ox, 0, ox + colw, H), fill=C.hexc(bg))
        label(d, (ox + 30, 24), '밝은 바탕' if side == 0 else '어두운 바탕', fg)
        for r, (_, n, im) in enumerate(made):
            y0 = 80 + r * rowh
            a, b = n.split(' · ')
            label(d, (ox + 30, y0 + 100), a, fg); label(d, (ox + 30, y0 + 140), b, fg)
            x = ox + 310
            for s in sizes:
                cmp.alpha_composite(im.resize((s, s), Image.LANCZOS), (x, y0 + (256 - s) // 2))
                label(d, (x, y0 + 262), f'{s}', fg)
                x += s + 40
    cmp.save(os.path.join(DST, 'scale-fix-compare.png'))

def zoom32(made):
    z, gap = 256, 20
    W = 40 + len(made) * (z + gap); H = 130 + 2 * (z + gap) + 10
    sh = Image.new('RGBA', (W, H), C.hexc('#ffffff')); d = ImageDraw.Draw(sh)
    label(d, (20, 16), '32px 확대(8배) — 위: 밝은 바탕 / 아래: 어두운 바탕')
    for i, (_, n, im) in enumerate(made):
        label(d, (20 + i * (z + gap), 66), n.split(' · ')[0])
        for j, bgc in enumerate(['#f2f2f4', '#1c1c1e']):
            tile = Image.new('RGBA', (32, 32), C.hexc(bgc)); tile.alpha_composite(im.resize((32, 32), Image.LANCZOS))
            sh.alpha_composite(tile.resize((z, z), Image.NEAREST), (20 + i * (z + gap), 110 + j * (z + gap)))
    sh.save(os.path.join(DST, 'scale-fix-32-zoom.png'))

if __name__ == '__main__':
    made, log = [], {}
    for v in CFG['variants']:
        body = body_of(v)
        im = O.make(body)
        if v.get('save', True):
            im.save(os.path.join(DST, f"icon-5-office-{v['key']}.png"))
        made.append((v['key'], v['label'], im))
        log[v['key']] = dict(label=v['label'], art=O.check(im), blur=blur_check(v, body), ratio=ratios(v))
    before = [m for m in made if m[0].startswith('before')]
    after = [m for m in made if m[0] in ('ga', 'na')]
    ref = [m for m in made if m[0] == '1-brand']
    sheet(ref + after, 'scale-fix-sheet.png', '비율 수정 시안 — 안1 단색 파랑(기준) · (가) 크게 확대해 일부만 · (나) 큰 가구로 새 구도')
    sheet(before + after, 'scale-fix-before-after.png', '전(왼쪽 둘: 안2 8배 · 안3 5배)  →  후(오른쪽 둘: (가) · (나))')
    compare(ref + after)
    zoom32(ref + before + after)
    json.dump(log, open(os.path.join(DST, 'check.json'), 'w'), ensure_ascii=False, indent=1)
    for k, v in log.items(): print(k, json.dumps(v, ensure_ascii=False))
