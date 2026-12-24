# 모서리 곡선을 대칭 3구간 베지어(꼬리-가운데-꼬리, iOS 연속 곡률 모양과 같은 꼴)로 두고 7개 값을 자유롭게 맞춘다
import sys, json
sys.argv = sys.argv[:1] + ['none']
import numpy as np
import mask_fit as m

ic, sa = m.load()
c0 = m.raster(m.corner_to_square(m.apple_corner(214.75)), ss=8)
S = m.shadow(c0, 63.6, 8, 15)
COV = np.clip((sa - S) / (255 - S), 0, 1)
CROP = 380
sel = np.zeros((CROP, CROP), bool); sel[96:CROP, 96:CROP] = True


def corner(q):
    E, p1, p2, x3, y3, cx, cy = q
    P = np.array
    t1 = m.bez(P([E, 0.]), P([p1, 0.]), P([p2, 0.]), P([x3, y3]), 600)
    mid = m.bez(P([x3, y3]), P([cx, cy]), P([cy, cx]), P([y3, x3]), 600)
    t2 = m.bez(P([y3, x3]), P([0., p2]), P([0., p1]), P([0., E]), 600)
    return np.concatenate([t1, mid, t2])


def score(q, ss=12):
    mm = m.raster_tl(m.corner_to_square(corner(q)), ss=ss, size=CROP)
    d = (mm - COV[:CROP, :CROP])[sel]
    return float(np.sqrt((d ** 2).mean()) * 255)


def nelder(f, x0, step, iters):
    n = len(x0)
    pts = [np.array(x0, float)] + [np.array(x0, float) + np.eye(n)[i] * step[i] for i in range(n)]
    vals = [f(p) for p in pts]
    for it in range(iters):
        o = np.argsort(vals); pts = [pts[i] for i in o]; vals = [vals[i] for i in o]
        cen = np.mean(pts[:-1], 0)
        xr = cen + (cen - pts[-1]); fr = f(xr)
        if fr < vals[0]:
            xe = cen + 2 * (cen - pts[-1]); fe = f(xe)
            pts[-1], vals[-1] = (xe, fe) if fe < fr else (xr, fr)
        elif fr < vals[-2]:
            pts[-1], vals[-1] = xr, fr
        else:
            xc = cen + 0.5 * (pts[-1] - cen); fc = f(xc)
            if fc < vals[-1]:
                pts[-1], vals[-1] = xc, fc
            else:
                pts = [pts[0]] + [pts[0] + 0.5 * (p - pts[0]) for p in pts[1:]]
                vals = [vals[0]] + [f(p) for p in pts[1:]]
        if it % 50 == 0: print(it, round(vals[0], 3), np.round(pts[0], 3).tolist(), flush=True)
    i = int(np.argmin(vals)); return pts[i], vals[i]


if __name__ == '__main__':
    r = 214.75
    q0 = [1.52866483 * r, 1.08849323 * r, 0.86840689 * r, 0.63149399 * r, 0.07491100 * r, 0.37282392 * r, 0.16905899 * r]
    print('start', score(q0))
    q, v = nelder(score, q0, [6, 6, 6, 4, 2, 4, 4], 400)
    print('best', v, q.tolist())
    json.dump({'q': q.tolist(), 'rms': v}, open('out/free-fit.json', 'w'))
