# python3 encode-more.py [파일이름,...] → site/assets/screens/<언어>/<파일>[-dark].webp  (more-* 12종, 1120×700, 150KB 이하)
import os, sys, glob
from PIL import Image
RAW = '/tmp/site2-shots/raw-more'
OUT = '/Users/joonyoung/ai-office/site/assets/screens'
SIZE = (1120, 700)
only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
for f in sorted(glob.glob(f'{RAW}/more-*.png')):
    stem, lang = os.path.basename(f)[:-4].rsplit('.', 1)
    base = stem[:-5] if stem.endswith('-dark') else stem
    if only and base not in only: continue
    im = Image.open(f).convert('RGB')
    if abs(im.size[0] / im.size[1] - 1.6) > 0.01: print('비율 다름', f, im.size)
    if im.size != SIZE: im = im.resize(SIZE, Image.LANCZOS)
    o = f'{OUT}/{lang}/{stem}.webp'; q = 82
    while True:
        im.save(o, 'WEBP', quality=q, method=6)
        if os.path.getsize(o) <= 150 * 1024 or q <= 40: break
        q -= 5
    print(f'{lang}/{stem}.webp', im.size, round(os.path.getsize(o) / 1024), 'KB', f'q{q}')
