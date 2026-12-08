# 건물 옥상 뒤쪽 꼭짓점 잇기 — 맨 윗줄(잘린 줄)에서 한 줄 올라갈 때마다 가운데 4칸을 빼 양쪽 테두리를 2칸씩 안으로 모은다(2:1 기울기).
# 줄 폭이 4칸 이하가 되면 멈추고, 새 줄마다 각 세로줄 맨 위 픽셀은 외곽선 색으로 덮는다. 그림판은 위로 늘어난 줄 수만큼 커진다
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
W = im.width
def span(row):
    xs = [x for x, p in enumerate(row) if p[3]]
    return xs[0], xs[-1]
rows = []
prev = [im.getpixel((x, 0)) for x in range(W)]
a, b = span(prev)
OUTLINE = min((prev[a], prev[b]), key=lambda p: sum(p[:3]))
while b - a + 1 > 4:
    seg = prev[a:b + 1]
    mid = len(seg) // 2
    seg = seg[:mid - 2] + seg[mid + 2:]
    row = [(0, 0, 0, 0)] * W
    for i, p in enumerate(seg): row[a + 2 + i] = p
    rows.append(row)
    prev = row
    a, b = a + 2, a + 1 + len(seg)
K = len(rows)
out = Image.new('RGBA', (W, im.height + K), (0, 0, 0, 0))
out.paste(im, (0, K))
for k, row in enumerate(rows, 1):
    for x, p in enumerate(row):
        if p[3]: out.putpixel((x, K - k), p)
# 외곽선: 새 줄과 원래 맨 윗줄 사이 각 세로줄의 맨 위 픽셀
for x in range(W):
    for y in range(K + 1):
        if out.getpixel((x, y))[3]:
            out.putpixel((x, y), OUTLINE)
            break
out.save(dst)
print(dst, K, out.size)
