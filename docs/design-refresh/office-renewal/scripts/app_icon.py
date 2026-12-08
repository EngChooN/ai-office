# 앱 아이콘 시안 — 리뉴얼 그림(벽지 모서리·가구·새 직원)을 조합 (시안 전용, 앱 코드 아님)
# 벽지 모서리 96x96(방 2x2칸)의 벽을 한 칸씩 늘려 3x3칸 방으로. 칸 (gx,gy) 윗꼭짓점 = (64+(gx-gy)*16, 56+(gx+gy)*8)
import sys, os
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pl_person import pl_person

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A = lambda d, n: Image.open(f'{R}/assets/{d}/{n}.png').convert('RGBA')
F = lambda n: A('furniture', n)
OX, OY = 16, 24  # 작업 캔버스 안에서 방 위치

def flip(im): return im.transpose(Image.FLIP_LEFT_RIGHT)

def room3(wall):
    """모서리 기둥·가장자리는 그대로 두고 벽 몸통 칸만 끼워 넣어 늘림 (세로 줄 하나 = 기울기 1/2)"""
    c = A('wallpaper-corner', wall); r = Image.new('RGBA', (128, 112))
    col = lambda x0, x1: c.crop((x0, 0, x1, 96))
    r.paste(c, (16, 0))
    for (x0, x1), x, dy in [((16, 42), 16, 8), ((18, 34), 42, -4), ((56, 72), 86, 7), ((70, 80), 102, 8)]:
        r.paste(col(x0, x1), (x, dy))
    return r

