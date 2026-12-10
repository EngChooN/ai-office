# shell.html + page.css/js + 기준 시안(liquid-shape-chat)의 CSS·부품 코드 일부 → ../index.html 한 파일
import pathlib
here = pathlib.Path(__file__).parent
base = (here / '../../liquid-shape-chat/src/template.html').resolve().read_text().split('\n')
sl = lambda a, b: '\n'.join(base[a - 1:b])      # 1부터 세는 줄 범위
basecss = sl(8, 186)                            # 페이지 바탕·테마·유리 부품·폰·대화·PC
basejs = "const G={lv:1,mode:'svg'};\n" + sl(319, 343) + '\n' + sl(480, 520) + '\n'  # 아이콘·sq/circ · 모양 계산·render
html = (here / 'shell.html').read_text()
html = html.replace('/*BASECSS*/', basecss).replace('/*PAGECSS*/', (here / 'page.css').read_text())
html = html.replace('/*BASEJS*/', basejs).replace('/*PAGEJS*/', (here / 'page.js').read_text())
(here.parent / 'index.html').write_text(html)
print('ok', len(html))
