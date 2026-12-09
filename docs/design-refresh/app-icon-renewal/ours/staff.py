# 앱 직원 그림(PixelLab 레이어)을 앱과 같은 규칙으로 겹쳐 한 칸(72x72)을 뽑는다 — pixelLabSprite.ts composeFrame을 그대로 옮김
import json, sys
from PIL import Image
ROOT = '/Users/pc-2311001/flitto/poc/claude-office/app/src/renderer/map/iso/pixellab'
MAN = json.load(open(f'{ROOT}/manifest.json'))
S = 72
MIRROR = {'SE': 'SW', 'SW': 'SE', 'NE': 'NW', 'NW': 'NE'}
lum = lambda p: 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
hexrgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
def pick_hair(p): return lum(p) >= 25
def pick_skin(p):
  r, g, b = p[:3]; return r > 110 and r >= g >= b and r - b > 50 and lum(p) >= 25
def pick_cloth(p, main):
  l = lum(p)
  if l < 18: return False
  ml = lum(main)
  if l < ml * 0.3 or l > ml * 2.2 + 20: return False
  s = sum(p[:3]) or 1; t = sum(main) or 1
  return abs(p[0] / s - main[0] / t) + abs(p[1] / s - main[1] / t) < 0.09
_sheets = {}; _main = {}
def sheet(g, lid):
  k = (g, lid)
  if k not in _sheets: _sheets[k] = Image.open(f"{ROOT}/{MAN['genders'][g]['layers'][lid]['file']}").convert('RGBA')
  return _sheets[k]
def main_of(g, lid, kind):
  k = (g, lid, kind)
  if k not in _main:
    cnt = {}
    for p in sheet(g, lid).getdata():
      if p[3] and (pick_hair(p) if kind == 'hair' else pick_skin(p) if kind == 'skin' else pick_cloth(p, None) if False else lum(p) >= 18):
        cnt[p[:3]] = cnt.get(p[:3], 0) + 1
    _main[k] = max(cnt, key=cnt.get) if cnt else (128, 128, 128)
  return _main[k]
def recolor(cell, kind, ref, hx, main=None):
  t = hexrgb(hx); px = cell.load()
  for y in range(S):
    for x in range(S):
      p = px[x, y]
      if not p[3]: continue
      ok = pick_hair(p) if kind == 'hair' else pick_skin(p) if kind == 'skin' else pick_cloth(p, main)
      if not ok: continue
      l = lum(p)
      c = [int(min(255, max(0, t[i] * l / ref if l <= ref else t[i] + (l - ref) * 0.8))) for i in range(3)]
      px[x, y] = (c[0], c[1], c[2], p[3])
  return cell
def person(g, parts, anim, frame, d, hair='#4a3426', skin='#f6d2b0', cloth={}):
  """parts: {'shoes':..,'bottoms':..,'top':..,'hair':..,'head':None}; cloth: {'top':'#hex',...}"""
  L = MAN['genders'][g]['layers']
  ids = ['base'] + [parts[s] for s in ['shoes', 'bottoms', 'top', 'hair', 'head'] if parts.get(s)]
  metas = [L[i] for i in ids]
  has = lambda dd: all(f'{anim}-{dd}' in m['rows'] for m in metas)
  if has(d): src, flip = d, False
  else: src, flip = MIRROR[d], True
  key = f'{anim}-{src}'
  out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
  for lid, m in zip(ids, metas):
    sh = sheet(g, lid); fr = min(frame, m['frames'][key] - 1); r = m['rows'][key]
    cell = sh.crop((fr * S, r * S, fr * S + S, r * S + S))
    if lid == 'base': cell = recolor(cell, 'skin', lum(main_of(g, lid, 'skin')), skin)
    if lid == parts.get('hair'): cell = recolor(cell, 'hair', lum(main_of(g, lid, 'hair')), hair)
    for slot, hx in cloth.items():
      if hx and lid == parts.get(slot):
        mn = main_of(g, lid, 'cloth'); cell = recolor(cell, 'cloth', lum(mn), hx, mn)
    out.alpha_composite(cell)
  return out.transpose(Image.FLIP_LEFT_RIGHT) if flip else out
