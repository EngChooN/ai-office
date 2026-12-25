# 12-25 "2.0 나왔어요" 캐러셀 6장. 사용: python3 make-cards.py → cards/*.png, overview.png
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = Path(__file__).resolve().parent
TEASER = HERE.parent.parent / 'v2-teaser/shots'
ICON = HERE.parents[3] / 'app/build/icon.png'
W, H, M = 1080, 1350, 80
P, N, G, BG, WHITE = '#6041db', '#1B1930', '#55516e', '#FBFAFF', '#ffffff'
TINT, LAV = '#eeeaff', '#ddd5ff'
LANCZOS = Image.Resampling.LANCZOS


def font(size, weight=6):  # 6 굵게 · 4 조금 굵게 · 2 보통
    return ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', size, index=weight)


def text(x, y, t, size, color=N, weight=6, right=W - M, anchor='la'):
    """y는 글자 상자 위. 오른쪽 여백을 넘으면 멈춘다"""
    f = font(size, weight)
    box = d.textbbox((x, y), t, font=f, anchor=anchor)
    assert box[0] >= M - 4 and box[2] <= right and box[3] <= H - M + 4, (t, box)
    d.text((x, y), t, font=f, fill=color, anchor=anchor)
    return box


def new(bg):
    global A, d
    A = Image.new('RGB', (W, H), bg)
    d = ImageDraw.Draw(A)


def shadow(box, r, strength=38, blur=22, dy=12):
    global d
    m = Image.new('L', (W, H))
    ImageDraw.Draw(m).rounded_rectangle((box[0], box[1] + dy, box[2], box[3] + dy), r, strength)
    A.paste(Image.new('RGB', (W, H), '#2a1f6b'), (0, 0), m.filter(ImageFilter.GaussianBlur(blur)))
    d = ImageDraw.Draw(A)


def fill_round(box, r, fill):
    """가장자리가 매끈한 둥근 네모"""
    size = (box[2] - box[0], box[3] - box[1])
    A.paste(Image.new('RGB', size, fill), box[:2], mask_of(size, r))


def panel(box, r=48, fill=WHITE):
    shadow(box, r)
    fill_round(box, r, fill)


def mask_of(size, r):
    m = Image.new('L', (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] * 4 - 1, size[1] * 4 - 1), r * 4, 255)
    return m.resize(size, LANCZOS)


def badge(x, y, n, s=92):
    """①② — 글꼴 굵은 체에 원문자가 없어 동그라미를 직접 그린다"""
    b = Image.new('RGBA', (s * 4, s * 4))
    ImageDraw.Draw(b).ellipse((0, 0, s * 4 - 1, s * 4 - 1), P)
    b = b.resize((s, s), LANCZOS)
    A.paste(b, (x, y), b)
    d.text((x + s / 2, y + s / 2 + 2), n, font=font(54), fill=WHITE, anchor='mm')


def heading(title, sub):
    text(M, 78, title, 96)
    text(M, 204, sub, 48, P)


today = Image.open(TEASER / '01-v2-today-phone.png').convert('RGB')
excel = Image.open(TEASER / '05-v2-excel-phone.png').convert('RGB')
examples = Image.open(HERE / 'shots/04-v2-examples-phone.png').convert('RGB')
NOTE = '화면은 예시 회사 데이터예요'
cards = []

# 1 표지 — 폰 화면은 둘째 줄이 끝나는 구분선(y 1638)까지만 쓰고 카드 아래 끝에 붙인다
new(P)
text(M, 78, 'AI Office 2.0', 136, WHITE)
text(M, 232, '나왔어요', 136, WHITE)
text(M, 402, 'AI가 처음이어도 오늘 바로 시작하는 법', 52, LAV)
w = 580
s = today.crop((0, 0, 1170, 1638)).resize((w, round(1638 * w / 1170)), LANCZOS)
x, y = (W - w) // 2, H - s.height
shadow((x - 14, y - 14, x + w + 14, H + 100), 66, 120, 34)
fill_round((x - 14, y - 14, x + w + 14, H + 100), 66, N)
m = mask_of((w, s.height + 80), 52).crop((0, 0, w, s.height))
A.paste(s, (x, y), m)
cards.append(A)

