# 접이식 의자 뒷모습(↖) 직접 그리기: 그림자·좌석은 앞모습 그대로, 등받이 판은 앞쪽(+12,+6)으로 옮겨 뒷면 무광으로,
# 등받이 관은 바닥까지 이어 앞쪽 다리로, 앞다리는 뒤쪽 다리(W)로
from PIL import Image
O='/Users/joonyoung/ai-office/app/src/renderer/map/iso/office/'
L=lambda c:(c[0]*299+c[1]*587+c[2]*114)/1000
f=Image.open(O+'lv-folding-chair.png').convert('RGBA'); fp=f.load(); w,h=f.size
SH=(65,66,66,255); OL=(2,2,4,255); HI=(143,152,154,255); MID=(107,112,114,255); DK=(82,86,89,255)
REAR=(112,118,122,255); REAR2=(104,110,114,255)
out=Image.new('RGBA',(w,h)); op=out.load()
def px(x,y,c):
    if 0<=x<w and 0<=y<h: op[x,y]=c
# a. 그림자
for y in range(38,h):
    for x in range(w):
        if fp[x,y]==SH: op[x,y]=SH
def tube(x0,y0,x1,y1,width=2):
    n=max(abs(y1-y0),1)
    for i in range(n+1):
        y=y0+(y1-y0)*i//n if y1!=y0 else y0
        x=round(x0+(x1-x0)*i/n)
        px(x-1,y,OL); px(x,y,HI)
        for k in range(1,width): px(x+k,y,MID)
        px(x+width,y,OL)
    px(round(x1),y1+1,OL); px(round(x1)+1,y1+1,OL)
# b. 뒤쪽 다리(원래 앞다리) — 좌석 왼쪽 모서리에서 W로, 위쪽 모서리 다리는 좌석에 가려 아래만
tube(7,32,3,49)
tube(19,36,18,41)
# c. 좌석: 앞모습 25~38줄에서 좌석 판만 (왼쪽 관·오른쪽 관 빼고)
seat=[(x,y) for y in range(25,39) for x in range(8,35) if fp[x,y][3]==255 and fp[x,y]!=SH and y>=25+abs(x-18)/2-0.5]
for (x,y) in seat: op[x,y]=fp[x,y]
# 좌석 아래로 늘어진 앞다리 머리(앞모습 35~38줄 바깥쪽)는 등받이 관이 덮는다
# d. 등받이 판: 앞모습 5~21줄을 (+12,+6)으로, 안쪽은 무광 뒷면
DX,DY=12,6
for y in range(5,22):
    for x in range(0,27):
        c=fp[x,y]
        if c[3]<255: continue
        if c==SH or (L(c)>60 and y<=20):
            c=REAR if y<17 else REAR2
            # 가장자리 관(테두리 바로 안 1칸)은 밝게
        px(x+DX,y+DY,c)
# 판 테두리 바로 안쪽 1칸을 관 색으로 (뒤에서도 관이 판을 두른다)
pan=[(x,y) for y in range(10,30) for x in range(12,w) if op[x,y] in (REAR,REAR2)]
for (x,y) in pan:
    if any(0<=x+dx<w and 0<=y+dy<h and L(op[x+dx,y+dy])<20 for dx,dy in((1,0),(-1,0),(0,-1),(0,1))):
        op[x,y]=MID
# e. 앞쪽 다리(등받이 관이 바닥까지) — 판 아래 두 모서리에서 S·E로
tube(17,27,15,55)
tube(32,22,31,46)
# f. 앞쪽 두 다리 사이 아래 가로대
for i in range(0,15):
    x=17+i; y=round(50-i*0.5)
    px(x,y-1,OL); px(x,y,DK); px(x,y+1,OL)
out.save('/tmp/swapwork/back/fold2.png'); print(out.getbbox())
