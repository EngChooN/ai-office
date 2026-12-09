# 71절: 뒷모습 그리기용 본 — 지금 앞모습(1배·4배)과 크기·기준점 표
# 사용: python3 guides71.py <출력 폴더> <그림이름>...
import json, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[5]
OFFICE = ROOT / 'app/src/renderer/map/iso/office'
m = json.loads((OFFICE / 'manifest.json').read_text())

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
sizes = {}
for name in sys.argv[2:]:
    e = m[name]
    im = Image.open(OFFICE / f'{name}.png').convert('RGBA')
    im.save(out / f'guide-{name}.png')
    im.resize((im.width * 4, im.height * 4), Image.NEAREST).save(out / f'guide-{name}@4x.png')
    sizes[name] = {k: e[k] for k in ('size', 'anchor', 'bbox', 'cells')}
(out / 'sizes.json').write_text(json.dumps(sizes, indent=1))
print(len(sizes), 'guides')
