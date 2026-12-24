# 몸+윗옷 합본 동작 그림 → 앱용 시트(옷 점 / 피부 점) + upper.json + arms.json (2026-12-14)
# 쓰는 법: python3 app/scripts/pixellab-upper-pack.py <out 폴더들> <refs 폴더들> <dest 폴더>  (폴더들 = ':'로 이음, 같은 파일은 뒤 폴더가 이김)
#   <out>/<성별>-<윗옷>/<동작>-<SE|NW>-0N.png (00 = 바탕 자세 복사본, 비교에만 씀, 01~04를 묶음)
#   지금: test-raise/out-pal:test-five/out (out-pal-hood는 색 맞추기 전 옛 사본 — 넣지 않음) (손 들기 + 나머지 5종)
#   <refs> = test-raise/refs:test-five/refs (손 기준 <동작>-guide-<SE|NW>-<0~4>.png, 부품 낱장 part-*-<sit|stand>-*)
#   <dest> = app/src/renderer/map/iso/pixellab/upper
# 임시 그림: python3 app/scripts/pixellab-upper-pack.py --placeholder <refs 폴더> <out 폴더>
#   이디자 그림이 오기 전 연결 시험용 낱장 (male-top-9 ← H-sit + raise-guide, male-top-13 ← W-sit + raise-guide)
# 시트: 행 = MOTIONS 순서 index*2 + (SE 0, NW 1) 12줄, 열 = 1~4번 장, 칸 72×72. 그림 없는 행은 투명
#   <성별>-<윗옷>.png 옷·외곽선 점만, .skin.png 피부 점만 (앱 피부 판정과 같은 규칙),
#   .pants.png 바지 전용색 점만 (앱이 직원 바지 색으로 다시 칠함 — 구조-확정.md 6절). 세 장 합치면 원본
#   바지 전용색 = refs/part-legs-<sit|stand>-<방향>.png의 다리 고정 줄 위 색(신발 색 빼려고) 중 몸·윗옷·머리 기준 그림(part-base·part-top-*·part-hair-*)에 없는 색
#   그 색이라도 다리 그림 맨 윗줄(↘39·↖41)보다 위면 옷 판에 남김 (하와이안 무늬·그늘이 남색으로 맞춰진 점)
# 규격: docs/design-refresh/renewal/office-life/pixellab-motions/시험-손들기-규격.md · 구조-확정.md
import json, os, shutil, sys
from PIL import Image, ImageChops

SIZE = 72
FRAMES = [1, 2, 3, 4]
MOTIONS = ['raise', 'scratch', 'cheer', 'coffee', 'book', 'wave']
DIRS = ['SE', 'NW']
SIT = {'raise', 'scratch'}  # 앉은 채 하는 동작, 나머지는 선 채
# 다리 고정 줄: 이 줄부터 아래는 앱이 바탕으로 덮음 (pixelLabSprite.ts UPPER_SEAM과 같게)
LEG_ROW = {'sit': {'SE': 49, 'NW': 47}, 'stand': {'SE': 48, 'NW': 48}}


def pose_of(m):
    return 'sit' if m in SIT else 'stand'


def find(dirs, *names):
    # 여러 폴더 중 마지막으로 있는 파일
    hit = None
    for d in dirs:
        p = os.path.join(d, *names)
        if os.path.isfile(p):
            hit = p
    return hit


def load(p):
    im = Image.open(p).convert('RGBA')
    assert im.size == (SIZE, SIZE), f'{p} 크기 {im.size}'
    return im


def is_skin(r, g, b, a):
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    return a > 0 and r > 110 and r >= g >= b and r - b > 50 and lum >= 25