class Scene:
    def __init__(self, wall='wall-cream', floor='floor-base-wood'):
        self.d = []
        self.cv = Image.new('RGBA', (180, 170))
        if wall: self.cv.alpha_composite(room3(wall), (OX, OY))
        for gx in range(3 if floor else 0):
            for gy in range(3):
                x, y = self.top(gx, gy)
                self.cv.alpha_composite(A('floor', floor), (x - 16, y - 8))
    def top(self, gx, gy): return OX + 64 + round((gx - gy) * 16), OY + 56 + round((gx + gy) * 8)
    def obj(self, img, gx, gy, key=None, dx=0, dy=0):
        b = img.getbbox(); sx, sy = self.top(gx, gy)
        self.d.append((key if key is not None else gx + gy, img, sx - (b[0] + b[2]) // 2 + dx, sy + 8 - b[3] + dy))
    def wall(self, img, side, k, lift=28):
        """side 'R' = 오른쪽 뒤 벽 칸 k, 'L' = 왼쪽 뒤 벽 칸 k"""
        sx, sy = self.top(k, 0) if side == 'R' else self.top(0, k)
        mx, my = (sx + 8, sy + 4) if side == 'R' else (sx - 8, sy + 4)
        b = img.getbbox()
        self.d.append((-40 + k, img, mx - (b[0] + b[2]) // 2, my - lift - (b[1] + b[3]) // 2))
    def render(self):
        for _, img, x, y in sorted(self.d, key=lambda t: t[0]):
            self.cv.alpha_composite(img, (x, y))
        return self.cv.crop(self.cv.getbbox())

def sitter(g, dir, **look): return pl_person(g, 'sit', dir, 6, **look)

import colorsys
def tint(im, hue=None, sat=1.0, val=1.0):
    """주황 뒷모습 의자 색만 바꾸기 (시안용) — 채도 있는 칸만 색상 교체"""
    im = im.copy(); p = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = p[x, y]
            if not a: continue
            h, sa, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if sa < 0.35: continue
            h = hue if hue is not None else h
            r, g, b = colorsys.hsv_to_rgb(h, min(1, sa * sat), min(1, v * val))
            p[x, y] = (int(r * 255), int(g * 255), int(b * 255), a)
    return im

BACK_CHAIR = lambda: flip(F('x-chair-back'))  # 뒷모습 의자(원래 북서향) → 뒤집어 북동향

def back_seat(s, gx, gy, person, chair=None, dx=0, dy=0, lift=0):
    """뒷모습: 책상(정면이 남서) 앞 gy+1 칸. 직원 → 의자 등받이 순으로 겹침"""
    s.obj(person, gx, gy, dx=dx, dy=dy - 6 - lift, key=gx + gy + 0.1)
    s.obj(chair or BACK_CHAIR(), gx, gy, dx=dx, dy=dy, key=gx + gy + 0.2)

def front_seat(s, gx, gy, chair, person, dx=0, dy=0, lift=0):
    """앞모습: 의자 → 직원 → (책상은 직원 앞 칸, 따로 그림)"""
    s.obj(chair, gx, gy, dx=dx, dy=dy - lift, key=gx + gy - 0.2)
    s.obj(person, gx, gy, dx=dx, dy=dy - 6 - lift, key=gx + gy - 0.1)

def v1():  # 뒷모습으로 모니터 보며 일하기 — 지금 아이콘 구도 그대로
    s = Scene('wall-cream', 'floor-base-wood')
    s.wall(A('wall-mounted', 'window-L'), 'L', 1, 30); s.wall(A('wall-mounted', 'hanging-clock-R'), 'R', 1, 32)
    s.obj(F('desk-white'), 1.2, 0.2)
    back_seat(s, 1.2, 1.2, sitter('female', 'NE', top=2, hair=1), dx=DX['v1'][0], dy=DX['v1'][1], lift=DX['v1'][2])
    s.obj(F('monstera'), 0, 1.8, dx=-2)
    return s.render()

def v2():  # 앞모습 — 홀로그램 책상(정면 남서) 뒤에서 남서쪽을 보고 앉기
    s = Scene('wall-navy', 'floor-bluecarpet')
    s.wall(A('wall-mounted', 'hanging-frame-L'), 'L', 1, 30)
    front_seat(s, 1.3, 0.0, flip(F('chair-mesh')), sitter('male', 'SW', top=1, hair=0), dx=DX['v2'][0], dy=DX['v2'][1], lift=DX['v2'][2])
    s.obj(F('desk-hologram'), 1.3, 1.0, key=3)
    s.obj(F('holo-globe'), 0, 2.0, dx=-2)
    return s.render()

def v3():  # 직원 옆에 로봇 비서(AI)
    s = Scene('wall-base-blue', 'floor-base-wood')
    s.wall(A('wall-mounted', 'hanging-frame-L'), 'L', 1, 30)
    s.obj(F('desk-pastel'), 1.0, 0.2)
    back_seat(s, 1.0, 1.2, sitter('female', 'NE', top=0, hair=3), tint(BACK_CHAIR(), hue=0.93, sat=0.45, val=1.1), dx=DX['v3'][0], dy=DX['v3'][1], lift=DX['v3'][2])
    s.obj(F('robot'), 2.2, 1.4, dy=2)
    s.obj(F('ai-core'), 0, 0.4, dx=-2, key=0.2)
    return s.render()

def v4():  # 야근 네온 — 게이밍 책상 + AI 서버
    s = Scene('wall-galaxy', 'floor-checker')
    s.wall(A('wall-mounted', 'wall-tv-L'), 'L', 1, 30)
    s.obj(F('desk-gaming'), 1.2, 0.2)
    back_seat(s, 1.2, 1.2, sitter('male', 'NE', top=3, hair=2), tint(BACK_CHAIR(), hue=0.0, sat=1.1, val=0.8), dx=DX['v4'][0], dy=DX['v4'][1], lift=DX['v4'][2])
    s.obj(F('ai-core'), 0, 0.2, key=0.1)
    s.obj(F('lava-lamp'), 2.3, 1.3)
    return s.render()

def v5():  # 방 없이 크게 — 앞모습. 책상을 뒤집어 정면이 남동, 직원은 북서 칸에서 남동을 봄
    s = Scene(None, None)               # (parts/desk-white-back = desk-white 뒤집고 화면·키보드 지움 → 모니터 뒷면)
    front_seat(s, 0.4, 1.4, F('chair-ergo'), sitter('female', 'SE', top=4, hair=3), dx=DX['v5'][0], dy=DX['v5'][1], lift=DX['v5'][2])
    s.obj(Image.open(f'{R}/app-icon/parts/desk-white-back.png').convert('RGBA'), 1.4, 1.4, key=3)
    s.obj(F('mini-desk-plant'), 1.0, 2.0, dy=-15, key=4)
    return s.render()

DX = {'v1': (0, 0, 8), 'v2': (-8, -4, 14), 'v3': (0, 0, 8), 'v4': (0, 0, 8), 'v5': (0, 0, 12)}  # (좌우, 상하, 직원 들어올림)

BG = {1: ((196, 186, 226), (112, 110, 160)), 2: ((70, 92, 150), (22, 30, 62)), 3: ((160, 210, 230), (70, 120, 170)),
      4: ((90, 60, 140), (20, 14, 40)), 5: ((250, 214, 160), (220, 130, 90))}

def icon(art, bg, size=1024):
    """macOS 아이콘 틀: 824 둥근 사각(모서리 185) + 그림자, 그림은 정수배 확대"""
    out = Image.new('RGBA', (size, size))
    m = Image.new('L', (size, size)); ImageDraw.Draw(m).rounded_rectangle((100, 100, 924, 924), 185, fill=255)
    sh = Image.new('RGBA', (size, size), (0, 0, 0, 0)); sh.putalpha(m.filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 0.35))
    out.alpha_composite(sh, (0, 10))
    g = Image.new('RGBA', (size, size))
    gd = ImageDraw.Draw(g)
    for y in range(size):
        t = y / size; c = tuple(int(bg[0][i] * (1 - t) + bg[1][i] * t) for i in range(3))
        gd.line([(0, y), (size, y)], fill=c + (255,))
    out.paste(g, (0, 0), m)
    k = max(1, min(640 // art.width, 640 // art.height))
    a = art.resize((art.width * k, art.height * k), Image.NEAREST)
    out.alpha_composite(a, ((size - a.width) // 2, (size - a.height) // 2 + 8))
    return out

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    icons = []
    for i, f in enumerate([v1, v2, v3, v4, v5], 1):
        ic = icon(f(), BG[i]); ic.save(f'{out}/icon-{i}.png'); icons.append(ic)
    # 비교표: 큰 그림 + 실제 크기(128·64·32·16)
    W = 300; sheet = Image.new('RGBA', (W * 5, 300 + 150), (238, 238, 242, 255))
    for i, ic in enumerate(icons):
        sheet.alpha_composite(ic.resize((280, 280), Image.LANCZOS), (i * W + 10, 10))
        x = i * W + 20
        for s in (128, 64, 32, 16):
            sheet.alpha_composite(ic.resize((s, s), Image.LANCZOS), (x, 300 + (128 - s) // 2)); x += s + 10
    sheet.save(f'{out}/compare.png')
