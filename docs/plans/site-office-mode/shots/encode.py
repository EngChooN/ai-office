# python3 encode.py <찍은 폴더> [이름,...] → site/assets/screens/<언어>/<이름>[-dark].webp
import os, sys, glob
from PIL import Image
RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../site/assets/screens')
SIZE = {'o-main': (2160, 1350), 'o-chat': (1440, 900), 'o-ask': (1200, 750), 'o-today': (1200, 750), 'o-meet': (1200, 750), 'o-decor': (1200, 750), 'o-goal': (1200, 750), 'o-paper': (1200, 750), 'o-move': (1200, 750), 'o-fun': (1200, 750), 'o-guest': (1200, 750), 'o-dex': (1200, 750), 'today': (1400, 885)}
LIMIT = {'o-main': 480}  # KB — 첫 화면은 그림이 촘촘해 조금 더 준다
only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
for f in sorted(glob.glob(f'{RAW}/*.*.png')):
    stem, lang = os.path.basename(f)[:-4].rsplit('.', 1)
    base = stem.removesuffix('-dark')
    if base not in SIZE or (only and base not in only): continue
    im = Image.open(f).convert('RGB').resize(SIZE[base], Image.LANCZOS)
    o, q = f'{OUT}/{lang}/{stem}.webp', 82
    while True:
        im.save(o, 'WEBP', quality=q, method=6)
        if os.path.getsize(o) <= LIMIT.get(base, 330) * 1024 or q <= 50: break
        q -= 5
    print(f'{lang}/{stem}', round(os.path.getsize(o) / 1024), 'KB', f'q{q}')
