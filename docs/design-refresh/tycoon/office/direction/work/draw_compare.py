# 기존 추천안 vs C+D 섞은 안 — 같은 장면끼리 나란히 놓은 비교 그림
from PIL import Image, ImageDraw, ImageFont
import os
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = '/System/Library/Fonts/AppleSDGothicNeo.ttc'

def face(sz, bold=False):
    for i in range(12):
        try:
            f = ImageFont.truetype(F, sz, index=i)
        except OSError:
            break
        if ('Bold' if bold else 'Regular') == f.getname()[1]:
            return f
    return ImageFont.truetype(F, sz)

def fit(im, w):
    return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)

mix = Image.open(f'{D}/dir-mix.png').convert('RGB')
cd2 = Image.open(f'{D}/dir-CD-2-card.png').convert('RGB')
cd3 = Image.open(f'{D}/dir-CD-3-praise.png').convert('RGB')
# 지도 부분만 자름
L1 = mix.crop((22, 323, 685, 707))      # ① 들어오면·직원 카드
L2 = mix.crop((716, 323, 1379, 707))    # ② 일 맡기기
R1 = cd2.crop((120, 384, 1038, 916))    # ② 직원 카드(친해짐·칭찬)
R2 = cd3.crop((120, 384, 1038, 916))    # ③ 칭찬 뒤·도와주기

W, PAD, GAP = 1600, 40, 40
CW = (W - PAD * 2 - GAP) // 2
BLUE, PINK, INK, SUB = (0, 122, 255), (214, 51, 132), (29, 29, 31), (110, 110, 115)
rows = [
    ('직원을 누르면', fit(L1, CW), '오늘 한 일만 보이는 작은 카드',
     fit(R1, CW), '특기 · 친해짐 단계(하트) · [칭찬하기]가 있는 큰 카드'),
    ('그다음 할 수 있는 것', fit(L2, CW), '[일 맡기기] → 맡길 수 있는 직원이 빛나요',
     fit(R2, CW), '칭찬하면 하트 +1 → 친해지면 자리 꾸밈이 열려요 · 막힌 직원 도와주기'),
]
table = [
    ('같은 것', '키우기(성과판 · 코인 · 우편함 · 사무실 확장) · 지도에서 바로 승인은 뺌', None),
    ('기존 추천안에만', '지도에서 직원을 골라 일 맡기기 (C+D는 지금처럼 맡기기 창이 열림)', BLUE),
    ('C+D 안에만', '인사 말풍선 · 별·커피잔 · 칭찬하기와 하트 · 자리 꾸밈 열림 · 막힌 직원 도와주기', PINK),
    ('만드는 크기', '기존: 작음~중간 (있는 정보만 씀)   /   C+D: 중간~큼 (칭찬·특기 정보를 새로 만듦)', None),
    ('처음 쓰는 사람 느낌', '기존: 할 일이 바로 보임   /   C+D: 직원이 사람처럼 반겨 거부감이 줄어듦', None),
]
H = 150 + sum(70 + max(a.height, b.height) + 60 for _, a, _, b, _ in rows) + 40 + 66 * len(table) + 50
img = Image.new('RGB', (W, H), (245, 245, 247))
d = ImageDraw.Draw(img)
d.text((PAD, 36), '기존 추천안과 C+D 섞은 안, 무엇이 다른가요?', font=face(44, True), fill=INK)
y = 104
for x, color, t in ((PAD, BLUE, '기존 추천안 · 키우기 + 일 맡기기'), (PAD + CW + GAP, PINK, 'C+D 섞은 안 · 키우기 + 친해지기')):
    d.rounded_rectangle((x, y, x + CW, y + 52), 14, fill=color)
    d.text((x + 20, y + 10), t, font=face(28, True), fill='white')
y += 80
for title, a, ca, b, cb in rows:
    d.text((PAD, y), title, font=face(30, True), fill=INK)
    y += 50
    for x, im, cap, color in ((PAD, a, ca, BLUE), (PAD + CW + GAP, b, cb, PINK)):
        img.paste(im, (x, y))
        d.rectangle((x - 3, y - 3, x + im.width + 2, y + im.height + 2), outline=color, width=4)
        d.text((x, y + im.height + 14), cap, font=face(24, True), fill=color)
    y += max(a.height, b.height) + 80
d.rounded_rectangle((PAD, y, W - PAD, y + 66 * len(table) + 10), 18, fill='white')
y += 18
for k, v, color in table:
    d.text((PAD + 24, y), k, font=face(26, True), fill=color or SUB)
    d.text((PAD + 300, y), v, font=face(26), fill=INK)
    y += 66
img.save(f'{D}/dir-compare-mix-vs-CD.png')
print(img.size)
