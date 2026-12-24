# 앱 아이콘 시안 합성 (정리드 2026-12-19)
# 쓰는 법: python3 compose.py  (이 폴더에서) → ../icon-*.png, ../compare*.png
# 그림 자산은 out/의 1배 원본(export-seat.mts·export-room 도구가 앱 코드로 뽑음)만 쓰고, 키울 땐 NEAREST 정수 배율만.
# 새로 그리는 것: 바탕 그라데이션·불빛·그림자·어둡게 덮기만.
import json, math, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
DST = os.path.dirname(HERE)
ROOT = os.path.abspath(os.path.join(HERE, '../../../../..'))
S = 1024
B0, B1 = 100, 924  # 몸통(지금 아이콘과 같음)

def load(name):
    return Image.open(os.path.join(OUT, name)).convert('RGBA')

def up(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)

def hexc(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

def vgrad(stops, y0=B0, y1=B1):
    """세로 그라데이션 1024 판 (stops: [(t, '#hex')])"""
    im = Image.new('RGBA', (S, S))
    px = im.load()
    for y in range(S):
        t = min(1, max(0, (y - y0) / (y1 - y0)))
        for i in range(len(stops) - 1):
            if stops[i][0] <= t <= stops[i + 1][0]:
                a, b = stops[i], stops[i + 1]
                u = (t - a[0]) / (b[0] - a[0] or 1)
                ca, cb = hexc(a[1]), hexc(b[1])
                c = tuple(round(ca[j] + (cb[j] - ca[j]) * u) for j in range(3)) + (255,)
                break
        for x in range(S):
            px[x, y] = c
    return im

def glow(color, box, blur, alpha=255):
    """부드러운 빛·그림자 (타원)"""
    lay = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(lay).ellipse(box, fill=hexc(color, alpha))
    return lay.filter(ImageFilter.GaussianBlur(blur))

# 지금 아이콘(app/build/icon.png)과 같은 마스크·그림자: macOS 27 아이콘 알파에서 (town_icon_text.py와 같은 식, 차이 0)
SA = Image.open(os.path.join(DST, '..', 'macos27-icon-alpha.png')).convert('L')
COV = SA.point(lambda v: max(0, min(255, round((v - 45) * 255 / 210))))

def finish(body):
    """몸통 그림 → 둥근 사각 아이콘"""
    icon = Image.new('RGBA', (S, S), (0, 0, 0, 0)); icon.putalpha(SA)
    icon.paste(body, (0, 0), COV)
    return icon

def paste(base, im, x, y):
    base.alpha_composite(im, (int(x), int(y)))

META = json.load(open(os.path.join(OUT, 'seat-meta.json')))
EMOTE = 'emote-idea.png'  # ① 전구, ⑤ 체크 (말풍선 13종 중 '일하는 중' 느낌)
EMOTE5 = 'emote-done.png'

def seat(name):
    return load(name + '.png'), META[name]

# ① 내 자리 — 흰 책상 묶음 통째, 크림 바탕, 말풍선
def icon1():
    unit, m = seat('seat-x-desk-white-2-chair-mesh')
    k = 11
    body = vgrad([(0, '#f6ecdc'), (1, '#f1d9c0')])
    u = up(unit, k)
    x = (S - u.width) // 2 - 50; y = (S - u.height) // 2 + 10
    body = Image.alpha_composite(body, glow('#8a6a4a', (x + 40, y + u.height - 150, x + u.width - 10, y + u.height + 30), 22, 90))
    paste(body, u, x, y)
    if os.path.exists(os.path.join(OUT, EMOTE)):
        e = up(load(EMOTE), k)
        hb = m['headBox']
        paste(body, e, min(B1 - e.width - 40, x + (hb['x'] + hb['w']) * k - 10), max(B0 + 40, y + hb['y'] * k - e.height + 20))
    return finish(body)

# ② 모니터 너머 — 머리·모니터·상판 윗부분 클로즈업, 청회색 + 하늘색 불빛
def closeup(name, k, crop, bg, lights, fx=None):
    unit, m = seat(name)
    c = unit.crop(crop)
    u = up(c, k)
    body = bg.copy()
    x = (S - u.width) // 2; y = B1 - u.height + 2  # 아래는 몸통 끝에서 잘림
    mb = m['monitorBox']
    for col, a, r in lights:  # 모니터 양옆 불빛
        cx = x + (mb['x'] - crop[0] + mb['w'] / 2) * k; cy = y + (mb['y'] - crop[1] + mb['h'] / 2) * k
        body = Image.alpha_composite(body, glow(col, (cx - r, cy - r, cx + r, cy + r), r // 2, a))
    paste(body, u, x, y)
    if fx: body = fx(body, x, y, m, crop, k)
    return finish(body), (x, y, m, crop, k)

def icon2():
    im, _ = closeup('seat-desk-walnut-back-chair-mesh', 17, (8, 0, 54, 42),
                    vgrad([(0, '#e6ecf2'), (1, '#d3dce6')]), [('#bfeaff', 230, 260)])
    return im

# ⑤ 1.0 계승 — 주황 그라데이션 + 말풍선 + 밝은 나무 책상(상판이 아래 1/3)
ICON5_BG = [(0, '#f29a6c'), (0.5, '#de7e54'), (1, '#b5532f')]
ICON5_GLOW = ('#ffe2c4', 120)

# bg·glow만 바꾸면 바탕색 시안(bg_variants.py). 기본값이면 원래 ⑤안과 같음.
def icon5(text=False, bg=ICON5_BG, glow_c=ICON5_GLOW):
    unit, m = seat('seat-desk-bamboo-back-chair-wood')
    k = 15
    crop = (6, 0, 55, 44)
    u = up(unit.crop(crop), k)
    body = vgrad(bg)
    x = (S - u.width) // 2 - 70; y = B1 - u.height + 2
    if text: y -= 120
    mb = m['monitorBox']
    cx = x + (mb['x'] - crop[0] + mb['w'] / 2) * k; cy = y + (mb['y'] - crop[1] + mb['h'] / 2) * k
    body = Image.alpha_composite(body, glow(glow_c[0], (cx - 240, cy - 240, cx + 240, cy + 240), 110, glow_c[1]))
    paste(body, u, x, y)
    if os.path.exists(os.path.join(OUT, EMOTE5)):
        e = up(load(EMOTE5), k)
        paste(body, e, B1 - e.width - 70, B0 + 60)
    if text:
        d = ImageDraw.Draw(body)
        d.rectangle((0, B1 - 150, S, S), fill=hexc('#2a2230'))
        txt = Image.open(os.path.join(OUT, 'text-ai-office.png')).convert('RGBA') if os.path.exists(os.path.join(OUT, 'text-ai-office.png')) else None
        if txt: paste(body, txt, (S - txt.width) // 2, B1 - 75 - txt.height // 2)
    return finish(body)

# ④ 야근 — 게이밍 책상, 남색 바탕, 어둡게 덮고 모니터·얼굴만 밝게 + 스탠드
def icon4():
    unit, m = seat('seat-desk-gaming-back-chair-gaming')
    k = 9
    body = vgrad([(0, '#1b2233'), (1, '#0f1420')])
    u = up(unit, k)
    lamp = up(load('floor-lamp.png'), k)
    x = B1 - u.width - 50; y = (S - u.height) // 2 + 30
    lx = B0 + 50; ly = y + u.height - lamp.height - 10
    # 스탠드 불빛, 모니터 불빛
    body = Image.alpha_composite(body, glow('#ffd98a', (lx - 80, ly - 80, lx + lamp.width + 80, ly + 260), 90, 110))
    mb = m['monitorBox']; hb = m['headBox']
    mcx = x + (mb['x'] + mb['w'] / 2) * k; mcy = y + (mb['y'] + mb['h'] / 2) * k
    body = Image.alpha_composite(body, glow('#8fd8ff', (mcx - 300, mcy - 260, mcx + 300, mcy + 260), 120, 150))
    # 그림 층: 남색 곱하기 + 불빛 닿는 곳만 원래 밝기
    art = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    paste(art, lamp, lx, ly); paste(art, u, x, y)
    dark = Image.new('RGBA', (S, S), hexc('#6a7cae'))
    shaded = ImageChops.multiply(art, dark); shaded.putalpha(art.getchannel('A'))
    lit = Image.new('L', (S, S), 0); d = ImageDraw.Draw(lit)
    hcx = x + (hb['x'] + hb['w'] / 2) * k; hcy = y + (hb['y'] + hb['h'] / 2) * k
    d.ellipse((hcx - 170, hcy - 150, hcx + 170, hcy + 190), fill=255)
    d.ellipse((mcx - 220, mcy - 170, mcx + 220, mcy + 170), fill=230)
    d.ellipse((lx - 20, ly - 20, lx + lamp.width + 20, ly + 200), fill=255)
    lit = lit.filter(ImageFilter.GaussianBlur(60))
    mixed = Image.composite(art, shaded, lit)
    body = Image.alpha_composite(body, mixed)
    return finish(body)

# ③ 사무실 한 칸 — room-3x3 + 가운데 칸에 흰 책상 묶음
def icon3():
    rp = os.path.join(OUT, 'room-3x3.png')
    if not os.path.exists(rp): return None
    room = load('room-3x3.png'); rm = json.load(open(os.path.join(OUT, 'room-meta.json')))
    unit, m = seat('seat-x-desk-white-2-chair-mesh')
    # 책상 바닥 기준점(묶음 안 (24,68)) → 방 가운데 칸 앞쪽 (44,92): 의자 (1,0)·책상 2×1 앞줄
    full = room.copy(); full.alpha_composite(unit, (44 - 24, 92 - 68))
    k = max(1, min((B1 - B0 - 60) // full.width, (B1 - B0 - 60) // full.height))
    u = up(full, k)
    body = vgrad([(0, '#eef5fa'), (1, '#dceaf4')])
    x = (S - u.width) // 2; y = (S - u.height) // 2 + 20
    body = Image.alpha_composite(body, glow('#7f9bb3', (x + 60, y + u.height - 120, x + u.width - 60, y + u.height + 40), 30, 90))
    paste(body, u, x, y)
    return finish(body), k

ICONS = [('icon-1-myseat', '① 내 자리'), ('icon-2-closeup', '② 모니터 너머'), ('icon-3-room', '③ 사무실 한 칸'),
         ('icon-4-night', '④ 야근'), ('icon-5-legacy', '⑤ 1.0 계승')]

def build():
    made = {}
    made['icon-1-myseat'] = icon1()
    made['icon-2-closeup'] = icon2()
    r3 = icon3()
    if r3: made['icon-3-room'] = r3[0]; print('③ 배율', r3[1])
    made['icon-4-night'] = icon4()
    made['icon-5-legacy'] = icon5()
    if os.path.exists(os.path.join(OUT, 'text-ai-office.png')): made['icon-5-legacy-text'] = icon5(True)
    for k, im in made.items(): im.save(os.path.join(DST, k + '.png'))
    return made

FONT = None
def label(d, xy, s, fill):
    global FONT
    from PIL import ImageFont
    if FONT is None:
        for f in ['/System/Library/Fonts/AppleSDGothicNeo.ttc', '/System/Library/Fonts/Supplemental/AppleGothic.ttf']:
            if os.path.exists(f): FONT = ImageFont.truetype(f, 26); break
    d.text(xy, s, fill=fill, font=FONT)

def compare(made):
    keys = [k for k, _ in ICONS if k in made] + (['icon-5-legacy-text'] if 'icon-5-legacy-text' in made else [])
    names = dict(ICONS); names['icon-5-legacy-text'] = '⑤ 글자 변형'
    sizes = [256, 128, 64, 32]
    colw = sum(sizes) + 40 * len(sizes) + 260
    rowh = 300
    W = colw * 2; H = rowh * len(keys) + 80
    sheet = Image.new('RGBA', (W, H), hexc('#ffffff'))
    d = ImageDraw.Draw(sheet)
    for side, bg, fg in [(0, '#f2f2f4', '#1c1c1e'), (1, '#1c1c1e', '#f2f2f4')]:
        ox = side * colw
        d.rectangle((ox, 0, ox + colw, H), fill=hexc(bg))
        label(d, (ox + 30, 24), '밝은 바탕' if side == 0 else '어두운 바탕', hexc(fg))
        for r, key in enumerate(keys):
            y0 = 80 + r * rowh
            label(d, (ox + 30, y0 + 120), names[key], hexc(fg))
            x = ox + 240
            for s in sizes:
                sm = made[key].resize((s, s), Image.LANCZOS)
                sheet.alpha_composite(sm, (x, y0 + (256 - s) // 2))
                label(d, (x, y0 + 262), f'{s}', hexc(fg))
                x += s + 40
    sheet.save(os.path.join(DST, 'compare.png'))
    # 실제 크기(1배) 32·16 줄 + 2배 확대 보기 — 독 아이콘 크기 체감용
    cur = Image.open(os.path.join(ROOT, 'app/build/icon.png')).convert('RGBA')
    old = Image.open(os.path.join(ROOT, 'docs/icon-drafts/icon-desk.png')).convert('RGBA')
    allk = [('지금 아이콘', cur), ('1.0', old)] + [(names[k], made[k]) for k in keys]
    W2 = 40 + len(allk) * 240; H2 = 2 * 330
    cmp2 = Image.new('RGBA', (W2, H2), hexc('#f2f2f4'))
    d2 = ImageDraw.Draw(cmp2)
    d2.rectangle((0, 330, W2, H2), fill=hexc('#1c1c1e'))
    for i, (n, im) in enumerate(allk):
        x = 40 + i * 240
        for row, fg in [(0, '#1c1c1e'), (1, '#f2f2f4')]:
            y = row * 330 + 20
            cmp2.alpha_composite(im.resize((180, 180), Image.LANCZOS), (x, y))
            cmp2.alpha_composite(im.resize((64, 64), Image.LANCZOS), (x, y + 200))
            cmp2.alpha_composite(im.resize((32, 32), Image.LANCZOS), (x + 80, y + 216))
            cmp2.alpha_composite(im.resize((16, 16), Image.LANCZOS), (x + 130, y + 224))
            label(d2, (x, y + 275), n, hexc(fg))
    cmp2.save(os.path.join(DST, 'compare-with-current.png'))

if __name__ == '__main__':
    compare(build())
    print('ok')
