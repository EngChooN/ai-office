# 12-29 "시켜 놓고 불안하다면" 캐러셀 5장. 사용: python3 make-cards.py → cards/*.png, overview.png (화면은 shoot.mjs)
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
from cards import *

SHOTS = Path(__file__).resolve().parent / 'shots'
approval, revise, stop, stopped = (Image.open(SHOTS / f'{n}-phone.png').convert('RGB') for n in ('02-approval', '03-revise', '04-stop-button', '04-stopped-net'))

a = Card(P)
a.text(M, 84, 'AI Office의 AI 직원은', 54, LAV)
a.text(M, 176, '메일 보내기 전에\n먼저 물어봐요', 116, gap=1.22)
a.text(M, 500, 'AI가 마음대로 보낼까 봐\n걱정된다면', 60)
for k in range(4):
    a.staff(k, M + k * 236, 1230, 6)

b = Card(TINT)
b.text(M, 70, '보낼 글을 다 보여 줘요', 92)
b.text(M, 190, '받는 사람과 글 전문을 읽고 허락해요', 50, P)
b.shot(approval, (66, 834, 1038, 1114), 265, x=110, width=860)
b.note()

c = Card(BG)
c.text(M, 78, "'고쳐 달라'고 해요", 100)
c.text(M, 210, '마음에 안 들면 되돌려 보내요', 54, P)
end = c.shot(revise, (48, 1826, 1074, 680), 330)
c.text(M, end + 60, '고칠 점을 적으면\n직원이 다시 써 와요', 64)
c.note()

d = Card(TINT)
d.text(M, 78, "하던 일은 '중지'", 100)
end = d.shot(stop, (36, 1907, 900, 132), 232, pad=10)
d.text(M, end + 44, '멈춘 까닭은 쉬운 말로', 72)
d.shot(stopped, (96, 570, 978, 654), end + 166, pad=16)
d.note()

e = ending('중요한 일은\n내가 허락해요', "'완전 자율'을 켜면 확인 없이 진행돼요.\n기본은 꺼져 있어요")

save([a, b, c, d, e], __file__)
