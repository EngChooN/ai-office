import os, sys
REPO=os.environ.get("AO_REPO", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../..")))
FONTS=os.environ.get("AO_FONTS", "/tmp/ao-fonts")  # Galmuri woff2를 ttf로 바꾼 폴더(README 참고)
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *; from common import *
from collections import deque
EX=OF+'exterior-hq/'; CT=OF+'exterior-city/'; ST=R+'street/'
def L(p): return Image.open(p).convert('RGBA')
NAVY=(26,33,80)
def isLit(c): return c[0]>150 and c[1]>120 and c[2]<150 and c[0]-c[2]>60
def mix(c,to,t): return tuple(round(c[i]+(to[i]-c[i])*t) for i in range(3))+(c[3],)
def night(im):
    im=im.copy(); px=im.load()
    for y in range(im.height):
        for x in range(im.width):
            c=px[x,y]
            if c[3] and not isLit(c): px[x,y]=mix(c,NAVY,0.42)
    return im
HQ_RAW=L(EX+'hq-E6-1.png')
HQ_N=night(HQ_RAW)
# 창 불빛 덩어리 찾기
px=HQ_RAW.load(); seen=set(); wins=[]
for y in range(HQ_RAW.height):
    for x in range(HQ_RAW.width):
        if (x,y) in seen or not px[x,y][3] or not isLit(px[x,y]): continue
        q=deque([(x,y)]); seen.add((x,y)); comp=[]
        while q:
            a,b=q.popleft(); comp.append((a,b))
            for da,db in ((1,0),(-1,0),(0,1),(0,-1)):
                n=(a+da,b+db)
                if 0<=n[0]<HQ_RAW.width and 0<=n[1]<HQ_RAW.height and n not in seen and px[n][3] and isLit(px[n]):
                    seen.add(n); q.append(n)
        wins.append(comp)
wins=[w for w in wins if len(w)>=3]
# 아래층부터, 같은 층은 섞인 순서로 켠다
import random; rnd=random.Random(7)
wins.sort(key=lambda w:(-max(p[1] for p in w)//6, rnd.random()))
print('windows',len(wins),file=sys.stderr)
def hq_at(p):
    im=HQ_N.copy(); q=im.load()
    n=min(len(wins),int(len(wins)*min(1,p/0.97)))
    for w in wins[n:]:
        for (x,y) in w: q[x,y]=(44,52,92,255)
    return im
BACK=[(night(L(CT+'city-cafe.png')),(32,-6)),(night(L(CT+'city-park.png')),(160,-6))]
FRONT=[]
WALK=[night(L(ST+f'walker-2-orange-coat-se-{i}.png')) for i in range(4)]
WALK2=[night(L(ST+f'walker-1-blue-shirt-ne-{i}.png')) for i in range(4)]
def sky():
    im=Image.new('RGBA',(W,H)); d=ImageDraw.Draw(im)
    top=(20,24,58); bot=(58,62,118)
    for y in range(SCENE_H):
        t=y/SCENE_H; d.line((0,y,W,y),fill=mix(top+(255,),bot,t))
    rr=random.Random(3)
    for _ in range(26):
        x,y=rr.randrange(W),rr.randrange(70); d.point((x,y),fill=(200,206,240) if rr.random()<.6 else (140,146,190))
    return im
SKY=sky()
WX0,WY0,WX1,WY1=40,30,104,62
def scene(t):
    im=SKY.copy()
    tw=int(t*3)%2
    for s,(x,y) in BACK: im.alpha_composite(s,(x,y))
    im.alpha_composite(hq_at(progress(t)),(96,24))
    for s,(x,y) in FRONT: im.alpha_composite(s,(x,y))
    # 행인: 카페 앞 길 위를 오른쪽 아래로
    cyc=6.0; u=(t%cyc)/cyc
    x=WX0+u*(WX1-WX0); y=WY0+u*(WY1-WY0)
    im.alpha_composite(WALK[int(t*8)%4],(round(x),round(y)))
    return im
THEME=((18,22,48),(40,46,92),(244,240,226),(150,156,196),(46,52,98),(255,214,107))
def frame(t): return panel(scene(t),t,THEME).convert('RGB')
if __name__=='__main__':
    im=frame(float(sys.argv[1]) if len(sys.argv)>1 else 4.0)
    im.resize((W*3,H*3),Image.NEAREST).save('/tmp/v2.png')
