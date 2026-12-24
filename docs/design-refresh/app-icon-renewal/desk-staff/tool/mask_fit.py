# A) 지금 앱 아이콘(app/build/icon.png) 둥근 사각 틀을 재고 공식으로 다시 그린다.
# 사용: python3 mask_fit.py fit   (모양 후보 맞추기)
#       python3 mask_fit.py make  (out/mask-1024.png 등 쓰기 + 차이 보고)
import sys, math, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
OUT = HERE / 'out'
REPO = HERE.parents[4]
ICON = REPO / 'app/build/icon.png'
CALC = REPO / 'docs/design-refresh/app-icon-renewal/macos27-icon-alpha.png'

N, B0, B = 1024, 100, 824  # 캔버스, 몸통 시작, 몸통 크기 (100..923)


def bez(p0, p1, p2, p3, k=1024):
    t = np.linspace(0, 1, k)[:, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def apple_corner(r):
    """iOS 7+ 연속 곡률 모서리(UIBezierPath 역공학 값). 왼쪽 위 모서리, 원점=몸통 왼쪽 위, (a,b)*r 단위.
    위 변 (1.52866483, 0) 에서 왼쪽 변 (0, 1.52866483)까지."""
    P = lambda a, b: np.array([a * r, b * r])
    pts = [bez(P(1.52866483, 0), P(1.08849323, 0), P(0.86840689, 0), P(0.66993427, 0.06549600))]
    pts.append(np.array([P(0.63149399, 0.07491100)]))
    pts.append(bez(P(0.63149399, 0.07491100), P(0.37282392, 0.16905899), P(0.16906013, 0.37282401), P(0.07491176, 0.63149399)))
    pts.append(bez(P(0.07491176, 0.63149399), P(0, 0.86840701), P(0, 1.08849299), P(0, 1.52866483)))
    return np.concatenate(pts)


def circle_corner(r, k=200):
    t = np.linspace(-math.pi / 2, -math.pi, k)
    return np.stack([r + r * np.cos(t), r + r * np.sin(t)], 1)


def se_corner(r, n, k=400):
    # 모서리 사분면을 초타원 |x|^n+|y|^n=1 로 (반지름 r)
    t = np.linspace(0, math.pi / 2, k)
    c, s = np.cos(t), np.sin(t)
    x = r - r * c ** (2 / n)
    y = r - r * s ** (2 / n)
    return np.stack([x, y], 1)[::-1] if False else np.stack([x, y], 1)


def full_se(n, k=4000):
    # 몸통 전체가 초타원 (mk2.py 방식)
    h = B / 2
    t = np.linspace(0, 2 * math.pi, k, endpoint=False)
    c, s = np.cos(t), np.sin(t)
    x = 512 + h * np.sign(c) * np.abs(c) ** (2 / n)
    y = 512 + h * np.sign(s) * np.abs(s) ** (2 / n)
    return np.stack([x, y], 1)


def corner_to_square(corner):
    """왼쪽 위 모서리 곡선(몸통 좌표)을 네 귀퉁이로 돌려 1024 캔버스 좌표 다각형으로."""
    c = corner
    # 왼쪽 위 곡선이 위 변 쪽에서 시작하도록 정렬 (x 큰 쪽 → y 큰 쪽)
    if c[0, 0] < c[-1, 0]:
        c = c[::-1]
    tl = c[::-1]                     # 왼쪽 변 → 위 변 (시계 방향: 아래→위→오른쪽)
    tr = np.stack([B - c[:, 0], c[:, 1]], 1)         # 위 변 → 오른쪽 변
    br = np.stack([B - tl[:, 0], B - tl[:, 1]], 1)
    bl = np.stack([c[:, 0], B - c[:, 1]], 1)
    poly = np.concatenate([tl, tr, br, bl]) + B0
    return poly


def raster(poly, ss=8):
    im = Image.new('L', (N * ss, N * ss), 0)
    ImageDraw.Draw(im).polygon([(float(x) * ss, float(y) * ss) for x, y in poly], fill=255)
    a = np.asarray(im, dtype=np.float64).reshape(N, ss, N, ss).mean(axis=(1, 3)) / 255
    return a


def raster_tl(poly, ss=16, size=360):
    """왼쪽 위 size×size만 빠르게 (맞추기용)"""
    im = Image.new('L', (size * ss, size * ss), 0)
    ImageDraw.Draw(im).polygon([(float(x) * ss, float(y) * ss) for x, y in poly], fill=255)
    return np.asarray(im, dtype=np.float64).reshape(size, ss, size, ss).mean(axis=(1, 3)) / 255


def load():
    ic = np.asarray(Image.open(ICON).convert('RGBA'))[:, :, 3].astype(np.float64)
    sa = np.asarray(Image.open(CALC)).astype(np.float64)
    return ic, sa


def cov_estimate(sa, size=360):
    """계산기 알파 = 그림자 s + (255-s)·덮임. 경계 칸의 s는 8이웃 중 최솟값(바깥 그림자)으로 어림"""
    a = sa[:size, :size]
    pad = np.pad(a, 1, mode='edge')
    nb = np.min([pad[1 + dy:1 + dy + size, 1 + dx:1 + dx + size] for dy in (-1, 0, 1) for dx in (-1, 0, 1)], axis=0)
    s = np.minimum(nb, 60)
    c = np.clip((a - s) / (255 - s), 0, 1)
    c[a < 60] = 0  # 그림자만 있는 칸
    return c


def fit():
    ic, sa = load()
    c = cov_estimate(sa)
    sel = np.zeros_like(c, bool); sel[95:360, 95:360] = True
    def score(poly):
        m = raster_tl(poly)
        d = np.abs(m - c)[sel]
        return d.max(), d.mean() * 255, np.sqrt((d ** 2).mean()) * 255
    res = []
    for r in np.arange(160, 300, 4):
        res.append(('circle', float(r), score(corner_to_square(circle_corner(r)))))
    for r in np.arange(150, 230, 2):
        res.append(('apple', float(r), score(corner_to_square(apple_corner(r)))))
    for n in np.arange(4.0, 6.01, 0.25):
        res.append(('fullSE n', float(n), score(full_se(n))))
    best = {}
    for k, p, s in res:
        if k not in best or s[2] < best[k][1][2]:
            best[k] = (p, s)
    for k, v in best.items():
        print(k, v)
    # 가장 좋은 apple 주변 미세 조정
    rb = best['apple'][0]
    fine = [(float(r), score(corner_to_square(apple_corner(r)))) for r in np.arange(rb - 2, rb + 2.01, 0.25)]
    print('apple fine', min(fine, key=lambda t: t[1][2]))
    cb = best['circle'][0]
    fine = [(float(r), score(corner_to_square(circle_corner(r)))) for r in np.arange(cb - 4, cb + 4.01, 0.5)]
    print('circle fine', min(fine, key=lambda t: t[1][2]))
    # 모서리 초타원 (r, n)
    bs = None
    for r in np.arange(220, 340, 8):
        for n in np.arange(3.0, 6.01, 0.5):
            s = score(corner_to_square(se_corner(r, n)))
            if bs is None or s[2] < bs[2][2]:
                bs = (float(r), float(n), s)
    print('corner SE', bs)


if __name__ == '__main__':
    if sys.argv[1] == 'fit':
        fit()


def gblur(a, sigma):
    r = int(math.ceil(sigma * 4))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    p = np.pad(a, r)
    t = np.zeros_like(p)
    for i, w in enumerate(k):
        t[:, r:-r] += w * p[:, i:i + p.shape[1] - 2 * r]
    o = np.zeros_like(a)
    for i, w in enumerate(k):
        o += w * t[i:i + a.shape[0], r:-r]
    return o


def shift_down(a, dy):
    i = int(math.floor(dy)); f = dy - i
    o = np.zeros_like(a)
    s1 = np.roll(a, i, 0); s1[:max(i, 0)] = 0
    s2 = np.roll(a, i + 1, 0); s2[:max(i + 1, 0)] = 0
    return s1 * (1 - f) + s2 * f


def shadow(c, A, dy, sigma):
    return A * gblur(shift_down(c, dy), sigma)


def compose_calc(c, s):
    return np.round(s + (255 - s) * c)


def to_icon(sa):
    # town_icon_text.py: cov=point((v-45)*255/210), out alpha=sa, paste 불투명 몸통 with cov
    cov = np.clip(np.round((sa - 45) * 255 / 210), 0, 255)
    return np.round(sa * (255 - cov) / 255 + 255 * cov / 255)


def fit_shadow(r):
    ic, sa = load()
    c = raster(corner_to_square(apple_corner(r)))
    out = c == 0
    best = None
    for sigma in np.arange(6, 22, 1.0):
        g0 = gblur(c, sigma)
        for dy in np.arange(0, 16, 1.0):
            g = shift_down(g0, dy)  # blur와 이동은 바꿔도 같음
            A = (g[out] * sa[out]).sum() / (g[out] ** 2).sum()
            e = np.abs(A * g - sa)[out]
            if best is None or np.sqrt((e ** 2).mean()) < best[3]:
                best = (float(A), float(dy), float(sigma), float(np.sqrt((e ** 2).mean())), float(e.max()))
    print('shadow A,dy,sigma,rms,max', best)
    return best


if __name__ == '__main__' and sys.argv[1] == 'shadow':
    fit_shadow(float(sys.argv[2]))


# free_fit.py로 맞춘 모서리 (몸통 824px 기준 px, 몸통 크기에 비례해 늘리고 줄이면 됨)
FREE_Q = [332.6467, 234.4290, 186.3326, 135.9993, 15.9510, 80.2079, 35.9924]


def free_corner(q=FREE_Q, k=600):
    E, p1, p2, x3, y3, cx, cy = q
    P = np.array
    return np.concatenate([bez(P([E, 0.]), P([p1, 0.]), P([p2, 0.]), P([x3, y3]), k),
                           bez(P([x3, y3]), P([cx, cy]), P([cy, cx]), P([y3, x3]), k),
                           bez(P([y3, x3]), P([0., p2]), P([0., p1]), P([0., E]), k)])


def make(r, A, dy, sigma):
    ic, sa = load()
    c = raster(corner_to_square(apple_corner(r) if r > 0 else free_corner()), ss=16)
    body = np.round(c * 255)
    s = shadow(c, A, dy, sigma)
    sa_m = compose_calc(c, s)
    ic_m = to_icon(sa_m)
    m = np.zeros((N, N, 4), np.uint8); m[:, :, :3] = 255; m[:, :, 3] = body
    Image.fromarray(m).save(OUT / 'mask-1024.png')
    m2 = m.copy(); m2[:, :, 3] = ic_m
    Image.fromarray(m2).save(OUT / 'mask-1024-with-shadow.png')
    # 실제 아이콘 알파에서 몸통 덮임만 뽑은 값 (그림자 모델로 빼냄)
    cov_ic = np.clip((sa - s) / (255 - s), 0, 1) * 255
    rep = {
        'r': r, 'r_over_body': r / B, 'shadow': {'A': A, 'dy': dy, 'sigma': sigma},
        'body_vs_icon_alpha_where_icon255_or_model255': None,
        'maxdiff_body_vs_actual_body_coverage': float(np.abs(body - cov_ic).max()),
        'pixels_diff_gt_8_body': int((np.abs(body - cov_ic) > 8).sum()),
        'maxdiff_withshadow_vs_icon_alpha': float(np.abs(ic_m - ic).max()),
        'meandiff_withshadow_vs_icon_alpha': float(np.abs(ic_m - ic).mean()),
        'pixels_diff_gt_4_withshadow': int((np.abs(ic_m - ic) > 4).sum()),
        'pixels_diff_gt_16_withshadow': int((np.abs(ic_m - ic) > 16).sum()),
        'binary_mismatch_(alpha>=128)': int(((body >= 128) != (ic >= 128)).sum()),
        'icon_opaque_but_model_not': int(((ic == 255) & (body < 255)).sum()),
    }
    d = np.abs(ic_m - ic); y, x = np.unravel_index(d.argmax(), d.shape); rep['worst_px'] = [int(x), int(y), float(ic[y, x]), float(ic_m[y, x])]
    print(json.dumps(rep, indent=1))
    # 차이 그림 (6배 아님, 1배 차이 강조)
    dv = np.clip(d * 8, 0, 255).astype(np.uint8)
    Image.fromarray(dv).save(OUT / 'preview/mask-diff-x8gain.png')
    return rep


if __name__ == '__main__' and sys.argv[1] == 'make':
    make(*map(float, sys.argv[2:6]))
