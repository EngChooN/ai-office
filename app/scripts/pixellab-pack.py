# PixelLab 내보내기(layers/ 폴더) → 앱용 레이어 묶음 png + manifest.json
# 쓰는 법: python3 -I app/scripts/pixellab-pack.py <여자 layers 폴더> <남자 layers 폴더> <출력 폴더>
# 레이어(몸·옷·머리)마다 png 한 장: 행 = 동작×방향, 열 = 프레임(72×72). 없는 방향(옷의 SW·NW 등)은 행이 없고, 앱이 반대 대각선을 좌우 반전해 채운다.
import json, os, re, sys
from PIL import Image

SIZE = 72
DIRS = {'south-east': 'SE', 'north-east': 'NE', 'south-west': 'SW', 'north-west': 'NW'}
# 동작 이름(폴더 앞 번호 뗀 것)의 시작 → 앱 동작
ANIMS = {
    'female': {'idle': '2_Idle', 'walk': '1_walking', 'sit': '3_sitting_upright_on_an_invisible_chair_kn'},
    'male': {'idle': '2_idle_breathing', 'walk': '1_walking', 'sit': '6_sitting_upright_on_an_invisible_chair_kn'},
}


def layer_id(folder):
    slot, name = folder.split('/')
    return f"{slot}-{name.split('_')[0]}"


def pack(gender, src, out):
    meta = json.load(open(os.path.join(src, 'paperdoll.json')))
    layers = {'base': {'folder': None, 'name': 'base'}}
    for slot in meta['slots']:
        for v in slot['variants']:
            layers[layer_id(v['folder'])] = {'folder': v['folder'], 'slot': slot['name'], 'name': v['name'].split(',')[0]}
    result = {'slots': {}, 'layers': {}}
    for lid, info in layers.items():
        rows = []  # (키, 프레임 그림들)
        for d, dk in DIRS.items():
            p = os.path.join(src, 'poses/base', f'{d}.png') if lid == 'base' else os.path.join(src, 'layers', info['folder'], 'base', f'{d}.png')
            if os.path.exists(p):
                rows.append((f'rot-{dk}', [p]))
        for anim, folder in ANIMS[gender].items():
            for d, dk in DIRS.items():
                sub = 'base' if lid == 'base' else f"{info['folder'].split('/')[0]}__{info['folder'].split('/')[1]}"
                fdir = os.path.join(src, 'animations', folder, d, sub)
                if os.path.isdir(fdir):
                    rows.append((f'{anim}-{dk}', [os.path.join(fdir, f) for f in sorted(os.listdir(fdir)) if f.endswith('.png')]))
        cols = max(len(fr) for _, fr in rows)
        sheet = Image.new('RGBA', (cols * SIZE, len(rows) * SIZE))
        for r, (_, frames) in enumerate(rows):
            for c, f in enumerate(frames):
                sheet.alpha_composite(Image.open(f).convert('RGBA'), (c * SIZE, r * SIZE))
        file = f'{gender}-{lid}.png'
        sheet.save(os.path.join(out, file), optimize=True)
        have = {k: len(fr) for k, fr in rows}
        result['layers'][lid] = {'file': file, 'name': info['name'], 'rows': {k: i for i, (k, _) in enumerate(rows)}, 'frames': have}
        # 모든 동작에 SE·NE가 다 있는 파츠만 직원에게 입힌다 (남자 걷기에 빠진 옷이 있다)
        if lid != 'base':
            full = all(f'{a}-{d}' in have for a in ['rot', *ANIMS[gender]] for d in ['SE', 'NE'])
            if full:
                result['slots'].setdefault(info['slot'], []).append(lid)
            else:
                print(f'  {gender} {lid}: 빠진 동작이 있어 제외')
    return result


def main():
    female, male, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if re.match(r'(female|male)-.*\.png$', f):
            os.remove(os.path.join(out, f))
    manifest = {'size': SIZE, 'genders': {'female': pack('female', female, out), 'male': pack('male', male, out)}}
    json.dump(manifest, open(os.path.join(out, 'manifest.json'), 'w'), ensure_ascii=False, indent=1)


main()
