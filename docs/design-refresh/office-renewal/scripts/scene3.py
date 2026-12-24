# 견본 2차(새 PixelLab 직원 기준) 장면: 10x8 칸 — scene2와 같은 배치, 직원만 새 직원
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose as C
from scene1 import on_wall
from pl_person import pl_person
F, Wl = C.furn, C.wall

def seat(gx, gy, g, key, **look):
    C.obj(F(1), gx, gy, dx=-10, dy=-2)
    C.obj(pl_person(g, 'sit', 'NE', 0, **look), gx, gy, key=key, dx=-10, dy=-6)

items = [
    lambda: on_wall(Wl(1), 'N', 2), lambda: on_wall(Wl(1), 'N', 4), lambda: on_wall(Wl(7), 'N', 6),
    lambda: on_wall(Wl(14), 'N', 8, 24), lambda: on_wall(Wl(13), 'W', 6, 24),
    lambda: on_wall(Wl(0), 'W', 2), lambda: on_wall(Wl(2), 'W', 4), lambda: on_wall(Wl(4), 'W', 1, 34),
    lambda: on_wall(Wl(8), 'N', 1, 30),
    lambda: C.obj(F(0), 3, 2), lambda: C.obj(F(0), 5, 2), lambda: C.obj(F(0), 7, 2),
    lambda: seat(3, 3, 'male', 6.6, top=1), lambda: seat(5, 3, 'female', 8.6, top=2, hair=1),
    lambda: seat(7, 3, 'male', 10.6, top=3, hair=2),
    lambda: C.obj(F(0), 3, 5), lambda: C.obj(F(2), 5, 5), lambda: C.obj(F(0), 7, 5),
    lambda: seat(3, 6, 'female', 9.6, top=0, hair=3), lambda: seat(7, 6, 'male', 13.6, top=4, hair=4),
    lambda: C.obj(F(3), 0, 6, dx=6), lambda: C.obj(F(4), 0, 4, dx=-4), lambda: C.obj(F(4), 0, 7, dx=-4),
    lambda: C.obj(F(5), 0, 1, dx=-2),
    lambda: C.obj(F(9), 9, 0, dy=-2), lambda: C.obj(F(8), 8, 0, dy=-2), lambda: C.obj(F(12), 9, 2),
    lambda: C.obj(F(10), 8, 6), lambda: C.obj(F(11), 9, 5),
    lambda: C.obj(pl_person('female', 'rot', 'SE', top=4, hair=4, bottoms=2), 6, 7),
    lambda: C.obj(pl_person('male', 'rot', 'SW', top=2, hair=3), 2, 7),
]
C.build(items, sys.argv[2])
