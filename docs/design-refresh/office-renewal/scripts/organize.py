# pilot2 결과 → assets/<종류>/<상품 id>.png + manifest.json (개발 전달용, 시안 단계)
# 크기·그림 영역(bbox)·바닥 기준점(그림 아래 가운데)을 함께 적는다. 앵커는 시안 조립과 같은 규칙: 그림 아래 가운데 = 칸 가운데
import json, os, shutil, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from batches import B, LARGE
R = os.path.join(HERE, '..')
P2 = os.path.join(R, 'pilot2')
OUT = os.path.join(R, 'assets')

src = {}  # id → (종류, pilot2 상대 경로)
for n, b in enumerate(B):
    for i, (iid, _) in enumerate(b):
        src[iid] = ('furniture', f'B{n + 1}/tile_{i}.png')
PILOT = {'desk-white': 0, 'chair-ergo': 1, 'sofa-green': 3, 'bookshelf': 5, 'partition-low-fabric': 6,
         'partition-wall-glass': 7, 'lv-vending': 9, 'whiteboard': 11, 'coffee-machine': 13, 'floor-lamp': 15}
for iid, i in PILOT.items():
    src[iid] = ('furniture', f'furn/tile_{i}.png')
# 큰 가구: LARGE는 지시 순서와 다르게 그려져 실제 그림을 보고 맞췄다
for iid, f in {'pool-table': 'LARGE/tile_0', 'piano': 'LARGE/tile_1', 'rocket': 'LARGE/tile_2', 'dino': 'LARGE/tile_3',
               'helipad': 'LARGE/tile_4', 'climbing-wall': 'LARGE/tile_5', 'lv-stage': 'LARGE2/tile_0',
               'lv-hall-seats': 'LARGE2/tile_1', 'lv-long-table': 'LARGE2/tile_2', 'sushi-belt': 'LARGE2/tile_3',
               'lv-glass-table': 'LARGE2/tile_4', 'greenhouse': 'LARGE2/tile_5'}.items():
    src[iid] = ('furniture-large', f + '.png')
# 벽에 거는 것: 왼쪽 벽(-L)·오른쪽 벽(-R) 두 장
WALLDECO = {'window': (0, 1), 'hanging-frame': (2, 3), 'hanging-clock': (4, 5), 'wall-tv': (6, 7),
            'cork-board': (8, 9), 'wall-shelf': (10, None), 'wall-whiteboard': (None, 11), 'wall-tool-shelf': (12, None),
            'logo-sign': (None, 13), 'door': (14, 15)}
for iid, (l, r) in WALLDECO.items():
    if l is not None: src[iid + '-L'] = ('wall-mounted', f'WALLDECO/tile_{l}.png')
    if r is not None: src[iid + '-R'] = ('wall-mounted', f'WALLDECO/tile_{r}.png')
WALLS = ['wall-base-blue', 'wall-cream', 'wall-polka', 'wall-brick', 'wall-wave', 'wall-stripe', 'wall-concrete', 'wall-forest', 'wall-navy']
WALLS2 = ['wall-sunset', 'wall-wood', 'wall-glass', 'wall-gold', 'wall-galaxy', 'wall-halloween', 'wall-xmas', 'x-wall-subway', 'x-wall-wainscot']
for i, w in enumerate(WALLS): src[w] = ('wallpaper-corner', f'WALLPAPER/tile_{i}.png')
for i, w in enumerate(WALLS2): src[w] = ('wallpaper-corner', f'WALLPAPER2/tile_{i}.png')
FLOORS = ['floor-vinyl', 'floor-cork', 'floor-checker', 'floor-bluecarpet', 'floor-terrazzo', 'floor-carpet', 'floor-hex', 'floor-grass',
          'floor-parquet', 'floor-marble', 'floor-gold', 'floor-cloud', 'floor-leaves', 'floor-snow', 'floor-base-wood', 'floor-base-concrete']
for i, f in enumerate(FLOORS): src[f] = ('floor', f'FLOOR/tile_{i}.png')
HQ = ['E1-1', 'E1-2', 'E2-1', 'E2-2', 'E3-1', 'E3-2']
HQ2 = ['E4-1', 'E4-2', 'E5-1', 'E5-2', 'E6-1', 'E7-1']
for i, h in enumerate(HQ): src['hq-' + h] = ('exterior-hq', f'EXT_HQ/tile_{i}.png')
for i, h in enumerate(HQ2): src['hq-' + h] = ('exterior-hq', f'EXT_HQ2/tile_{i}.png')
CITY = ['cafe', 'apartment', 'park', 'convenience-store', 'road-straight', 'road-cross']
CITY2 = ['parking', 'bookstore-bakery', 'office-tower', 'houses', 'bus-stop', 'river-bridge']
for i, c in enumerate(CITY): src['city-' + c] = ('exterior-city', f'EXT_CITY/tile_{i}.png')
for i, c in enumerate(CITY2): src['city-' + c] = ('exterior-city', f'EXT_CITY2/tile_{i}.png')

if os.path.isdir(OUT): shutil.rmtree(OUT)
man, missing = {}, []
for iid, (kind, rel) in sorted(src.items()):
    p = os.path.join(P2, rel)
    if not os.path.exists(p): missing.append(iid); continue
    os.makedirs(os.path.join(OUT, kind), exist_ok=True)
    dst = os.path.join(OUT, kind, iid + '.png'); shutil.copy(p, dst)
    im = Image.open(p).convert('RGBA'); b = im.getbbox()
    man[iid] = {'kind': kind, 'file': f'{kind}/{iid}.png', 'size': im.size, 'bbox': b,
                'anchor': [(b[0] + b[2]) // 2, b[3]] if b else None}
json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
items = json.load(open(os.path.join(R, 'items.json')))
shop = {i for _, i, _, _ in items}
print('정리', len(man), '· 빠진 파일', missing, '· 상점에 그림 없음', sorted(shop - set(man) - {'wall-base-blue'}))
