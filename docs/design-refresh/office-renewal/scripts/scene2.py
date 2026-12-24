# 견본 2차 장면: 10x8 칸 — 업무 자리 2줄·칸막이·회의 탁자·휴게 코너·벽 소품
import sys, os
from PIL import ImageOps
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose as C
from style_ref import person, pal
from scene1 import on_wall, A, B, G
P = pal('#1e1e26', '#3a3a48', '#d8a880', '#e8c35a', '#c09a3c', '#4a3f3a')
mir = ImageOps.mirror
F, Wl = C.furn, C.wall

def seat(gx, gy, who, hair, key):
    C.obj(F(1), gx, gy, dx=-10, dy=-2)
    C.obj(person(5, 1, hair, 4, who), gx, gy, key=key, dx=-10, dy=-8)

items = [
    lambda: on_wall(Wl(1), 'N', 2), lambda: on_wall(Wl(1), 'N', 4), lambda: on_wall(Wl(7), 'N', 6),
    lambda: on_wall(Wl(14), 'N', 8, 24), lambda: on_wall(Wl(14 - 1), 'W', 6, 24),
    lambda: on_wall(Wl(0), 'W', 2), lambda: on_wall(Wl(2), 'W', 4), lambda: on_wall(Wl(4), 'W', 1, 34),
    lambda: on_wall(Wl(8), 'N', 1, 30),
    # 업무 자리 2줄 (가운데 칸막이)
    lambda: C.obj(F(0), 3, 2), lambda: C.obj(F(0), 5, 2), lambda: C.obj(F(0), 7, 2),
    lambda: seat(3, 3, A, 5, 6.6), lambda: seat(5, 3, B, 6, 8.6), lambda: seat(7, 3, P, 2, 10.6),
    lambda: C.obj(F(0), 3, 5), lambda: C.obj(F(2), 5, 5), lambda: C.obj(F(0), 7, 5),
    lambda: seat(3, 6, G, 7, 9.6), lambda: seat(7, 6, A, 3, 13.6),
    # 휴게 코너 (왼쪽)
    lambda: C.obj(F(3), 0, 6, dx=6), lambda: C.obj(F(4), 0, 4, dx=-4), lambda: C.obj(F(4), 0, 7, dx=-4),
    lambda: C.obj(F(5), 0, 1, dx=-2),
    # 오른쪽 뒤 (음료·복사기)
    lambda: C.obj(F(9), 9, 0, dy=-2), lambda: C.obj(F(8), 8, 0, dy=-2), lambda: C.obj(F(12), 9, 2),
    # 회의 탁자·서 있는 직원
    lambda: C.obj(F(10), 8, 6), lambda: C.obj(F(11), 9, 5),
    lambda: C.obj(person(0, 0, 4, 4, P), 6, 7),
]
C.build(items, sys.argv[2])
