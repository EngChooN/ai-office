# 1-6 "말로 맡기면 파일로 돌아와요" 카드 6장. 사용: python3 make-cards.py → cards/*.png, overview.png
# shots/의 문서는 예시 회사 직원이 실제로 만든 파일을 맥 미리보기로 연 모습이고(글꼴은 맥 기본 고딕), said-*는 앱 대화 화면, site*는 앱의 결과물 창이다.
# word.png는 맥 미리보기가 무시하는 표 가운데 정렬(파일에는 들어 있다)을 살려 그렸다.
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
import cards
from cards import *

HERE = Path(__file__).resolve().parent
cards.ICON = HERE.parent / 'reel3d/icon-2.1.0.png'
S = {f.stem: Image.open(f).convert('RGB') for f in (HERE / 'shots').glob('*.png')}
XL, PPT = (24, 24, 1134, 586), [(36, 20, 1906, 1072), (36, 1114, 1906, 1066), (36, 2204, 1906, 1066)]
WORD = (40, 150, 1740, 1230)
SITE, NOTE = (94, 468, 2674, 2012), (650, 900, 1560, 1148)


def page(tag, title, bg=BG):
    c = Card(bg)
    c.text(M, 84, tag, 56, P)
    c.text(M, 160, title, 92)
    return c


a = Card(P)
a.text(M, 84, 'AI Office 직원에게', 54, LAV)
a.text(M, 168, '말로 맡기면\n파일로 돌아와요', 116, gap=1.2)
a.shot(S['ppt'], PPT[0], 520, width=620, r=32)
a.shot(S['excel'], XL, 720, x=440, width=560, r=32)
a.shot(S['site'], SITE, 930, width=440, r=32)
a.text(560, 1100, '엑셀·파워포인트\n워드·홈페이지', 54)
a.text(560, 1236, '꾸며 낸 예시 회사예요', 38, LAV, 4)

b = page('엑셀', '12월 지출, 표로 정리')
y = b.shot(S['excel'], XL, 300, pad=24)
b.shot(S['said-excel'], (36, 985, 900, 720), y + 40, x=M, width=560, r=40)
b.text(690, y + 90, '합계를\n원본과\n맞춰 봐요', 60, P)

c = page('파워포인트', '새 메뉴 제안 5장', TINT)
y = c.shot(S['ppt'], PPT[0], 300, width=780, r=32)
c.shot(S['ppt'], PPT[2], y - 10, x=220, width=780, r=32)
c.note('가격은 직원이 임시로 정한 값이에요')

d = page('워드', '설 연휴 영업 안내문')
d.shot(S['word'], WORD, 300, pad=20)
d.text(M, 1106, '그대로 뽑거나, 시간만 고쳐 쓰기', 54, N, 4)
d.note('영업 시간은 예시로 정한 값이에요')

e = page('홈페이지', '눌러서 골라 보는 메뉴', TINT)
y = e.shot(S['site'], SITE, 300, r=36)
e.shot(S['site2'], NOTE, y - 130, x=420, width=580, r=36)
e.text(M, y + 70, '고르면\n주문 쪽지가\n나와요', 56, P)

save([a, b, c, d, e, cards.ending('미뤄 둔 문서\n하나,\n맡겨 보세요')], __file__)
