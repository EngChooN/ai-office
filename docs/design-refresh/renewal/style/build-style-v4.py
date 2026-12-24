# style-v4-apple.src.html 의 __ASSETS__ 자리에 style-5.html 에 내장된 원본 그림(data URI)을 그대로 넣어 style-v4-apple.html 을 만든다.
import re, json, pathlib
d = pathlib.Path(__file__).parent
assets = re.search(r'const ASSETS=(\{.*?\});', (d/'style-5.html').read_text()).group(1)
out = (d/'style-v4-apple.src.html').read_text().replace('__ASSETS__', assets)
assert all(v in out for v in json.loads(assets).values()), '원본 그림이 그대로 들어가지 않음'
(d/'style-v4-apple.html').write_text(out)
print('원본 그림', len(json.loads(assets)), '개 내장 일치')
