# 직원 동작 6종(손 들기·머리 긁기·환호·커피·책·손 흔들기) 그림 → 앱용 '바뀐 부분' 묶음 png (2026-12-14)
# 쓰는 법: python3 app/scripts/pixellab-motions.py <frames 폴더> <pixellab 출력 폴더>
#   frames 폴더 = docs/design-refresh/renewal/office-life/frames ({동작}/final/{front,back}/frame-00~04.png)
# 동작 그림은 한 사람(남자 · 머리1 · 정장 top-7 · 바지8 · 신발6) 통째 그림이라 그대로 쓰면 모든 직원이 같은 사람이 된다.
# 첫 장(frame-00)은 그 사람의 기존 앉기·서기 그림과 같으므로, 첫 장과 크게 다른 덩어리(팔·손·소품)만 뽑아
# 점마다 '무슨 부위 색인지'를 붙여 둔다. 앱(pixelLabMotion.ts)이 직원 자기 그림 위에 얹으며 부위 색을 그 직원 색으로 바꾼다.
# 출력 motions.png: 행 = 동작 × (앞 SE, 뒤 NW) 12줄의 색 + 같은 순서 12줄의 부위 번호(R), 열 = 프레임 5장
import json, os, sys
from collections import deque
from PIL import Image

SIZE = 72
FRAMES = 5
# 앱 동작 이름 → 그림 폴더 (순서 = 행 순서, pixelLabMotion.ts의 PL_MOTIONS와 같아야 한다)
MOTIONS = [('raise', 'raise'), ('scratch', 'scratch'), ('cheer', 'celebrate'), ('coffee', 'coffee'), ('book', 'book'), ('wave', 'wave')]
SIDES = ['front', 'back']
MODEL = {'skin': 'base', 'shoes': 'shoes-6', 'bottoms': 'bottoms-8', 'top': 'top-7', 'hair': 'hair-1'}
# 부위 번호 (pixelLabMotion.ts의 PART와 같아야 한다)
PART = {'erase': 1, 'skin': 2, 'hair': 3, 'top': 4, 'bottoms': 5, 'shoes': 6, 'keep': 7}
# 첫 장과 '크게' 다른 점: 색 차이 합 120 초과 · 8점 이상 붙은 덩어리만 (그 밖은 다시 그리며 생긴 잡티·머리 1px 흔들림)
DIFF = 120
MIN_BLOB = 8
# 이 줄까지는 머리 — 머리·얼굴 흔들림은 버리고 팔·손·소품만 남긴다
NECK_ROW = 27
OUTLINE_LUM = 25

lum = lambda p: 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]


def is_skin(p):
    r, g, b = p[:3]
    return r > 110 and r >= g >= b and r - b > 50 and lum(p) >= OUTLINE_LUM


def palettes(pixellab):
    meta = json.load(open(os.path.join(pixellab, 'manifest.json')))['genders']['male']['layers']
    pal = {}
    for part, lid in MODEL.items():
        im = Image.open(os.path.join(pixellab, meta[lid]['file'])).convert('RGBA')
        cols = {c for _, c in im.getcolors(1 << 20) if c[3] and lum(c) >= OUTLINE_LUM}
        pal[part] = {c for c in cols if is_skin(c)} if part == 'skin' else cols
    return pal


def classify(pal, p):
    if not p[3]:
        return 'erase'
    if lum(p) < OUTLINE_LUM:
        return 'keep'
    for k in ['top', 'skin', 'hair', 'bottoms', 'shoes']:
        if p in pal[k]:
            return k
    best, bd = 'keep', 41
    for k, cols in pal.items():
        for c in cols:
            d = sum(abs(p[j] - c[j]) for j in range(3))
            if d < bd:
                best, bd = k, d
    return best


def differs(a, b):
    if not a[3] and not b[3]:
        return False
    if bool(a[3]) != bool(b[3]):
        return True
    return sum(abs(a[k] - b[k]) for k in range(3)) > DIFF


def blobs(points):
    keep, seen = set(), set()
    for p in points:
        if p in seen:
            continue
        group, todo = [p], deque([p])
        seen.add(p)
        while todo:
            x, y = todo.popleft()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    q = (x + dx, y + dy)
                    if q in points and q not in seen:
                        seen.add(q)
                        todo.append(q)
                        group.append(q)
        if len(group) >= MIN_BLOB:
            keep |= set(group)
    return keep


def patch_of(pal, f0, fr):
    a, b = f0.load(), fr.load()
    changed = blobs({(x, y) for y in range(SIZE) for x in range(SIZE) if differs(a[x, y], b[x, y])})
    patch, head_lines = {}, []
    for x, y in changed:
        kb = classify(pal, b[x, y])
        ka = classify(pal, a[x, y]) if a[x, y][3] else None
        # 다리·신발은 직원마다 모양이 달라 손대지 않는다 (다시 그리며 생긴 1px 차이)
        if kb in ('bottoms', 'shoes') or (kb in ('erase', 'keep') and ka in ('bottoms', 'shoes') and lum(b[x, y]) < OUTLINE_LUM):
            continue
        if y <= NECK_ROW:
            if kb in ('erase', 'hair') or (kb == 'skin' and ka in ('skin', 'hair', 'keep')):
                continue
            if kb == 'keep' and lum(b[x, y]) < OUTLINE_LUM:
                head_lines.append((x, y))
                continue
        patch[(x, y)] = (kb, b[x, y])
    # 머리 쪽 외곽선은 팔·손·소품에 붙은 것만
    solid = {q for q, (k, c) in patch.items() if k != 'erase' and lum(c) >= OUTLINE_LUM}
    near = lambda x, y: any((x + dx, y + dy) in solid for dx in (-1, 0, 1) for dy in (-1, 0, 1))
    for x, y in head_lines:
        if near(x, y):
            patch[(x, y)] = ('keep', b[x, y])
    # 팔·소품 둘레의 외곽선 (덩어리에 덜 잡힌 것)
    for x, y in list(solid):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if 0 <= q[0] < SIZE and 0 <= q[1] < SIZE and q not in patch:
                    c = b[q]
                    if c[3] and lum(c) < OUTLINE_LUM and c != a[q]:
                        patch[q] = ('keep', c)
    return patch


def main():
    frames_dir, pixellab = sys.argv[1:3]
    pal = palettes(pixellab)
    rows = len(MOTIONS) * len(SIDES)
    sheet = Image.new('RGBA', (FRAMES * SIZE, rows * 2 * SIZE))
    px = sheet.load()
    for m, (_, folder) in enumerate(MOTIONS):
        for s, side in enumerate(SIDES):
            row = m * len(SIDES) + s
            imgs = [Image.open(os.path.join(frames_dir, folder, 'final', side, f'frame-{i:02d}.png')).convert('RGBA') for i in range(FRAMES)]
            for f, fr in enumerate(imgs):
                for (x, y), (kind, c) in patch_of(pal, imgs[0], fr).items():
                    X = f * SIZE + x
                    px[X, row * SIZE + y] = c if kind != 'erase' else (0, 0, 0, 255)
                    px[X, (rows + row) * SIZE + y] = (PART[kind], 0, 0, 255)
    sheet.save(os.path.join(pixellab, 'motions.png'), optimize=True)


main()
