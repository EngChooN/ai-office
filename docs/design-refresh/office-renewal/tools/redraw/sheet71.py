# 71절: 뒷모습 후보 가구 한눈에 보기 — 앞모습을 2배로 모아 이름을 붙인 한 장
# 사용: python3 sheet71.py <출력.png>
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[5]
OFFICE = ROOT / 'app/src/renderer/map/iso/office'
m = json.loads((OFFICE / 'manifest.json').read_text())

# 뒷모습 대상에서 빼는 것: 직원 자리 책상(69절 기존 유지)·회의 탁자·건물 고정물·러그
SKIP_PREFIX = ('desk-', 'meet-table-', 'x-', 'rug-', 'lv-cubicle-desk', 'lv-folding-desk')
names = [k for k, v in m.items()
         if v['kind'] == 'furniture' and not k.startswith(SKIP_PREFIX) and not k.endswith('-back')]
has_back = {k for k in names if (OFFICE / f'{k}-ne.png').exists()}

S, CW, CH, COLS = 2, 150, 160, 12
rows = (len(names) + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * CW, rows * CH), (236, 238, 242))
d = ImageDraw.Draw(sheet)
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 11)
for i, k in enumerate(names):
    x, y = (i % COLS) * CW, (i // COLS) * CH
    im = Image.open(OFFICE / f'{k}.png').convert('RGBA')
    im = im.resize((im.width * S, im.height * S), Image.NEAREST)
    im.thumbnail((CW - 8, CH - 22), Image.NEAREST)
    sheet.paste(im, (x + (CW - im.width) // 2, y + 4), im)
    d.text((x + 4, y + CH - 16), f'{i + 1}. {k}' + (' *' if k in has_back else ''), fill=(20, 20, 20), font=font)
sheet.save(sys.argv[1])
print(len(names), 'items,', len(has_back), 'with back:', sorted(has_back))
