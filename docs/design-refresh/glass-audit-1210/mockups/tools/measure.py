# 찍은 화면에서 PC 확대 그림을 자르고, 글자 대비를 실제 픽셀로 잰다
# 배경 = 버튼 안(가장자리 4px·글자 영역 빼고)의 가장 흔한 색, 글자 = 계산된 글자색(반투명이면 배경 위에 합성)
import json, re, os, collections
from PIL import Image
D = '/Users/pc-2311001/flitto/poc/claude-office/docs/design-refresh/glass-audit-1210/mockups'
items = json.load(open('/tmp/glass1210/items.json'))

def lum(c):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = c[:3]
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)

def ratio(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)

def parse(col):
    m = re.match(r'rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)', col)
    if m: return [float(m.group(i)) for i in (1, 2, 3)], float(m.group(4) or 1)
    m = re.match(r'color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: / ([\d.]+))?\)', col)
    if m: return [float(m.group(i)) * 255 for i in (1, 2, 3)], float(m.group(4) or 1)
    return None, 1

def measure(png, js):
    im = Image.open(png).convert('RGB')
    data = json.load(open(js))
    s = im.width / data['vw']
    res = []
    for m in data['meas']:
        if m.get('dis'): continue  # 꺼진 버튼은 대비 기준 예외
        x, y, w, h = m['rect']
        tr = m['tr']
        box = (int((x + 4) * s), int((y + 4) * s), int((x + w - 4) * s), int((y + h - 4) * s))
        if box[2] <= box[0] or box[3] <= box[1]: continue
        cnt = collections.Counter()
        px = im.load()
        for yy in range(box[1], box[3], max(1, int(s))):
            for xx in range(box[0], box[2], max(1, int(s))):
                if xx < 0 or yy < 0 or xx >= im.width or yy >= im.height: continue
                if tr and tr[0] * s - 3 * s <= xx <= tr[2] * s + 3 * s and tr[1] * s - 3 * s <= yy <= tr[3] * s + 3 * s: continue
                c = px[xx, yy]
                cnt[(c[0] // 4 * 4, c[1] // 4 * 4, c[2] // 4 * 4)] += 1
        if not cnt: continue
        bg = cnt.most_common(1)[0][0]
        rgb, a = parse(m['col'])
        if rgb is None: continue
        fg = [rgb[i] * a + bg[i] * (1 - a) for i in range(3)]
        res.append(dict(lab=m['ph'] and ('안내글: ' + m['ph']) or m['lab'], bg='#%02X%02X%02X' % bg, fg='#%02X%02X%02X' % tuple(int(v) for v in fg), cr=round(ratio(fg, bg), 2)))
    return res, data

def crop(png, data, out):
    im = Image.open(png)
    s = im.width / data['vw']
    if data['vw'] < 600:
        im.convert('RGB').resize((im.width // 2, im.height // 2), Image.LANCZOS).save(out, quality=88)
        return
    f = data['foc'] or [0, 0, data['vw'], data['vh']]
    cx, cy = (f[0] + f[2]) / 2, (f[1] + f[3]) / 2
    W = max(560, min(1000, f[2] - f[0] + 160)); H = max(330, min(700, f[3] - f[1] + 120))
    x0 = min(max(0, cx - W / 2), data['vw'] - W); y0 = min(max(0, cy - H / 2), data['vh'] - H)
    im.crop((int(x0 * s), int(y0 * s), int((x0 + W) * s), int((y0 + H) * s))).convert('RGB').save(out, quality=90)

report = {}
os.makedirs(f'{D}/crops', exist_ok=True)
for it in items:
    for plat in ('pc', 'ph'):
        if plat not in it: continue
        for mode in ('light', 'dark'):
            for v in ('before', 'after', 'flat'):
                base = f"{D}/shots/{it['id']}-{plat}-{mode}-{v}"
                if not os.path.exists(base + '.png'): continue
                r, data = measure(base + '.png', base + '.json')
                crop(base + '.png', data, f"{D}/crops/{it['id']}-{plat}-{mode}-{v}.jpg")
                report[f"{it['id']}-{plat}-{mode}-{v}"] = r
json.dump(report, open(f'{D}/contrast.json', 'w'), ensure_ascii=False, indent=1)
# 요약: 유리안(after)·평면 유지안(flat) 최저 대비
for k, r in report.items():
    if r:
        lo = min(r, key=lambda x: x['cr'])
        flag = ' <4.5!' if lo['cr'] < 4.5 else ''
        print(k, lo['cr'], lo['lab'], lo['fg'], 'on', lo['bg'], flag)
    else:
        print(k, '측정 없음')
