import os, sys
REPO=os.environ.get("AO_REPO", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../..")))
FONTS=os.environ.get("AO_FONTS", "/tmp/ao-fonts")  # Galmuri woff2를 ttf로 바꾼 폴더(README 참고)
from PIL import Image
import json
R=REPO+'/app/src/renderer/map/iso/'
OF=R+'office/'
MAN=json.load(open(R+'pixellab/manifest.json'))
def ofimg(name): return Image.open(OF+name+'.png').convert('RGBA')
def person(gender, parts, anim, d, frame):
    g=MAN['genders'][gender]
    ids=['base']+parts
    lays=[g['layers'][i] for i in ids]
    key=f'{anim}-{d}'
    flip=False
    if not all(key in l['rows'] for l in lays):
        mir={'SE':'SW','SW':'SE','NE':'NW','NW':'NE'}[d]; key=f'{anim}-{mir}'; flip=True
    out=Image.new('RGBA',(72,72),(0,0,0,0))
    for l in lays:
        sh=Image.open(R+'pixellab/'+l['file']).convert('RGBA')
        fr=min(frame,l['frames'][key]-1)
        c=sh.crop((fr*72,l['rows'][key]*72,fr*72+72,l['rows'][key]*72+72))
        if flip: c=c.transpose(Image.FLIP_LEFT_RIGHT)
        out.alpha_composite(c)
    return out
def slots(gender): return MAN['genders'][gender]['slots']
