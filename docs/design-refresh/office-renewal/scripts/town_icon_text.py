# 앱 아이콘 + "AI OFFICE" 글자 (12-09 대표: "사무실을 위로 올려 아래 공간 확보하고 텍스트")
# town_icon.py의 동네 조립을 그대로 쓰고, 자르는 가운데를 아래로 내려 탑을 위로 올린 뒤 픽셀 글자를 얹음. 시안 전용
import sys, os
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town_icon import town

# 5x7 픽셀 글자 (앱 픽셀 그림과 같은 각진 결)
FONT = {
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['111', '010', '010', '010', '010', '010', '111'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    ' ': ['00', '00', '00', '00', '00', '00', '00'],
}

def text_mask(s):
    """글자 1칸 = 1px 마스크 (글자 사이 1칸)"""
    w = sum(len(FONT[c][0]) for c in s) + len(s) - 1
    m = Image.new('L', (w, 7)); p = m.load(); x = 0
    for c in s:
        for y, row in enumerate(FONT[c]):
            for i, v in enumerate(row):
                if v == '1': p[x + i, y] = 255
        x += len(FONT[c][0]) + 1
    return m

def outline(m, r):
    """r칸 두께 테두리 마스크 (네모 팽창)"""
    o = Image.new('L', (m.width + 2 * r, m.height + 2 * r))
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            o.paste(255, (r + dx, r + dy), m)
    return o

def squircle(size, box=(100, 100, 924, 924), n=5.0, ss=4):
    """맥 아이콘의 이어지는 모서리(스쿼클) 근사: 초타원 |x|^n+|y|^n<=1, 4배로 그려 줄여 매끈하게"""
    x0, y0, x1, y1 = [v * ss for v in box]; S = size * ss
    cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2
    m = Image.new('L', (S, S)); d = ImageDraw.Draw(m); pts = []
    import math
    for t in range(720):
        a = 2 * math.pi * t / 720; c, s_ = math.cos(a), math.sin(a)
        pts.append((cx + rx * math.copysign(abs(c) ** (2 / n), c), cy + ry * math.copysign(abs(s_) ** (2 / n), s_)))
    d.polygon(pts, fill=255)
    return m.resize((size, size), Image.LANCZOS)

def render(cv, cx, foot, k, style, s='AI OFFICE', size=1024):
    """cx: 가로 가운데(원본 px), foot: 탑 아래 끝(원본 px), k: 확대 배수. 탑 아래 끝이 글자 띠 위 60px에 오게 자름"""
    tm = text_mask(s); u = 12                       # 글자 1칸 = 12px
    tw, th = tm.width * u, tm.height * u
    tx, ty = (824 - tw) // 2, 824 - 80 - th         # 틀 아래에서 80px 위
    left = cx * k - 412; top = foot * k - (ty - 44 - 60)
    a = cv.resize((cv.width * k, cv.height * k), Image.NEAREST).crop((left, top, left + 824, top + 824))
    if style == 'band':
        # 아래쪽 남색 띠 (위 가장자리 2칸은 밝은 선으로 마감)
        band_top = ty - 44
        d = ImageDraw.Draw(a)
        d.rectangle((0, band_top, 824, 824), fill=(28, 36, 64, 255))
        d.rectangle((0, band_top, 824, band_top + 5), fill=(92, 120, 180, 255))
        shadow = (10, 14, 28, 255)
    else:
        # 띠 없이 두꺼운 짙은 테두리만
        ol = outline(tm, 1).resize(((tm.width + 2) * u, (tm.height + 2) * u), Image.NEAREST)
        a.paste((22, 26, 44, 255), (tx - u, ty - u), ol)
        shadow = (22, 26, 44, 255)
    big = tm.resize((tw, th), Image.NEAREST)
    a.paste(shadow, (tx, ty + u // 2), big)          # 아래 그림자
    a.paste((255, 255, 255, 255), (tx, ty), big)
    if size is None: return a                       # 모서리 없는 원본 (Tahoe는 시스템이 모양을 씌움)
    # macOS 27 기본 앱 아이콘(계산기)의 알파를 그대로 씀: 몸통 824px 이어지는 모서리 + 시스템 그림자(검정, 최대 알파 약 45)
    sa = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../app-icon-renewal/macos27-icon-alpha.png'))
    cov = sa.point(lambda v: max(0, min(255, round((v - 45) * 255 / 210))))   # 몸통 덮임 정도 (가장자리 안티에일리어싱 유지)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0)); out.putalpha(sa)
    full = Image.new('RGBA', (size, size)); full.paste(a, (100, 100))
    out.paste(full, (0, 0), cov)
    return out

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    cv, (bx, by, hq) = town()
    bb = hq.getbbox(); cx = bx + hq.width // 2; foot = by + 67   # 탑 앞 모서리가 땅에 닿는 줄 (hq-E7-1 가운데 세로줄 회색 끝)
    for n, k in [('a', 7), ('b', 8)]:
        for style in ('band', 'outline'):
            render(cv, cx, foot, k, style).save(f'{out}/icon-town-text-{n}-{style}.png')
    # 확정안(8배·띠): 모서리 없는 원본 824 → 1024 꽉 채움, 스쿼클 미리보기
    render(cv, cx, foot, 8, 'band', size=None).resize((1024, 1024), Image.NEAREST).save(f'{out}/icon-town-text-source-1024.png')
