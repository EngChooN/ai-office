# 나머지 동작 5종 합본 그림 만들기 — 정장 안내 그림(frames/<동작>/final, PixelLab)의 팔·손·소품만 떼어
# 후드티·하와이안 바탕 자세에 얹는다 (정리드 2026-12-15, 시험-5종-규격.md 5절)
# PixelLab으로 바탕 자세+안내 자세를 넣으면 옷이 정장으로 바뀌거나 자세가 사라져서(이디자 12-15 시도) 이 방식으로 만든다.
# - 안내 그림은 장마다 몸통을 다시 그려서 "바뀐 점"이 아니라 점 종류로 나눈다:
#   손·팔뚝 살색과 소품(커피·책만) = 안내 그림 · 바탕 몸 밖으로 나간 정장 점과 손 둘레 K점 안 정장 점 = 소매 · 나머지 = 바탕 그대로
# - 소매 색 = 정장 명암 분포 위치 → 윗옷 그림 명암 분포의 같은 위치 색. 하와이안은 손에서 FORE점 안 소매를 살색(짧은 소매)
# - 목선 위는 바탕 몸 밖에서 목선까지 이어진 팔·손만 (머리는 앱이 바탕 머리로) · 앉은 자세 바지 줄 아래는 손·소품만
# 쓰는 법: python3 app/scripts/pixellab-upper-from-guide.py <test-five/refs> <test-raise/refs> <test-five/out>
import bisect, os, sys
from collections import deque
from PIL import Image

R = sys.argv[1]  # test-five/refs
RAISE = sys.argv[2]  # test-raise/refs (앉기 부품)
OUT = sys.argv[3]
N = 72
NECK = {'sit': {'SE': 30, 'NW': 29}, 'stand': {'SE': 29, 'NW': 29}}
SIT = {'scratch'}
PROPS = {'coffee', 'book'}
HAND_ON_HEAD = {'scratch'}  # 손이 머리 위에 얹히는 동작 (pixelLabSprite.ts UPPER_HAND_ON_HEAD)
SCRATCH_UP = 5  # 뒷모습 머리 긁기 손을 더 올리는 점 수
SCRATCH_IN = 7  # 뒷모습 머리 긁기 손을 머리 쪽(오른쪽)으로 옮기는 점 수 — 위로만 올리면 맨팔뚝이 얼굴 옆 긴 살색 띠로 보임
K = 2
FORE = 5
FORE_STAND = 8  # 선 동작 하와이안: 팔을 펴 들면 팔뚝이 길어 손(컵)에서 8점까지 맨살 — 5점이면 긴소매처럼 보임
REST = {('coffee', 'SE', 1)}
SAME_AS = {('book', 'SE', 4): 3, ('book', 'NW', 4): 3}  # 안내 그림 4번 장은 책을 덮어 어두운 표지가 몸과 뭉개짐 → 펴서 읽는 3번 장을 이어 씀
SCRATCH_RUB = {('scratch', 'NW', 4): 3}
PROP_MIN = 5  # 이보다 작은 밝은 점 덩어리는 안내 그림 흰 소매 끝·셔츠 조각  # 안내 그림 손이 거의 검은 덩어리이고 팔도 안 움직이는 장 → 바탕 자세 그대로
# 서서 하는 동작은 움직이는 팔 쪽(L = 그림 왼쪽, R = 오른쪽)만 안내 그림으로 바꾸고 나머지(몸통·쉬는 팔)는 바탕 그대로.
# 안내 그림은 장마다 몸통을 새로 그려서, 이걸 안 막으면 하와이안 무늬가 정장 명암으로 바뀌고 쉬는 손이 검은 덩어리가 된다 (리더 검토 12-15)
ACTIVE = {'cheer': {'SE': 'LR', 'NW': 'LR'}, 'coffee': {'SE': 'R', 'NW': 'L'}, 'book': {'SE': 'R', 'NW': 'L'}, 'wave': {'SE': 'R', 'NW': 'L'}}
CX = {'SE': 36, 'NW': 37}  # 몸통 가운데 열 — 팔은 여기서 ARM_DX열 이상 바깥
ARM_DX = 5
MOVED_MIN = 6  # 점 종류가 바뀐 덩어리가 이보다 작으면 장마다 다시 그린 흔들림
LEG = {'sit': {'SE': 49, 'NW': 47}, 'stand': {'SE': 48, 'NW': 48}}


