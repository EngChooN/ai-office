# 피그마 corner smoothing(figma-squircle) 모양으로 맞추기: 반지름 R, 매끄러움 s
import sys, math
sys.argv = sys.argv[:1] + ['none']
import numpy as np
import mask_fit as m


def figma_corner(R, s):
    p = (1 + s) * R
    arc = 90 * (1 - s)
    L = math.sin(math.radians(arc / 2)) * R * math.sqrt(2)
    alpha = (90 - arc) / 2
    p34 = R * math.tan(math.radians(alpha / 2))
    beta = 45 * s
    c = p34 * math.cos(math.radians(beta))
    d = c * math.tan(math.radians(beta))
    b = (p - L - c - d) / 3
    a = 2 * b
    P = np.array
    b1 = m.bez(P([0, 0.]), P([a, 0.]), P([a + b, 0.]), P([a + b + c, d]))
    p1 = P([a + b + c, d]); p2 = p1 + L
    cx, cy = p - R, R
    t0 = math.atan2(p1[1] - cy, p1[0] - cx); t1 = math.atan2(p2[1] - cy, p2[0] - cx)
    t = np.linspace(t0, t1, 64)
    arcp = np.stack([cx + R * np.cos(t), cy + R * np.sin(t)], 1)
    b2 = m.bez(p2, p2 + P([d, c]), p2 + P([d, b + c]), p2 + P([d, a + b + c]))
    tr = np.concatenate([b1, arcp, b2])  # (X,Y): X는 꼭짓점 쪽으로 p만큼 이동, Y 아래로
    return np.stack([p - tr[:, 0], tr[:, 1]], 1)  # 왼쪽 위 모서리: (가장자리에서 떨어진 x, y)


def edges(a):
    return np.array([100 + (1 - a[y, 100:512]).sum() for y in range(100, 420)])


if __name__ == '__main__':
    ic, sa = m.load()
    c0 = m.raster(m.corner_to_square(m.apple_corner(214.75)), ss=8)
    s = m.shadow(c0, 63.56, 8, 15)
    cov = np.clip((sa - s) / (255 - s), 0, 1)
    sel = np.zeros((360, 360), bool); sel[95:360, 95:360] = True
    def sc(poly):
        mm = m.raster_tl(poly)
        d = np.abs(mm - cov[:360, :360])[sel]
        return np.sqrt((d ** 2).mean()) * 255, d.max() * 255
    print('apple 214.75', sc(m.corner_to_square(m.apple_corner(214.75))))
    best = None
    for R in np.arange(120, 240, 4):
        for sm in np.arange(0.3, 1.001, 0.05):
            if (1 + sm) * R > 412: continue
            v = sc(m.corner_to_square(figma_corner(R, sm)))
            if best is None or v[0] < best[2][0]: best = (R, sm, v)
    print('coarse', best)
    R0, s0 = best[0], best[1]
    for R in np.arange(R0 - 4, R0 + 4.01, 0.5):
        for sm in np.arange(s0 - 0.05, s0 + 0.051, 0.01):
            if (1 + sm) * R > 412: continue
            v = sc(m.corner_to_square(figma_corner(R, sm)))
            if v[0] < best[2][0]: best = (R, sm, v)
    print('fine', best)
