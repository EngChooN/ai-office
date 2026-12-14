# 합본 동작 그림 색 맞추기 — 1~4번 장 점을 같은 윗옷 앉은 그림(SE·NW) 색 중 가장 가까운 색으로 (2026-12-14)
# 쓰는 법: python3 app/scripts/pixellab-upper-snap.py <in 폴더> <refs 폴더> <out 폴더> male-top-9=H male-top-13=W
#   <in>/<성별>-<윗옷>/raise-<SE|NW>-0N.png → <out>/… (같은 폴더를 줘도 됨 — 이미 맞춘 그림은 바지 규칙만 바뀜)
#   <refs>/<H|W>-sit-<SE|NW>.png = 그 윗옷 앉은 그림(기준 색), part-*-sit-* = 바지 전용색 판정 (pixellab-upper-pack.py와 같은 규칙)
# 바지 전용색은 바지 맨 윗줄(↘39·↖41)부터만 쓴다 — 그 위(윗옷 그늘·무늬)에서 바지 색이 가장 가까우면 바지 아닌 색 중 가장 가까운 색으로.
#   (바지 색이 윗옷에 남으면 앱이 직원 바지 색으로 다시 칠하지 못해 남색 점으로 남음 — 구조-확정.md 6절)
# 0번 장(바탕 자세 복사본)은 그대로 복사한다.
import os, shutil, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
pack = __import__('pixellab-upper-pack')


def nearest(c, pal):
    return min(pal, key=lambda p: (c[0] - p[0]) ** 2 * 0.3 + (c[1] - p[1]) ** 2 * 0.59 + (c[2] - p[2]) ** 2 * 0.11)


def main(src, refs, dest, pairs):
    pants = pack.pants_colors(refs)
    for pair in pairs:
        name, sit = pair.split('=')
        pal = set()
        for d in pack.DIRS:
            pal |= pack.colors_of(os.path.join(refs, f'{sit}-sit-{d}.png'))
        os.makedirs(os.path.join(dest, name), exist_ok=True)
        for d in pack.DIRS:
            colors, top = pants[d]
            above = [c for c in pal if c not in colors]
            for f in range(5):
                a, b = os.path.join(src, name, f'raise-{d}-0{f}.png'), os.path.join(dest, name, f'raise-{d}-0{f}.png')
                if not os.path.isfile(a):
                    continue
                if f == 0:
                    if a != b:
                        shutil.copy(a, b)
                    continue
                im = pack.load(a)
                px = im.load()
                moved = 0
                for y in range(pack.SIZE):
                    for x in range(pack.SIZE):
                        c = px[x, y]
                        if not c[3]:
                            continue
                        n = nearest(c[:3], pal if y >= top else above)
                        if n != c[:3] or c[3] != 255:
                            moved += 1
                            px[x, y] = (*n, 255)
                im.save(b, optimize=True)
                print(f'{name}/raise-{d}-0{f}: 바뀐 점 {moved}')


if __name__ == '__main__':
    main(*sys.argv[1:4], sys.argv[4:])