def img(p):
    return Image.open(p).convert('RGBA')


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def is_skin(c):
    # 살색 — 갈색 머리카락(밝기 87~113, 빨강−초록 41~44)은 뺀다. 어두운 살색은 빨강−초록이 64 이상, 연한 살색은 밝기 160 이상
    r, g, b = c[:3]
    return c[3] > 0 and r > 110 and r >= g >= b and r - b > 50 and lum(c) >= 25 and not (lum(c) < 120 and r - g < 50)


OUTLINE = 45


def is_line(c):
    return lum(c) < OUTLINE


def ramp(part):
    # 윗옷 그림 점(외곽선·피부 뺌)을 명암 순서로 한 줄 — 점 개수 분포 그대로 (t = 분포 위치)
    cnt = {}
    for c in part.getdata():
        if c[3] and not is_skin(c) and not is_line(c):
            cnt[c[:3]] = cnt.get(c[:3], 0) + 1
    tot = sum(cnt.values())
    return sorted([c for c, n in cnt.items() if n >= tot * 0.03 for _ in range(n)], key=lum)


def skin_ramp(base):
    cnt = {}
    for c in base.getdata():
        if is_skin(c):
            cnt[c[:3]] = cnt.get(c[:3], 0) + 1
    return sorted([c for c, n in cnt.items() for _ in range(n)], key=lum)


def pick(rmp, t):
    return rmp[min(len(rmp) - 1, max(0, round(t * (len(rmp) - 1))))]


def head_top(gp):
    return min(y for y in range(N) for x in range(N) if gp[x, y][3])


def head_right(gp):
    # 안내 그림 머리 오른쪽 끝(16~20줄) — 뒷모습 손은 머리 왼쪽에 있어 안 걸림
    return max(x for y in range(16, 21) for x in range(N) if gp[x, y][3])


def kind_of(c):
    # 점 종류: 0 빈칸 · 1 몸(외곽선·옷) · 2 살색 · 3 밝은 점(컵·책장·셔츠)
    if not c[3]:
        return 0
    if is_skin(c):
        return 2
    return 3 if lum(c) >= 170 else 1


def comps(pts):
    # 8방향으로 이어진 덩어리들
    pts, out = set(pts), []
    while pts:
        p0 = pts.pop()
        comp, st = {p0}, [p0]
        while st:
            x, y = st.pop()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    p = (x + dx, y + dy)
                    if p in pts:
                        pts.discard(p), comp.add(p), st.append(p)
        out.append(comp)
    return out


def arm_zone(m, d, gp, g0p, neck, leg, hand, is_prop_at):
    # 목선 아래에서 안내 그림을 쓸 자리: 움직이는 팔 쪽의 (점 종류가 바뀐 덩어리 둘레 2점 ∪ 몸통 바깥 팔 자리 ∪ 손) + 소품과 소품을 쥔 손
    cx, act = CX[d], ACTIVE[m][d]
    side = lambda x: 'L' if x < cx else 'R'
    moved = set()
    for c in comps({(x, y) for y in range(neck, leg) for x in range(N) if kind_of(gp[x, y]) != kind_of(g0p[x, y])}):
        if len(c) >= MOVED_MIN:
            moved |= c
    props = set()
    for c in comps({(x, y) for y in range(neck, leg) for x in range(N) if gp[x, y][3] and is_prop_at(x, y) and (side(x) in act or abs(x - cx) <= 4)}):
        if len(c) >= PROP_MIN:
            props |= c
    keep = set()
    for y in range(neck, leg):
        for x in range(N):
            near = lambda s, k: any((x + dx, y + dy) in s for dx in range(-k, k + 1) for dy in range(-k, k + 1))
            if (x, y) in props or ((x, y) in hand and near(props, 2)):
                keep.add((x, y))
            elif side(x) in act and (abs(x - cx) >= ARM_DX or (x, y) in hand or near(moved, 2)):
                keep.add((x, y))
    return keep


