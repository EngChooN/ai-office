#!/usr/bin/env python3
"""PixelLab 결과에 기존 사무실 그림과 같은 외곽선을 두른다.

기존 그림(app/src/renderer/map/iso/office/*.png)의 가장자리 1칸은
재질 색이 살짝 섞인 거의 검은색(예: 2,2,4 / 10,2,1)이다.
모양은 그대로 두고 가장자리 1칸만 그 색으로 바꾼다(크기 변화 없음).

사용: python3 add-outline.py 입력.png 출력.png [입력2.png 출력2.png ...]
"""
import sys
from PIL import Image


def outline(im):
    im = im.convert("RGBA")
    w, h = im.size
    p = im.load()
    out = Image.new("RGBA", (w, h))
    q = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = p[x, y]
            if a < 128:
                continue
            edge = any(
                not (0 <= u < w and 0 <= v < h) or p[u, v][3] < 128
                for u, v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
            )
            if edge:
                q[x, y] = (int(r * 0.12) + 2, int(g * 0.12) + 2, int(b * 0.12) + 3, 255)
            else:
                q[x, y] = (r, g, b, 255)
    return out


if __name__ == "__main__":
    args = sys.argv[1:]
    if not args or len(args) % 2:
        sys.exit(__doc__)
    for src, dst in zip(args[::2], args[1::2]):
        outline(Image.open(src)).save(dst)
        print(dst)
