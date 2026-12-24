# 앱 아이콘 심볼 시안 — 방 장면 대신 앱 그림 하나를 크게 (12-09 대표: "어울리는 심볼이 있으면 그걸로"). 시안 전용, 앱 코드 아님
# S1 데스크톱 비서(deskPet) 상반신 · S2 사무실 건물 외관(exterior-hq) · S3 직원+책상 한 세트(방 없이)
import sys, os
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app_icon import Scene, A, F
from app_icon2 import desk_seat, WOMAN_BROWN

APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../../app/src/renderer')
PET = APP + '/deskPet/sprites/'

def frame(layer_fn, bg, size=1024):
    """macOS 틀(824 둥근 사각, 모서리 185)에 그라데이션 배경 + layer_fn(824 캔버스)이 그린 그림. 틀 밖은 잘림"""
    out = Image.new('RGBA', (size, size))
    m = Image.new('L', (size, size)); ImageDraw.Draw(m).rounded_rectangle((100, 100, 924, 924), 185, fill=255)
    sh = Image.new('RGBA', (size, size), (0, 0, 0, 0)); sh.putalpha(m.filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 0.35))
    out.alpha_composite(sh, (0, 10))
    g = Image.new('RGBA', (824, 824)); gd = ImageDraw.Draw(g)
    for y in range(824):
        t = y / 824; gd.line([(0, y), (824, y)], fill=tuple(int(bg[0][i] * (1 - t) + bg[1][i] * t) for i in range(3)) + (255,))
    layer_fn(g)
    full = Image.new('RGBA', (size, size)); full.paste(g, (100, 100))
    out.paste(full, (0, 0), m)
    return out

def big(im, k): return im.resize((im.width * k, im.height * k), Image.NEAREST)

def s1(c):  # 비서 상반신 — 웃는 얼굴, 몸은 틀 아래로 빠져나감
    p = Image.open(PET + 'body-idle.png').convert('RGBA'); p.alpha_composite(Image.open(PET + 'face-happy.png').convert('RGBA'))
    b = big(p.crop((0, 0, 40, 66)), 14)  # 머리~가슴 (560x924) — 15배면 머리 양옆이 틀에 잘림
    c.alpha_composite(b, ((824 - b.width) // 2, 130))

def s2(c):  # 사무실 건물 — 유리 빌딩(레벨 5 본사)
    e = A('exterior-hq', 'hq-E5-1'); e = e.crop(e.getbbox())
    k = min(700 // e.width, 700 // e.height); b = big(e, k)
    c.alpha_composite(b, ((824 - b.width) // 2, (824 - b.height) // 2 + 10))

def s3(c):  # 직원+책상 한 세트 — 앱 자리 규칙(모니터 바로 뒤)
    s = Scene(None, None)
    desk_seat(s, 1.4, 1.6, 'x-desk-white-2', F('chair-mesh'), WOMAN_BROWN)
    art = s.render(); k = min(660 // art.width, 660 // art.height); b = big(art, k)
    c.alpha_composite(b, ((824 - b.width) // 2, (824 - b.height) // 2 + 20))

BG = {1: ((255, 214, 170), (240, 140, 120)), 2: ((168, 214, 255), (84, 130, 220)), 3: ((206, 196, 240), (120, 104, 190))}

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    icons = []
    for i, f in [(1, s1), (2, s2), (3, s3)]:
        ic = frame(f, BG[i]); ic.save(f'{out}/symbol-{i}.png'); icons.append(ic)
    sheet = Image.new('RGBA', (900, 450), (238, 238, 242, 255))
    for i, ic in enumerate(icons):
        sheet.alpha_composite(ic.resize((280, 280), Image.LANCZOS), (i * 300 + 10, 10)); x = i * 300 + 20
        for sz in (128, 64, 32, 16): sheet.alpha_composite(ic.resize((sz, sz), Image.LANCZOS), (x, 300 + (128 - sz) // 2)); x += sz + 10
    sheet.save(f'{out}/compare-symbol.png')
