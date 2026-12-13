# 비교 그림 만들기: python3 compose.py out.png "제목" "라벨1=파일1" "라벨2=파일2" ...
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, *pairs = sys.argv[1:]
F = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
ft, fl = ImageFont.truetype(F, 40, index=6), ImageFont.truetype(F, 30, index=6)
def load(spec):
    # 파일@x,y,w,h → 화면 px(1배) 기준으로 잘라 씀
    f, _, box = spec.partition('@')
    im = Image.open(f).convert('RGB')
    if box:
        x, y, w, h = map(int, box.split(','))
        k = im.width / (1400 if im.width > 1500 else 390 if im.width < 900 else 1024)
        im = im.crop((round(x * k), round(y * k), round((x + w) * k), round((y + h) * k)))
    return im
items = [(p.split('=', 1)[0], load(p.split('=', 1)[1])) for p in pairs]
H = int(__import__('os').environ.get('H', 1200))
ims = [(l, i.resize((round(i.width * H / i.height), H), Image.LANCZOS)) for l, i in items]
gap, pad, top = 28, 36, 150
W = pad * 2 + sum(i.width for _, i in ims) + gap * (len(ims) - 1)
c = Image.new('RGB', (W, top + H + pad), '#f2f2f7'); d = ImageDraw.Draw(c)
d.text((pad, 28), title, font=ft, fill='#1c1c1e')
x = pad
for l, i in ims:
    col = '#0a84ff' if '추천' in l or l.startswith('후') else ('#8e8e93' if l.startswith('전') else '#3a3a3c')
    d.text((x, 92), l, font=fl, fill=col)
    c.paste(i, (x, top)); d.rectangle([x - 1, top - 1, x + i.width, top + H], outline='#d1d1d6', width=2)
    if col == '#0a84ff': d.rectangle([x - 5, top - 5, x + i.width + 4, top + H + 4], outline=col, width=5)
    x += i.width + gap
c.save(out, optimize=True); print(out, c.size)
