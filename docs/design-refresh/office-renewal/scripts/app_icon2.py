# 앱 아이콘 6·7·8번 다시 조립 — 방·가구·직원 모두 앱 그림(assets = iso/office 원본, iso/pixellab 직원)만 씀 (시안 전용, 앱 코드 아님)
# 6~8번 첫 시안은 PixelLab으로 방을 새로 그려 앱 가구와 달랐다 (12-09 대표 지적). 구도만 이어받는다
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from app_icon import Scene, A, F, flip, icon
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../app-icon-renewal/ours'))
from staff import person  # 앱 composeFrame 그대로(머리·피부색 입히기 포함)

# 첫 6~8번 시안과 같은 직원 차림
WOMAN_BROWN = ('female', {'shoes': 'shoes-15', 'bottoms': 'bottoms-6', 'top': 'top-5', 'hair': 'hair-1'}, '#4a3426', '#f6d2b0')
MAN_BLACK = ('male', {'shoes': 'shoes-6', 'bottoms': 'bottoms-8', 'top': 'top-7', 'hair': 'hair-1'}, '#1e1e26', '#f0c49c')
WOMAN_RED = ('female', {'shoes': 'shoes-16', 'bottoms': 'bottoms-8', 'top': 'top-5', 'hair': 'hair-20'}, '#b04030', '#f8dcc0')
def sitter(who, d): g, parts, h, sk = who; return person(g, parts, 'sit', 6, d, h, sk)

W = lambda n: A('wall-mounted', n)

def room_n(wall, n):
    """벽지 모서리 96x96(2x2칸, 모서리 x=48·바닥 꼭짓점 y=56)을 n칸으로 — 모서리 기둥(40~56)·끝 마감(16~24, 72~80)은 그대로,
    벽 몸통 한 칸(왼 24~40, 오른 56~72)을 칸마다 반복(한 칸 갈 때 8px 내려감). 바닥 부분은 지우고 바닥 칸으로 다시 깐다"""
    c = A('wallpaper-corner', wall); p = c.load()
    for x in range(96):
        for y in range(96):
            if y >= 56 + abs(x + 0.5 - 48) / 2: p[x, y] = (0, 0, 0, 0)
    X = 16 * n + 16; r = Image.new('RGBA', (32 * n + 32, 64 + 16 * n))
    col = lambda x0, x1: c.crop((x0, 0, x1, 96))
    r.alpha_composite(col(40, 56), (X - 8, 0))
    for k in range(n - 1):
        r.alpha_composite(col(56, 72), (X + 8 + 16 * k, 8 * k))
        r.alpha_composite(col(24, 40), (X - 24 - 16 * k, 8 * k))
    r.alpha_composite(col(72, 80), (X + 16 * n - 8, 8 * (n - 2)))
    r.alpha_composite(col(16, 24), (X - 16 * n, 8 * (n - 2)))
    return r, X

class SceneN(Scene):
    """n x n칸 방. 칸 (gx,gy) 윗꼭짓점 = (OX+X+(gx-gy)*16, OY+56+(gx+gy)*8)"""
    def __init__(self, wall, floor, n=4):
        self.d = []; self.n = n
        room, self.X = room_n(wall, n)
        self.ox, self.oy = 16, 40
        self.cv = Image.new('RGBA', (room.width + 32, room.height + 80))
        self.cv.alpha_composite(room, (self.ox, self.oy))
        for gx in range(n):
            for gy in range(n):
                x, y = self.top(gx, gy)
                self.cv.alpha_composite(A('floor', floor), (x - 16, y - 8))
    def top(self, gx, gy): return self.ox + self.X + round((gx - gy) * 16), self.oy + 56 + round((gx + gy) * 8)
    def render(self):
        """그림과 초점(직원·책상 가운데, 잘라 낸 그림 좌표)을 함께 돌려줌"""
        for _, img, x, y in sorted(self.d, key=lambda t: t[0]):
            self.cv.alpha_composite(img, (x, y))
        b = self.cv.getbbox(); fs = getattr(self, 'focus', [])
        fx = sum(p[0] for p in fs) / len(fs) - b[0]; fy = sum(p[1] for p in fs) / len(fs) - b[1]
        return self.cv.crop(b), (round(fx), round(fy))

