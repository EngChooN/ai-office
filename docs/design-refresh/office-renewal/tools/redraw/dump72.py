# 그림을 글자 지도로: python3 dump72.py file.png
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA'); p = im.load(); w, h = im.size
cols = {}
for c in im.getdata():
    if c[3] > 0: cols[c] = cols.get(c, 0) + 1
keys = sorted(cols, key=lambda c: -cols[c])
sym = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*+=?'
m = {c: sym[i] for i, c in enumerate(keys)}
for c in keys: print(m[c], c[:3], cols[c], end=' | ')
print()
bb = im.getbbox()
print('   ' + ''.join(str(x // 10) for x in range(w)))
print('   ' + ''.join(str(x % 10) for x in range(w)))
for y in range(bb[1], bb[3]):
    print('%2d ' % y + ''.join(m[p[x, y]] if p[x, y][3] > 0 else '.' for x in range(w)))
