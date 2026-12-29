# 12-27 "주말 심부름" 캐러셀 5장. 사용: python3 make-cards.py → cards/*.png, overview.png
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
from cards import *

errand = Image.open(Path(__file__).resolve().parent / 'shots/02-errand-phone.png')
errand = errand.convert('RGB')
watch = Image.open(TEASER / '07-v2-watch-phone.png').convert('RGB')

a = Card(P)
a.text(M, 84, 'AI Office의 AI 직원에게', 54, LAV)
a.text(M, 176, '주말 심부름\n시키기', 136, gap=1.22)
a.text(M, 548, '비교는 직원이, 결정은 내가', 60)
for k in range(4):
    a.staff(k, M + k * 236, 1230, 6)

b = Card(TINT)
b.text(M, 78, '항공권 비교', 100)
b.text(M, 210, '가격·조건 비교표와 링크를 받아요', 50, P)
b.shot(errand, (36, 350, 1098, 890), 320, pad=24)
b.note()

c = Card(BG)
c.text(M, 78, '페이지 지켜보기', 100)
c.text(M, 210, '바뀐 것만 평일 아침 3줄로', 54, P)
c.shot(watch, (66, 762, 1038, 830), 330, pad=24)
c.note()

d = Card(TINT)
d.text(M, 84, '알아 두세요', 112)
d.panel((M, 290, W - M, 700))
d.text(M + 52, 340, '결제와 예약 확정은\n직원이 하지 않아요', 68)
d.text(M + 52, 572, '비교표를 보고 내가 직접 해요', 50, G, 4)
d.panel((M, 750, W - M, 1160))
d.text(M + 52, 800, '페이지 지켜보기는\nPC 앱이 켜져 있어야 해요', 68)
d.text(M + 52, 1032, '켜져 있을 때만 확인해요', 50, G, 4)

save([a, b, c, d, ending('비교만 맡기고\n결정은 내가')], __file__)
