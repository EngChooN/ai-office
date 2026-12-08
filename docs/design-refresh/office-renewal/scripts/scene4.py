# 새 직원 기준 결과물로 조립한 장면 (가구 B1~B9·벽 소품 WALLDECO)
import sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose as C
from scene1 import on_wall
from pl_person import pl_person
L = lambda n, i: Image.open(f'pilot2/{n}/tile_{i - 1}.png').convert('RGBA')  # 모음 그림의 번호(1부터) 그대로
P = lambda i: Image.open(f'pilot2/furn/tile_{i}.png').convert('RGBA')

def seat(gx, gy, g, key, chair=None, **look):
    C.obj(chair or P(1), gx, gy, dx=-10, dy=-2)
    C.obj(pl_person(g, 'sit', 'NE', 0, **look), gx, gy, key=key, dx=-10, dy=-6)

items = [
    lambda: on_wall(L('WALLDECO', 2), 'N', 2), lambda: on_wall(L('WALLDECO', 2), 'N', 4), lambda: on_wall(L('WALLDECO', 8), 'N', 6),
    lambda: on_wall(L('WALLDECO', 14), 'N', 8, 30), lambda: on_wall(L('WALLDECO', 6), 'N', 1, 34),
    lambda: on_wall(L('WALLDECO', 1), 'W', 2), lambda: on_wall(L('WALLDECO', 3), 'W', 4), lambda: on_wall(L('WALLDECO', 9), 'W', 6),
    lambda: C.obj(P(0), 3, 2), lambda: C.obj(L('B4', 1), 5, 2), lambda: C.obj(L('B4', 5), 7, 2),
    lambda: seat(3, 3, 'male', 6.6, top=1), lambda: seat(5, 3, 'female', 8.6, L('B5', 3), top=2, hair=1),
    lambda: seat(7, 3, 'male', 10.6, L('B5', 5), top=3, hair=2),
    lambda: C.obj(L('B4', 3), 3, 5), lambda: C.obj(P(2), 5, 5), lambda: C.obj(L('B4', 2), 7, 5),
    lambda: seat(3, 6, 'female', 9.6, L('B5', 1), top=0, hair=3), lambda: seat(7, 6, 'male', 13.6, L('B5', 2), top=3, hair=4),
    lambda: C.obj(L('B3', 1), 0, 6, dx=6), lambda: C.obj(L('B1', 4), 0, 4, dx=-4), lambda: C.obj(L('B1', 5), 0, 7, dx=-4),
    lambda: C.obj(L('B3', 12), 1, 6, key=-60), lambda: C.obj(L('B2', 2), 1, 7, dx=4),
    lambda: C.obj(L('B1', 15), 0, 1, dx=-2),
    lambda: C.obj(P(9), 9, 0, dy=-2), lambda: C.obj(L('B9', 8), 8, 0, dy=-2), lambda: C.obj(L('B6', 1), 9, 2),
    lambda: C.obj(P(10), 8, 6), lambda: C.obj(L('B1', 16), 9, 4),
    lambda: C.obj(pl_person('female', 'rot', 'SE', top=4, hair=4, bottoms=2), 6, 7),
    lambda: C.obj(pl_person('male', 'rot', 'SW', top=2, hair=3), 2, 7, key=20),
]
C.build(items, sys.argv[2])
