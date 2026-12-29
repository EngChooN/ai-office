# 1-2 "만드는 동안 생긴 일" 캐러셀 6장. 사용: python3 make-cards.py → cards/*.png, overview.png
# shots/ask·plan·steps·result.png는 12-29 빵집 웹사이트 시연 녹화(~/ai-office-backups/web-demo-2026-12-28/rec)에서 그대로 뽑은 한 장면이다.
#   ask = chata 34.8초 · plan = chata 57.5초 · steps = work 50초 · result = card 5.8초, web.png는 1230-v2와 같은 결과 화면
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
from cards import *

HERE = Path(__file__).resolve().parent
S = {k: Image.open(HERE / f'shots/{k}.png').convert('RGB') for k in ['ask', 'plan', 'steps', 'result', 'web']}
NOTE = '꾸며 낸 가게와 예시 팀 화면이에요'


def css(x0, x1, y0, y1):  # 360폭 화면의 자리 → 녹화 원본(3배) 픽셀
    return (x0 * 3, y0 * 3, (x1 - x0) * 3, (y1 - y0) * 3)


def step(n, title, said, bg):
    c = Card(bg)
    c.text(M, 84, f'빵집 웹사이트 만들기 {n}/4', 50, P)
    c.text(M, 156, title, 100)
    c.text(M, 1144, said, 50, N, 4)
    c.note(NOTE, 1220)
    return c


a = Card(P)
a.text(M, 84, 'AI Office에 웹사이트를 맡기면', 52, LAV)
a.text(M, 170, '말만 하면 끝?\n그 사이에 이런\n일이 있어요', 112, gap=1.22)
for i, t in enumerate(['먼저 물어봐요', '기획안을 보여 줘요', '하는 동안 알려 줘요', '결과물로 올려 줘요']):
    y = 690 + i * 132
    a.panel((M, y, 800, y + 104), 36)
    a.text(M + 36, y + 22, f'{i + 1}', 52, P)
    a.text(M + 96, y + 22, t, 52, N)
a.staff(0, 828, 1190, 7)

b = step(1, '먼저 물어봐요', '빈 곳은 묻고, 추천도 해 줘요', BG)
b.shot(S['ask'], css(64, 316, 258, 479), 300)

c = step(2, '기획안을 보여 줘요', '누가 뭘 할지 보고 승인해요', TINT)
c.shot(S['plan'], css(64, 316, 178, 479), 300, width=680)
c.staff(1, 820, 1100, 7)

d = step(3, '하는 동안 알려 줘요', '어디까지 했는지 바로 보여요', BG)
d.shot(S['steps'], css(8, 324, 376, 606), 380)

e = step(4, '결과물로 올려 줘요', '[열기]를 누르면 이 페이지가 떠요', TINT)
bottom = e.shot(S['result'], css(66, 314, 375, 461), 300)
e.shot(S['web'], (0, 45 * 3, 390 * 3, 283 * 3), bottom + 36, width=600)
e.staff(2, 800, 1090, 7)

save([a, b, c, d, e, ending('마음에\n안 들면?', '다음은 말해서 고쳐 볼게요')], __file__)
