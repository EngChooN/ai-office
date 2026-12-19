# python3 encode.py [파일이름,...] → site/assets/screens/<언어>/<파일>[-dark].webp
# 크기는 design.md '촬영표 교체안'. 330KB를 넘으면 품질을 5씩 낮춘다
import os, sys, glob
from PIL import Image
RAW = '/tmp/site2-shots/raw'
OUT = '/Users/joonyoung/ai-office/site/assets/screens'
SIZE = {'today': (2800, 1770), 'today-readme': (1600, 900), 'docs': (1440, 900), 'memo': (1120, 700), 'island': (1120, 700),
        'thread': (1440, 900), 'office': (1600, 1000), 'errands': (1120, 700), 'phone-inbox': (1170, 2532)}
only = sys.argv[1].split(',') if len(sys.argv) > 1 else None
for f in sorted(glob.glob(f'{RAW}/*.png')):
    stem, lang = os.path.basename(f)[:-4].rsplit('.', 1)
    base = stem[:-5] if stem.endswith('-dark') else stem
    if base not in SIZE or (only and base not in only): continue
    im = Image.open(f).convert('RGB')
    if im.size != SIZE[base]: im = im.resize(SIZE[base], Image.LANCZOS)
    o = f'{OUT}/{lang}/{stem}.webp'; q = 82
    while True:
        im.save(o, 'WEBP', quality=q, method=6)
        if os.path.getsize(o) <= 330 * 1024 or q <= 50: break
        q -= 5
    print(f'{lang}/{stem}.webp', im.size, round(os.path.getsize(o) / 1024), 'KB', f'q{q}')
