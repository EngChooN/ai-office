# 남은 예전 가구 전부 다시 받기(12-08 2차) — 앱이 실제로 쓰는 그림만. 묶음 = 목표 폭(칸 수)별 그림판
# 앱이 쓰지 않는 x-* 예비(x-desk-white-2 제외)·책상 앞모습은 빼고, 자리 책상은 뒷모습(<id>-back)을 새로 만든다(officeSprite.ts officeKeyOf)
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from batches import B, LARGE
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
man = json.load(open(os.path.join(R, 'assets/manifest.json')))
spec = json.load(open(os.path.join(R, 'redo-all/spec.json')))
P = {i: t for b in B for i, t in b} | dict(LARGE)
P |= {
    'lv-floor-sign': 'office floor directory sign board on a stand', 'lv-projector': 'projector on a small cart',
    'lv-meeting-table': 'square wooden meeting table with four chairs', 'lv-reception': 'long white lobby reception counter with orange logo',
    'lv-hall-of-fame': 'long low wooden hall of fame board on legs with golden name plates', 'red-carpet': 'long narrow red carpet runner lying flat on the floor',
    'rug-round': 'round fluffy rug lying flat on the floor', 'rug-persian': 'rectangular red persian rug lying flat on the floor',
    'helipad': 'flat square rooftop helipad pad with yellow H circle', 'yoga-mat': 'flat purple yoga mat lying on the floor',
    'lv-hall-seats': 'one straight row of four red auditorium theater seats', 'lv-long-table': 'long white cafeteria table with benches on both sides',
    'partition-low-glass': 'long low glass partition panel', 'partition-wall-wood': 'long tall wooden partition wall',
    'partition-low-fabric': 'low grey fabric partition panel', 'partition-wall-glass': 'tall glass partition wall panel',
    'partition-wall-white': 'thin tall white partition wall panel', 'partition-wall-wood-1': 'thin tall wooden partition wall panel',
    'partition-low-fabric-1': 'thin short grey fabric partition panel', 'treadmill': 'treadmill running machine',
    'lv-sleep-pod': 'white futuristic sleep pod capsule bed', 'whiteboard': 'whiteboard on a wheeled stand', 'tv': 'flat TV on a low wooden TV stand',
    'coffee-machine': 'office coffee machine on a small counter', 'floor-lamp': 'tall floor lamp', 'chair-ergo': 'black ergonomic office chair',
    'bookshelf': 'wooden bookshelf full of books', 'sofa-green': 'mint green two-seat sofa', 'lv-vending': 'drink vending machine',
    'fishbowl': 'round goldfish bowl on a small stand', 'lv-studio-sofa': 'small cozy beige two-seat sofa', 'fireplace': 'brick fireplace with burning fire',
}
DESK_BACK = {  # 그림 이름 → 지시문 (직원이 화면 쪽을 보고 앉으므로 모니터 뒷면이 보이는 쪽)
    'x-desk-white-2': 'white', 'desk-bamboo-back': 'bamboo wood', 'desk-executive-back': 'large wooden executive with gold trim',
    'desk-gaming-back': 'black gaming with RGB light strip', 'desk-glass-back': 'glass top', 'desk-gold-back': 'solid gold',
    'desk-hologram-back': 'futuristic white with blue hologram glow', 'desk-pastel-back': 'mint pastel', 'desk-standing-back': 'tall standing',
    'desk-walnut-back': 'dark walnut', 'lv-folding-desk-back': 'cheap folding table', 'lv-cubicle-desk-back': 'grey cubicle',
}
FACES_SE = {'sofa-green', 'sofa-pink', 'massage-chair', 'lv-folding-chair', 'lv-studio-sofa', 'lv-waiting-sofa', 'lv-reading-chair', 'lv-hall-bench',
    'aquarium', 'bookshelf', 'foosball', 'lv-dumbbell', 'lv-espresso-bar', 'lv-hall-of-fame', 'lv-reception', 'lv-salad-bar', 'lv-tall-bookshelf',
    'lv-tool-shelf', 'partition-low-fabric', 'partition-low-glass', 'partition-low-wood', 'partition-wall-brick', 'partition-wall-glass',
    'partition-wall-green', 'partition-wall-wood', 'rug-persian', 'space-console', 'tv'}  # officeSprite.ts와 같다

def items():
    out = []
    for k, v in man.items():
        if not v['kind'].startswith('furniture') or 'cells' in v or k.startswith('desk-') or k in ('lv-folding-desk', 'lv-cubicle-desk'): continue
        if k.startswith('x-'): continue
        w, d = spec[k]['size']
        # 최종 png 방향: 'SW' = 앞면 ↙·긴 변 ↘(기본), 'SE' = 반대(앱이 반전해 그림)
        face = 'SE' if (k in FACES_SE or k.startswith('chair-')) else 'SW'
        out.append(dict(id=k, w=w, d=d, prompt=P.get(k, '??'), face=face))
    for k, t in DESK_BACK.items():
        out.append(dict(id=k, w=2, d=1, prompt=f'{t} office desk seen from behind, back of the computer monitor facing the viewer', face='SE'))
    return out

if __name__ == '__main__':
    it = items(); json.dump(it, open(os.path.join(R, 'redo-all/items.json'), 'w'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(len(it), Counter((i['w'] + i['d']) * 16 for i in it))
