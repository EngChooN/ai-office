"""shot.mjs가 찍은 투명 층(out/*-layer.png)을 원본 캡처 위에 겹친다. 덮지 않은 점은 원본 값 그대로."""
from PIL import Image
import os
D = os.path.dirname(os.path.abspath(__file__))
SRC = {'fig1a-owner': 'today', 'fig1b-member': 'today', 'fig2-create': 'today', 'fig3-together': 'office', 'fig4-board': 'board'}
for fig, base in SRC.items():
    b = Image.open(f'{D}/base/pc-1400-{base}.png').convert('RGBA')
    layer = Image.open(f'{D}/out/{fig}-layer.png').convert('RGBA')
    icc = open(f'{D}/base/pc-1400-{base}.png.icc', 'rb').read()
    Image.alpha_composite(b, layer).convert('RGB').save(f'{D}/../{fig}.png', icc_profile=icc)
print('ok')