def colors_of(p, rows=SIZE):
    return {px[:3] for i, px in enumerate(load(p).getdata()) if px[3] and i // SIZE < rows}


def pants_colors(refs):
    # 자세·방향마다 (바지 전용색, 바지 맨 윗줄) — 바지·몸이 같이 쓰는 외곽선 색은 옷 판에 남김
    out = {}
    for pose in LEG_ROW:
        for d in DIRS:
            legs = find(refs, f'part-legs-{pose}-{d}.png')
            if not legs:
                continue
            others = set()
            for r in refs:
                for f in os.listdir(r):
                    if f.endswith(f'-{pose}-{d}.png') and f.startswith(('part-base-', 'part-top-', 'part-hair-')):
                        others |= colors_of(os.path.join(r, f))
            top = min(i // SIZE for i, px in enumerate(load(legs).getdata()) if px[3])
            out[pose, d] = (colors_of(legs, LEG_ROW[pose][d]) - others, top)
    return out


def split_plates(im, pants):
    colors, top = pants
    cloth, skin, legs = (Image.new('RGBA', im.size) for _ in range(3))
    cp, sp, lp = cloth.load(), skin.load(), legs.load()
    for (x, y), px in zip(((x, y) for y in range(SIZE) for x in range(SIZE)), im.getdata()):
        if px[3] == 0:
            continue
        (lp if y >= top and px[:3] in colors else sp if is_skin(*px) else cp)[x, y] = px
    return cloth, skin, legs


def hand_of(frame, base, leg_row):
    # 손 = 그 장에서 보이고 바탕 장에선 빈 점 중 다리 고정 줄 위, 가장 높은 줄의 x 평균
    fp, bp = frame.load(), base.load()
    for y in range(min(leg_row, SIZE)):
        xs = [x for x in range(SIZE) if fp[x, y][3] > 0 and bp[x, y][3] == 0]
        if xs:
            return [round(sum(xs) / len(xs)), y]
    return None


def check_legs(name, key, f, base, im, leg):
    box = ImageChops.difference(base, im).getbbox()
    if box and box[3] > leg:
        print(f'경고 {name}/{key}-0{f}: 다리가 바뀜(다시 만들 신호) 차이 아래끝 {box[3]} > {leg}')


def pack_one(src, name, dest, pants):
    cloth = Image.new('RGBA', (SIZE * len(FRAMES), SIZE * len(MOTIONS) * len(DIRS)))
    skin, legs = cloth.copy(), cloth.copy()
    rows = []
    for mi, m in enumerate(MOTIONS):
        for di, d in enumerate(DIRS):
            key = f'{m}-{d}'
            leg = LEG_ROW[pose_of(m)][d]
            paths = [find(src, f'{key}-0{f}.png') for f in FRAMES]
            have = [p is not None for p in paths]
            if not any(have):
                continue
            if not all(have):
                print(f'경고 {name}/{key}: 1~4장 중 {sum(have)}장만 있음 → 넣지 않음')
                continue
            base_p = find(src, f'{key}-00.png')
            base = load(base_p) if base_p else None
            if base is None:
                print(f'경고 {name}/{key}: 00장 없음 → 다리 검사 건너뜀')
            for col, (f, p) in enumerate(zip(FRAMES, paths)):
                im = load(p)
                if base is not None:
                    check_legs(name, key, f, base, im, leg)
                c, s, l = split_plates(im, pants[pose_of(m), d])
                at = (col * SIZE, (mi * 2 + di) * SIZE)
                cloth.paste(c, at)
                skin.paste(s, at)
                legs.paste(l, at)
            rows.append(key)
    if rows:
        cloth.save(os.path.join(dest, f'{name}.png'), optimize=True)
        skin.save(os.path.join(dest, f'{name}.skin.png'), optimize=True)
        legs.save(os.path.join(dest, f'{name}.pants.png'), optimize=True)
        print(f'묶음 {name} → {name}.png · .skin.png · .pants.png ({", ".join(rows)})')
    return rows


def true_skin(px):
    # 손 찾기용 살색 — 갈색 머리카락(밝기 87~113, 빨강−초록 41~44)은 뺀다
    lum = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2]
    return is_skin(*px) and not (lum < 120 and px[0] - px[1] < 50)


def skin_hand_of(frame, base, leg_row):
    # 손 = 그 장의 살색 점 중 가장 높은 줄 (안내 그림은 머리카락까지 다시 그려서 손 들기 밖 동작은 살색만 본다)
    fp, bp = frame.load(), base.load()
    for y in range(min(leg_row, SIZE)):
        # 얼굴은 장마다 1점씩 다시 그려져 있어, 바탕의 살색과 붙어 있지 않은 살색만 손으로 본다
        xs = [x for x in range(SIZE) if true_skin(fp[x, y]) and not any(true_skin(bp[x + dx, y + dy]) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if 0 <= x + dx < SIZE and 0 <= y + dy < SIZE)]
        if xs:
            return [round(sum(xs) / len(xs)), y]
    return None


def arms_of(refs, outs):
    # 손 들기 = 안내 그림 기준 · 나머지 5종 = 합본 그림(후드티) 기준 — 안내 그림은 장마다 머리도 1~2점 옮겨 그려져 얼굴과 손이 안 나뉜다.
    # 합본 목선 위에는 팔·손만 있어(pixellab-upper-from-guide.py) 바탕(00) 살색과 붙지 않은 살색 = 손
    arms = {}
    for m in MOTIONS:
        for d in DIRS:
            if m == 'raise':
                paths = [find(refs, f'{m}-guide-{d}-{f}.png') for f in [0] + FRAMES]
                of = hand_of
            else:
                paths = [find(outs, 'male-top-9', f'{m}-{d}-0{f}.png') for f in [0] + FRAMES]
                of = skin_hand_of
            if not all(paths):
                continue
            base = load(paths[0])
            arms[f'{m}-{d}'] = [of(load(p), base, LEG_ROW[pose_of(m)][d]) for p in paths[1:]]
    return arms


def main(out, refs, dest):
    os.makedirs(dest, exist_ok=True)
    outs, refs = out.split(':'), refs.split(':')
    upper = {}
    pants = pants_colors(refs)
    print('바지 전용색·맨 윗줄', {k: (len(c), top) for k, (c, top) in pants.items()})
    for name in sorted({n for o in outs for n in os.listdir(o) if os.path.isdir(os.path.join(o, n))}):
        src = [os.path.join(o, name) for o in outs]
        if src:
            rows = pack_one(src, name, dest, pants)
            if rows:
                upper[name] = rows
    arms = arms_of(refs, outs)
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
