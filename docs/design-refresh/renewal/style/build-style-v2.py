# style-v2.src.html 의 __ASSETS__ 자리에 style-5.html 에 내장된 원본 그림(data URI)을 넣어 style-v2.html 을 만든다.
import re, pathlib
d = pathlib.Path(__file__).parent
assets = re.search(r'const ASSETS=(\{.*?\});', (d/'style-5.html').read_text()).group(1)
(d/'style-v2.html').write_text((d/'style-v2.src.html').read_text().replace('__ASSETS__', assets))
