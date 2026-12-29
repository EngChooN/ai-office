# 매일 캐러셀 카드(1080×1350) 공통 조각. 색·글자 크기·여백은 style.md. 날마다 <월일>/make-cards.py가 불러 쓴다.
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DAILY = Path(__file__).resolve().parent
TEASER = DAILY.parent / 'v2-teaser/shots'
ICON = DAILY.parents[2] / 'app/build/icon.png'
STAFF = DAILY / '1225/shots/03-staff.png'  # 1225/make-staff.mts로 만든 직원 네 명 (한 칸 72×72)
W, H, M = 1080, 1350, 80
P, N, G, BG, WHITE, TINT, LAV = '#6041db', '#1B1930', '#55516e', '#FBFAFF', '#ffffff', '#eeeaff', '#ddd5ff'
LANCZOS = Image.Resampling.LANCZOS


def font(size, weight=6):  # 6 굵게 · 4 조금 굵게 · 2 보통
    return ImageFont.truetype('/System/Library/Fonts/AppleSDGothicNeo.ttc', size, index=weight)


def mask_of(size, r):
    m = Image.new('L', (size[0] * 4, size[1] * 4))
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size[0] * 4 - 1, size[1] * 4 - 1), r * 4, 255)
    return m.resize(size, LANCZOS)


class Card:
    def __init__(self, bg):
        self.im = Image.new('RGB', (W, H), bg)
        self.on_purple = bg == P

    def text(self, x, y, t, size, color=None, weight=6, right=W - M, anchor='la', gap=1.3):
        """y는 글자 상자 위. 줄바꿈은 \\n. 여백을 넘으면 멈춘다. 다음 줄이 올 y를 돌려준다"""
        d, f = ImageDraw.Draw(self.im), font(size, weight)
        for line in t.split('\n'):
            box = d.textbbox((x, y), line, font=f, anchor=anchor)
            assert box[0] >= M - 6 and box[2] <= right and box[3] <= H - M + 6, (line, box)
            d.text((x, y), line, font=f, fill=color or (WHITE if self.on_purple else N), anchor=anchor)
            y += round(size * gap)
        return y

    def panel(self, box, r=48, fill=WHITE):
        m = Image.new('L', (W, H))
        ImageDraw.Draw(m).rounded_rectangle((box[0], box[1] + 12, box[2], box[3] + 12), r, 110 if self.on_purple else 38)
        self.im.paste(Image.new('RGB', (W, H), '#2a1f6b'), (0, 0), m.filter(ImageFilter.GaussianBlur(24)))
        size = (box[2] - box[0], box[3] - box[1])
        self.im.paste(Image.new('RGB', size, fill), box[:2], mask_of(size, r))

    def shot(self, src, crop, y, x=M, width=W - 2 * M, r=48, pad=0):
        """앱 화면 일부(crop: x, y, w, h 픽셀)를 폭에 맞춰 크게 붙인다. 아래 끝 y를 돌려준다"""
        s = src.crop((crop[0], crop[1], crop[0] + crop[2], crop[1] + crop[3]))
        s = s.resize((width - 2 * pad, round(s.height * (width - 2 * pad) / s.width)), LANCZOS)
        whole = Image.new('RGB', (width, s.height + 2 * pad), s.getpixel((2, 2)) if not pad else WHITE)
        whole.paste(s, (pad, pad))
        box = (x, y, x + width, y + whole.height)
        self.panel(box, r)
        self.im.paste(whole, box[:2], mask_of(whole.size, r))
        return box[3]

    def note(self, t='화면은 예시 회사 데이터예요', y=1216):
        self.text(M, y, t, 42, LAV if self.on_purple else G, 4)

    def staff(self, k, x, y, scale=8):
        """직원 k(0~3)의 온몸 그림"""
        a = Image.open(STAFF).convert('RGBA').crop((k * 72, 0, k * 72 + 72, 72))
        a = a.crop(a.getbbox())
        a = a.resize((a.width * scale, a.height * scale), Image.Resampling.NEAREST)
        self.im.paste(a, (x, y - a.height), a)


def ending(title, sub=''):
    """마무리 카드: 아이콘 · 제목 · 받는 곳 · 조건"""
    c = Card(P)
    icon = Image.open(ICON).convert('RGBA').resize((280, 280), LANCZOS)
    c.im.paste(icon, (M - 28, 60), icon)
    y = c.text(M, 372, title, 108, gap=1.22)
    if sub:
        c.text(M, y + 20, sub, 50, LAV, 4)
    c.panel((M, 838, W - M, 1050), 56)
    c.text(M + 48, 868, '프로필 링크 →', 52, P)
    c.text(M + 48, 948, "'AI Office 무료 다운로드'", 60, P)
    c.text(M, 1104, '맥(M1 이후)·윈도우', 44, WHITE, 4)
    c.text(M, 1162, 'Claude 유료 요금제(Pro 이상) 또는 ChatGPT', 42, LAV, 4)
    c.text(M, 1216, '계정이 필요하고, AI 사용량은 그 계정에 잡혀요', 42, LAV, 4)
    return c


def save(cards, here):
    here = Path(here).resolve().parent
    (here / 'cards').mkdir(exist_ok=True)
    cols = 3 if len(cards) < 7 else 4
    sheet = Image.new('RGB', (cols * 564 + 24, -(-len(cards) // cols) * 699 + 24), '#d9d7e2')
    for i, c in enumerate(cards):
        c.im.save(here / f'cards/{i + 1:02d}.png')
        sheet.paste(c.im.resize((540, 675), LANCZOS), (24 + i % cols * 564, 24 + i // cols * 699))
    sheet.save(here / 'overview.png')
