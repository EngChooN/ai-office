# 몸+윗옷 합본 동작 그림 → 앱용 시트(옷 점 / 피부 점) + upper.json + arms.json (2026-12-14)
# 쓰는 법: python3 app/scripts/pixellab-upper-pack.py <out 폴더> <refs 폴더> <dest 폴더>
#   <out>/<성별>-<윗옷>/<동작>-<SE|NW>-0N.png (00 = 바탕 자세 복사본, 비교에만 씀, 01~04를 묶음)
#   <refs> = docs/.../pixellab-motions/test-raise/refs (손 기준 <동작>-guide-<SE|NW>-<0~4>.png)
#   <dest> = app/src/renderer/map/iso/pixellab/upper
# 임시 그림: python3 app/scripts/pixellab-upper-pack.py --placeholder <refs 폴더> <out 폴더>
#   이디자 그림이 오기 전 연결 시험용 낱장 (male-top-9 ← H-sit + raise-guide, male-top-13 ← W-sit + raise-guide)
# 시트: 행 = MOTIONS 순서 index*2 + (SE 0, NW 1) 12줄, 열 = 1~4번 장, 칸 72×72. 그림 없는 행은 투명
#   <성별>-<윗옷>.png 옷·외곽선 점만, .skin.png 피부 점만 (앱 피부 판정과 같은 규칙, 두 장 합치면 원본)
# 규격: docs/design-refresh/renewal/office-life/pixellab-motions/시험-손들기-규격.md · 구조-확정.md
import json, os, shutil, sys
from PIL import Image, ImageChops

SIZE = 72
FRAMES = [1, 2, 3, 4]
MOTIONS = ['raise', 'scratch', 'cheer', 'coffee', 'book', 'wave']
DIRS = ['SE', 'NW']
LEG_ROW = {'SE': 49, 'NW': 47}  # 다리 고정 줄: 이 줄부터 아래는 앱이 바탕으로 덮음


def load(p):
    im = Image.open(p).convert('RGBA')
    assert im.size == (SIZE, SIZE), f'{p} 크기 {im.size}'
    return im


def is_skin(r, g, b, a):
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    return a > 0 and r > 110 and r >= g >= b and r - b > 50 and lum >= 25


def split_skin(im):
    cloth, skin = Image.new('RGBA', im.size), Image.new('RGBA', im.size)
    cp, sp = cloth.load(), skin.load()
    for (x, y), px in zip(((x, y) for y in range(SIZE) for x in range(SIZE)), im.getdata()):
        if px[3] == 0:
            continue
        (sp if is_skin(*px) else cp)[x, y] = px
    return cloth, skin


def hand_of(frame, base, leg_row):
    # 손 = 그 장에서 보이고 바탕 장에선 빈 점 중 다리 고정 줄 위, 가장 높은 줄의 x 평균
    fp, bp = frame.load(), base.load()
    for y in range(min(leg_row, SIZE)):
        xs = [x for x in range(SIZE) if fp[x, y][3] > 0 and bp[x, y][3] == 0]
        if xs:
            return [round(sum(xs) / len(xs)), y]
    return None


def check_legs(name, key, f, base, im, d):
    box = ImageChops.difference(base, im).getbbox()
    if box and box[3] > LEG_ROW[d]:
        print(f'경고 {name}/{key}-0{f}: 다리가 바뀜(다시 만들 신호) 차이 아래끝 {box[3]} > {LEG_ROW[d]}')


def pack_one(src, name, dest):
    cloth = Image.new('RGBA', (SIZE * len(FRAMES), SIZE * len(MOTIONS) * len(DIRS)))
    skin = cloth.copy()
    rows = []
    for mi, m in enumerate(MOTIONS):
        for di, d in enumerate(DIRS):
            key = f'{m}-{d}'
            paths = [os.path.join(src, f'{key}-0{f}.png') for f in FRAMES]
            have = [os.path.isfile(p) for p in paths]
            if not any(have):
                continue
            if not all(have):
                print(f'경고 {name}/{key}: 1~4장 중 {sum(have)}장만 있음 → 넣지 않음')
                continue
            base_p = os.path.join(src, f'{key}-00.png')
            base = load(base_p) if os.path.isfile(base_p) else None
            if base is None:
                print(f'경고 {name}/{key}: 00장 없음 → 다리 검사 건너뜀')
            for col, (f, p) in enumerate(zip(FRAMES, paths)):
                im = load(p)
                if base is not None:
                    check_legs(name, key, f, base, im, d)
                c, s = split_skin(im)
                at = (col * SIZE, (mi * 2 + di) * SIZE)
                cloth.paste(c, at)
                skin.paste(s, at)
            rows.append(key)
    if rows:
        cloth.save(os.path.join(dest, f'{name}.png'), optimize=True)
        skin.save(os.path.join(dest, f'{name}.skin.png'), optimize=True)
        print(f'묶음 {name} → {name}.png · {name}.skin.png ({", ".join(rows)})')
    return rows


def arms_of(refs):
    arms = {}
    for m in MOTIONS:
        for d in DIRS:
            paths = [os.path.join(refs, f'{m}-guide-{d}-{f}.png') for f in [0] + FRAMES]
            if not all(os.path.isfile(p) for p in paths):
                continue
            base = load(paths[0])
            arms[f'{m}-{d}'] = [hand_of(load(p), base, LEG_ROW[d]) for p in paths[1:]]
    return arms


def main(out, refs, dest):
    os.makedirs(dest, exist_ok=True)
    upper = {}
    for name in sorted(os.listdir(out)):
        src = os.path.join(out, name)
        if os.path.isdir(src):
            rows = pack_one(src, name, dest)
            if rows:
                upper[name] = rows
    arms = arms_of(refs)
    json.dump(upper, open(os.path.join(dest, 'upper.json'), 'w'), indent=1)
    json.dump(arms, open(os.path.join(dest, 'arms.json'), 'w'), indent=1)
    print(f'upper.json {upper}')
    print(f'arms.json {arms}')


def placeholder(refs, out):
    for name, sit in (('male-top-9', 'H'), ('male-top-13', 'W')):
        d_out = os.path.join(out, name)
        os.makedirs(d_out, exist_ok=True)
        for d in DIRS:
            shutil.copy(os.path.join(refs, f'{sit}-sit-{d}.png'), os.path.join(d_out, f'raise-{d}-00.png'))
            for f in FRAMES:
                shutil.copy(os.path.join(refs, f'raise-guide-{d}-{f}.png'), os.path.join(d_out, f'raise-{d}-0{f}.png'))
        print(f'임시 그림 {name} → {d_out}')


if __name__ == '__main__':
    if sys.argv[1:2] == ['--placeholder']:
        placeholder(*sys.argv[2:4])
    else:
        main(*sys.argv[1:4])
