# 확대 격자 보기 도우미: python3 grid72.py in.png out.png [k] [x0 y0 x1 y1]
import sys
from PIL import Image, ImageDraw
src, dst = sys.argv[1], sys.argv[2]
k = int(sys.argv[3]) if len(sys.argv) > 3 else 14
im = Image.open(src).convert('RGBA')
if len(sys.argv) > 7:
    x0, y0, x1, y1 = map(int, sys.argv[4:8]); im = im.crop((x0, y0, x1, y1))
else:
    x0 = y0 = 0
w, h = im.size
m = 22
c = Image.new('RGBA', (w * k + m, h * k + m), (255, 255, 255, 255))
bg = Image.new('RGBA', (w * k, h * k), (190, 200, 190, 255))
bg.alpha_composite(im.resize((w * k, h * k), Image.NEAREST))
c.paste(bg, (m, m))
d = ImageDraw.Draw(c)
for x in range(w + 1):
    col = (255, 0, 0, 255) if (x + x0) % 4 == 0 else (120, 120, 120, 90)
    d.line([(m + x * k, m), (m + x * k, m + h * k)], fill=col if (x + x0) % 4 == 0 else (90, 90, 90, 255), width=1)
    if (x + x0) % 4 == 0 and x < w: d.text((m + x * k + 1, 2), str(x + x0), fill=(200, 0, 0, 255))
for y in range(h + 1):
    d.line([(m, m + y * k), (m + w * k, m + y * k)], fill=(255, 0, 0, 255) if (y + y0) % 4 == 0 else (90, 90, 90, 255), width=1)
    if (y + y0) % 4 == 0 and y < h: d.text((1, m + y * k + 1), str(y + y0), fill=(200, 0, 0, 255))
c.save(dst)
