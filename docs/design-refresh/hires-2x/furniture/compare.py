# now-1x.png · hires-2x.png → compare.png (연회색 바탕, 4배 nearest, 위에 "지금" / "2배")
# 사용: python3 docs/design-refresh/hires-2x/furniture/compare.py  (build.mjs 다음에)
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
BG = (0xDC, 0xDF, 0xE4, 255)
Z = 4
GAP = 24 * Z // 2
HEAD = 64

a = Image.open(os.path.join(HERE, 'now-1x.png')).convert('RGBA')
b = Image.open(os.path.join(HERE, 'hires-2x.png')).convert('RGBA')
w, h = a.size
W = GAP + (w * Z + GAP) * 2
H = HEAD + h * Z + GAP
out = Image.new('RGBA', (W, H), BG)
font = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 40, index=6)
small = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 22, index=2)
d = ImageDraw.Draw(out)
for i, (img, title, sub) in enumerate([(a, '지금', '1배 아트(칸 32×16) → 화면 2배 확대'), (b, '2배', '2배로 다시 계산(칸 64×32, 화면 1:1)')]):
    x = GAP + i * (w * Z + GAP)
    d.text((x, 8), title, font=font, fill=(40, 36, 44, 255))
    d.text((x + 100, 22), sub, font=small, fill=(90, 86, 96, 255))
    big = img.resize((w * Z, h * Z), Image.NEAREST)
    out.alpha_composite(big, (x, HEAD))
out.convert('RGB').save(os.path.join(HERE, 'compare.png'))
print(out.size)
