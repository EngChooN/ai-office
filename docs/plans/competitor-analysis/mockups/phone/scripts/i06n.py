# 6번 설정 바뀐 모습: 가상 휴대폰 설정(끝까지 내림) 사진에 '알림 받지 않는 시간'을 그려 넣는다.
# 바탕: before-settings(-old)-end-<폭>.png + 칸 위치 /tmp/phone-mock/u-<같은 이름>.xml (i06cap 순서는 README)
# 사용: python3 i06n.py
import re
from PIL import Image, ImageDraw, ImageFont
D = '/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/phone/06-phone-notify/'
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
f = lambda s, b=False: ImageFont.truetype(FONT, round(s), index=6 if b else 0)
BG = (249, 250, 251); LINE = (215, 219, 225); BLUE = (25, 103, 210); WHITE = (255, 255, 255)

def nodes(xml):
    out = {}
    for m in re.finditer(r'<node [^>]*>', open(xml).read()):
        n = m.group(0); t = re.search(r'text="([^"]*)"', n).group(1)
        if t: out.setdefault(t, list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n).group(1)))))
    return out

def wrap(d, text, font, w):
    out = []; cur = ''
    for word in text.split(' '):
        t = (cur + ' ' + word).strip()
        if cur and d.textlength(t, font=font) > w: out.append(cur); cur = word
        else: cur = t
    out.append(cur); return out

def make(base, xml, w, name, on=True, longdate=None):
    k = 3.0 if w == 360 else 3.375
    s = lambda v: round(v * k)
    src = Image.open(D + base).convert('RGB'); NN = nodes(xml); N = type('N', (), {'__getitem__': lambda self, k: next(v for t, v in NN.items() if t.startswith(k[:12]) or k.startswith(t))})()
    lab = N['연결된 PC']; tl = lab[0]; cl, cr = tl - s(16), 1080 - (tl - s(16))   # 글 왼쪽, 카드 왼·오른쪽 끝
    card_top = lab[1] - s(9); title = N['설정']; batt = N['배터리 최적화']
    body_end = batt[3] + s(14)
    parts = [src.crop((0, 0, 1080, title[3] + s(8))), Image.new('RGB', (1080, s(12)), BG)]
    # 연결된 PC ~ 배터리 최적화 (긴 날짜면 '연결됨 · 마지막 확인' 줄을 다시 그림)
    if longdate:
        st = N['연결됨 · 마지막 ']; top, bot = st[1] - s(2), st[3] + s(2)
        parts.append(src.crop((0, card_top, 1080, top)))
        green = min((src.getpixel((x, (st[1] + st[3]) // 2)) for x in range(st[0] + s(16), st[2])), key=sum)
        fo = f(13 * k)
        tmp = Image.new('RGB', (1080, s(80)), WHITE); d = ImageDraw.Draw(tmp)
        lines = wrap(d, longdate, fo, cr - s(16) - (tl + s(14)))
        h = s(18) * len(lines) + s(4)
        row = Image.new('RGB', (1080, h), WHITE); d = ImageDraw.Draw(row)
        row.paste(src.crop((0, top, cl + s(1), top + 1)).resize((cl + s(1), h)), (0, 0))
        row.paste(src.crop((cr - s(1), top, 1080, top + 1)).resize((1080 - cr + s(1), h)), (cr - s(1), 0))
        d.ellipse([tl, s(5), tl + s(8), s(13)], fill=green)
        for i, ln in enumerate(lines): d.text((tl + s(14), s(1) + i * s(18)), ln, font=fo, fill=green)
        parts.append(row)
        parts.append(src.crop((0, bot, 1080, body_end)))
    else:
        parts.append(src.crop((0, card_top, 1080, body_end)))
    # 알림 받지 않는 시간(새 칸)
    sec = Image.new('RGB', (1080, s(230)), WHITE); d = ImageDraw.Draw(sec)
    d.rectangle([0, 0, cl, s(230)], fill=BG); d.rectangle([cr, 0, 1080, s(230)], fill=BG)
    d.line([(cl, 0), (cl, s(230))], fill=LINE, width=3); d.line([(cr, 0), (cr, s(230))], fill=LINE, width=3)
    d.line([(tl, s(6)), (cr - s(16), s(6))], fill=(232, 234, 238), width=2)
    yy = s(18)
    d.text((tl, yy), '알림 받지 않는 시간', font=f(15 * k, True), fill=(28, 28, 30))
    sx, sy = cr - s(16) - s(44), yy - s(2)
    d.rounded_rectangle([sx, sy, sx + s(44), sy + s(26)], radius=s(13), fill=BLUE if on else (200, 203, 210))
    kx = sx + s(21) if on else sx + s(3)
    d.ellipse([kx, sy + s(3), kx + s(20), sy + s(23)], fill=WHITE)
    yy += s(30)
    for ln in wrap(d, '켜 두면 이 시간에는 알림 소리·진동을 내지 않아요. 쉬는 동안 온 일은 끝나는 시각에 한 번에 알려 드려요.', f(13 * k), cr - s(16) - tl):
        d.text((tl, yy), ln, font=f(13 * k), fill=(95, 99, 104)); yy += s(18)
    yy += s(8)
    gap = s(12); cw = (cr - s(16) - tl - gap) // 2; x = tl
    for lab2, v in (('시작', '22:00'), ('다음 날 종료', '08:00')):
        d.rounded_rectangle([x, yy, x + cw, yy + s(52)], radius=s(10), fill=(240, 242, 246) if on else (246, 247, 249), outline=LINE, width=2)
        d.text((x + s(12), yy + s(6)), lab2, font=f(12 * k), fill=(95, 99, 104) if on else (170, 172, 178))
        d.text((x + s(12), yy + s(22)), v, font=f(17 * k, True), fill=(28, 28, 30) if on else (170, 172, 178))
        x += cw + gap
    yy += s(52) + s(10)
    if not on: d.text((tl, yy), '스위치를 켜면 시간을 고를 수 있어요', font=f(13 * k), fill=(120, 124, 130)); yy += s(20)
    parts.append(sec.crop((0, 0, 1080, yy + s(4))))
    # 카드 아래 끝
    parts.append(src.crop((0, body_end, 1080, body_end + s(24))))
    H = sum(p.height for p in parts); c = Image.new('RGB', (1080, H), BG); y = 0
    for p in parts: c.paste(p, (0, y)); y += p.height
    c.save(D + name); print(name, c.size)

make('before-settings-end-320.png', '/tmp/phone-mock/u-before-settings-end-320.xml', 320, 'after-settings-320.png')
make('before-settings-end-320.png', '/tmp/phone-mock/u-before-settings-end-320.xml', 320, 'after-settings-off-320.png', on=False)
LONG = '연결됨 · 마지막 확인 12월 20일(일) 오후 1:52'
make('before-settings-old-end-320.png', '/tmp/phone-mock/u-before-settings-old-end-320.xml', 320, 'after-settings-longdate-320.png', longdate=LONG)
make('before-settings-old-end-360.png', '/tmp/phone-mock/u-before-settings-old-end-360.xml', 360, 'after-settings-longdate-360.png', longdate=LONG)
