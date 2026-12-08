# 남은 가구 136장 다시 받기(12-08 2차) → assets/furniture/<id>.png 교체 + manifest 갱신(cells 포함). 예전 그림은 redo-all/old/
# 방향: 2칸 이상 직사각형은 바닥 윤곽 V의 꼭짓점 위치로 긴 변을 재서 기본(앞면 ↙·긴 변 ↘, 1×2는 긴 변 ↗)으로 맞춘 뒤,
#       앱이 반전해 그리는 품목(officeSprite.ts FACES_SE·의자·자리 책상 뒷면, items.json face='SE')은 한 번 더 뒤집는다.
#       1×1·정사각형은 생성 그림의 앞면이 ↙이라 face='SE'일 때만 뒤집는다.
# 잡티: 4점 이하로 떨어진 점 무리는 지운다.
import json, os, shutil
from PIL import Image, ImageOps
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A = os.path.join(R, 'assets'); D = os.path.join(R, 'redo-all')
B = lambda n, *t: {i: f'b{n}/tile_{i}' for i in t}
PICK = {}  # 상품 id → 묶음 그림
plan = json.load(open(os.path.join(D, 'plan.json')))
def take(n, tiles):
    for t in tiles: PICK[plan[n]['items'][t]['id']] = f'b{n}/tile_{t}'
take(0, [0, 1, 2, 5, 6, 7, 10, 11, 12, 13, 14, 15]); take(1, range(8, 16)); take(2, range(16)); take(3, range(16)); take(4, range(16))
take(5, range(16)); take(6, [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]); take(7, [0, 1, 2, 4, 5, 8, 9, 10, 11]); take(8, range(15))
take(9, [1, 3, 4, 5, 8, 12, 13, 14]); take(10, [1, 4, 6]); take(11, [3, 4, 5])

# 위 규칙으로 정한 뒤 예전 그림 윤곽과 겹쳐 보니 반대였던 것 — 생성 의자는 처음부터 ↘를 봤고, 얇은 2칸 가구는 바닥 꼭짓점 측정이 빗나갔다
POST_FLIP = {'chair-ergo', 'chair-gaming', 'chair-leather', 'chair-mesh', 'chair-neon', 'chair-pink', 'chair-throne', 'chair-wood',
             'lv-folding-chair', 'lv-reading-chair', 'massage-chair', 'watermelon-bar', 'whiteboard'}

def clean(im):
    a = im.getchannel('A').load(); W, H = im.size; seen = set()
    for y in range(H):
        for x in range(W):
            if a[x, y] == 0 or (x, y) in seen: continue
            st, comp = [(x, y)], []; seen.add((x, y))
            while st:
                p = st.pop(); comp.append(p)
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        q = (p[0] + dx, p[1] + dy)
                        if 0 <= q[0] < W and 0 <= q[1] < H and q not in seen and a[q] > 0: seen.add(q); st.append(q)
            if len(comp) <= 4:
                for p in comp: im.putpixel(p, (0, 0, 0, 0))
    return im

def apex_right(im):
    """바닥 V 꼭짓점(가장 아래 점들 가운데)이 그림 가운데보다 오른쪽이면 True = 왼팔이 길다 = 긴 변 ↘"""
    b = im.getbbox(); a = im.getchannel('A').load()
    low = [x for x in range(b[0], b[2]) if a[x, b[3] - 1] > 0]
    return (sum(low) / len(low) + 0.5) > (b[0] + b[2]) / 2

if __name__ == '__main__':
    items = {i['id']: i for i in json.load(open(os.path.join(D, 'items.json')))}
    assert set(PICK) == set(items), (set(items) - set(PICK), set(PICK) - set(items))
    man = json.load(open(os.path.join(A, 'manifest.json')))
    os.makedirs(os.path.join(D, 'old'), exist_ok=True); os.makedirs(os.path.join(D, 'final'), exist_ok=True)
    for iid, rel in sorted(PICK.items()):
        it = items[iid]; w, d = it['w'], it['d']
        im = clean(Image.open(os.path.join(D, rel + '.png')).convert('RGBA'))
        flip = False
        if w != d: flip = apex_right(im) != (w > d)
        elif iid.startswith("partition-"): flip = not apex_right(im)  # 한 칸 칸막이도 긴 칸막이처럼 ↘로 눕힌다
        if it['face'] == 'SE': flip = not flip
        if iid in POST_FLIP: flip = not flip
        if flip: im = ImageOps.mirror(im)
        old = man.get(iid)
        if old and os.path.exists(os.path.join(A, old['file'])): shutil.move(os.path.join(A, old['file']), os.path.join(D, 'old', iid + '.png'))
        dst = f'furniture/{iid}.png'; im.save(os.path.join(A, dst)); im.save(os.path.join(D, 'final', iid + '.png'))
        b = im.getbbox()
        man[iid] = {'kind': 'furniture', 'file': dst, 'size': list(im.size), 'bbox': list(b), 'anchor': [(b[0] + b[2]) // 2, b[3]], 'cells': f'{w}x{d}'}
        print(f'{iid} {w}x{d} 폭 {b[2]-b[0]}/{(w+d)*16} {"반전" if flip else ""} ← {rel}')
    json.dump(dict(sorted(man.items())), open(os.path.join(A, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)
