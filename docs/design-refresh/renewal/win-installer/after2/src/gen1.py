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
def furn(name): 
    m=MANI.get(name) or MANI[name.replace('-ne','')]; return ofimg(name), m['anchor']
def scene(t):
    im=base_room()
    items=[]  # (depth, draw)
    def F(name,gx,gy,dx=0,dy=0):
        s,a=furn(name); x,y=P(gx,gy); items.append((gx+gy,lambda: put(im,s,a,(x+dx,y+dy))))
    def PER(spr,gx,gy,dx=0,dy=0,dep=None):
        x,y=P(gx,gy); items.append((dep if dep is not None else gx+gy,lambda: put(im,spr,(36,58),(x+dx,y+dy))))
    F('monstera',0.55,0.55)
    F('whiteboard',2.3,0.55)
    F('bookshelf',4.4,0.5)
    F('coffee-machine',6.9,0.5)
    F('x-door',0.3,3.2)
    F('box-pile',0.7,4.7)
    F('box-pile',1.5,5.2)
    for i,(gx,gy,look,g) in enumerate([(3.7,3.1,FEM,'female'),(6.3,3.1,MAL,'male')]):
        F('desk-walnut-back',gx,gy)
        PER(person(g,look,'sit','SW',[4,5,6,5][(int(t*4)+i*2)%4]),gx+0.1,gy-0.8,0,-11,dep=gx+gy-0.6)
    F('monstera',9.2,2.6)
    cyc=7.0; u=(t%cyc)/cyc
    gx=0.2+u*9.0; gy=5.6
    PER(person('female',FEM2,'walk','SE',int(t*10)%8),gx,gy)
    items.sort(key=lambda x:x[0])
    for _,fn in items: fn()
    return im
THEME=((250,250,252),(222,226,234),(28,28,30),(120,124,134),(222,226,234),(10,100,214))
def frame(t): return panel(scene(t),t,THEME).convert('RGB')
if __name__=='__main__':
    im=frame(float(sys.argv[1]) if len(sys.argv)>1 else 4.0)
    im.resize((W*3,H*3),Image.NEAREST).save('/tmp/v1.png')
