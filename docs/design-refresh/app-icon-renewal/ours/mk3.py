import sys
# mk2.py와 같음 — 장면만 우리 직원을 앉힌 p6·p7·p8, 결과는 icon-*c.png·compare-staff-*.png (12-09)
from PIL import Image, ImageDraw, ImageFilter, ImageFont
# usage: mk2.py <office dir> <out dir> <current icon png>
SRC, OUT, CUR = sys.argv[1], sys.argv[2], sys.argv[3]
PICK = [('p6', '일하는 직원'), ('p7', '말풍선 책상'), ('p8', '마주 앉은 둘')]
N = 1024; B = 824; OFF = 100; SS = 4

def squircle():
  # macOS Big Sur+ template: 824px body in 1024 canvas, continuous-curvature corners
  # approximated by a superellipse (n=5), drawn 4x and downsampled for clean edges
  S = N * SS; h = B * SS / 2; c = S / 2; n = 5.0; pts = []
  import math
  for i in range(2000):
    t = 2 * math.pi * i / 2000; ct, st = math.cos(t), math.sin(t)
    pts.append((c + h * math.copysign(abs(ct) ** (2 / n), ct), c + h * math.copysign(abs(st) ** (2 / n), st)))
  m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).polygon(pts, fill=255)
  return m.resize((N, N), Image.LANCZOS)

MASK = squircle()

def make(name):
  m = Image.open(f'{SRC}/{name}.png').convert('RGBA')
  # 128px scene -> 7x (896) nearest, centre-crop to the 824 body
  k = 7; big = m.resize((m.width * k, m.height * k), Image.NEAREST)
  x0 = (big.width - B) // 2; y0 = (big.height - B) // 2
  body = Image.new('RGBA', (N, N), (0, 0, 0, 0))
  body.paste(big.crop((x0, y0, x0 + B, y0 + B)), (OFF, OFF))
  o = Image.new('RGBA', (N, N), (0, 0, 0, 0))
  sd = Image.new('RGBA', (N, N), (0, 0, 0, 0)); sd.paste(Image.new('RGBA', (N, N), (0, 0, 0, 90)), (0, 10), MASK)
  o.alpha_composite(sd.filter(ImageFilter.GaussianBlur(16)))
  cut = Image.new('RGBA', (N, N), (0, 0, 0, 0)); cut.paste(body, (0, 0), MASK); o.alpha_composite(cut)
  return o

icons = []
for i, (n, lab) in enumerate(PICK):
  ic = make(n); ic.save(f'{OUT}/icon-{i + 6}c.png'); icons.append((ic, f'{i + 6}. {lab}'))

F = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 30)
FS = ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', 22)
items = [(Image.open(CUR).convert('RGBA'), '지금 아이콘')] + icons
W = len(items) * 300 + 40
for theme, bg, fg in [('light', (236, 236, 240), (40, 40, 48)), ('dark', (30, 30, 36), (230, 230, 236))]:
  s = Image.new('RGBA', (W, 560), bg + (255,)); d = ImageDraw.Draw(s)
  for k, (ic, lab) in enumerate(items):
    x = 40 + k * 300
    s.alpha_composite(ic.resize((240, 240), Image.LANCZOS), (x, 30))
    d.text((x + 120, 290), lab, fill=fg, font=F, anchor='mt')
    xx = x
    for sz in (128, 64, 32, 16):
      s.alpha_composite(ic.resize((sz, sz), Image.LANCZOS), (xx, 350 + (128 - sz)))
      xx += sz + 14
    d.text((x, 500), '128 · 64 · 32 · 16', fill=fg, font=FS)
  s.save(f'{OUT}/compare-staff-{theme}.png')
