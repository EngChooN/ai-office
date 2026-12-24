# template.html + 대표 사진 반쪽 두 장 → ../index.html 한 파일
import base64, pathlib
here = pathlib.Path(__file__).parent
html = (here / 'template.html').read_text()
for key, name in (('__REF_DARK__', 'ref-dark.jpg'), ('__REF_LIGHT__', 'ref-light.jpg')):
    html = html.replace(key, 'data:image/jpeg;base64,' + base64.b64encode((here / name).read_bytes()).decode())
(here.parent / 'index.html').write_text(html)
print('ok', len(html))
