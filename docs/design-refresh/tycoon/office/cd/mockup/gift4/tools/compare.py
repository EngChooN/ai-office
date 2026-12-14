# 4단계 선물 후보 비교 그림: python3 compare.py <찍은 폴더> <저장할 png>
import sys
from PIL import Image, ImageDraw, ImageFont
src, out = sys.argv[1], sys.argv[2]
F = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
f = lambda n, i=0: ImageFont.truetype(F, n, index=i)
RED, GRN, INK, MUT = (214, 48, 49), (30, 130, 70), (25, 25, 30), (110, 110, 120)
C = [  # id, 이름, 얼굴 가림, 말풍선 겹침, 메모
  ('book-stack', '책 더미', False, False, ['1칸 · 상점 1단계 · 세트 없음', '강백엔 손·가슴만 살짝 가림']),
  ('snack-basket', '간식 바구니', False, False, ['1칸 · 상점 2단계 · 세트 없음', '키가 낮아 무릎 높이만 가림']),
  ('floor-lamp', '스탠드 조명', True, False, ['1칸 · 상점 2단계 · 세트 없음', '전등갓이 강백엔 얼굴을 덮음', '5단계 아크 조명과 같은 조명 종류']),
  ('fishbowl', '어항', False, False, ['1칸 · 상점 2단계 · 펫 세트', '얼굴 아래까지만 가림', '직원이 와서 구경하는 가구라 실제로는', '옆에 두면 직원이 자리를 뜸(시안은 앉힘)']),
  ('mini-fridge', '미니 냉장고', False, False, ['1칸 · 상점 3단계 · 세트 없음', '몸 아래쪽만 가림', '색이 어두워 눈에 덜 띔']),
]
ZB = (960, 860, 1360, 1120)          # PC 사진에서 선물 둘레
ZW, ZH = 520, int(520 * (ZB[3] - ZB[1]) / (ZB[2] - ZB[0]))
TH = ZH; PW = int(TH * 2800 / 1800); MW = int(TH * 780 / 1688)
LW, PAD = 400, 24
RH = ZH + 2 * PAD
W = LW + ZW + PW + MW + PAD * 5
img = Image.new('RGB', (W, 120 + RH * len(C)), (242, 242, 246)); d = ImageDraw.Draw(img)
d.text((PAD, 28), '친해짐 4단계 선물 후보 — 칭찬 뒤 장면(밝은 화면)', font=f(40, 6), fill=INK)
d.text((PAD + LW + PAD, 84), '가까이 (PC)', font=f(22), fill=MUT)
d.text((PAD * 3 + LW + ZW, 84), '전체 PC 1400', font=f(22), fill=MUT)
d.text((PAD * 4 + LW + ZW + PW, 84), '폰 390', font=f(22), fill=MUT)
for i, (gid, name, face, bubble, notes) in enumerate(C):
  y = 120 + i * RH
  d.rounded_rectangle((8, y + 8, W - 8, y + RH - 8), 18, fill='white')
  d.text((PAD * 2, y + PAD + 4), f'{i + 1}. {name}', font=f(38, 6), fill=INK)
  d.text((PAD * 2, y + PAD + 64), '뒤 직원 얼굴: ' + ('가림' if face else '안 가림'), font=f(28, 6), fill=RED if face else GRN)
  d.text((PAD * 2, y + PAD + 104), '말풍선 겹침: ' + ('겹침' if bubble else '없음'), font=f(26), fill=RED if bubble else GRN)
  for k, t in enumerate(notes): d.text((PAD * 2, y + PAD + 150 + k * 32), t, font=f(22), fill=MUT)
  pc = Image.open(f'{src}/{gid}-pc-light.png').convert('RGB'); ph = Image.open(f'{src}/{gid}-phone-light.png').convert('RGB')
  x = PAD + LW + PAD
  img.paste(pc.crop(ZB).resize((ZW, ZH), Image.LANCZOS), (x, y + PAD)); x += ZW + PAD
  img.paste(pc.resize((PW, TH), Image.LANCZOS), (x, y + PAD)); x += PW + PAD
  img.paste(ph.crop((0, 0, 780, 1688)).resize((MW, TH), Image.LANCZOS), (x, y + PAD))
img.save(out)
print(img.size)
