# 사용: redo_all_fetch.py 묶음번호 tile_id — redo-all/b<번호>/tile_N.png로 받고, 폭·높이·가장자리 잘림을 표로, 모음 그림 b<번호>.png
import json, os, sys, subprocess
from PIL import Image, ImageDraw
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'redo-all')
n, tid = sys.argv[1], sys.argv[2]
plan = json.load(open(os.path.join(R, 'plan.json')))[int(n)]
d = os.path.join(R, f'b{n}'); os.makedirs(d, exist_ok=True)
jobs = os.path.join(R, 'jobs.json'); J = json.load(open(jobs)) if os.path.exists(jobs) else {}
J[f'b{n}'] = tid; json.dump(J, open(jobs, 'w'), indent=1)
for i in range(16):
    subprocess.run(['curl', '-sSf', '-o', f'{d}/tile_{i}.png', f'https://backblaze.pixellab.ai/file/pixellab-tiles/7e1cf05c-aa66-4778-aa02-17498f9e4058/{tid}/tile_{i}.png'], stderr=subprocess.DEVNULL)
ims = []
for i, it in enumerate(plan['items'] + [None] * 16):
    p = f'{d}/tile_{i}.png'
    if not os.path.exists(p) or os.path.getsize(p) == 0:
        if os.path.exists(p): os.remove(p)
        continue
    im = Image.open(p).convert('RGBA'); b = im.getbbox()
    t = (it['w'] + it['d']) * 16 if it else plan['g']
    W, H = im.size; a = im.getchannel('A').load()  # 가장자리에 닿은 점이 7개 이상이면 잘림
    edge = sum(a[0, y] > 0 for y in range(H)) + sum(a[W - 1, y] > 0 for y in range(H)) + sum(a[x, 0] > 0 for x in range(W))
    cut = edge >= 7
    bw = b[2] - b[0] if b else 0
    flag = 'OK' if b and abs(bw - t) / t <= 0.15 and not cut else '확인'
    print(i, it['id'] if it else '-', f'폭 {bw}/{t}', f'높이 {b[3]-b[1] if b else 0}', '잘림' if cut else '', flag)
    ims.append((i, it['id'] if it else '-', im, t))
sc = 4; cw = max(im.size[0] for _, _, im, _ in ims) * sc + 12; ch = max(im.size[1] for _, _, im, _ in ims) * sc + 28
out = Image.new('RGBA', (cw * 8, ch * ((len(ims) + 7) // 8)), (236, 236, 236, 255)); dr = ImageDraw.Draw(out)
for k, (i, name, im, t) in enumerate(ims):
    x, y = (k % 8) * cw, (k // 8) * ch
    out.alpha_composite(im.resize((im.size[0] * sc, im.size[1] * sc), Image.NEAREST), (x + 6, y + 22))
    dr.text((x + 4, y + 4), f'{i} {name}', fill=(0, 0, 0, 255))
    # 목표 폭 마름모 아래 V (그림 아래 가운데 기준)
    b = im.getbbox(); cx = (b[0] + b[2]) / 2 * sc + x + 6; by = b[3] * sc + y + 22
    dr.line([(cx - t / 2 * sc, by - t / 4 * sc), (cx, by), (cx + t / 2 * sc, by - t / 4 * sc)], fill=(230, 0, 0, 255))
out.save(os.path.join(R, f'b{n}.png'))
