# 자판기 윗면 뒤쪽 모서리 잇기 — 그림판 위로 8줄 늘려 윗면(회색)·빨간 띠·외곽선을 2:1 기울기 그대로 이어 그린다
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
K = 8
out = Image.new('RGBA', (im.width, im.height + K), (0, 0, 0, 0))
out.paste(im, (0, K))
row0 = [im.getpixel((x, 0)) for x in range(im.width)]
GREY, OUT, EDGE = row0[10], row0[7], row0[35]
for k in range(1, K + 1):
    y = K - k
    lx = 7 + 2 * k                       # 왼쪽 뒤 외곽선
    if k < 3:                            # 빨간 앞면 띠가 아직 남은 줄
        right = 29 + 2 * k
        for x in range(lx + 2, right): out.putpixel((x, y), GREY)
        for i, x in enumerate(range(right, 35)): out.putpixel((x, y), row0[29 + i])
        out.putpixel((35, y), EDGE)
    else:                                # 오른쪽 뒤 외곽선
        rx = 41 - 2 * k
        for x in range(lx + 2, rx): out.putpixel((x, y), GREY)
        for x in (rx, rx + 1):
            if x < 36: out.putpixel((x, y), OUT)
    for x in (lx, lx + 1): out.putpixel((x, y), OUT)
out.save(dst)
print(out.size, out.getbbox())
