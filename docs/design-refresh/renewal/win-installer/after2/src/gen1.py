import os, sys
REPO=os.environ.get("AO_REPO", os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../..")))
FONTS=os.environ.get("AO_FONTS", "/tmp/ao-fonts")  # Galmuri woff2를 ttf로 바꾼 폴더(README 참고)
import sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *; from common import *
HW,HH=16,8
GX,GY=12,12
ox,oy=150,58
def P(gx,gy,z=0): return (ox+(gx-gy)*HW, oy+(gx+gy)*HH-z)
f=slots('female'); m=slots('male')
FEM=[f['shoes'][0],f['bottoms'][0],f['top'][0],f['hair'][0]]
FEM2=[f['shoes'][1],f['bottoms'][1],f['top'][2],f['hair'][3]]
MAL=[m['shoes'][0],m['bottoms'][0],m['top'][0],m['hair'][1]]
MAL2=[m['shoes'][1],m['bottoms'][1],m['top'][1],m['hair'][2]]
floor=ofimg('floor/floor-base-wood')
WALL_H=58
def base_room():
    im=Image.new('RGBA',(W,H),(233,238,245,255))
    d=ImageDraw.Draw(im)
    # 뒤 벽 두 면(크림) — 바닥 위 가장자리를 따라 세운 판
    a=P(0,0); b=P(GX,0); c=P(0,GY)
    d.polygon([a,b,(b[0],b[1]-WALL_H),(a[0],a[1]-WALL_H)],fill=(246,238,222))
    d.polygon([a,c,(c[0],c[1]-WALL_H),(a[0],a[1]-WALL_H)],fill=(232,221,200))
    d.line([(a[0],a[1]-WALL_H),(b[0],b[1]-WALL_H)],fill=(214,200,176)); d.line([(a[0],a[1]-WALL_H),(c[0],c[1]-WALL_H)],fill=(204,190,166))
    d.line([a,(a[0],a[1]-WALL_H)],fill=(214,200,176))
    # 창문 2개(오른쪽 벽)
    for gx in (8.4,10.2):
        p1=P(gx,0,50); p2=P(gx+1.4,0,50); p3=P(gx+1.4,0,22); p4=P(gx,0,22)
        d.polygon([p1,p2,p3,p4],fill=(178,212,240),outline=(150,135,112))
        m1=P(gx+0.7,0,50); m2=P(gx+0.7,0,22); d.line([m1,m2],fill=(150,135,112))
    # 걸레받이
    d.line([a,b],fill=(196,176,146)); d.line([a,c],fill=(186,166,136))
    for gy in range(GY):
        for gx in range(GX):
            x,y=P(gx,gy); im.alpha_composite(floor,(x-16,y-8))
    return im
def put(im,spr,anchor,pos):
    im.alpha_composite(spr,(round(pos[0]-anchor[0]),round(pos[1]-anchor[1])))
MANI=json.load(open(OF+'manifest.json'))
def furn(name,flip=False):
    m=MANI.get(name) or MANI[name.replace('-ne','')]; s=ofimg(name); ax,ay=m['anchor']
    if flip: s=s.transpose(Image.FLIP_LEFT_RIGHT); ax=s.width-ax
    return s,(ax,ay)
DEBUG=os.environ.get('AO_DEBUG')  # 바닥 칸 표시(확인용)
def scene(t):
    im=base_room()
    items=[]  # (depth, draw)
    def F(name,gx,gy,w=1,d=1,flip=False):
        # 바닥 칸 [gx,gx+w)×[gy,gy+d)를 차지 — 그림 기준점(anchor)은 칸의 앞 꼭짓점
        s,a=furn(name,flip)
        if w!=d:  # 긴 가구는 manifest 기준점이 그림 가운데라, 그림 왼쪽 끝·맨 아래를 칸 왼쪽·앞 꼭짓점에 맞춘다
            bx0,_,_,by1=s.getbbox(); a=(bx0+16*w,by1)
        pos=P(gx+w,gy+d); items.append((gx+gy+(w+d)/2,lambda: put(im,s,a,pos)))
        if DEBUG: items.append((99,lambda: ImageDraw.Draw(im).polygon([P(gx,gy),P(gx+w,gy),P(gx+w,gy+d),P(gx,gy+d)],outline=(255,0,0))))
    def PER(spr,gx,gy,dx=0,dy=0,dep=None):
        x,y=P(gx,gy); items.append((dep if dep is not None else gx+gy,lambda: put(im,spr,(36,58),(x+dx,y+dy))))
    # 왼쪽 벽(gx=0) — 아래 그림들은 모두 앞면이 오른쪽 아래(↘)·긴 변이 벽을 따라가므로 왼쪽 벽에 붙인다
    F('whiteboard',0,0.4,1,2)
    F('x-door',0,2.8,1,1)
    F('bookshelf',0,4.2,1,2)
    F('box-pile',0,6.6)
    F('box-pile',1,6.6)
    # 오른쪽 벽(gy=0)
    F('monstera',2.2,0)
    F('coffee-machine',3.4,0)
    # 자리 책상 — 앱과 같이 뒷면 그림을 좌우 반전하면 앞판이 왼쪽 아래(↙). 직원은 책상 뒤(gy 작은 쪽)에서 같은 쪽을 본다
    for i,(gx,gy,look,g) in enumerate([(3.6,3.2,FEM,'female'),(6.4,3.2,MAL,'male')]):
        F('desk-walnut-back',gx,gy,2,1,flip=True)
        PER(person(g,look,'sit','SW',[4,5,6,5][(int(t*4)+i*2)%4]),gx+0.7,gy-0.6,0,2,dep=gx+gy)
    F('monstera',9.6,2.0)
    cyc=7.0; u=(t%cyc)/cyc
    gx=1.3+u*8.0; gy=5.6  # 책장 칸(gx<1)에서 시작하지 않게
    PER(person('female',FEM2,'walk','SE',int(t*10)%8),gx,gy)
    items.sort(key=lambda x:x[0])
    for _,fn in items: fn()
    return im
THEME=((250,250,252),(222,226,234),(28,28,30),(120,124,134),(222,226,234),(10,100,214))
def frame(t): return panel(scene(t),t,THEME).convert('RGB')
if __name__=='__main__':
    im=frame(float(sys.argv[1]) if len(sys.argv)>1 else 4.0)
    im.resize((W*3,H*3),Image.NEAREST).save('/tmp/v1.png')
