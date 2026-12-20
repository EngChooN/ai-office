# 5번 바뀐 모습: 가상 휴대폰 '코드로 연결하기' 실패 사진 위에 안내 부분만 다시 그린다.
# 먼저 i05cap.sh 로 before-fail(-wifi)-<폭>.png 와 칸 위치(xml)를 만든다. 사용: python3 i05.py
import re
from PIL import Image, ImageDraw, ImageFont
D = '/Users/joonyoung/ai-office/docs/plans/competitor-analysis/mockups/phone/05-connect-by-place/'
FONT = '/System/Library/Fonts/AppleSDGothicNeo.ttc'
f = lambda s, b=False: ImageFont.truetype(FONT, round(s), index=6 if b else 0)
RED, INK, SUB, BLUE = (179, 38, 30), (28, 28, 30), (88, 90, 98), (11, 102, 214)
INTRO = 'PC 메뉴판 맨 아래 [휴대폰·PC 연결] → [휴대폰 연결]에서 QR이 나온 화면까지 가요. 거기서 ‘QR이 안 찍히나요?’를 펼치면 PC 주소와 코드 12자가 나와요.\nTailscale로 연결한다면 휴대폰의 Tailscale도 켜 두세요.'

def bounds(xml, w):
    out = []
    for m in re.finditer(r'<node [^>]*>', open(xml).read()):
        n = m.group(0)
        t = re.search(r'text="([^"]*)"', n).group(1); c = re.search(r'class="([^"]*)"', n).group(1)
        b = list(map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', n).group(1))))
        out.append((t, c, b))
    return out

def wrap(d, text, font, width):
    """낱말(띄어쓰기) 단위로 줄을 나눈다 — 한 낱말이 두 줄로 쪼개지지 않게."""
    lines = []
    for para in text.split('\n'):
        cur = ''
        for word in para.split(' '):
            t = (cur + ' ' + word).strip()
            if cur and d.textlength(t, font=font) > width: lines.append(cur); cur = word
            else: cur = t
        lines.append(cur)
    return lines

def make(w, src, xml, out, places):
    k = 3.0 if w == 360 else 3.375          # 화면 점 1개당 사진 점
    nodes = bounds(xml, w)
    intro = next(b for t, c, b in nodes if t.startswith('PC 메뉴판'))
    edits = [b for t, c, b in nodes if 'EditText' in c]
    L, R = intro[0], intro[2]
    im = Image.open(src).convert('RGB')
    bg = im.getpixel((L // 2, intro[1] + 4))
    fields = im.crop((0, edits[0][1] - round(6 * k), 1080, edits[-1][3] + 4))
    H = 4000
    c = Image.new('RGB', (1080, H), bg)
    c.paste(im.crop((0, 0, 1080, intro[1])), (0, 0))
    d = ImageDraw.Draw(c)
    y = intro[1]
    fo = f(14 * k)
    for ln in wrap(d, INTRO, fo, R - L): d.text((L, y), ln, font=fo, fill=SUB); y += round(20 * k)
    y += round(12 * k)
    c.paste(fields, (0, y)); y += fields.height + round(20 * k)
    # 실패 안내
    fo = f(17 * k, True)
    for ln in wrap(d, 'PC에 연결하지 못했어요', fo, R - L): d.text((L, y), ln, font=fo, fill=RED); y += round(24 * k)
    y += round(4 * k)
    fo = f(15 * k)
    for ln in wrap(d, 'PC에서 AI Office 앱이 열려 있는지 확인해 주세요. 입력한 주소와 코드는 그대로 있어요.', fo, R - L): d.text((L, y), ln, font=fo, fill=INK); y += round(22 * k)
    y += round(10 * k)
    for head, body in places:
        fb, fn = f(14 * k, True), f(14 * k)
        d.text((L, y), head, font=fb, fill=INK); y += round(20 * k)
        for ln in wrap(d, body, fn, R - L): d.text((L, y), ln, font=fn, fill=SUB); y += round(20 * k)
        y += round(8 * k)
    y += round(12 * k)
    bh = round(56 * k)
    d.rounded_rectangle([L, y, R, y + bh], radius=round(16 * k), fill=BLUE)
    fo = f(17 * k, True); t = '다시 시도'
    d.text(((1080 - d.textlength(t, font=fo)) / 2, y + (bh - 17 * k) / 2 - 4), t, font=fo, fill=(255, 255, 255))
    y += bh + round(16 * k)
    t = '돌아가기'; d.text(((1080 - d.textlength(t, font=fo)) / 2, y + round(14 * k)), t, font=fo, fill=BLUE)
    y += round(56 * k) + round(24 * k)
    # 한 화면(2400)에 다 안 들어가면 끝까지 내린 모습으로 자른다(위 상태 줄은 유지)
    top = im.crop((0, 0, 1080, 130)); nav = im.crop((0, 2300, 1080, 2400))
    if y + 100 <= 2400:
        c = c.crop((0, 0, 1080, 2400)); c.paste(nav, (0, 2300))
    else:
        c = c.crop((0, y + 100 - 2400, 1080, y + 100)); c.paste(top, (0, 0)); c.paste(nav, (0, 2300))
    c.save(D + out); print(out, '내용 끝', y, '(넘치면 끝까지 내린 모습)')

BOTH = [('같은 와이파이에서 쓴다면', '휴대폰과 PC가 같은 와이파이에 있는지'), ('밖에서 쓴다면', '휴대폰의 Tailscale이 켜져 있는지')]
WIFI = [('같은 와이파이에서 쓴다면', '휴대폰과 PC가 같은 와이파이에 있는지')]
TS = [('밖에서 Tailscale로 쓴다면', '휴대폰의 Tailscale이 켜져 있는지')]
for w in (360, 320):
    make(w, D + f'before-fail-{w}.png', f'/tmp/phone-mock/u-before-fail-{w}.xml', f'after-fail-{w}.png', TS)
    make(w, D + f'before-fail-wifi-{w}.png', f'/tmp/phone-mock/u-before-fail-wifi-{w}.xml', f'after-fail-wifi-{w}.png', WIFI)
    make(w, D + f'before-fail-{w}.png', f'/tmp/phone-mock/u-before-fail-{w}.xml', f'after-fail-unknown-{w}.png', BOTH)
