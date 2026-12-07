"""공통: 원본 덤프 읽기, 팔레트, 저장/확대 도우미"""
import json, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, 'src-dump.json')))
W, H = D['W'], D['H']
PV = D['PREVIEW']

def hexrgb(h):
    return tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,)

def src_img(name):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for i, g in enumerate(D['cells'][name]):
        if g and g.get('hex'):
            im.putpixel((i % W, i // W), hexrgb(g['hex']))
    return im

def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)

def on_bg(im, bg=(220, 223, 228, 255)):
    b = Image.new('RGBA', im.size, bg); b.alpha_composite(im); return b