# 2 준비물
new(BG)
text(M, 88, '준비물은 두 가지', 112)
panel((M, 290, W - M, 574))
badge(M + 48, 342, '1')
text(M + 176, 346, '컴퓨터', 74)
text(M + 176, 452, '(맥 M1 이후 또는 윈도우)', 54, G, 4, W - M - 40)
panel((M, 622, W - M, 1040))
badge(M + 48, 674, '2')
text(M + 176, 678, 'Claude 유료 요금제', 74, right=W - M - 30)
text(M + 176, 776, '(Pro 이상)', 54, G, 4)
text(M + 176, 902, '또는 ChatGPT 계정', 74, right=W - M - 40)
text(M, 1112, '코딩도, 따로 만드는 키도', 58, P)
text(M, 1190, '필요 없어요', 58, P)
cards.append(A)

# 3 무료
new(TINT)
text(M, 88, '앱은 무료예요', 132)
for k, cy in enumerate((1086, 1404, 1722, 2052)):  # 예시 회사 직원 얼굴 (오늘의 업무 화면에서)
    a = today.crop((96, cy - 48, 192, cy + 48)).resize((192, 192), Image.Resampling.NEAREST)
    A.paste(a, (M + round(k * (W - 2 * M - 192) / 3), 290), mask_of((192, 192), 96))
panel((M, 530, W - M, 930))
text(M + 52, 576, 'AI 직원은 내 Claude·ChatGPT', 56, right=W - M - 30)
text(M + 52, 650, '계정으로 일해요.', 56)
text(M + 52, 752, 'AI 사용량도', 56, P)
text(M + 52, 826, '그 계정에 잡혀요', 56, P)
fill_round((M, 974, W - M, 1270), 48, P)
text(M + 52, 1040, "'연습해 보기'는", 64, WHITE)
text(M + 52, 1136, 'AI 사용량이 들지 않아요', 64, WHITE, right=W - M - 30)
cards.append(A)

# 4 예시 — 화면의 예시 카드 네 장을 같은 자리 그대로 크게
new(TINT)
heading('뭘 시킬지 몰라도 돼요', '예시를 고르고 빈칸만 채워요')
k = (W - 2 * M) / (1122 - 48)
for l, t, r, b in ((48, 1068, 570, 1548), (600, 1068, 1122, 1548), (48, 1578, 570, 2130), (600, 1578, 1122, 2130)):
    a = examples.crop((l + 3, t + 3, r - 3, b - 3)).resize((round((r - l) * k), round((b - t) * k)), LANCZOS)
    x, y = round(M + (l - 48) * k), round(288 + (t - 1068) * k)
    shadow((x, y, x + a.width, y + a.height), 92)
    A.paste(a, (x, y), mask_of(a.size, 92))
text(W // 2, 1238, NOTE, 32, G, 4, anchor='ma')
cards.append(A)

# 5 파일 — 머리줄(파일 이름·내려받기)과 표를 따로 잘라 붙인다
new(BG)
heading('결과는 파일로 받아요', '엑셀·워드·파워포인트')
panel((M, 288, W - M, 1186))
name = excel.crop((205, 48, 722, 176))
A.paste(name, (M + 32, 322))
button = excel.crop((834, 213, 1137, 363)).resize((273, 135), LANCZOS)
A.paste(button, (W - M - 36 - 273, 319))
table = excel.crop((108, 774, 1062, 1521))
tw = W - 2 * M - 80
table = table.resize((tw, round(table.height * tw / table.width)), LANCZOS)
A.paste(table, (M + 40, 488))
text(W // 2, 1238, NOTE, 32, G, 4, anchor='ma')
cards.append(A)

# 6 마무리
new(P)
icon = Image.open(ICON).convert('RGBA').resize((300, 300), LANCZOS)
A.paste(icon, (M - 30, 66), icon)
text(M, 412, '지금', 128, WHITE)
text(M, 558, '받을 수 있어요', 128, WHITE)
text(M, 770, '맥(M1 이후) · 윈도우', 56, WHITE)
text(M, 856, '안드로이드 폰은 PC 앱에 연결해서 써요', 48, LAV)
fill_round((M, 990, W - M, 1140), 75, WHITE)
d.text((W / 2, 1066), '프로필 링크 → AI Office', font=font(64), fill=P, anchor='mm')
text(M, 1200, '@ai_office_hq', 48, WHITE)
cards.append(A)

(HERE / 'cards').mkdir(exist_ok=True)
sheet = Image.new('RGB', (3 * 540 + 4 * 24, 2 * 675 + 3 * 24), '#d9d7e2')
for i, c in enumerate(cards):
    assert c.size == (W, H)
    c.save(HERE / f'cards/{i + 1:02d}.png')
    sheet.paste(c.resize((540, 675), LANCZOS), (24 + i % 3 * 564, 24 + i // 3 * 699))
sheet.save(HERE / 'overview.png')
