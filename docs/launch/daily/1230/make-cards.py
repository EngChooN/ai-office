# 12-30 "처음이라 궁금한 것 5가지" 캐러셀 7장. 사용: python3 make-cards.py → cards/*.png, overview.png
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.dont_write_bytecode = True
from cards import *

today = Image.open(TEASER / '01-v2-today-phone.png').convert('RGB')


def qa(n, q, big, small, bg):
    """질문 한 장: 번호 · 질문 · 큰 답 · 덧붙임"""
    c = Card(bg)
    c.text(M, 84, f'질문 {n}', 56, P)
    y = c.text(M, 168, q, 100, gap=1.22)
    top = y + 44
    rows = big.count('\n') + 1
    bottom = top + 100 + rows * 86 + (40 + (small.count('\n') + 1) * 68 if small else 0)
    c.panel((M, top, W - M, bottom))
    y = c.text(M + 52, top + 48, big, 66, P)
    if small:
        c.text(M + 52, y + 28, small, 50, N, 4)
    return c, bottom


a = Card(P)
a.text(M, 84, 'AI 직원에게 일을 맡기는 앱', 54, LAV)
a.text(M, 176, 'AI Office,\n처음이라\n궁금한 것 5가지', 124, gap=1.22)
a.text(M, 690, '저장해 두세요', 60)
for k in range(4):
    a.staff(k, M + k * 236, 1230, 6)

b, _ = qa(1, '돈이 드나요?', '앱은 무료예요', 'AI 사용량은 내 Claude·ChatGPT\n계정에 잡혀요.\n\nClaude는 유료 요금제(Pro 이상)가\n필요해요.', TINT)
b.staff(0, M, 1230, 6)
c, _ = qa(2, '코딩을\n알아야 하나요?', '아니요', '말로 시키면 돼요.\n따로 만드는 키도 필요 없어요.', BG)
c.staff(1, M, 1230, 6)
d, bottom = qa(3, '아이폰에서도 되나요?', '아직 없어요', '맥(M1 이후)·윈도우에서 써요.\n안드로이드 폰은 PC 앱에 연결해요.', TINT)
d.shot(today, (72, 896, 1026, 424), bottom + 36, pad=14)
d.note()
e, _ = qa(4, '내 자료는\n어디에 있나요?', '기록은 내 컴퓨터에', '직원·업무·대화 기록이 저장돼요.\n폰 연결은 기본으로 꺼져 있어요.\n\n일할 때는 내 계정을 써요.\n시킨 내용과 작업에 필요한 자료는\nClaude·ChatGPT로 전송돼요.', BG)
e.staff(2, M, 1250, 3)
f, _ = qa(5, '설치할 때\n경고가 떠요', '서명 전이라 나와요', '맥: 시스템 설정 › 개인정보 보호\n및 보안 › [그래도 열기]\n\n윈도우: [추가 정보] › [실행]', TINT)
f.staff(3, M, 1230, 4)

save([a, b, c, d, e, f, ending('더 궁금한 건\n댓글로\n물어봐 주세요')], __file__)
