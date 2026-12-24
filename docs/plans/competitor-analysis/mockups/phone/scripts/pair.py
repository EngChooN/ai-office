import sys, os
from PIL import Image, ImageDraw, ImageFont
# 사용: pair.py out.png "제목" before.png:"라벨" after.png:"라벨" ...
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
def f(sz, bold=False):
    return ImageFont.truetype(FONT, sz, index=6 if bold else 0)
out, title, *items = sys.argv[1:]
ims = []
for it in items:
    path, lab = it.split('::')
    im = Image.open(path).convert('RGB')
    if im.width == 1080: im = im.resize((720, round(im.height * 720 / 1080)), Image.LANCZOS)
    ims.append((im, lab))
H = max(i.height for i, _ in ims)
pad, top = 40, 150
W = sum(i.width for i, _ in ims) + pad * (len(ims) + 1)
c = Image.new('RGB', (W, H + top + pad), (245, 245, 247))
d = ImageDraw.Draw(c)
d.text((pad, 30), title, font=f(44, True), fill=(28, 28, 30))
x = pad
for i, lab in ims:
    col = (120, 120, 128) if lab.startswith('지금') else (29, 99, 214)
    d.text((x, 95), lab, font=f(34, True), fill=col)
    c.paste(i, (x, top))
    d.rectangle([x - 1, top - 1, x + i.width, top + i.height], outline=(200, 200, 205), width=2)
    x += i.width + pad
c.save(out)
print('pair', out, c.size)
