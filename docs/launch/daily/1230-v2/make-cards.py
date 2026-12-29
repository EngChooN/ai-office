# 12-30 "이렇게 말했어요" 캐러셀 7장. 사용: python3 make-cards.py → cards/*.png, overview.png
# said-*.txt는 12-28 게임·12-29 웹사이트 시연에서 단체방에 실제로 보낸 말 원문이다. 고치지 말 것.
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
from cards import *

HERE = Path(__file__).resolve().parent
game = Image.open(HERE / 'shots/game.png').convert('RGB')  # 390×440을 3배로 찍음
web = Image.open(HERE / 'shots/web.png').convert('RGB')
SIDE = 44  # 원문 판은 글자를 42px로 지키려고 여백보다 조금 넓게 깐다


def css(x, y, w, h):
    return (x * 3, y * 3, w * 3, h * 3)


def wrap(line, f, width):
    out, cur = [], ''
    for word in line.split(' '):
        nxt = f'{cur} {word}' if cur else word
        if cur and f.getlength(nxt) > width:
            out.append(cur)
            cur = word
        else:
            cur = nxt
    return out + [cur]


def said(label, name, bg):
    """보낸 말 원문을 한 글자도 빼지 않고. 요령에 나오는 첫 줄과 "결과물로" 줄은 보라"""
    c = Card(bg)
    c.text(M, 72, label, 60, P)
    f, y0, y = font(42, 4), 172, 172 + 34
    rows = []
    for i, line in enumerate((HERE / name).read_text().strip().split('\n')):
        if not line:
            y += 20
            continue
        color = P if i == 0 or '결과물로 올려' in line else N
        for k, part in enumerate(wrap(line, f, W - 2 * SIDE - 76)):
            rows.append((y, part, color))
            y += 52
        y += 6
    c.panel((SIDE, y0, W - SIDE, y + 28))
    for y, part, color in rows:
        c.text(SIDE + 38, y, part, 42, color, 4, right=W - SIDE - 30)
    print(name, 'panel bottom', y + 80)
    return c


def result(title, asked, bg, k):
    c = Card(bg)
    c.text(M, 84, '이렇게 나왔어요', 56, P)
    c.text(M, 164, title, 96)
    c.staff(k, 840, 1050, 6)
    c.text(M, 1086, asked, 46, N, 4)
    c.note('걸리는 시간은 일에 따라 달라요', 1222)
    return c


a = Card(P)
a.text(M, 84, 'AI Office 단체방에', 54, LAV)
a.text(M, 170, '게임도 웹사이트도,\n보낸 말은\n이게 전부예요', 112, gap=1.22)
a.shot(game, css(24, 0, 342, 386), 680, width=440)
a.shot(web, css(45, 18, 300, 338), 680, x=560, width=440)
a.text(M, 1214, '저장해 두고 따라 써 보세요', 50)

b = said('게임을 만든 말', 'said-game.txt', TINT)
c = result('말한 뒤 약 7분', '질문 3개에 답을 고르고,\n기획안과 작업 허락 요청을 승인했어요', TINT, 1)
c.shot(game, css(8, 0, 374, 400), 296, width=700)
d = said('웹사이트를 만든 말', 'said-web.txt', BG)
e = result('말한 뒤 약 6분 30초', '질문 2개에 답을 고르고,\n기획안과 작업 허락 요청을 승인했어요', BG, 2)
bottom = e.shot(web, css(0, 45, 390, 283), 290, width=700)
e.shot(web, css(50, 406, 266, 122), bottom + 20, x=M + 100, width=500)

t = Card(TINT)
t.text(M, 84, '따라 하기', 56, P)
t.text(M, 164, '말하는 요령 3가지', 100)
for i, (head, quote) in enumerate([
    ('무엇을 만들지 한 줄로', '"작은 웹 게임 하나 만들어 주세요."'),
    ('화면에 보일 것을 줄줄이', '"위에서 서류가 떨어져요."'),
    ('끝에는 이 한마디', '"다 되면 결과물로 올려 주세요."'),
]):
    y = 330 + i * 296
    t.panel((M, y, W - M, y + 264))
    t.text(M + 48, y + 44, f'{i + 1}. {head}', 62, P)
    t.text(M + 48, y + 154, quote, 48, N, 4)

save([a, b, c, d, e, t, ending('다음은\n앱을\n만들어 볼게요')], __file__)
