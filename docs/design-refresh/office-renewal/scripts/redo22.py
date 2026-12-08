# 칸·크기 안 맞던 가구 21종 다시 받기(12-08) → assets/furniture/<id>.png 교체 + manifest 갱신
# 기준: 바닥 가로폭 = (가로칸+세로칸)×16px ±15%. 캔버스는 그림마다 다르다(manifest size). 예전 그림은 redo22/old/에 보관
# bbox·anchor 규칙은 organize.py와 같다(bbox = PIL getbbox, anchor = 그림 아래 가운데)
import json, os, shutil
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, '..')
SRC = os.path.join(R, 'redo22')
OUT = os.path.join(R, 'assets')

PICK = {  # 상품 id → (칸, redo22 그림)
    'box-pile': ('1x1', 'G32b/tile_0'), 'gold-bar': ('1x1', 'G32/tile_1'), 'vr-booth': ('1x1', 'G32b/tile_6'),
    'lv-shower': ('1x1', 'G32/tile_3'), 'lv-stair-plants': ('1x1', 'G32b/tile_3'), 'dino': ('1x1', 'G32b/tile_4'),
    'rocket': ('1x1', 'G32/tile_6'),
    'climbing-wall': ('2x1', 'G48/tile_0'), 'tea-table': ('2x1', 'G48/tile_11'), 'lv-bbq': ('2x1', 'G48/tile_2'),
    'lv-trophy-case': ('2x1', 'G48/tile_3'), 'trophy': ('2x1', 'G48/tile_4'),
    'lv-fountain': ('2x2', 'G64/tile_3'), 'planetarium': ('2x2', 'G64/tile_13'), 'sushi-belt': ('3x1', 'G64/tile_5'),
    'lv-glass-table': ('3x2', 'G96/tile_1'), 'pool-table': ('3x2', 'G80/tile_1'), 'lv-lounge-sofa': ('3x2', 'G80/tile_2'),
    'lv-pingpong': ('3x2', 'G96/tile_2'), 'lv-ceo-desk': ('3x2', 'G96/tile_3'), 'lv-stage': ('4x2', 'G96/tile_0'),
}

if __name__ == '__main__':
    mp = os.path.join(OUT, 'manifest.json')
    man = json.load(open(mp))
    os.makedirs(os.path.join(SRC, 'old'), exist_ok=True)
    print('id | 칸 | 목표폭 | 새 폭 | 캔버스')
    for iid, (cells, rel) in PICK.items():
        old = man.get(iid)
        if old:
            op = os.path.join(OUT, old['file'])
            if os.path.exists(op): shutil.move(op, os.path.join(SRC, 'old', iid + '.png'))
        p = os.path.join(SRC, rel + '.png'); dst = os.path.join(OUT, 'furniture', iid + '.png'); shutil.copy(p, dst)
        im = Image.open(p).convert('RGBA'); b = im.getbbox()
        man[iid] = {'kind': 'furniture', 'file': f'furniture/{iid}.png', 'size': list(im.size), 'bbox': list(b),
                    'anchor': [(b[0] + b[2]) // 2, b[3]], 'cells': cells}
        w, d = map(int, cells.split('x'))
        print(f'{iid} | {cells} | {(w + d) * 16} | {b[2] - b[0]} | {im.size[0]}×{im.size[1]}')
    json.dump(dict(sorted(man.items())), open(mp, 'w'), ensure_ascii=False, indent=1)
