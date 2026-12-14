import sys
from PIL import Image
sys.path.insert(0,'/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools')
import importlib.util
spec=importlib.util.spec_from_file_location('ao','/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/tools/add-outline.py')
ao=importlib.util.module_from_spec(spec); spec.loader.exec_module(ao)
S='/Users/joonyoung/ai-office/docs/design-refresh/office-renewal/assets/swap2/'
O='/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
L=lambda c:(c[0]*299+c[1]*587+c[2]*114)/1000
sat=lambda c:max(c[:3])-min(c[:3])

def table(cand, guide, out, recolor=None):
    c=Image.open(S+cand).convert('RGBA'); g=Image.open(S+'guides/'+guide).convert('RGBA')
    w,h=g.size; cp,gp=c.load(),g.load()
    r=Image.new('RGBA',(w,h)); rp=r.load()
    for y in range(h):
        for x in range(w):
            gc=gp[x,y]
            if gc[3]<255: continue          # 본 그림 바깥·그림자는 비움
            cc=cp[x,y]
            if cc[3]==255 and L(cc)>120 and sat(cc)>15: # 후보의 밝은 나무 상판만 가져옴
                rp[x,y]=recolor(cc) if recolor else cc
            else:
                rp[x,y]=gc                   # 다리·옆면은 본 그림 그대로
    r=ao.outline(r); rp=r.load()
    for y in range(h):
        for x in range(w):
            if rp[x,y][3]==0 and gp[x,y][3] and gp[x,y][3]<255: rp[x,y]=gp[x,y]  # 본 그림의 옅은 그림자
    r.save(S+out)

table('material-outlined-pine.png','guide-meet-table-pine-4.png','final-meet-table-pine-4.png')
# oak: 본 그림 상판 색 / pine 본 그림 상판 색 비율로 pine 결을 다시 칠함
gp_=Image.open(S+'guides/guide-meet-table-pine-4.png').convert('RGBA'); go_=Image.open(S+'guides/guide-meet-table-oak-4.png').convert('RGBA')
from collections import Counter
top=lambda im:Counter(p for p in im.getdata() if p[3]==255).most_common(1)[0][0]
tp,to=top(gp_),top(go_); print('pine top',tp,'oak top',to)
k=[to[i]/tp[i] for i in range(3)]
table('material-outlined-pine.png','guide-meet-table-oak-4.png','final-meet-table-oak-4.png',
      recolor=lambda c:(min(255,round(c[0]*k[0])),min(255,round(c[1]*k[1])),min(255,round(c[2]*k[2])),255))

# podium: 본 그림 본체 밖 픽셀 지우고 외곽선 다시
c=Image.open(S+'material-outlined-podium.png').convert('RGBA'); g=Image.open(S+'guides/guide-meet-podium.png').convert('RGBA')
cp,gp=c.load(),g.load(); w,h=c.size
for y in range(h):
    for x in range(w):
        if gp[x,y][3]<255: cp[x,y]=(0,0,0,0)
c=ao.outline(c); cp=c.load()
for y in range(h):
    for x in range(w):
        if cp[x,y][3]==0 and 0<gp[x,y][3]<255: cp[x,y]=gp[x,y]
c.save(S+'final-meet-podium.png')

# 의자: 앞모습 그림자(65,66,66)를 줄마다 채워 바닥 그림자로, 뒷모습의 그림자·흩어진 점은 지움
SH=(65,66,66,255)
def chair(front, back, out):
    f=Image.open(O+front).convert('RGBA'); b=Image.open(S+back).convert('RGBA')
    fp,bp=f.load(),b.load(); w,h=b.size
    shadow=set()
    for y in range(h):
        xs=[x for x in range(w) if fp[x,y]==SH]
        if xs: shadow|={(x,y) for x in range(min(xs),max(xs)+1)}
    isshadow=lambda p:p[3]==255 and sat(p)<6 and 50<L(p)<80
    for y in range(h):
        for x in range(w):
            if isshadow(bp[x,y]): bp[x,y]=(0,0,0,0)
    body=lambda p:p[3]==255 and L(p)>=30
    for _ in range(3):  # 몸과 닿지 않은 검은 점 지우기
        kill=[(x,y) for y in range(h) for x in range(w) if bp[x,y][3]==255 and L(bp[x,y])<30 and not any(0<=x+dx<w and 0<=y+dy<h and body(bp[x+dx,y+dy]) for dx in(-1,0,1) for dy in(-1,0,1))]
        for p in kill: bp[p]=(0,0,0,0)
    for (x,y) in shadow:
        if bp[x,y][3]==0: bp[x,y]=SH
    b.save(S+out)
chair('chair-leather.png','chair-back-outlined-leather.png','final-chair-back-leather.png')
chair('chair-wood.png','chair-back-outlined-wood.png','final-chair-back-wood.png')
print('ok')
