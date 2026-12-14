# 주방 뒷모습(↗): 큰 면 문·손잡이 지우고, 개수대·수도꼭지·전자레인지를 윗면 가운데 기준 반대편으로
import importlib.util
from PIL import Image
spec=importlib.util.spec_from_file_location('ao','/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py'); ao=importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)
S='/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/swap2/'
L=lambda c:(c[0]*299+c[1]*587+c[2]*114)/1000
src=Image.open(S+'final-prop-kitchen.png').convert('RGBA'); sp=src.load(); w,h=src.size
im=src.copy(); p=im.load()
TOP=(233,231,226,255); PANEL=(223,219,221,255)
face_top=lambda x:21.5+(x-2)/2          # 큰 면 윗선
rface_top=lambda x:44-(x-48)*0.63       # 옆면 윗선
back_edge=lambda x:19.5-(x-1)/2 if x<15 else 12.5+(x-15)/2   # 윗면 뒤쪽 윗선
def on_top(x,y): return (x<48 and y<face_top(x)) or (x>=48 and y<rface_top(x))
def near_bottom(x,y,n=3): return any(y+d>=h or sp[x,y+d][3]<255 for d in range(1,n+1))
# 1) 물건 떼어 내기
sink=[(x,y) for y in range(13,27) for x in range(6,30) if sp[x,y][3]==255 and on_top(x,y) and abs(sp[x,y][0]-sp[x,y][2])<20 and L(sp[x,y])<200 and y>back_edge(x)+1]
faucet=[(x,y) for y in range(9,18) for x in range(18,26) if sp[x,y][3]==255 and (y<back_edge(x)+1.5 or L(sp[x,y])<200)]
mw=[(x,y) for y in range(17,37) for x in range(34,57) if sp[x,y][3]==255 and on_top(x,y) and (L(sp[x,y])<180 or y<=back_edge(x)+1)]
for (x,y) in sink+faucet+mw:
    p[x,y]=(0,0,0,0) if y<=back_edge(x) else TOP
# 2) 큰 면 → 민짜 뒤판
for x in range(3,47):
    for y in range(h):
        if p[x,y][3]<255 or y<face_top(x) or near_bottom(x,y): continue
        p[x,y]=PANEL
# 윗판 아래 그늘 한 줄
for x in range(3,47):
    y=int(face_top(x)+0.5)
    if p[x,y]==PANEL: p[x,y]=(200,195,197,255)
# 3) 반대편에 다시 놓기: 윗면 가운데 C=(32,27.5) 기준 점대칭 → 바닥 중심만 옮기고 그림은 그대로
def put(pix, dx, dy, flip=False, recolor=None):
    xs=[q[0] for q in pix]; cx=min(xs)+max(xs)
    for (x,y) in sorted(pix,key=lambda q:q[1]):
        c=sp[x,y]
        if recolor: c=recolor(x,y,c)
        nx=(cx-x if flip else x)+dx; ny=y+dy
        if 0<=nx<w and 0<=ny<h and not (nx<48 and ny>=face_top(nx)): p[nx,ny]=c
MW_BACK=(60,50,61,255)
mw_front_face=lambda x,y,c: MW_BACK if (x<=45 and L(c)>=40 and c[:3] not in [(96,94,103),(161,157,161),(170,166,171),(142,137,142)] and not (L(c)<20)) else c
put(mw,-28,-6,recolor=mw_front_face)
put(sink,28,14)
put(faucet,21,23,flip=True)
im.save('/tmp/swapwork/back/kit-pre.png')
im=ao.outline(im); im.save('/tmp/swapwork/back/kit-raw.png')
