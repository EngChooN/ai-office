# 지운 장면(e6·e7·e8)에 앱 직원을 앉히고, 책상 앞면을 다시 덮어 다리를 가린다 → p6·p7·p8.png (128px)
import sys; sys.path.insert(0, '.')
from staff import person
from PIL import Image, ImageDraw
HIP = {'female': {'S': 47, 'N': 50}, 'male': {'S': 46, 'N': 48}}
SCENES = {
  'p6': ('e6', [  # (성별, 파츠, 머리색, 피부색, 옷색, 방향, 엉덩이 x, 엉덩이 y)
      ('female', {'shoes': 'shoes-15', 'bottoms': 'bottoms-6', 'top': 'top-5', 'hair': 'hair-1'}, '#4a3426', '#f6d2b0', {}, 'SE', 49, 82)],
    [[(47, 79), (90, 72), (90, 104), (47, 104)]]),
  'p7': ('e7', [
      ('male', {'shoes': 'shoes-6', 'bottoms': 'bottoms-8', 'top': 'top-7', 'hair': 'hair-1'}, '#1e1e26', '#f0c49c', {}, 'SW', 81, 78)],
    [[(36, 74), (60, 63), (76, 70), (87, 77), (87, 84), (66, 102), (36, 88)]]),
  'p8': ('e8', [
      ('female', {'shoes': 'shoes-16', 'bottoms': 'bottoms-8', 'top': 'top-5', 'hair': 'hair-20'}, '#b04030', '#f8dcc0', {}, 'SE', 39, 69),
      ('male', {'shoes': 'shoes-6', 'bottoms': 'bottoms-8', 'top': 'top-7', 'hair': 'hair-1'}, '#1e1e26', '#f0c49c', {}, 'SW', 89, 69)],
    [[(28, 71), (45, 71), (45, 64), (81, 64), (81, 71), (100, 71), (100, 100), (28, 100)]]),
}
for out, (src, people, occ) in SCENES.items():
  bg = Image.open(f'{src}.png').convert('RGBA'); im = bg.copy()
  for g, parts, h, s, c, d, hx, hy in people:
    p = person(g, parts, 'sit', 6, d, h, s, c)
    im.alpha_composite(p, (hx - 36, hy - HIP[g][d[0]]))
  m = Image.new('L', bg.size, 0); dr = ImageDraw.Draw(m)
  for poly in occ: dr.polygon(poly, fill=255)
  im.paste(bg, (0, 0), m)
  im.save(f'{out}.png')
