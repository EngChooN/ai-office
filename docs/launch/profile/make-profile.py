# 인스타·스레드 프로필 사진: 2.0 앱 아이콘의 방(room) + 직원·말풍선(art) 층을 원형에 맞게 다시 잘라 1080 정사각으로 만든다.
# 점은 다시 그리지 않고 최근접으로 1.2배만 키운다(직원 1도트 15px → 18px). 사용: python3 make-profile.py
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[1] / 'design-refresh/app-icon-renewal/desk-staff/tool/out/final'
OUT, WIN = 1080, 900          # 결과 한 변 · 원본(1024)에서 보이는 창 한 변
CX, CY = 550, 476             # 창 가운데(원본 좌표)
BUBBLE = (655, 155, 860, 375)  # 말풍선(꼬리 포함)
HEAD = (385, 262, 665, 560)    # 머리+얼굴

room = Image.open(SRC / 'room-1024.png').convert('RGBA')
art = Image.open(SRC / 'art-1024.png').convert('RGBA')
x, y = CX - WIN // 2, CY - WIN // 2
assert 0 <= x and 0 <= y and x + WIN <= 1024 and y + WIN <= 1024, '창이 원본을 벗어남(빈 띠가 생김)'
alpha = np.array(art)[..., 3]


def margin(b):
    """원 가장자리까지 남는 거리(원본 px). 0보다 작으면 잘린다"""
    ys, xs = np.nonzero(alpha[b[1]:b[3], b[0]:b[2]])
    dx, dy = np.abs(xs + b[0] + .5 - CX) + .5, np.abs(ys + b[1] + .5 - CY) + .5
    return WIN / 2 - np.hypot(dx, dy).max()


for name, b in (('말풍선', BUBBLE), ('머리·얼굴', HEAD)):
    m = margin(b)
    assert m > 0, f'{name}이 원 밖으로 {-m:.1f}px 나감'
    print(f'{name}: 원 안, 여유 {m * OUT / WIN:.1f}px (1080 기준)')

img = Image.alpha_composite(room, art).crop((x, y, x + WIN, y + WIN)).resize((OUT, OUT), Image.Resampling.NEAREST)
assert img.getextrema()[3] == (255, 255)
img = img.convert('RGB')
img.save(HERE / 'profile-2.0.png')

# 원형 미리보기: 큰 것 + 110px + 40px (밝은 바탕·어두운 바탕)
sheet = Image.new('RGB', (1080, 860), 'white')
ImageDraw.Draw(sheet).rectangle((900, 0, 1080, 860), fill='#101010')
def circle(s, px, py):
    m = Image.new('L', (s * 4, s * 4)); ImageDraw.Draw(m).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    sheet.paste(img.resize((s, s), Image.Resampling.LANCZOS), (px, py), m.resize((s, s), Image.Resampling.LANCZOS))
circle(680, 20, 90)
for px in (745, 935):
    circle(110, px, 250); circle(40, px + 35, 420)
sheet.save(HERE / 'preview-circle.png')
