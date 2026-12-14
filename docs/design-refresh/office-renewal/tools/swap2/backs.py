# 서류함·주방 뒷모습(↗): 상자 모양이라 윤곽은 앞모습과 같다. 큰 면의 서랍·문을 지우고, 위 물건은 윗면 가운데 기준 반대편으로 옮긴다
from PIL import Image
S='/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/swap2/'
OUT='/tmp/swapwork/back/'
L=lambda c:(c[0]*299+c[1]*587+c[2]*114)/1000
def near_bottom(p,x,y,h,n=2):
    return any(y+d>=h or p[x,y+d][3]<255 for d in range(1,n+1))

# ── 서류함 ──
im=Image.open(S+'final-prop-cabinets.png').convert('RGBA'); p=im.load(); w,h=im.size
TOP=(186,188,193,255); PANEL=(129,137,142,255); EDGE=(126,134,139,255)
# 상자(골판지) 점: 밝은 갈색 계열, 윗면 오른쪽
box=[(x,y) for y in range(h) for x in range(26,45) if p[x,y][3]==255 and (p[x,y][0]-p[x,y][2]>25 or (x>=27 and y<=28 and L(p[x,y])<45 and p[x,y][0]>=p[x,y][2]+5))]
boxpx={q:p[q] for q in box}
# 상자 둘레의 검은 외곽선도 상자에 포함
for (x,y) in list(box):
    for dx in(-1,0,1):
        for dy in(-1,0,1):
            q=(x+dx,y+dy)
            if 0<=q[0]<w and 0<=q[1]<h and q not in boxpx and p[q][3]==255 and L(p[q])<12: boxpx[q]=p[q]
top_line=lambda x:17+(x-7)/2          # 왼쪽 큰 면 윗선
rtop_line=lambda x:31-(x-36)/2        # 오른쪽 옆면 윗선
for (x,y) in boxpx:
    inside_top = (x<=36 and y<top_line(x)) or (x>36 and y<rtop_line(x))
    above = y < (17+ (17-x)/2 if x<17 else 10+(x-17)/2)   # 윗면 뒤쪽 윗선 위
    p[x,y]=(0,0,0,0) if above else TOP
# 상자 밑 그림자·얼룩: 윗면 오른쪽 구역의 어두운 점은 윗면색으로
for x in range(24,47):
    for y in range(h):
        c=p[x,y]
        if c[3]==255 and ((x<=36 and y<top_line(x)-1) or (x>36 and y<rtop_line(x)-1)) and L(c)<150 and not (y<=(10+(x-17)/2)+1): p[x,y]=TOP
# 큰 면 → 민짜 뒤판 (가운데 칸막이 20~22열·아래 테두리는 그대로)
for x in range(7,36):
    if 20<=x<=22: continue
    for y in range(h):
        c=p[x,y]
        if c[3]<255 or y<=top_line(x) or near_bottom(p,x,y,h,3): continue
        p[x,y]=EDGE if x==7 else PANEL
# 칸막이: 서랍 틈 흔적 없이 한 줄 (어두운 선 + 밝은 모서리)
for y in range(h):
    if p[20,y][3]==255 and y>top_line(20)+1 and not near_bottom(p,20,y,h,3): p[20,y]=(86,81,83,255)
    if p[21,y][3]==255 and y>top_line(21)+1 and not near_bottom(p,21,y,h,3): p[21,y]=(160,160,164,255)
    if p[22,y][3]==255 and y>top_line(22)+1 and not near_bottom(p,22,y,h,3): p[22,y]=PANEL
# 윗판 아래 그늘 한 줄
for x in range(8,36):
    y=int(top_line(x))+1
    if p[x,y]==PANEL: p[x,y]=(111,107,113,255)
# 상자를 반대편(-16,-8)으로
for (x,y),c in sorted(boxpx.items(),key=lambda t:t[0][1]):
    p[x-16,y-8]=c
import importlib.util
spec=importlib.util.spec_from_file_location('ao','/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py'); ao=importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)
im=ao.outline(im)
im.save(OUT+'cab-raw.png')
