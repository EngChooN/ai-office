#!/usr/bin/env python3
"""68절 그림 손질 — 소품 셋 칸 맞추기·바닥 그림자, 접이식 의자 뒷모습 외곽선 (다시 그리지 않고 옮기기·점 몇 개만).

1. 커피 코너: 앞모습을 가이드에 맞춰 오른쪽 3px(가이드와 점 단위로 같음). 뒷모습은 앱이 재는 바닥 V자 기준으로
   앞모습과 바닥선이 가장 잘 맞는 자리(가로 0, 세로 +1).
2. 접이식 의자: 앞·뒤 그림판을 오른쪽으로 1px 넓혀(36→37) 뒷모습 잘린 끝(x=35, 23~25행) 바깥에 외곽선,
   좌석 오른쪽 위 가장자리 11px를 add-outline.py 규칙(색 × 0.12 + 2,2,3)으로.
3. 주방: 앞·뒤 모두 오른쪽 3px(가이드와 점 단위로 같음).
4. 서류함·주방·커피 코너 앞·뒤: 가이드(swap2/guides)의 옅은 바닥 그림자(72,46,52,48)를 빈 칸에만 깐다 — 긴 탁자와 같은 방식.

사용: python3 fix68.py  (assets/furniture의 그림을 그 자리에서 바꾼다. 원래 그림은 git에 있다)
"""
from pathlib import Path
from PIL import Image

ASSETS = Path(__file__).resolve().parents[2] / 'assets'
FUR = ASSETS / 'furniture'
GUIDES = ASSETS / 'swap2' / 'guides'


def load(name):
    return Image.open(FUR / f'{name}.png').convert('RGBA')


def shifted(im, dx, dy):
    out = Image.new('RGBA', im.size)
    out.paste(im, (dx, dy))
    return out


def with_shadow(im, guide):
    g = Image.open(GUIDES / f'guide-{guide}.png').convert('RGBA')
    p, q = im.load(), g.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            if 0 < q[x, y][3] < 128 and p[x, y][3] == 0:
                p[x, y] = q[x, y]
    return im


def outline_px(c):
    r, g, b, _ = c
    return (int(r * 0.12) + 2, int(g * 0.12) + 2, int(b * 0.12) + 3, 255)


def save(im, name):
    im.save(FUR / f'{name}.png')
    print(name, im.size)


# 1·3·4 소품: (앞 가로, 앞 세로, 뒤 가로, 뒤 세로)
SHIFTS = {'prop-coffeeCorner': (3, 0, 0, 1), 'prop-kitchen': (3, 0, 3, 0), 'prop-cabinets': (0, 0, 0, 0)}
for name, (fx, fy, bx, by) in SHIFTS.items():
    save(with_shadow(shifted(load(name), fx, fy), name), name)
    save(with_shadow(shifted(load(f'{name}-ne'), bx, by), name), f'{name}-ne')

# 2 접이식 의자
for name in ('lv-folding-chair', 'lv-folding-chair-ne'):
    src = load(name)
    im = Image.new('RGBA', (src.size[0] + 1, src.size[1]))
    im.paste(src, (0, 0))
    if name.endswith('-ne'):
        p = im.load()
        for y in (23, 24, 25):  # 잘린 끝 바깥 한 칸
            p[36, y] = outline_px(p[35, y])
        seat = [(22, 27), (23, 27), (24, 28), (25, 28), (26, 29), (27, 29), (28, 30), (29, 30), (30, 31), (29, 33), (28, 34), (30, 34)]
        for x, y in seat:
            p[x, y] = outline_px(p[x, y])
    save(im, name)