def make(m, d, top, kind):
    pose = 'sit' if m in SIT else 'stand'
    neck = NECK[pose][d]
    base = img(f'{R}/{kind}-{pose}-{d}.png')
    pdir = RAISE if pose == 'sit' else R
    tpart = img(f'{pdir}/part-{top}-{pose}-{d}.png')
    bpart = img(f'{pdir}/part-base-{pose}-{d}.png')
    legs = img(f'{pdir}/part-legs-{pose}-{d}.png')
    pants_top = legs.getbbox()[1]
    lp = legs.load()
    g0 = img(f'{R}/{m}-guide-{d}-0.png')
    trg, srg_skin = ramp(tpart), skin_ramp(bpart)
    # 외곽선: 안내 그림의 정장 외곽선(남색)은 바지 남색과 겹쳐 바지로 오인되므로 윗옷 그림의 외곽선 색으로
    tlines = sorted({c[:3] for c in tpart.getdata() if c[3] and is_line(c)}, key=lum)
    g0p = g0.load()
    # 정장 색: 0번 안내 그림 목선 아래 색 (피부·외곽선 뺌) → 명암 범위
    suit = {g0p[x, y][:3] for y in range(neck + 2, N) for x in range(N) if g0p[x, y][3] and not is_skin(g0p[x, y]) and not is_line(g0p[x, y])}
    head = {g0p[x, y][:3] for y in range(0, neck) for x in range(N) if g0p[x, y][3] and not is_skin(g0p[x, y]) and not is_line(g0p[x, y])} - suit
    known = suit | head | {g0p[x, y][:3] for y in range(N) for x in range(N) if g0p[x, y][3]}
    sl = sorted(lum(g0p[x, y]) for y in range(neck + 2, LEG[pose][d]) for x in range(N) if g0p[x, y][3] and g0p[x, y][:3] in suit)
    bp = base.load()
    base.save(f'{OUT}/{m}-{d}-00.png')
    for f in range(1, 5):
        if (m, d, f) in SCRATCH_RUB:
            # 뒷모습 머리 긁기 4번 장: 안내 그림 손이 가늘어 늘이면 손끝 외곽선만 머리 위에 남음 → 3번 장 손(목선 위 위쪽 5줄)만 왼쪽 아래로 1점 (긁는 움직임)
            prev = img(f'{OUT}/{m}-{d}-0{SCRATCH_RUB[(m, d, f)]}.png')
            pp = prev.load()
            neck = NECK['sit'][d]
            top = min(y for y in range(neck) for x in range(N) if pp[x, y][3])
            hand = {(x, y): pp[x, y] for y in range(top, top + 5) for x in range(N) if pp[x, y][3]}
            for (x, y) in hand:
                pp[x, y] = (0, 0, 0, 0)
            for (x, y), c in hand.items():
                pp[x - 1, y + 1] = c
            prev.save(f'{OUT}/{m}-{d}-0{f}.png')
            continue
        if (m, d, f) in SAME_AS:
            Image.open(f'{OUT}/{m}-{d}-0{SAME_AS[(m, d, f)]}.png').save(f'{OUT}/{m}-{d}-0{f}.png')
            continue
        if (m, d, f) in REST:
            base.save(f'{OUT}/{m}-{d}-0{f}.png')
            continue
        gf = img(f'{R}/{m}-guide-{d}-{f}.png')
        gp = gf.load()
        moved = {(x, y) for y in range(N) for x in range(N) if gp[x, y] != g0p[x, y]}

        def near_known(c):
            return min(sum((a - b) ** 2 for a, b in zip(c[:3], k)) for k in known) < 30 ** 2

        def is_prop(c):
            # 소품(컵·책)은 커피·책만. 안내 그림 넥타이 빨강은 장마다 색이 조금 달라도 소품 아님
            return m in PROPS and c[3] and not near_known(c) and not (c[0] > 120 and c[1] < 90 and c[2] < 90)

        def is_prop_at(x, y):
            # 흰 컵·책장은 안내 그림 셔츠 흰색과 색이 같아, 0번 장에서 밝지 않던 자리에 나타난 밝은 점도 소품
            c = gp[x, y]
            if abs(x - CX[d]) <= 3 and neck <= y <= neck + 3:
                return False  # 목 아래 가운데 = 안내 그림 흰 셔츠 깃 (장마다 1점씩 옮겨 그려짐)
            return is_prop(c) or (m in PROPS and c[3] and lum(c) >= 170 and not (g0p[x, y][3] and lum(g0p[x, y]) >= 170))

        def is_hairc(c):
            return c[3] and not is_skin(c) and not is_line(c) and min(sum((a - b) ** 2 for a, b in zip(c[:3], k)) for k in head | {(0, 0, 0)}) < 20 ** 2 and c[:3] not in suit

        g0skin = lambda x, y: g0p[x, y][3] and is_skin(g0p[x, y])
        # 안내 그림 얼굴 = 0번 장 목선 위 살색 둘레 2점 (장마다 머리가 1~2점 옮겨 그려져 있다) — 손이 아니다
        g0face = {(x + dx, y + dy) for y in range(neck) for x in range(N) if g0p[x, y][3] and is_skin(g0p[x, y]) for dx in range(-2, 3) for dy in range(-2, 3)}
        face = {(x, y) for y in range(neck) for x in range(N) if bp[x, y][3] and is_skin(bp[x, y])} | g0face
        out = base.copy()
        op = out.load()
        leg = LEG[pose][d]
        hand = {(x, y) for y in range(N) for x in range(N) if gp[x, y][3] and (is_skin(gp[x, y]) or is_prop_at(x, y)) and not (g0skin(x, y) and is_skin(gp[x, y])) and not (is_skin(gp[x, y]) and (x, y) in g0face)}
        # 몸 안쪽 목 아래의 살색만 있는 덩어리(안내 그림의 목·셔츠 트임)는 손이 아님
        seen = set()
        for p0 in list(hand):
            if p0 in seen:
                continue
            comp, q2 = {p0}, [p0]
            while q2:
                x, y = q2.pop()
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        p = (x + dx, y + dy)
                        if p in hand and p not in comp:
                            comp.add(p), q2.append(p)
            seen |= comp
            if all(bp[p][3] for p in comp) and all(is_skin(gp[p]) for p in comp) and min(p[1] for p in comp) <= neck + 3 and all(p[1] >= neck - 1 for p in comp):
                hand -= comp
        def near_hand(x, y, k=K):
            return any((x + dx, y + dy) in hand for dx in range(-k, k + 1) for dy in range(-k, k + 1))
        sil = {(x, y) for y in range(N) for x in range(N) if bp[x, y][3]}
        tp, bpp = tpart.load(), bpart.load()
        body_skin = lambda x, y: bpp[x, y][3] and is_skin(bpp[x, y]) and not tp[x, y][3]
        def line_to(c):
            return min(tlines, key=lambda k: abs(lum(k) - lum(c))) + (255,) if tlines else c

        def suit_to(c, bare):
            t = bisect.bisect_left(sl, lum(c)) / max(1, len(sl) - 1)
            return pick(srg_skin if bare else trg, t) + (255,)
        sleeve = {}
        for y in range(neck, leg):
            for x in range(N):
                c, b = gp[x, y], bp[x, y]
                inside = (x, y) in sil
                if pose == "sit" and y >= pants_top:
                    # 바지 줄부터는 손·소품만 (다리 모양은 바탕 그대로)
                    if c[3] and (is_prop_at(x, y) or (is_skin(c) and (x, y) in hand)):
                        op[x, y] = c
                    continue
                if y >= pants_top - 2 and not inside and not near_hand(x, y, 4):
                    continue  # 허리 아래 바탕 몸 밖 점은 내린 손 둘레만 (팔을 든 장의 정장 밑단이 삐져나오지 않게)
                if not c[3]:
                    if g0p[x, y][3]:
                        op[x, y] = (0, 0, 0, 0)  # 안내 그림 몸이 있던 자리(팔이 떠난 자리)만 지움 — 바탕에만 있는 후드는 둠
                elif is_prop_at(x, y) or (is_skin(c) and (x, y) in hand):
                    op[x, y] = c
                elif is_hairc(c):
                    pass
                elif not inside or (y < pants_top and near_hand(x, y) and (x, y) not in hand):
                    if is_line(c):
                        op[x, y] = line_to(c)
                    elif is_skin(c):
                        op[x, y] = c
                    else:
                        sleeve[(x, y)] = c
                elif b[3] and body_skin(x, y) and not is_skin(c):
                    op[x, y] = line_to(c) if is_line(c) else suit_to(c, False)
        if m in ACTIVE:
            keep = arm_zone(m, d, gp, g0p, neck, leg, hand, is_prop_at)
            for y in range(neck, leg):
                for x in range(N):
                    if (x, y) not in keep:
                        op[x, y] = bp[x, y]
                        sleeve.pop((x, y), None)
                    elif not gp[x, y][3] and abs(x - CX[d]) >= ARM_DX and not lp[x, y][3]:
                        op[x, y] = (0, 0, 0, 0)  # 움직이는 팔이 떠난 자리의 바탕 팔
                        sleeve.pop((x, y), None)
        # 목선 위: 목선 아래에서 안내 그림으로 바꾼 팔(소매·손·소품) 점에서 위로 이어진 덩어리만 (머리카락 색·얼굴은 빼고, 손은 머리 위도 허용)
        ok = lambda x, y: 0 <= x < N and 0 <= y < neck and (x, y) in moved and gp[x, y][3] and not is_line(gp[x, y]) and (is_prop_at(x, y) or (not is_hairc(gp[x, y]) and (x, y) not in face))
        from_guide = set(sleeve) | {(x, y) for y in range(neck, leg) for x in range(N) if op[x, y] == gp[x, y] and op[x, y] != bp[x, y] and op[x, y][3] and not is_line(op[x, y])}
        q = deque(p for p in from_guide if p[1] <= neck + 1)
        if m in HAND_ON_HEAD:
            # 머리 긁기: 팔이 바탕 후드 안쪽에서 올라와 아래에서 못 이을 때가 있어 머리 위 새 살색(얼굴 둘레 밖)도 씨앗
            q.extend((x, y) for y in range(neck) for x in range(N) if ok(x, y) and is_skin(gp[x, y]) and not g0skin(x, y))
        arm = set()
        while q:
            x, y = q.popleft()
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    p = (x + dx, y + dy)
                    if p not in arm and ok(*p):
                        arm.add(p), q.append(p)
        for (x, y) in list(arm):
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    p = (x + dx, y + dy)
                    if 0 <= p[0] < N and 0 <= p[1] < neck and p in moved and gp[p][3] and is_line(gp[p]):
                        arm.add(p)
        for y in range(neck):
            for x in range(N):
                c = gp[x, y]
                if (x, y) not in arm:
                    op[x, y] = (0, 0, 0, 0)  # 목선 위는 든 팔·손만 (머리는 앱이 바탕 머리로)
                elif is_skin(c) or is_prop_at(x, y):
                    op[x, y] = c
                elif is_line(c):
                    op[x, y] = line_to(c)
                else:
                    sleeve[(x, y)] = c
        # 소매 점: 후드티는 모두 소매, 하와이안은 손에서 FORE점(선 동작은 손·컵에서 FORE_STAND점) 안(팔뚝)은 살색
        fore = {}
        if kind == 'W':
            q = deque(p for p in hand if gp[p][3] and (is_skin(gp[p]) or (m in ACTIVE and is_prop_at(*p))) and (p[1] >= neck or p in arm))
            for p in q:
                fore[p] = 0
            while q:
                x, y = q.popleft()
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        p = (x + dx, y + dy)
                        if p in sleeve and p not in fore:
                            fore[p] = fore[(x, y)] + 1
                            q.append(p)
        for p, c in sleeve.items():
            op[p] = suit_to(c, p in fore and fore[p] <= (FORE_STAND if m in ACTIVE else FORE))
        if m in HAND_ON_HEAD and d == 'NW':
            # 뒷모습 머리 긁기: 안내 그림은 3·4번 장에서 머리를 옮겨 그려(왼쪽 2점·아래 1점) 손이 옮긴 머리 귀에 닿는다.
            # 앱은 바탕 머리 자리를 쓰니 목선 위 팔·손을 머리가 옮겨 간 만큼 되돌려야 손이 머리에 얹힌다 (이디자 12-15: 얼굴 앞 손으로 보임)
            # 머리가 옆으로 옮겨진 장(3·4번)은 손을 SCRATCH_UP점 위·SCRATCH_IN점 머리 쪽으로 옮겨 귀가 아니라 머리카락 위에 얹는다.
            # 목선 바로 위 줄은 그대로 두고 위로 갈수록 더 옮겨(비스듬히 늘임) 팔뚝이 끊기지 않게 한다 (이디자 재검수 12-15: 귀·얼굴 만지는 모습)
            sx, sy = head_right(g0p) - head_right(gp), head_top(g0p) - head_top(gp)
            up, inn = (SCRATCH_UP, SCRATCH_IN) if sx else (0, 0)
            if sx or sy:
                above = {(x, y): op[x, y] for y in range(neck) for x in range(N)}
                ys = [y for (x, y), c in above.items() if c[3] and y < neck - 1]
                top = min(ys) + sy if ys else neck - 1
                span = max(1, neck - 1 - top)
                for y in range(neck - 1):
                    for x in range(N):
                        # 목선-1줄에서 거리 k인 줄 ← 원래 그림의 k·span/(span+up) 거리 줄, 옆으로는 그 높이 비율만큼 inn
                        k = neck - 1 - y
                        kk = k * span / (span + up)
                        src_y = round(neck - 1 - kk) - sy
                        src_x = x - sx - round(inn * kk / span)
                        op[x, y] = above.get((src_x, src_y), (0, 0, 0, 0)) if src_y < neck - 1 else above.get((x, neck - 1), (0, 0, 0, 0))
        out.save(f'{OUT}/{m}-{d}-0{f}.png')


ROOT = OUT
for top, kind in (('top-9', 'H'), ('top-13', 'W')):
    OUT = f'{ROOT}/male-{top}'
    os.makedirs(OUT, exist_ok=True)
    for m in ('scratch', 'cheer', 'coffee', 'book', 'wave'):
        for d in ('SE', 'NW'):
            make(m, d, top, kind)
    print(f'male-{top} → {OUT}')
