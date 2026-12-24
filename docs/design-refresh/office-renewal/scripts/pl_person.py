# 새 PixelLab 직원(iso/pixellab, 칸 72x72) 겹쳐 그리기 — 시안 전용. 순서: 몸 → 신발 → 하의 → 상의 → 머리
import os, json
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../app/src/renderer/map/iso/pixellab/')
M = json.load(open(D + 'manifest.json'))

def pl_person(gender, anim='rot', dir='SE', frame=0, shoes=0, bottoms=0, top=0, hair=0):
    g = M['genders'][gender]; S = g['slots']
    names = ['base', S['shoes'][shoes % len(S['shoes'])], S['bottoms'][bottoms % len(S['bottoms'])], S['top'][top % len(S['top'])], S['hair'][hair % len(S['hair'])]]
    out = Image.new('RGBA', (72, 72))
    for n in names:
        L = g['layers'][n]; key = f'{anim}-{dir}'
        flip = key not in L['rows']
        if flip: key = f"{anim}-{ {'SW':'SE','NW':'NE'}[dir] }"
        r = L['rows'][key]
        c = Image.open(D + L['file']).convert('RGBA').crop((frame * 72, r * 72, frame * 72 + 72, r * 72 + 72))
        if flip: c = c.transpose(Image.FLIP_LEFT_RIGHT)
        out.alpha_composite(c)
    return out

if __name__ == '__main__':
    import sys
    o = sys.argv[1]
    a = pl_person('male', 'rot', 'SE', top=1, hair=0, bottoms=1)
    b = pl_person('female', 'rot', 'NE', top=2, hair=1, bottoms=1)
    ref = Image.new('RGBA', (128, 128)); ref.alpha_composite(a, (-4, 20)); ref.alpha_composite(b, (60, 20))
    ref.save(o + '/style-staff-pl-128.png')
    s = Image.new('RGBA', (64, 64)); s.alpha_composite(a.crop((4, 8, 68, 72)).resize((64, 64), Image.NEAREST) if False else a.crop((4, 6, 68, 70)), (0, 0)); s.save(o + '/style-staff-pl-64.png')
    ref.resize((512, 512), Image.NEAREST).save(o + '/style-staff-pl-128-x4.png')
    print(a.getbbox(), b.getbbox())
