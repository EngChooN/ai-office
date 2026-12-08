# 견본 1차 장면: 7x6 칸 사무실 (업무 자리 + 휴게 코너 + 벽 소품)
import sys, os
from PIL import Image, ImageOps
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose as C
from style_ref import person, pal

A = pal('#4a3426', '#6e5040', '#f6d2b0', '#e8835a', '#c0603c', '#3d4a6a')
B = pal('#1e1e26', '#3a3a48', '#f0c49c', '#5a8ae8', '#3f68c0', '#2e3240')
G = pal('#8a4b2a', '#b06a40', '#f8dcc0', '#5ab47e', '#3f8a5c', '#4a4a58')
mir = ImageOps.mirror

def on_wall(img, side, k, lift=28):
    """side 'N' = 오른쪽 뒤 벽(gy=0, gx=k), 'W' = 왼쪽 뒤 벽(gx=0, gy=k)"""
    sx, sy = C.top(k, 0) if side == 'N' else C.top(0, k)
    mx, my = (sx + 8, sy + 4) if side == 'N' else (sx - 8, sy + 4)
    b = img.getbbox()
    C.put(-40 + k, img, mx - (b[0] + b[2]) // 2, my - lift - (b[1] + b[3]) // 2)

items = [
    lambda: on_wall(C.wall(1), 'N', 2), lambda: on_wall(C.wall(7), 'N', 4),
    lambda: on_wall(C.wall(14), 'N', 5, 24), lambda: on_wall(C.wall(0), 'W', 2),
    lambda: on_wall(C.wall(2), 'W', 4), lambda: on_wall(C.wall(4), 'W', 1, 34),
    # 업무 자리 두 줄
    lambda: C.obj(C.furn(0), 2, 2), lambda: C.obj(C.furn(0), 4, 2),
    lambda: C.obj(C.furn(1), 2, 3, dx=-10, dy=-2), lambda: C.obj(person(5, 1, 5, 4, A), 2, 3, key=5.6, dx=-10, dy=-8),
    lambda: C.obj(C.furn(1), 4, 3, dx=-10, dy=-2), lambda: C.obj(person(5, 1, 6, 4, B), 4, 3, key=7.6, dx=-10, dy=-8),
    lambda: C.obj(C.furn(2), 2, 4, dy=4),
    # 휴게 코너
    lambda: C.obj(C.furn(3), 0, 5, dx=6), lambda: C.obj(C.furn(4), 0, 3, dx=-4),
    lambda: C.obj(C.furn(9), 5, 0, dy=-2), lambda: C.obj(C.furn(8), 6, 0, dy=-2),
    lambda: C.obj(C.furn(5), 0, 1, dx=-2),
    lambda: C.obj(C.furn(10), 5, 4), lambda: C.obj(person(0, 0, 7, 4, G), 6, 5),
    lambda: C.obj(C.furn(15), 6, 2),
]
if __name__ == "__main__":
    C.build(items, sys.argv[2])
