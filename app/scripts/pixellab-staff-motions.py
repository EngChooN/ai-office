# 직원별 PixelLab 동작 그림 → 앱용 묶음 png (2026-12-14)
# 쓰는 법: python3 app/scripts/pixellab-staff-motions.py <motions-out 폴더> <motions-ref 폴더> <pixellab 출력 폴더>
#   motions-ref/<이름>/look.json의 avatar로 파일 이름을 정한다 → <pixellab>/motions/<avatar>.png
#   그림은 motions-out/<이름>-확정/<동작>-<SE|NW>/ 이 있으면 그것을, 없으면 motions-out/<이름>/<동작>-<SE|NW>/ 을 쓴다 (리더가 손질한 장)
# 묶음: 행 = 동작(pixelLabSprite.ts PL_MOTIONS 순서) × (앞 SE, 뒤 NW) 12줄, 열 = 5장, 칸 72×72. 12폴더 × 5장이 다 있는 직원만 묶는다
import json, os, sys
from PIL import Image

SIZE = 72
FRAMES = 5
MOTIONS = ['raise', 'scratch', 'cheer', 'coffee', 'book', 'wave']
DIRS = ['SE', 'NW']


def frame_dir(out, name, m, d):
    for n in (f'{name}-확정', name):
        p = os.path.join(out, n, f'{m}-{d}')
        if os.path.isdir(p):
            return p
    return None


def main(out, ref, pixellab):
    dest = os.path.join(pixellab, 'motions')
    os.makedirs(dest, exist_ok=True)
    for name in sorted(os.listdir(ref)):
        look = os.path.join(ref, name, 'look.json')
        if not os.path.isfile(look):
            continue
        avatar = json.load(open(look))['avatar']
        sheet = Image.new('RGBA', (SIZE * FRAMES, SIZE * len(MOTIONS) * len(DIRS)))
        missing = []
        for r, (m, d) in enumerate((m, d) for m in MOTIONS for d in DIRS):
            src = frame_dir(out, name, m, d)
            for f in range(FRAMES):
                p = src and os.path.join(src, f'{f}.png')
                if not p or not os.path.isfile(p):
                    missing.append(f'{m}-{d}/{f}')
                    continue
                im = Image.open(p).convert('RGBA')
                assert im.size == (SIZE, SIZE), f'{p} 크기 {im.size}'
                sheet.paste(im, (f * SIZE, r * SIZE))
        if missing:
            print(f'건너뜀 {name}: {len(missing)}장 없음 (예: {missing[0]})')
            continue
        sheet.save(os.path.join(dest, f'{avatar}.png'), optimize=True)
        print(f'묶음 {name} → motions/{avatar}.png')


if __name__ == '__main__':
    main(*sys.argv[1:4])