def desk_seat(s, gx, gy, desk, chair, who, d='SE', lift=4):
    """앱 자리 책상과 같은 배치 — 책상은 뒷면(모니터 뒤)이 화면 쪽, 직원은 책상 너머에서 화면 쪽을 보고 앉음. 책상이 직원 앞을 가린다.
    d='SE'(앉기 그림이 화면 왼쪽 아래를 봄): 책상·의자 반전 — 앱 r0과 같다. d='SW'(화면 오른쪽 아래를 봄): 반전 없이.
    의자 자리는 앱 seatNudgeOf 그대로: 책상 가운데에서 보는 방향 반대로 1칸(SEAT_BACK), 긴 변 쪽으로 0.125칸(SEAT_ALONG).
    화면으로 바꾸면 의자 밑점 = 책상 밑점 + (±14, −13) (책상 2×1칸: 가운데는 밑점보다 12px 위, 의자 밑점은 칸 가운데보다 8px 아래).
    직원은 의자보다 lift(앱 DESK_SIT_LIFT 4) + 6 위 — 직원을 옆으로 밀면 책상 끝 빈자리를 보게 된다 (12-09 대표 지적)"""
    f = flip if d == 'SE' else (lambda im: im)
    dk = f(F(desk)); b = dk.getbbox(); sx, sy = s.top(gx, gy)
    bx, by = sx, sy + 8  # 책상 밑점(화면)
    s.d.append((gx + gy + 0.3, dk, bx - (b[0] + b[2]) // 2, by - b[3]))
    cx, cy = bx + (14 if d == 'SE' else -14), by - 13
    s.focus = getattr(s, 'focus', []) + [((bx + cx) / 2, by - 24)]  # 아이콘 가운데로 둘 자리: 책상과 직원 사이, 모니터 높이
    for img, up, k in [(f(chair), 0, -0.2), (sitter(who, d), 6 + lift, -0.1)]:
        c = img.getbbox(); s.d.append((gx + gy - 1 + k, img, cx - (c[0] + c[2]) // 2, cy - c[3] - up))

def v6():  # 밝은 파란 방 — 뒤로 책장·창·시계, 갈색 책상에 긴 갈색 머리 정장 직원
    s = SceneN('wall-base-blue', 'floor-base-wood', 4)
    s.wall(W('window-R'), 'R', 0.7, 30); s.wall(W('hanging-clock-R'), 'R', 1.9, 38)
    s.obj(F('lv-tall-bookshelf'), 0, 1.4, key=0.5)
    s.obj(F('rug-persian'), 2.2, 2.9, key=-0.5)
    desk_seat(s, 1.9, 2.6, 'desk-walnut-back', F('chair-leather'), WOMAN_BROWN)
    s.obj(F('fig-tree'), 3.0, 0.5, key=3.0)
    return s.render()

def v7():  # 크림 벽 — 창·화이트보드·선반 화분, 흰 책상에 검은 머리 정장 남자 직원
    s = SceneN('wall-cream', 'floor-parquet', 4)
    s.wall(W('window-L'), 'L', 1.0, 30); s.wall(W('wall-shelf-L'), 'L', 2.5, 36); s.wall(W('wall-whiteboard-R'), 'R', 1.4, 30)
    desk_seat(s, 2.6, 1.9, 'x-desk-white-2', F('chair-mesh'), MAN_BLACK, d='SW')
    s.obj(F('monstera'), 3.3, 0.3, key=3.0)
    s.obj(F('fern'), 0.3, 0.3, key=0.1)
    return s.render()

def v8():  # 노을 벽·체크 바닥 — 두 직원이 나란히 각자 책상에서 일함
    s = SceneN('wall-sunset', 'floor-checker', 4)
    s.wall(W('window-L'), 'L', 1.6, 30); s.wall(W('hanging-clock-R'), 'R', 1.0, 36); s.wall(W('hanging-frame-R'), 'R', 2.6, 30)
    s.obj(F('lv-tall-bookshelf'), 0, 0.4, key=0.2)
    desk_seat(s, 1.1, 3.0, 'desk-walnut-back', F('chair-leather'), WOMAN_RED, d='SE')
    desk_seat(s, 3.0, 1.1, 'desk-executive-back', F('chair-leather'), MAN_BLACK, d='SW')
    s.obj(F('monstera'), 0.3, 2.0, key=1.5)
    return s.render()

NEAR = sorted(((dx, dy) for dx in range(-16, 17, 2) for dy in range(-16, 17, 2)), key=lambda p: p[0] ** 2 + p[1] ** 2)

def fill_icon(art, focus, size=1024):
    """배경색이 안 보이게 장면으로 둥근 틀(824, 모서리 185)을 꽉 채움 (12-09 대표 요청).
    focus(그림 좌표) 근처에서 둥근 틀 모양이 모두 불투명 픽셀에 들어가는 가장 큰 정사각형을 찾아 정수배로 키운다"""
    from PIL import ImageDraw, ImageFilter, ImageChops
    empty = art.getchannel('A').point(lambda v: 0 if v >= 200 else 255)  # 빈(반투명) 픽셀 = 255
    def fits(x, y, s):
        m = Image.new('L', (s, s)); ImageDraw.Draw(m).rounded_rectangle((0, 0, s - 1, s - 1), round(s * 185 / 824), fill=255)
        return ImageChops.multiply(m, empty.crop((x, y, x + s, y + s))).getbbox() is None
    best = None
    for s in range(min(art.size), 20, -1):
        for dx, dy in NEAR:  # 초점에서 가까운 자리부터
            x, y = focus[0] - s // 2 + dx, focus[1] - s // 2 + dy
            if x < 0 or y < 0 or x + s > art.width or y + s > art.height: continue
            if fits(x, y, s): best = (x, y, s); break
        if best: break
    x, y, s = best
    k = -(-824 // s); c = -(-824 // k)
    x += (s - c) // 2; y += (s - c) // 2
    big = art.crop((x, y, x + c, y + c)).resize((c * k, c * k), Image.NEAREST)
    o = (big.width - 824) // 2; big = big.crop((o, o, o + 824, o + 824))
    out = Image.new('RGBA', (size, size))
    m = Image.new('L', (size, size)); ImageDraw.Draw(m).rounded_rectangle((100, 100, 924, 924), 185, fill=255)
    sh = Image.new('RGBA', (size, size), (0, 0, 0, 0)); sh.putalpha(m.filter(ImageFilter.GaussianBlur(14)).point(lambda v: v * 0.35))
    out.alpha_composite(sh, (0, 10))
    layer = Image.new('RGBA', (size, size)); layer.paste(big, (100, 100))
    out.paste(layer, (0, 0), Image.composite(m, Image.new('L', (size, size)), layer.getchannel('A')))
    return out, (x, y, c, k)

BG = {'6': ((178, 216, 236), (96, 150, 196)), '7': ((206, 196, 232), (128, 112, 176)), '8': ((252, 196, 140), (214, 112, 82))}

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n, f in [('6', v6), ('7', v7), ('8', v8)]:
        art, focus = f(); art.save(f'{out}/art-{n}.png'); art.resize((art.width * 4, art.height * 4), Image.NEAREST).save(f'{out}/art-{n}-x4.png')
        ic, info = fill_icon(art, focus); ic.save(f'{out}/icon-{n}e.png'); print(n, art.size, info)
